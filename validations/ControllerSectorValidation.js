import sqlite3 from "sqlite3";

const db = new sqlite3.Database("gemba_local.db");

export default async function ControllerSectorValidation(event) {
  console.log(">>> ControllerSectorValidation recebeu:");
  console.log(JSON.stringify(event, null, 2));

  const { user_id, controller_ip } = event;

  //
  // CHECK BÁSICO
  //
  if (!user_id) {
    return { ok: false, message: "Evento sem user_id." };
  }

  if (!controller_ip) {
    return {
      ok: false,
      message: "Não foi possível identificar a controladora.",
    };
  }

  //
  // 1 — Buscar controller pelo IP
  //
  const controller = await new Promise((resolve, reject) => {
    const sql = `
      SELECT id_controller
      FROM controllers
      WHERE ip_address = ?
    `;
    db.get(sql, [controller_ip], (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });

  console.log("Controller encontrado:", controller);

  if (!controller) {
    return {
      ok: false,
      message: "Controladora não encontrada no banco.",
    };
  }

  //
  // 2 — Setores da controladora
  //
  const controllerSectors = await new Promise((resolve, reject) => {
    const sql = `
      SELECT id_sector
      FROM controller_sectors
      WHERE id_controller = ?
    `;
    db.all(sql, [controller.id_controller], (err, rows) => {
      if (err) return reject(err);
      resolve(rows.map((r) => r.id_sector));
    });
  });

  console.log("Setores da controladora:", controllerSectors);

  //
  // 3 — Setores do usuário
  //
  const userSectors = await new Promise((resolve, reject) => {
    const sql = `
      SELECT sector_id
      FROM user_sectors
      WHERE user_id = ?
    `;
    db.all(sql, [user_id], (err, rows) => {
      if (err) return reject(err);
      resolve(rows.map((r) => r.sector_id));
    });
  });

  console.log("Setores do usuário:", userSectors);

  //
  // 4 — INTERSEÇÃO
  //
  const intersection = userSectors.filter((sec) =>
    controllerSectors.includes(sec)
  );

  console.log("Interseção:", intersection);

  //
  // 5 — Resultado final
  //
  if (intersection.length === 0) {
    return {
      ok: false,
      message: "Usuário não possui permissão para este setor.",
    };
  }

  return { ok: true };
}
