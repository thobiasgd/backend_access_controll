import express from "express";
import db from "../database/db.js";
import { Validate } from "../validations/Validate.js";

const router = express.Router();

// Captura o RAW BODY (necessário para multipart da controladora)
router.post("/", (req, res, next) => {
  let data = "";
  req.on("data", (chunk) => (data += chunk));
  req.on("end", () => {
    req.rawBody = data;
    next();
  });
});

// Processamento da notificação
router.post("/", async (req, res) => {
  console.log("=== [RAW BODY RECEBIDO] ===");
  console.log(req.rawBody);
  console.log("============================");

  // ---------------------------
  // Extração JSON
  // ---------------------------
  let jsonText = null;

  try {
    const start = req.rawBody.indexOf("{");
    const boundaryIndex = req.rawBody.indexOf("--myboundary", start);

    if (start !== -1 && boundaryIndex !== -1) {
      let extracted = req.rawBody.substring(start, boundaryIndex).trim();
      const lastBrace = extracted.lastIndexOf("}");
      if (lastBrace !== -1) extracted = extracted.substring(0, lastBrace + 1);
      jsonText = extracted;
    }
  } catch (err) {
    console.log("Erro ao extrair JSON:", err);
  }

  console.log("=== [JSON EXTRAÍDO] ===");
  console.log(jsonText);

  // ---------------------------
  // Parse JSON
  // ---------------------------
  let parsed = null;
  try {
    parsed = JSON.parse(jsonText);
    console.log("JSON EXTRAÍDO PARSEADO!");
  } catch (err) {
    console.log("Erro ao dar parse:", err.message);
  }

  console.log("=== [PARSED EVENT] ===");
  console.log(parsed);

  // ---------------------------
  // Normalização
  // ---------------------------
  const event = parsed?.Events?.[0];
  const dataObj = event?.Data;

  const userEvent = {};

  if (dataObj?.UserID) userEvent.user_id = dataObj.UserID;
  if (dataObj?.UserName) userEvent.user_name = dataObj.UserName;

  // IP real da controladora
  let rawIp = req.ip;
  if (rawIp.startsWith("::ffff:")) rawIp = rawIp.replace("::ffff:", "");
  userEvent.controller_ip = rawIp;

  console.log("=== [EVENTO NORMALIZADO] ===");
  console.log(userEvent);

  // ---------------------------
  // Validação
  // ---------------------------
  const validationResult = await Validate(userEvent);

  const authStatus = validationResult.authorized
    ? "AUTHORIZED"
    : validationResult.message === "DESCONHECIDO"
      ? "UNKNOWN"
      : "DENIED";

  // ---------------------------
  // FILTRAGEM DO EVENTO DUPLICADO TÉCNICO
  // ---------------------------
  const timestamp = new Date().toISOString(); // UTC ISO com Z

  // ---------------------------
  // FILTRAGEM DO EVENTO DUPLICADO TÉCNICO
  // ---------------------------
  if (authStatus === "AUTHORIZED" && !userEvent.user_name) {
    console.log("Evento técnico duplicado ignorado.");
  } else {
    db.run(
      `INSERT INTO logs (user_id, user_name, controller_ip, authorization, timestamp)
     VALUES (?, ?, ?, ?, ?)`,
      [
        userEvent.user_id || null,
        userEvent.user_name || null,
        userEvent.controller_ip,
        authStatus,
        timestamp,
      ],
      (err) => {
        if (err) console.error("Erro ao salvar log:", err.message);
      },
    );
  }

  // ---------------------------
  // Resposta à controladora
  // ---------------------------
  const responseObj = {
    message: validationResult.message || "",
    code: 200,
    auth: validationResult.authorized ? "true" : "false",
  };

  const resp = JSON.stringify(responseObj);

  res.setHeader("Content-Type", "application/json");
  res.setHeader("Content-Length", Buffer.byteLength(resp));

  console.log("[RESPOSTA ENVIADA À CONTROLADORA]");
  console.log(resp);

  return res.status(200).send(resp);
});

export default router;
