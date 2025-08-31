// server/index.mjs
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

// ✅ Add this:
app.get("/", (_req, res) => {
  res.send("API is running. Try /api/ping");
});

app.get("/api/ping", (_req, res) => res.json({ ok: true, time: Date.now() }));

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => console.log(`API listening on http://localhost:${PORT}`));

console.log("[BOOT] loading", __filename);         // ← which file is running?
console.log("[BOOT] CWD    ", process.cwd());      // ← where was node started from?

app.get("/", (_req, res) => {
  console.log("[HIT] GET /");                      // ← see in terminal when browser calls it
  res.send("API is running. Try /api/ping");
});