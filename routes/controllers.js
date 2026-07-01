import express from "express";
import sqlite3 from "sqlite3";
import { v4 as uuidv4 } from "uuid";
import ping from "ping";

const router = express.Router();
const db = new sqlite3.Database("gemba_local.db");

// ===========================================
// GET LISTA
// ===========================================
router.get("/", (req, res) => {
  db.all(
    "SELECT id_controller, nm_controller, ip_address FROM controllers",
    [],
    (err, rows) => {
      if (err) {
        console.error("[CONTROLLERS][GET] Erro ao buscar:", err.message);
        return res.status(500).json({ error: "Erro ao buscar controladoras" });
      }

      res.json(rows);
    }
  );
});

// ===========================================
// POST CADASTRAR CONTROLADORA
// ===========================================
router.post("/", (req, res) => {
  const { controller_name, controller_ip, sectorIds } = req.body;

  console.log("[CONTROLLERS][POST] Recebido cadastro:", {
    controller_name,
    controller_ip,
    sectorIds,
  });

  if (!controller_name || !controller_ip) {
    console.log("[CONTROLLERS][POST] Falta nome ou IP!");
    return res.status(400).json({ error: "Nome e ip são obrigatórios." });
  }

  const controller_id = uuidv4();

  const sql = `
    INSERT INTO controllers (id_controller, nm_controller, ip_address)
    VALUES (?, ?, ?)
  `;

  db.run(sql, [controller_id, controller_name, controller_ip], function (err) {
    if (err) {
      console.error("[CONTROLLERS][POST] Erro ao inserir:", err.message);
      return res.status(500).json({ error: "Erro ao criar controladora." });
    }

    console.log("[CONTROLLERS][POST] Controladora salva:", controller_id);

    if (sectorIds && Array.isArray(sectorIds)) {
      const insertSectorSql = `
        INSERT INTO controller_sectors (id_controller, id_sector)
        VALUES (?, ?)
      `;

      sectorIds.forEach((sectorId) => {
        db.run(insertSectorSql, [controller_id, sectorId], (err) => {
          if (err)
            console.error(
              "[CONTROLLERS][POST] Erro ao inserir setor:",
              err.message
            );
        });
      });
    }

    return res.status(201).json({
      success: true,
      controller_id,
    });
  });
});

// ===========================================
// DELETE CONTROLADORA
// ===========================================
router.delete("/:id", (req, res) => {
  const id = req.params.id;

  console.log("[CONTROLLERS][DELETE] Excluindo:", id);

  db.run(`DELETE FROM controllers WHERE id_controller = ?`, [id], (err) => {
    if (err) {
      console.error("[CONTROLLERS][DELETE] Erro ao excluir:", err.message);
      return res.status(500).json({ error: "Erro ao excluir controladora" });
    }

    db.run(
      `DELETE FROM controller_sectors WHERE id_controller = ?`,
      [id],
      (err2) => {
        if (err2)
          console.error(
            "[CONTROLLERS][DELETE] Erro ao remover setores:",
            err2.message
          );
      }
    );

    res.json({ success: true });
  });
});

// ===========================================
// PING REAL COM LOGS E DETECÇÃO COMPLETA
// ===========================================
router.get("/ping/:ip", async (req, res) => {
  const ip = req.params.ip;

  console.log("\n===========================");
  console.log("[CONTROLLERS][PING] Iniciando ping no IP:", ip);
  console.log("===========================\n");

  try {
    const result = await ping.promise.probe(ip, {
      timeout: 2,
      extra: ["-n", "1"], // Windows friendly
    });

    console.log("[PING][RAW RESULT]:", result);

    if (result.alive) {
      console.log("[PING] Controladora respondeu ✓");
      return res.json({ ok: true });
    } else {
      console.log("[PING] Controladora NÃO respondeu ✗");
      return res.json({ ok: false });
    }
  } catch (err) {
    console.error("[PING][ERRO] Falha ao pingar:", err);
    return res.json({ ok: false });
  }
});

export default router;
