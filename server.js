import express from "express";
import cors from "cors";

import users from "./routes/users.js";
import shiftRoutes from "./routes/shiftRoutes.js";
import positionRole from "./routes/position_role.js";
import controllers from "./routes/controllers.js";
import sectors from "./routes/sectors.js";
import logs from "./routes/logs.js";
import notification from "./routes/notification.js";
import keepalive from "./routes/keepalive.js";
import extraHours from "./routes/extra_hours.js";

const app = express();

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ extended: true, limit: "50mb" }));

// Rotas principais
app.use("/users", users);
app.use("/shift", shiftRoutes);
app.use("/position-role", positionRole);
app.use("/sectors", sectors);
app.use("/controllers", controllers);
app.use("/extra-hours", extraHours);
app.use("/logs", logs);

// Rotas especiais
app.use("/notification", notification); // recebe eventos da controladora
app.use("/keepalive", keepalive); // healthcheck

app.listen(3001, () => console.log("Server listen OK"));
