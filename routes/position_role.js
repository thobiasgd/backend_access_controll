import express from "express";
import sqlite3 from "sqlite3";

const router = express.Router();
const db = new sqlite3.Database("gemba_local.db");

router.get("/", (req, res) => {
  const sql = `
    SELECT 
      id_position AS id,
      nm_position AS label
    FROM position
  `;

  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error("Erro ao buscar cargos:", err.message);
      return res.status(500).json({ error: "Erro ao buscar cargos" });
    }

    const formatted = rows.map((p) => ({
      id: p.id,
      value: p.id,
      label: p.label,
    }));

    res.json(formatted);
  });
});

export default router;
