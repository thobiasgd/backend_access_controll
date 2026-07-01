import express from "express";

const router = express.Router();

router.get("/", (req, res) => {
  res.setHeader("Content-Type", "text/plain");
  res.setHeader("Content-Length", "2");
  res.status(200).send("OK");
});

export default router;
