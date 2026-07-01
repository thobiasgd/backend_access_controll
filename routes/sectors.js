import express from "express";
import sqlite3 from "sqlite3";

const router = express.Router();
const db = new sqlite3.Database("gemba_local.db");

router.get("/", (req, res) => {
  db.all("SELECT id_sector, nm_sector FROM sector", [], (err, rows) => {
    if (err) {
      console.error("Erro ao buscar setores:", err.message);
      return res.status(500).json({ error: "Erro ao buscar setores" });
    }

    res.json(rows);
  });
});

export default router;
