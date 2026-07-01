import DigestFetch from "digest-fetch";
import sharp from "sharp";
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

export default async function sendUser(
  UserID,
  UserName,
  Password,
  FaceBase64 = "",
  ControllersListFromFrontend // <-- ignoraremos isso
) {
  // 🔥 Agora buscamos TODAS as controladoras direto do banco
  const AllControllers = await getAllControllers();

  console.log("📡 Controladoras que receberão o usuário:", AllControllers);

  for (const ip of AllControllers) {
    try {
      const client = new DigestFetch("controleacesso", "controleacesso@2026");

      //
      // ENVIO DO USUÁRIO
      //
      const urlUser = `http://${ip}/cgi-bin/AccessUser.cgi?action=insertMulti`;

      const userPayload = {
        UserList: [
          {
            UserID,
            UserName,
            UserType: 0,
            Authority: 0,
            Password,
            Doors: [0],
            TimeSections: [255],
            ValidFrom: "2019-01-02 00:00:00",
            ValidTo: "2100-01-02 01:00:00",
          },
        ],
      };

      const resUser = await client.fetch(urlUser, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(userPayload),
      });

      console.log(`[${ip}] USER STATUS:`, await resUser.text());

      //
      // ENVIO DA FOTO (BASE64)
      //
      if (!FaceBase64) {
        console.log("⚠️ Nenhuma imagem enviada, pulando foto.");
        continue;
      }

      try {
        const cleanBase64 = FaceBase64.replace(/^data:image\/\w+;base64,/, "");
        const buffer = Buffer.from(cleanBase64, "base64");

        const resized = await sharp(buffer)
          .rotate()
          .resize(400, 800, { fit: "cover" })
          .jpeg({ quality: 65 })
          .toBuffer();

        const finalBase64 = resized.toString("base64");

        const urlFace = `http://${ip}/cgi-bin/AccessFace.cgi?action=insertMulti`;

        const facePayload = {
          FaceList: [
            {
              UserID,
              PhotoData: [finalBase64],
            },
          ],
        };

        const resFace = await client.fetch(urlFace, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(facePayload),
        });

        console.log(`[${ip}] IMAGE STATUS:`, await resFace.text());
      } catch (imgErr) {
        console.log(`⚠️ [${ip}] ERRO IMAGEM:`, imgErr.message);
      }
    } catch (err) {
      console.log(`❌ ERRO ao enviar para ${ip}:`, err.message);
    }
  }
}
