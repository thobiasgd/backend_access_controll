import express from "express";
import sqlite3 from "sqlite3";
import sendUser from "../API/sendUser.js";
import deleteUserFromControllers from "../API/deleteUsers.js";

const router = express.Router();
const db = new sqlite3.Database("gemba_local.db");

// ----------------------
// NORMALIZAÇÃO
// ----------------------
function normalize(str) {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function generateUserId(name) {
  const clean = normalize(name);
  const first = clean[0];
  const last = clean[clean.length - 1];
  const randomLetter = String.fromCharCode(97 + Math.floor(Math.random() * 26));
  const randomNumber = String(Math.floor(Math.random() * 1000)).padStart(
    3,
    "0"
  );
  return `${first}${randomLetter}${last}${randomNumber}`;
}

// ----------------------
// GET /users
// ----------------------
router.get("/", (req, res) => {
  const sql = `
    SELECT
      u.user_id,
      u.user_name,
      u.password,
      u.user_type,
      u.position_id,
      u.time_section_id,
      p.nm_position AS position_name,
      s.nm_shift AS shift_label
    FROM users u
    LEFT JOIN position p ON p.id_position = u.position_id
    LEFT JOIN shift s ON s.id_shift = u.time_section_id
  `;

  db.all(sql, [], (err, users) => {
    if (err) {
      console.error("Erro ao consultar usuários:", err.message);
      return res.status(500).json({ error: "Erro interno no servidor." });
    }

    // Agora buscar setores para cada usuário
    const sqlSectors = `
      SELECT user_id, sector_id
      FROM user_sectors
    `;

    db.all(sqlSectors, [], (err2, sectorsRows) => {
      if (err2) {
        console.error("Erro ao buscar setores:", err2.message);
        return res.json(users); // retorna ao menos os users
      }

      // Montar lista de setores por user_id
      const grouped = {};
      sectorsRows.forEach((row) => {
        if (!grouped[row.user_id]) grouped[row.user_id] = [];
        grouped[row.user_id].push(row.sector_id);
      });

      // unir setores ao objeto de usuário
      const final = users.map((u) => ({
        ...u,
        sectorIds: grouped[u.user_id] || [],
      }));

      res.json(final);
    });
  });
});

// ----------------------
// POST /users
// ----------------------
router.post("/", (req, res) => {
  const {
    user_name,
    password,
    user_type,
    position_id,
    time_section_id,
    sectorIds,
    imageBase64,
  } = req.body;

  if (!user_name || !password) {
    return res.status(400).json({ error: "Nome e senha são obrigatórios." });
  }

  const user_id = generateUserId(user_name);

  const sqlInsert = `
    INSERT INTO users (user_id, user_name, password, user_type, position_id, time_section_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `;

  db.run(
    sqlInsert,
    [user_id, user_name, password, user_type, position_id, time_section_id],
    function (err) {
      if (err) {
        console.error("Erro ao inserir usuário:", err.message);
        return res.status(500).json({ error: "Erro ao criar usuário." });
      }

      // -----------------------
      // INSERIR SETORES
      // -----------------------
      if (sectorIds && Array.isArray(sectorIds)) {
        const sqlSector = `
          INSERT INTO user_sectors (user_id, sector_id)
          VALUES (?, ?)
        `;

        sectorIds.forEach((sectorId) => {
          db.run(sqlSector, [user_id, sectorId], (err) => {
            if (err) console.error("Erro ao inserir setor:", err.message);
          });
        });
      }

      // -----------------------
      // BUSCAR CONTROLADORAS DESTES SETORES
      // -----------------------
      if (!sectorIds || sectorIds.length === 0) {
        // Nenhum setor → significa que não deve enviar para controladora
        return res.status(201).json({ success: true, user_id });
      }

      const placeholders = sectorIds.map(() => "?").join(",");
      const sqlControllers = `
        SELECT DISTINCT c.ip_address
        FROM controllers c
        INNER JOIN controller_sectors cs ON cs.id_controller = c.id_controller
        WHERE cs.id_sector IN (${placeholders})
      `;

      db.all(sqlControllers, sectorIds, async (err, rows) => {
        if (err) {
          console.error("Erro ao buscar controladoras:", err.message);
          return res.status(201).json({ success: true, user_id });
        }

        const ips = rows.map((r) => r.ip_address);

        // -----------------------
        // ENVIO ÀS CONTROLADORAS
        // (SEM RESTRIÇÃO DE SETOR)
        // -----------------------
        try {
          await sendUser(user_id, user_name, password, imageBase64, ips);
        } catch (errSend) {
          console.error(
            "Erro ao enviar usuário às controladoras:",
            errSend.message
          );
        }

        return res.status(201).json({ success: true, user_id });
      });
    }
  );
});

// ----------------------
// PUT /users/:id  (EDITAR USUÁRIO)
// ----------------------
router.put("/:id", (req, res) => {
  const user_id = req.params.id;

  const {
    user_name,
    password,
    user_type,
    position_id,
    time_section_id,
    sectorIds,
    imageBase64,
  } = req.body;

  // =======================
  // 1. Atualiza o usuário
  // =======================
  const sqlUpdate = `
    UPDATE users
    SET
      user_name = ?,
      password = ?,
      user_type = ?,
      position_id = ?,
      time_section_id = ?
    WHERE user_id = ?
  `;

  db.run(
    sqlUpdate,
    [user_name, password, user_type, position_id, time_section_id, user_id],
    function (err) {
      if (err) {
        console.error("Erro ao atualizar usuário:", err.message);
        return res.status(500).json({ error: "Erro ao atualizar usuário." });
      }

      // =======================
      // 2. Apaga setores antigos
      // =======================
      db.run(`DELETE FROM user_sectors WHERE user_id = ?`, [user_id], (err) => {
        if (err) {
          console.error("Erro ao limpar setores:", err.message);
        }

        // =======================
        // 3. Insere setores novos
        // =======================
        if (sectorIds && Array.isArray(sectorIds)) {
          const sqlSectorInsert = `
            INSERT INTO user_sectors (user_id, sector_id)
            VALUES (?, ?)
          `;

          sectorIds.forEach((sectorId) => {
            db.run(sqlSectorInsert, [user_id, sectorId], (err) => {
              if (err) console.error("Erro ao inserir setor:", err.message);
            });
          });
        }

        // ============================
        // 4. Buscar controladoras
        // ============================
        if (!sectorIds || sectorIds.length === 0) {
          return res.json({ success: true });
        }

        const placeholders = sectorIds.map(() => "?").join(",");
        const sqlControllers = `
          SELECT DISTINCT c.ip_address
          FROM controllers c
          INNER JOIN controller_sectors cs ON cs.id_controller = c.id_controller
          WHERE cs.id_sector IN (${placeholders})
        `;

        db.all(sqlControllers, sectorIds, async (err2, rows) => {
          if (err2) {
            console.error("Erro ao buscar controladoras:", err2.message);
            return res.json({ success: true });
          }

          const ips = rows.map((r) => r.ip_address);

          // ============================
          // 5. Reenviar dados às controladoras
          // ============================
          try {
            await sendUser(user_id, user_name, password, imageBase64, ips);
          } catch (errSend) {
            console.error("Erro ao enviar às controladoras:", errSend.message);
          }

          return res.json({ success: true });
        });
      });
    }
  );
});

// ----------------------
// DELETE /users/:id
// ----------------------
router.delete("/:id", (req, res) => {
  const user_id = req.params.id;

  const sqlSectors = `SELECT sector_id FROM user_sectors WHERE user_id = ?`;

  db.all(sqlSectors, [user_id], (err, rows) => {
    if (err) {
      console.error("Erro ao buscar setores do usuário:", err.message);
      return res.status(500).json({ error: "Erro interno." });
    }

    const sectorIds = rows.map((r) => r.sector_id);

    const placeholders = sectorIds.map(() => "?").join(",");
    const sqlControllers = `
      SELECT DISTINCT c.ip_address
      FROM controllers c
      INNER JOIN controller_sectors cs ON cs.id_controller = c.id_controller
      WHERE cs.id_sector IN (${placeholders})
    `;

    db.all(sqlControllers, sectorIds, async (err2, rowsCtrl) => {
      if (err2) {
        console.error("Erro ao buscar controladoras:", err2.message);
        return;
      }

      const ips = rowsCtrl.map((r) => r.ip_address);

      // Remover dos setores
      db.run(`DELETE FROM user_sectors WHERE user_id = ?`, [user_id]);

      // Remover do banco
      db.run(`DELETE FROM users WHERE user_id = ?`, [user_id], async (err3) => {
        if (err3) {
          console.error("Erro ao excluir usuário:", err3.message);
          return res.status(500).json({ error: "Erro ao excluir usuário." });
        }

        // Remover da controladora
        try {
          await deleteUserFromControllers(user_id, ips);
        } catch (errDel) {
          console.error(
            "Erro ao deletar usuário nas controladoras:",
            errDel.message
          );
        }

        return res.json({ success: true });
      });
    });
  });
});

export default router;
