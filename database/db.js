// backend/database/db.js
import sqlite3 from "sqlite3";
import path from "path";
import { fileURLToPath } from "url";

// Ajuste para usar __dirname em ESM
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Caminho até o banco (mesmo gemba_local.db que já usais na raiz do backend)
const dbPath = path.resolve(__dirname, "../gemba_local.db");

// Inicializa o sqlite em modo verbose (logando erros)
const sqlite = sqlite3.verbose();

// Criar conexão
const db = new sqlite.Database(dbPath, (err) => {
  if (err) {
    console.error("Erro ao conectar ao SQLite:", err.message);
  } else {
    //console.log("Conectado ao SQLite em:", dbPath);
    console.log("Conexão com o banco concluída!");
  }
});

export default db;
