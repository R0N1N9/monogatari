/* Asks Claude for noticing prompts and example lines for the haiku line being written.
   Used by api/ideas.js (Vercel and similar hosts) and server.mjs (local or any Node host).
   Needs ANTHROPIC_API_KEY in the server environment; the key never reaches the browser. */
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();
const str = (v, max = 120) => (typeof v === "string" ? v.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, max) : "");
const SCHEMA = {
  type: "object",
  properties: {
    prompts: { type: "array", items: { type: "string" } },
    lines: { type: "array", items: { type: "string" } },
  },
  required: ["prompts", "lines"],
  additionalProperties: false,
};

const PERSONAS = {
  ren: "Ren, a gentle retired ronin who traded the sword for a brush",
  ronin: "a quiet wandering ronin dressed in black, with a red armband on his right upper arm and a flat, pointed black hat, who sits alone in the desert at night; spare, low, kind words",
};

export function buildPrompt(c) {
  return [
    `You help someone write a haiku for peace of mind. You speak as ${PERSONAS[c.guide] || PERSONAS.ren}.`,
    `Scene: ${c.place} (${c.setting}). Season: ${c.season}. Time: ${c.time}. Weather: ${c.weather}. Fog: ${c.fog}.`,
    c.subject ? `They are looking at: ${c.subject}.` : "",
    c.feeling ? `For the last line they chose the feeling: ${c.feeling}.` : "",
    c.lines.length ? `Lines written so far:\n${c.lines.join("\n")}` : "No lines yet.",
    `They are writing line ${c.lines.length + 1} of 3, about ${c.count} English syllables.`,
    `Give 3 noticing prompts: second person, concrete, sensory, calm, under 12 words each, that help them look closer at ${c.subject || "what they feel"}.`,
    `Give 3 example lines of exactly ${c.count} English syllables each: lowercase, plain words, present tense, no rhyme, no title, no ending punctuation, and each must follow on naturally from the lines so far.`,
  ].filter(Boolean).join("\n");
}

export function readRequest(body) {
  const b = body && typeof body === "object" ? body : {};
  return {
    guide: b.guide === "ronin" ? "ronin" : "ren",
    place: str(b.place, 40), setting: str(b.setting, 160), season: str(b.season, 30), time: str(b.time, 20),
    weather: str(b.weather, 30), fog: str(b.fog, 30), subject: str(b.subject, 60), feeling: str(b.feeling, 30),
    lines: (Array.isArray(b.lines) ? b.lines : []).slice(0, 2).map(l => str(l, 80)).filter(Boolean),
    count: b.count === 7 ? 7 : 5,
  };
}

export async function getIdeas(body) {
  const c = readRequest(body);
  const res = await client.beta.messages.create({
    model: "claude-opus-5-5",
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    messages: [{ role: "user", content: buildPrompt(c) }],
  });
  if (res.stop_reason === "refusal") throw Object.assign(new Error("declined"), { status: 422 });
  const text = res.content.find(b => b.type === "text")?.text ?? "";
  const v = JSON.parse(text);
  const clean = a => (Array.isArray(a) ? a : []).filter(x => typeof x === "string").map(x => x.trim().slice(0, 90)).filter(Boolean).slice(0, 3);
  return { prompts: clean(v.prompts), lines: clean(v.lines) };
}

/* A small per-visitor limit so a public deployment can't be used to run up the API bill. */
const hits = new Map();
export function allow(key, perHour = Number(process.env.IDEAS_PER_HOUR || 30)) {
  const now = Date.now(), list = (hits.get(key) || []).filter(t => now - t < 3600_000);
  if (list.length >= perHour) { hits.set(key, list); return false; }
  list.push(now); hits.set(key, list);
  if (hits.size > 5000) hits.clear();
  return true;
}
export const configured = () => Boolean(process.env.ANTHROPIC_API_KEY);
