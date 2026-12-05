import { validateInput, explain, rateLimited, HttpError } from "../lib/analyze.js";

/** Vercel serverless function: POST /api/analyze { text } */
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Use POST." });
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (rateLimited(ip)) return res.status(429).json({ error: "Too many requests. Please wait a minute." });
  try {
    let body = req.body;
    if (typeof body === "string") body = JSON.parse(body);
    const text = validateInput(body);
    return res.status(200).json(await explain(text));
  } catch (err) {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err instanceof SyntaxError) return res.status(400).json({ error: "Invalid JSON." });
    console.error(err);
    return res.status(500).json({ error: "Something went wrong." });
  }
}
