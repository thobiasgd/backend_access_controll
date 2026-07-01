import ControllerSectorValidation from "./ControllerSectorValidation.js";
import ExtraHoursValidation from "./ExtraHoursValidation.js";
import TimeSectionsValidation from "./TimeSectionsValidation.js";

export async function Validate(user) {
  console.log("=== [VALIDATE] Evento recebido ===");
  console.log(JSON.stringify(user, null, 2));

  // =====================================================
  // 1 — PRIMEIRO: validar setor (regra mais restritiva)
  // =====================================================
  console.log("--- Executando ControllerSectorValidation ---");
  const sectorResult = await ControllerSectorValidation(user);

  console.log("Resultado de ControllerSectorValidation:");
  console.log(sectorResult);

  if (!sectorResult.ok) {
    console.log("[VALIDATE] Falhou na validação de setor");
    return {
      authorized: false,
      ...sectorResult,
    };
  }

  // =====================================================
  // 2 — Depois: horas extras (se válida → já libera)
  // =====================================================
  console.log("--- Executando ExtraHoursValidation ---");
  const extraResult = await ExtraHoursValidation(user);

  console.log("Resultado de ExtraHoursValidation:");
  console.log(extraResult);

  if (extraResult.ok && extraResult.skip) {
    console.log("[VALIDATE] Liberação via hora extra");
    return {
      authorized: true,
      message: extraResult.message,
    };
  }

  // =====================================================
  // 3 — Por fim: validação de horário normal
  // =====================================================
  console.log("--- Executando TimeSectionsValidation ---");
  const timeResult = await TimeSectionsValidation(user);

  console.log("Resultado de TimeSectionsValidation:");
  console.log(timeResult);

  if (!timeResult.ok) {
    console.log("[VALIDATE] Falhou na validação de horário normal");
    return {
      authorized: false,
      ...timeResult,
    };
  }

  // =====================================================
  // 4 — Todas passaram
  // =====================================================
  console.log("[VALIDATE] Todas as validações passaram.");

  return {
    authorized: true,
    message: "Acesso liberado.",
  };
}
