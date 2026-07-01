import DigestFetch from "digest-fetch";
import fs from "fs";
import sharp from "sharp";

export default async function sendUser(
  UserID,
  UserName,
  Password,
  FacePath = "",
  ControllersList
) {
  for (const ip of ControllersList) {
    try {
      const client = new DigestFetch("controleacesso", "controleacesso@2026");

      const urlUser = `http://${ip}/cgi-bin/AccessUser.cgi?action=insertMulti`;
      const userPayload = {
        UserList: [
          {
            UserID,
            UserName,
            UserType: 0,
            Authority: 1,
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

      console.log("CREDENTIAL STATUS:", await resUser.text());

      if (FacePath) {
        const urlFace = `http://${ip}/cgi-bin/AccessFace.cgi?action=insertMulti`;

        const processedBuffer = await sharp(FacePath)
          .rotate()
          .resize(400, 800, { fit: "cover" })
          .jpeg({ quality: 65 })
          .toBuffer();

        const imgBase64 = processedBuffer.toString("base64");
        const reconvertedBuffer = Buffer.from(imgBase64, "base64");

        fs.writeFileSync("converted_from_base64.jpg", reconvertedBuffer);

        const facePayload = {
          FaceList: [
            {
              UserID,
              PhotoData: [imgBase64],
            },
          ],
        };

        const resFace = await client.fetch(urlFace, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(facePayload),
        });

        console.log("IMAGE STATUS:", await resFace.text());
      }
    } catch (err) {
      console.log("ERROR:", err.message);
    }
  }
}

const controladorasIps = ["192.168.5.245"];

sendUser(
  "thob123",
  "Thobias Zorzetto",
  "654321",
  "API/thobias.jpg",
  controladorasIps
);
