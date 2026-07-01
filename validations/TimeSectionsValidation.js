import sqlite3 from "sqlite3";
import parseShiftTimeToMinutes from "../utils/parseShiftTime.js";
import checkTimeWindow from "../utils/checkTimeWindow.js";

const db = new sqlite3.Database("gemba_local.db");

// Tolerância de horário (minutos)
const TOLERANCE_MINUTES = 20;

export default async function TimeSectionsValidation(userEvent) {
  console.log(">>> TimeSectionsValidation recebeu:");
  console.log(JSON.stringify(userEvent, null, 2));

  const { user_id } = userEvent;

  //
  // 1 — Conferir se veio user_id
  //
  if (!user_id) {
    return {
      ok: false,
      code: "USER_ID_MISSING",
      message: "Evento não contém user_id.",
    };
  }

  //
  // 2 — Buscar usuário no banco
  //
  const user = await new Promise((resolve, reject) => {
    const sql = `
      SELECT user_id, time_section_id
      FROM users
      WHERE user_id = ?
    `;
    db.get(sql, [user_id], (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });

  if (!user) {
    return {
      ok: false,
      code: "USER_NOT_FOUND",
      message: "Usuário não encontrado no banco.",
    };
  }

  if (!user.time_section_id) {
    return {
      ok: false,
      code: "TIME_SECTION_MISSING",
      message: "Usuário não possui time_section configurado.",
    };
  }

  //
  // 3 — Buscar shift correspondente
  //
  const shift = await new Promise((resolve, reject) => {
    const sql = `
      SELECT hr_start_shift, hr_stop_shift
      FROM shift
      WHERE id_shift = ?
    `;
    db.get(sql, [user.time_section_id], (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });

  if (!shift) {
    return {
      ok: false,
      code: "SHIFT_NOT_FOUND",
      message: "Turno não encontrado no banco.",
    };
  }

  //
  // 4 — Converter horários para minutos
  //
  const startMin = parseShiftTimeToMinutes(shift.hr_start_shift);
  const stopMin = parseShiftTimeToMinutes(shift.hr_stop_shift);

  const now = new Date();
  const nowMin = now.getHours() * 60 + now.getMinutes();

  console.log("Horários calculados:");
  console.log("Start:", startMin, "Stop:", stopMin, "Now:", nowMin);

  //
  // 5 — Verificar a faixa de horário
  //
  const authorized = checkTimeWindow(
    nowMin,
    startMin,
    stopMin,
    TOLERANCE_MINUTES
  );

  if (!authorized) {
    return {
      ok: false,
      code: "OUT_OF_TIME_WINDOW",
      message: "Usuário fora do horário permitido.",
    };
  }

  //
  // 6 — Deu tudo certo
  //
  return { ok: true };
}
