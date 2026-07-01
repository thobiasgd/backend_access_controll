import sqlite3 from "sqlite3";

const db = new sqlite3.Database("gemba_local.db");

export default async function ExtraHoursValidation(userEvent) {
  const { user_id } = userEvent;

  console.log("=== [EXTRA HOURS] Iniciando validação ===");
  console.log("UserID recebido:", user_id);

  if (!user_id) {
    console.log("❌ Sem user_id, encerrando ExtraHoursValidation");
    return { ok: false, skip: false };
  }

  const now = new Date();

  const todayDate = now.toISOString().split("T")[0]; // yyyy-mm-dd
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const nowTime = now.toTimeString().slice(0, 5);

  console.log("Data atual:", todayDate, "Hora atual:", nowTime);

  // Query com log
  const sql = `
    SELECT *
    FROM extra_hours
    WHERE user_id = ?
      AND start_date <= ?
      AND end_date >= ?
  `;

  console.log("SQL executado:");
  console.log(sql);
  console.log("Parâmetros:", [user_id, todayDate, todayDate]);

  const extras = await new Promise((resolve, reject) => {
    db.all(sql, [user_id, todayDate, todayDate], (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });

  console.log("Registros encontrados:", extras);

  if (extras.length === 0) {
    console.log("❌ Nenhuma hora extra válida encontrada para hoje.");
    return { ok: false, skip: false };
  }

  console.log("-> Verificando faixa de horário extra...");

  for (const ext of extras) {
    console.log("Registro analisado:", ext);

    const [hsH, hsM] = ext.start_time.split(":").map(Number);
    const [heH, heM] = ext.end_time.split(":").map(Number);

    const startMin = hsH * 60 + hsM;
    const endMin = heH * 60 + heM;

    console.log(
      `Faixa: ${ext.start_time} (${startMin}) até ${ext.end_time} (${endMin})`
    );
    console.log("Agora:", nowMinutes);

    if (nowMinutes >= startMin && nowMinutes <= endMin) {
      console.log("✔️ HORÁRIO EXTRA ATIVO — ACESSO LIBERADO");
      return {
        ok: true,
        skip: true,
        message: "Dentro da janela de hora extra.",
      };
    }
  }

  console.log("❌ Dentro do período extra, mas fora do horário permitido.");
  return { ok: false, skip: false };
}
