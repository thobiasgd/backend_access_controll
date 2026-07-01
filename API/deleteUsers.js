import DigestFetch from "digest-fetch";
import sqlite3 from "sqlite3";

const db = new sqlite3.Database("gemba_local.db");

// Busca todas as controladoras cadastradas
async function getAllControllers() {
  return new Promise((resolve, reject) => {
    db.all("SELECT ip_address FROM controllers", [], (err, rows) => {
      if (err) return reject(err);
      resolve(rows.map((r) => r.ip_address));
    });
  });
}

export default async function deleteUserFromControllers(UserID) {
  // 🔥 Buscar TODAS as controladoras
  const AllControllers = await getAllControllers();

  console.log("🗑️ Controladoras que receberão o DELETE:", AllControllers);

  for (const ip of AllControllers) {
    try {
      const client = new DigestFetch("controleacesso", "controleacesso@2026");

      const url = `http://${ip}/cgi-bin/AccessUser.cgi?action=removeMulti&UserIDList[0]=${UserID}`;

      const response = await client.fetch(url, { method: "GET" });

      console.log(`DELETE USER (${UserID}) @ ${ip}:`, await response.text());
    } catch (err) {
      console.log(
        `❌ ERRO AO DELETAR USER ${UserID} NA CONTROLADORA ${ip}:`,
        err.message
      );
    }
  }
}
