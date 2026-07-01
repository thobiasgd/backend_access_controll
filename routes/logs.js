import express from "express";
import sqlite3 from "sqlite3";

const router = express.Router();
const db = new sqlite3.Database("gemba_local.db");

router.get("/", (req, res) => {
  db.all(
    `SELECT 
       id_log,
       user_id,
       user_name,
       controller_ip,
       authorization,
       timestamp
     FROM logs
     ORDER BY id_log DESC`,
    [],
    (err, rows) => {
      if (err) {
        console.error("Erro ao buscar logs:", err.message);
        return res.status(500).json({ error: "Erro ao buscar logs" });
      }

      res.json(rows);
    }
  );
});

export default router;
