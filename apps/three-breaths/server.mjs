/* Serves the app and POST /api/ideas. Run: ANTHROPIC_API_KEY=... npm start  (or without a key: ideas come from Ren's notebook) */
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { getIdeas, allow, configured } from "./lib/ideas.mjs";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const PORT = Number(process.env.PORT || 8080);
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const PUBLIC = /^\/(index\.html|sw\.js|manifest\.webmanifest|css\/[\w.-]+|js\/[\w.-]+|icons\/[\w.-]+)?$/;

const send = (res, code, body, type = "application/json") => { res.writeHead(code, { "content-type": type }); res.end(typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body)); };

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/api/ideas") {
    if (req.method !== "POST") return send(res, 405, { error: "Use POST." });
    if (!configured()) return send(res, 503, { error: "Ideas from Claude are not set up on this server." });
    if (!allow(req.socket.remoteAddress || "anon")) return send(res, 429, { error: "Ren needs a rest." });
    let raw = ""; for await (const chunk of req) { raw += chunk; if (raw.length > 8000) return send(res, 413, { error: "Too long." }); }
    try { return send(res, 200, await getIdeas(JSON.parse(raw || "{}"))); }
    catch (e) { console.error("ideas:", e.message); return send(res, e.status === 422 ? 422 : 502, { error: "Ren could not find ideas just now." }); }
  }
  if (!PUBLIC.test(url.pathname)) return send(res, 404, "Not found", "text/plain");
  const file = normalize(join(ROOT, url.pathname === "/" ? "index.html" : url.pathname));
  try { send(res, 200, await readFile(file), TYPES[extname(file)] || "application/octet-stream"); }
  catch { send(res, 404, "Not found", "text/plain"); }
}).listen(PORT, () => console.log(`Three Breaths on http://localhost:${PORT}${configured() ? "" : "  (no ANTHROPIC_API_KEY: ideas come from Ren's notebook)"}`));
