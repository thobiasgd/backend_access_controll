import express from "express";
import sqlite3 from "sqlite3";

const router = express.Router();
const db = new sqlite3.Database("gemba_local.db");

router.get("/", (req, res) => {
  const sql = `
    SELECT 
      id_shift AS id,
      nm_shift AS label,
      hr_start_shift AS start,
      hr_stop_shift AS stop
    FROM shift
  `;

  db.all(sql, [], (err, rows) => {
    if (err) {
      console.error("Erro ao buscar turnos:", err.message);
      return res.status(500).json({ error: "Erro ao buscar turnos" });
    }

    const formatted = rows.map((r) => ({
      label: r.label,
      id: r.id,
      start: r.start,
      stop: r.stop,
      value: r.id, // ID REAL
    }));

    res.json(formatted);
  });
});

export default router;
