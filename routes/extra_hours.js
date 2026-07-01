import express from "express";
import sqlite3 from "sqlite3";
import { v4 as uuidv4 } from "uuid";

const router = express.Router();
const db = new sqlite3.Database("gemba_local.db");

// ==========================
// GET LISTA DE HORAS EXTRAS (COM JOIN)
// ==========================
router.get("/", (req, res) => {
  const sql = `
    SELECT 
      eh.id_extra,
      eh.user_id,
      u.user_name,
      eh.start_date,
      eh.end_date,
      eh.start_time,
      eh.end_time,
      eh.is_range
    FROM extra_hours eh
    LEFT JOIN users u ON u.user_id = eh.user_id
    ORDER BY eh.start_date DESC, eh.start_time DESC
  `;

  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error("Erro ao buscar horas extras:", err.message);
      return res.status(500).json({ error: "Erro ao buscar horas extras." });
    }
    return res.json(rows);
  });
});

// ==========================
// POST - CRIAR REGISTRO
// ==========================
router.post("/", (req, res) => {
  const { user_id, start_date, end_date, start_time, end_time, is_range } =
    req.body;

  if (!user_id || !start_date || !start_time || !end_time) {
    return res.status(400).json({ error: "Dados obrigatórios faltando." });
  }

  const id_extra = uuidv4();

  const sql = `
    INSERT INTO extra_hours
    (id_extra, user_id, start_date, end_date, start_time, end_time, is_range)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `;

  db.run(
    sql,
    [
      id_extra,
      user_id,
      start_date,
      end_date || start_date,
      start_time,
      end_time,
      is_range ? 1 : 0,
    ],
    (err) => {
      if (err) {
        console.error("Erro ao criar hora extra:", err.message);
        return res.status(500).json({ error: "Erro ao criar hora extra" });
      }

      return res.status(201).json({ success: true, id_extra });
    }
  );
});

// ==========================
// DELETE REGISTRO
// ==========================
router.delete("/:id", (req, res) => {
  const id = req.params.id;

  db.run(`DELETE FROM extra_hours WHERE id_extra = ?`, [id], (err) => {
    if (err) {
      console.error("Erro ao excluir hora extra:", err.message);
      return res.status(500).json({ error: "Erro ao excluir hora extra" });
    }

    return res.json({ success: true });
  });
});

export default router;
