/* Serverless function for Vercel (and hosts with the same (req, res) shape): POST /api/ideas */
import { getIdeas, allow, configured } from "../lib/ideas.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") { res.status(405).json({ error: "Use POST." }); return; }
  if (!configured()) { res.status(503).json({ error: "Ideas from Claude are not set up on this server." }); return; }
  const who = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "anon";
  if (!allow(who)) { res.status(429).json({ error: "Ren needs a rest. Try again in a little while." }); return; }
  try {
    res.status(200).json(await getIdeas(req.body));
  } catch (e) {
    res.status(e.status === 422 ? 422 : 502).json({ error: "Ren could not find ideas just now." });
  }
}
