// Local development server: serves public/ and the /api/analyze function, like Vercel does.
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import handler from "../api/analyze.js";

try { process.loadEnvFile(); } catch { /* .env is optional */ }

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".png": "image/png", ".json": "application/json" };
const PORT = Number(process.env.PORT) || 3000;

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/analyze") {
    let raw = "";
    for await (const chunk of req) { raw += chunk; if (raw.length > 20_000) break; }
    const vres = {
      status(code) { res.statusCode = code; return this; },
      setHeader: (k, v) => res.setHeader(k, v),
      json(obj) { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(obj)); },
    };
    let body = raw;
    try { body = JSON.parse(raw); } catch { /* handler reports invalid JSON */ }
    return handler({ method: req.method, headers: req.headers, body }, vres);
  }
  const file = path.normalize(path.join(root, url.pathname === "/" ? "index.html" : url.pathname));
  if (!file.startsWith(root)) { res.statusCode = 403; return res.end(); }
  try {
    const data = await readFile(file);
    res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream");
    res.end(data);
  } catch {
    res.statusCode = 404;
    res.end("Not found");
  }
}).listen(PORT, () => console.log(`Scam Shield running at http://localhost:${PORT}`));
