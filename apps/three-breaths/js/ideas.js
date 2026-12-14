"use strict";
/* "Ask Ren for ideas": noticing prompts and example lines for the line being written.
   Sources, in order:
   1. Claude, through the viewer's own account, when the page runs as a claude.ai artifact.
   2. Claude, through this app's server endpoint (api/ideas), when it is deployed with an API key.
   3. Ren's notebook: hand-written prompts and lines, always available offline. */
const Ideas = (() => {
  const ENDPOINT = window.TB_IDEAS_ENDPOINT || "api/ideas";
  let sampleP = null, sampleOff = false, endpointOff = false;
  function sample() {
    if (!sampleP) sampleP = (window.claude && typeof window.claude.use === "function")
      ? window.claude.use("sample").catch(() => null) : Promise.resolve(null);
    return sampleP;
  }
  sample();

  function prompt(c) {
    return [
      `You help someone write a haiku for peace of mind. You speak as ${(GUIDES[c.guide] || GUIDES.ren).persona}.`,
      `Scene: ${c.place} (${c.setting}). Season: ${c.season}. Time: ${c.time}. Weather: ${c.weather}. Fog: ${c.fog}.`,
      c.subject ? `They are looking at: ${c.subject}.` : "",
      c.feeling ? `For the last line they chose the feeling: ${c.feeling}.` : "",
      c.lines.length ? `Lines written so far:\n${c.lines.join("\n")}` : "No lines yet.",
      `They are writing line ${c.lines.length + 1} of 3, about ${c.count} English syllables.`,
      `Give 3 noticing prompts: second person, concrete, sensory, calm, under 12 words each, that help them look closer at ${c.subject || "what they feel"}.`,
      `Give 3 example lines of exactly ${c.count} English syllables each: lowercase, plain words, present tense, no rhyme, no title, no ending punctuation, and each must follow on naturally from the lines so far.`,
      'Reply with only JSON in this shape: {"prompts": ["..."], "lines": ["..."]}',
    ].filter(Boolean).join("\n");
  }
  function clean(v) {
    if (!v || typeof v !== "object") return null;
    const arr = a => (Array.isArray(a) ? a : []).filter(x => typeof x === "string").map(x => x.trim().slice(0, 90)).filter(Boolean).slice(0, 3);
    const out = { prompts: arr(v.prompts), lines: arr(v.lines) };
    return out.prompts.length || out.lines.length ? out : null;
  }
  async function viaSample(c, signal) {
    if (sampleOff) return null;
    const s = await sample(); if (!s) return null;
    try { return clean(await s.json(prompt(c), { modelTier: "quick", signal })); }
    catch (e) { if (e && (e.code === "not_granted" || e.code === "unavailable")) sampleOff = true; return null; }
  }
  async function viaEndpoint(c, signal) {
    if (endpointOff || !/^https?:$/.test(location.protocol)) return null;
    try {
      const r = await fetch(ENDPOINT, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(c), signal });
      if (r.status === 404 || r.status === 405 || r.status === 503) { endpointOff = true; return null; }
      if (!r.ok) return null;
      return clean(await r.json());
    } catch { return null; }
  }
  function notebook(c) {
    const pool = c.ideas && c.ideas.length ? c.ideas : ["What do you notice first?", "What is moving, and what is still?", "What would you like to remember about this?"];
    const lines = (c.bank || []).filter(l => !c.shown.includes(l));
    const sh = a => a.map(v => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map(v => v[1]);
    return { prompts: sh(pool).slice(0, 3), lines: sh(lines).slice(0, 2) };
  }
  return {
    /** c: {guide, place, setting, season, time, weather, fog, subject, feeling, lines[], count, ideas[], bank[], shown[]} */
    async get(c, signal) {
      const ask = { guide: c.guide === "ronin" ? "ronin" : "ren", place: c.place, setting: c.setting, season: c.season, time: c.time, weather: c.weather, fog: c.fog,
                    subject: c.subject || "", feeling: c.feeling || "", lines: c.lines, count: c.count };
      const a = await viaSample(ask, signal); if (a) return { ...a, source: "claude" };
      const b = await viaEndpoint(ask, signal); if (b) return { ...b, source: "claude" };
      return { ...notebook(c), source: "notebook" };
    },
  };
})();
