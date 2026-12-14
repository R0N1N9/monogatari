"use strict";
/* ---------- helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const h = (tag, attrs = {}, ...kids) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") el.className = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, "");
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
};
const pick = a => a[Math.floor(Math.random() * a.length)];
const shuffle = a => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} },
};

/* ---------- syllable guide (a heuristic for English) ---------- */
function syllables(text) {
  const words = text.toLowerCase().match(/[a-z']+/g) || [];
  const special = { the: 1, every: 2, fire: 1, fireflies: 2, firefly: 3, hour: 1, our: 1, quiet: 2, poem: 2, being: 2, people: 2, little: 2, gentle: 2, idea: 3, real: 1, area: 3, moonlight: 2, sometimes: 2 };
  let n = 0;
  for (let w of words) {
    w = w.replace(/'/g, "");
    if (special[w]) { n += special[w]; continue; }
    if (w.length <= 3) { n += 1; continue; }
    const s = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, "").replace(/^y/, "");
    const m = s.match(/[aeiouy]{1,2}/g);
    let c = m ? m.length : 1;
    if (/[^aeiouy]le$/.test(w)) c += 1;
    n += Math.max(1, c);
  }
  return n;
}

/* ---------- settings + state ---------- */
const prefersReduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const settings = Object.assign({ sound: true, music: 0.65, nature: 0.6, text: 1, gentle: prefersReduced, breath: true, guide: true, ren: true, mood: "scene", clock: true, remind: "08:00" },
  store.get("tb-settings", {}));
let scroll = store.get("tb-scroll", []);
/* Which place is in season by the player's calendar; a first visit opens there. */
const seasonId = () => IN_SEASON[new Date().getMonth()];
const firstPlace = () => { const i = PLACES.findIndex(p => p.id === seasonId()); return i < 0 ? 0 : i; };
const S = { place: Math.min(PLACES.length - 1, store.get("tb-place", firstPlace())), lines: [], used: [], feeling: null, author: "you", phase: "title" };
const place = () => PLACES[S.place];
const guide = (p = place()) => GUIDES[p.guide] || GUIDES.ren;
const weathers = (p = place()) => p.weathers || DEFAULT_WEATHERS;
let sceneCfg = loadScene();

/* The time of day follows the player's clock, unless they picked one for this place (Moon Dunes keeps its night). */
function clockTime(d = new Date()) { const hr = d.getHours(); return hr >= 5 && hr < 8 ? "dawn" : hr >= 8 && hr < 17 ? "day" : hr >= 17 && hr < 20 ? "dusk" : "night"; }
function loadScene() {
  const saved = store.get("tb-scene-" + place().id, {}), c = Object.assign({}, place().defaults, saved);
  if (settings.clock && saved.time == null && !place().keepsTime) c.time = clockTime();
  if (!weathers().includes(c.weather)) c.weather = place().defaults.weather;
  return c;
}
function accent() { return sceneCfg.time === "night" ? "#b9cdf0" : place().accent; }
function conditions() {
  const bits = [place().season, TIME_LABELS[sceneCfg.time].toLowerCase()];
  if (sceneCfg.weather !== "clear") bits.push(WEATHER_LABELS[sceneCfg.weather].toLowerCase());
  if (sceneCfg.fog) bits.push(FOG_LABELS[sceneCfg.fog].toLowerCase());
  return bits.join(" · ");
}
function applyScene() {
  Scene.set(S.place, sceneCfg, accent());
  Music.setScene({ place: place().id, ...sceneCfg });
  document.documentElement.style.setProperty("--accent", accent());
  // The "with …" under the title names whoever sits beside you, and goes when the guide is hidden.
  const hb = $("#btn-hello"); hb.hidden = !settings.ren; hb.textContent = `Say hello to ${guide().call} (H)`;
  const sub = $(".brand small"); sub.textContent = settings.ren ? "with " + guide().call : ""; sub.hidden = !settings.ren;
  $("#scene").setAttribute("aria-label", `${place().name}, ${conditions()}: ${place().setting}.${settings.ren ? ` ${guide().who} sits beside you.` : ""}`);
}
function saveSettings() { store.set("tb-settings", settings); applySettings(); }
function applySettings() {
  document.documentElement.style.setProperty("--scale", settings.text);
  document.body.classList.toggle("gentle", settings.gentle);
  const b = $("#btn-sound"); b.textContent = settings.sound ? "Sound on" : "Sound off"; b.setAttribute("aria-pressed", String(settings.sound));
  Music.update();
}

/* All the things you can look at here, given the time, weather and fog. */
function subjects() {
  const p = place(), list = [], c = sceneCfg;
  for (const [id, s] of Object.entries(p.subjects)) list.push({ id, ...s, ideas: SUBJECT_IDEAS[id] });
  list.push({ id: "peaks", label: p.peaksLabel, cam: [780, 470, 1.3], ...PEAKS });
  const sky = { ...SKY[c.time] }; if (c.time === "night" && p.id !== "pine") sky.five = p.nightFive || SKY_NIGHT_WARM;
  list.push({ id: "sky", ...sky, cam: Scene.celCam() });
  if (c.weather !== "clear") list.push({ id: "weather", ...WEATHER[c.weather] });
  if (c.fog) list.push({ id: "fog", ...FOG });
  if (Scene.hasFireflies()) list.push({ id: "fireflies", ...FIREFLIES });
  return list;
}

/* ---------- UI ---------- */
const panel = $("#panel"), middle = $("#middle");
function say(text, ...rest) {
  panel.replaceChildren(
    h("div", { class: "speaker fade-in" }, h("div", { class: "mon", "aria-hidden": "true" }, guide().mon),
      h("div", { class: "speech" }, h("div", { class: "who" }, guide().who), h("div", { class: "say" }, text))),
    ...rest);
}
function focusFirst(sel = "#panel .choice") { const el = $(sel); if (el) el.focus({ preventScroll: true }); }
function poemView(done = false, reveal = false) {
  const p = h("div", { class: "poem" + (done ? " done" : "") + (reveal ? " reveal" : "") });
  let k = 0;
  // The finished poem is brushed in a character at a time; with gentle motion, each line simply fades in.
  S.lines.forEach((l, i) => p.append(reveal && !settings.gentle
    ? h("span", { class: "ln in", "aria-label": l }, [...l].map(ch => h("span", { class: "ch", "aria-hidden": "true", style: `--d:${(0.15 + i * 0.35 + k++ * 0.045).toFixed(2)}s` }, ch)))
    : h("span", { class: "ln in" + (reveal ? " soft" : ""), style: reveal ? `--d:${0.2 + i * 0.6}s` : null }, l)));
  if (reveal) p.append(h("span", { class: "brush", "aria-hidden": "true", style: `--d:${(0.3 + k * 0.045 + 0.6).toFixed(2)}s` }));
  if (done) p.append(h("span", { class: "poem-meta" }, poemMeta()));
  middle.className = "poem-wrap"; middle.replaceChildren(p);
  return p;
}
const poemMeta = (pl = place(), feeling = S.feeling, author = S.author) =>
  [pl.name, feeling && FEELINGS[feeling] && FEELINGS[feeling].label, author === "ren" ? "from " + guide(pl).call : null].filter(Boolean).join(" · ");
function addLine(text) {
  S.lines.push(text);
  const ln = poemView().lastChild; ln.classList.remove("in");
  requestAnimationFrame(() => requestAnimationFrame(() => ln.classList.add("in")));
  Music.chime();
}
let hintTimer;
function lookHint() {
  if (store.get("tb-looked", false)) return;
  const el = h("div", { class: "hint fade-in", role: "status" }, REN.look);
  $("#hint-root").replaceChildren(el);
  clearTimeout(hintTimer); hintTimer = setTimeout(() => el.remove(), 9000);
}
Scene.onLook = () => { if (!store.get("tb-looked", false)) { store.set("tb-looked", true); $("#hint-root").replaceChildren(); } };

function showTitle() {
  if (before) { S.place = before.place; before = null; sceneCfg = loadScene(); applyScene(); } // coming back from "See it there"
  S.phase = "title"; S.lines = []; S.used = []; S.feeling = null; Scene.camHome();
  middle.className = "title";
  middle.replaceChildren(h("div", { class: "kanji", "aria-hidden": "true" }, "俳 句"), h("h1", {}, "Three Breaths"),
    h("p", {}, "Sit somewhere beautiful. Look at three things. Leave with three lines."));
  panel.replaceChildren(
    h("div", { class: "place-pick fade-in" },
      h("button", { class: "arrow", id: "prev-place", "aria-label": "Previous place", onclick: () => changePlace(-1) }, "‹"),
      h("div", { class: "name", "aria-live": "polite" }, h("strong", {}, place().name), h("span", {}, conditions()),
        place().id === seasonId() ? h("em", { class: "in-season" }, "In season now") : null),
      h("button", { class: "arrow", id: "next-place", "aria-label": "Next place", onclick: () => changePlace(1) }, "›")),
    h("div", { class: "row center" },
      h("button", { class: "primary", id: "btn-sit", onclick: sit }, "Sit here"),
      h("button", { class: "link", onclick: openSceneSheet }, "Change the weather"),
      h("button", { class: "link", onclick: renGift }, `Ask ${guide().call} for a haiku`)));
}
function changePlace(d) {
  S.place = (S.place + d + PLACES.length) % PLACES.length; store.set("tb-place", S.place);
  sceneCfg = loadScene(); applyScene(); showTitle(); $(d > 0 ? "#next-place" : "#prev-place").focus();
}

function sit() {
  S.phase = "sit"; S.lines = []; S.used = []; S.feeling = null; S.author = "you"; Music.setFeeling(null);
  middle.className = "poem-wrap"; middle.replaceChildren();
  Music.start();
  const story = storyToday(), greet = story ? story.line : pick(place().greet), tag = story ? h("p", { class: "count story-tag" }, story.label) : null;
  if (!settings.breath) { say(greet, tag, h("div", { class: "row" }, h("button", { class: "primary", onclick: stepOne }, "Begin"))); focusFirst("#panel .primary"); lookHint(); return; }
  say(greet + " " + REN.breathe, tag,
    h("div", { class: "breath" }, h("div", { class: "ring", id: "ring" }), h("div", { class: "breath-word", id: "bw", "aria-live": "polite" }, "Breathe in")),
    h("div", { class: "row center" }, h("button", { class: "link", id: "skip", onclick: () => { clearTimeout(S.bt); stepOne(); } }, "Skip the breath")));
  let n = 0; const ring = $("#ring"), bw = $("#bw");
  const cycle = () => {
    if (S.phase !== "sit") return;
    if (n >= 4) return stepOne();
    const inhale = n % 2 === 0; ring.classList.toggle("full", inhale); bw.textContent = inhale ? "Breathe in" : "Breathe out";
    Music.breath(inhale); n++; S.bt = setTimeout(cycle, 4000);
  };
  S.bt = setTimeout(cycle, 300);
  lookHint();
}

/* One line of the guide's story on each new day you sit with him. */
const today = () => new Date().toLocaleDateString("en-CA");
function storyToday() {
  if (!settings.ren) return null;
  const id = place().guide, lines = STORIES[id], st = store.get("tb-story", {}), mine = st[id] || { n: 0, day: "" };
  if (!lines || mine.day === today() || mine.n >= lines.length) return null;
  st[id] = { n: mine.n + 1, day: today() }; store.set("tb-story", st);
  return { line: lines[mine.n], label: `${guide().who}'s story, ${mine.n + 1} of ${lines.length}. Reread it in your scroll.` };
}

function subjectChoices(onPick, prompt) {
  const all = subjects(), avail = shuffle(all.filter(s => !S.used.includes(s.id))).slice(0, 3);
  say(prompt,
    h("div", { class: "choices" }, avail.map(s => h("button", {
      class: "choice", onclick: () => onPick(s),
      onmouseenter: () => Scene.camTo(...s.cam), onfocus: () => Scene.camTo(...s.cam),
    }, s.label))),
    h("div", { class: "row" },
      h("button", { class: "link", onclick: () => onPick(pick(avail)) }, `Let ${guide().call} choose`),
      all.length - S.used.length > 3 ? h("button", { class: "link", onclick: () => subjectChoices(onPick, prompt) }, "Look somewhere else") : null));
  focusFirst();
}
/* Offer three lines from the pool; "Other lines" rotates; "Ideas" and "own words" open the writing view. */
/* Hand-written lines come first; after those, "Other lines" asks Ren's generator for fresh ones. */
function verseChoices({ pool, count, prompt, back, backLabel, subject, then, gen }) {
  let offset = 0; const order = shuffle(pool), shown = new Set();
  const more = n => gen ? gen(n, [...order]) : [];
  const render = () => {
    if (offset + 3 > order.length) order.push(...more(offset + 3 - order.length));
    const vis = [0, 1, 2].map(i => order[(offset + i) % order.length]); vis.forEach(v => shown.add(v));
    const write = withIdeas => ownWords({ count, back: render, subject, bank: [...order, ...more(4)], shown: [...shown], then, withIdeas });
    say(prompt,
      h("div", { class: "choices" }, vis.map(v => h("button", { class: "choice verse", onclick: () => then(v) }, v))),
      h("div", { class: "row" },
        order.length > 3 || gen ? h("button", { class: "link", onclick: () => { offset += 3; render(); } }, "Other lines") : null,
        h("button", { class: "link", onclick: () => write(false) }, "In my own words"),
        h("button", { class: "link", onclick: () => write(true) }, `Ask ${guide().call} for ideas`),
        h("button", { class: "link", onclick: back }, backLabel)));
    focusFirst();
  };
  render();
}
function ownWords({ count, back, subject, bank, shown, then, withIdeas }) {
  const input = h("input", { id: "own-line", type: "text", maxlength: "70", autocomplete: "off", "aria-describedby": "own-count",
    placeholder: count === 7 ? "a line of about seven syllables" : "a line of about five syllables" });
  const cnt = h("div", { class: "count", id: "own-count", "aria-live": "polite" });
  const use = h("button", { class: "primary", disabled: true, onclick: () => { const v = input.value.trim(); if (v) then(v); } }, "Use this line");
  const upd = () => {
    const v = input.value.trim(), n = syllables(v); use.disabled = !v;
    cnt.replaceChildren(settings.guide && v ? h("span", {}, h("b", {}, String(n)), ` of ${count} syllables`, n === count ? ". That's it." : n > count ? ". A little long, which is fine." : "") : "");
  };
  input.addEventListener("input", upd);
  input.addEventListener("keydown", e => { if (e.key === "Enter" && input.value.trim()) use.click(); });
  const box = h("div", { class: "ideas", "aria-live": "polite" });
  let ctl = null;
  const askBtn = h("button", { class: "link", onclick: () => ask() }, `Ask ${guide().call} for ideas`);
  async function ask() {
    if (ctl) ctl.abort(); ctl = new AbortController(); const my = ctl;
    askBtn.disabled = true; box.replaceChildren(h("p", { class: "count thinking" }, REN.thinking));
    const feeling = S.feeling ? FEELINGS[S.feeling] : null;
    const res = await Ideas.get({
      guide: place().guide, place: place().name, setting: place().setting, season: place().season, time: sceneCfg.time,
      weather: WEATHER_LABELS[sceneCfg.weather], fog: FOG_LABELS[sceneCfg.fog], subject: subject ? subject.label : "",
      feeling: feeling ? feeling.label : "", lines: S.lines.slice(), count,
      ideas: subject ? subject.ideas : feeling ? feeling.ideas : [], bank, shown,
    }, my.signal);
    if (my !== ctl) return;
    askBtn.disabled = false; askBtn.textContent = "More ideas";
    box.replaceChildren(
      res.prompts.length ? h("ul", { class: "prompts" }, res.prompts.map(p => h("li", {}, p))) : null,
      res.lines.length ? h("div", { class: "seed-lines" }, h("span", { class: "count" }, "Start from a line, then make it yours:"),
        h("div", { class: "row" }, res.lines.map(l => h("button", { class: "seed", onclick: () => { input.value = l; upd(); input.focus(); } }, l)))) : null,
      h("p", { class: "source" }, res.source === "claude" ? "Ideas written by Claude for this moment." : `From ${guide().call}'s notebook.`));
  }
  say(REN.own, h("div", { class: "own" }, input), cnt, box,
    h("div", { class: "row" }, use, askBtn, h("button", { class: "link", onclick: () => { if (ctl) ctl.abort(); back(); } }, `Back to ${guide().call}'s lines`)));
  upd(); input.focus();
  if (withIdeas) ask();
}

function stepOne() {
  S.phase = "l1";
  subjectChoices(sub => {
    S.used.push(sub.id); Scene.camTo(...sub.cam); Music.chime();
    verseChoices({ pool: sub.five, count: 5, prompt: pick(REN.five), subject: sub, backLabel: "Look elsewhere",
      gen: (n, avoid) => Gen.lines(sub.id, 5, n, sceneCfg, avoid),
      back: () => { S.used.pop(); stepOne(); }, then: v => { addLine(v); stepTwo(); } });
  }, pick(REN.first));
}
function stepTwo() {
  S.phase = "l2";
  subjectChoices(sub => {
    S.used.push(sub.id); Scene.camTo(...sub.cam); Music.chime();
    verseChoices({ pool: sub.seven, count: 7, prompt: pick(REN.seven), subject: sub, backLabel: "Look elsewhere",
      gen: (n, avoid) => Gen.lines(sub.id, 7, n, sceneCfg, avoid),
      back: () => { S.used.pop(); stepTwo(); }, then: v => { addLine(v); stepThree(); } });
  }, pick(REN.second));
}
function stepThree() {
  S.phase = "l3"; S.feeling = null; Scene.camTo(800, 520, 1.08);
  const fs = shuffle(Object.keys(FEELINGS)).slice(0, 3);
  say(pick(REN.third),
    h("div", { class: "choices" }, fs.map(f => h("button", { class: "choice", onclick: () => pickFeeling(f) }, FEELINGS[f].label))),
    h("div", { class: "row" }, h("button", { class: "link", onclick: stepThree }, "Other feelings"), h("button", { class: "link", onclick: () => pickFeeling(pick(fs)) }, `Let ${guide().call} choose`)));
  focusFirst();
}
function pickFeeling(f) {
  S.feeling = f; Music.chime(); Music.setFeeling(f);
  verseChoices({ pool: FEELINGS[f].lines, count: 5, prompt: pick(REN.close5), backLabel: "Choose a different feeling",
    gen: (n, avoid) => Gen.feelingLines(f, n, avoid),
    back: stepThree, then: v => { addLine(v); finish(); } });
}

function finish() {
  S.phase = "done"; Scene.camHome();
  const entry = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), lines: S.lines.slice(), place: place().id,
    time: sceneCfg.time, weather: sceneCfg.weather, fog: sceneCfg.fog, feeling: S.feeling, author: S.author, at: Date.now() };
  scroll.unshift(entry); store.set("tb-scroll", scroll);
  setTimeout(() => { if (S.phase === "done") { poemView(true, true); Music.finale(); } }, 700);
  say(S.author === "ren" ? REN.renGift : pick(REN.done),
    h("div", { class: "row" },
      h("button", { class: "primary", onclick: sit }, "Write another here"),
      h("button", { class: "link", id: "btn-keepsake", onclick: () => keepsake(entry) }, "Keep it as a picture"),
      h("button", { class: "link", onclick: () => speak(entry.lines) }, "Hear it"),
      h("button", { class: "link", onclick: e => copy(entry, e.currentTarget) }, "Copy"),
      h("button", { class: "link", onclick: showTitle }, "Choose another place"),
      h("button", { class: "link", onclick: openScroll }, "Open your scroll")),
    h("p", { class: "count", style: "margin:0" }, "Saved to your scroll."));
  focusFirst("#panel .primary");
}
/* A whole haiku for this scene, mixing hand-written lines with freshly generated ones, so it is rarely the same twice. */
function makePoem(avoid = []) {
  const subs = shuffle(subjects()), f = pick(Object.keys(FEELINGS));
  const or = (made, bank) => {
    const m = made.filter(l => !avoid.includes(l)), pool = bank.filter(l => !avoid.includes(l));
    return m.length && Math.random() < 0.6 ? m[0] : pick(pool.length ? pool : bank);
  };
  return { lines: [or(Gen.lines(subs[0].id, 5, 2, sceneCfg), subs[0].five), or(Gen.lines(subs[1].id, 7, 2, sceneCfg), subs[1].seven),
    or(Gen.feelingLines(f, 2), FEELINGS[f].lines)], feeling: f };
}
function renGift() {
  Music.start();
  const m = makePoem(); S.lines = m.lines; S.feeling = m.feeling; S.author = "ren"; finish();
}

/* A minute for a haiku: a daily reminder, added to the player's own calendar (a .ics file with a
   repeating event and an alert). It needs no server and works with any calendar app. */
function reminderFile(time) {
  const [hh, mm] = time.split(":").map(Number), d = new Date(), p2 = n => String(n).padStart(2, "0");
  const day = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}`, now = d.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
  const url = location.origin + location.pathname;
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Three Breaths//EN", "BEGIN:VEVENT",
    `UID:${Date.now()}-${Math.random().toString(36).slice(2)}@threebreaths`, `DTSTAMP:${now}`,
    `DTSTART:${day}T${p2(hh)}${p2(mm)}00`, "DURATION:PT1M", "RRULE:FREQ=DAILY",
    "SUMMARY:A minute for a haiku", `DESCRIPTION:Sit somewhere beautiful. Look at three things. Leave with three lines.\\n${url}`, `URL:${url}`,
    "BEGIN:VALARM", "ACTION:DISPLAY", "TRIGGER:PT0M", "DESCRIPTION:A minute for a haiku", "END:VALARM",
    "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
}
function addReminder(status) {
  const b = new Blob([reminderFile(settings.remind)], { type: "text/calendar" }), u = URL.createObjectURL(b), a = h("a", { href: u, download: "three-breaths-reminder.ics" });
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  status.textContent = "Open the file to add it to your calendar. It repeats every day.";
}

/* Keepsakes: the poem over its own painted scene, as a picture to save or share. */
const fileName = e => "three-breaths-" + new Date(e.at).toLocaleDateString("en-CA") + ".png";
async function keepsake(entry, { revisit = false } = {}) {
  const pl = PLACES.find(p => p.id === entry.place) || place();
  const btn = document.activeElement; if (btn && btn.tagName === "BUTTON") btn.textContent = "Painting…";
  await Scene.settle();
  const card = await Keepsake.render({ lines: entry.lines, meta: [pl.name, fmt(entry.at)].join(" · "), mon: entry.author === "ren" ? guide(pl).mon : "俳句" });
  if (btn && btn.tagName === "BUTTON") btn.textContent = "Keep it as a picture";
  const img = h("img", { class: "keepsake-img", src: card.toDataURL("image/png"), alt: `Keepsake: ${entry.lines.join(" / ")}, over ${pl.name}.` });
  const status = h("p", { class: "count", role: "status", style: "margin:6px 0 0" });
  openDrawer("Your keepsake", {}, img,
    h("div", { class: "row", style: "margin-top:12px" },
      h("button", { class: "primary", id: "btn-save-keepsake", onclick: async () => { await Keepsake.save(card, fileName(entry)); status.textContent = "Saved to your downloads."; } }, "Save image"),
      Keepsake.canShareFiles() ? h("button", { class: "ghost", onclick: () => Keepsake.share(card, fileName(entry), entry.lines.join("\n")).catch(() => {}) }, "Share") : null),
    status);
}

/* See it there: go back to where a poem was written, as it was, and read it in its scene. */
let before = null;
function revisit(e) {
  const i = PLACES.findIndex(p => p.id === e.place); if (i < 0) return;
  closeDrawer();
  before = before || { place: S.place };
  S.place = i; S.phase = "revisit"; S.lines = e.lines.slice(); S.feeling = e.feeling; S.author = e.author;
  sceneCfg = Object.assign({}, place().defaults, { time: e.time || place().defaults.time, weather: weathers().includes(e.weather) ? e.weather : place().defaults.weather, fog: e.fog ?? place().defaults.fog });
  Scene.camHome(); applyScene(); Music.start(); Music.setFeeling(e.feeling);
  setTimeout(() => { if (S.phase === "revisit") { poemView(true, true); Music.finale(); } }, 600);
  say(`${place().name}, ${fmt(e.at)}. ${TIME_LABELS[sceneCfg.time]}, as it was.`,
    h("div", { class: "row" },
      h("button", { class: "primary", id: "btn-back", onclick: leaveRevisit }, "Back"),
      h("button", { class: "link", onclick: () => keepsake(e) }, "Keep it as a picture"),
      h("button", { class: "link", onclick: () => speak(e.lines) }, "Hear it")));
  focusFirst("#panel .primary");
}
function leaveRevisit() { Music.setFeeling(null); showTitle(); }
function speak(lines) {
  try { speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(lines.join(". ")); u.rate = 0.78; u.pitch = 0.9; speechSynthesis.speak(u); } catch {}
}
function copy(entry, btn) {
  const ok = () => { btn.textContent = "Copied"; setTimeout(() => (btn.textContent = "Copy"), 1600); };
  const fail = () => { btn.textContent = "Select the poem to copy"; };
  try { navigator.clipboard.writeText(entry.lines.join("\n")).then(ok, fail); } catch { fail(); }
}

/* ---------- drawers ---------- */
let lastFocus = null;
function openDrawer(title, { sheet = false } = {}, ...body) {
  lastFocus = document.activeElement;
  const close = h("button", { class: "ghost", onclick: closeDrawer }, "Done");
  const d = h("div", { class: "drawer-back" + (sheet ? " sheet" : ""), onclick: e => { if (e.target === e.currentTarget) closeDrawer(); } },
    h("div", { class: "drawer fade-in", role: "dialog", "aria-modal": "true", "aria-label": title }, h("header", {}, h("h2", {}, title), close), ...body));
  $("#drawer-root").replaceChildren(d); close.focus();
}
function closeDrawer() { $("#drawer-root").replaceChildren(); if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true }); }
addEventListener("keydown", e => { if (e.key === "Escape" && $("#drawer-root").firstChild) closeDrawer(); });

function seg(id, opts, get, set) {
  return h("div", { class: "seg", role: "group", id }, opts.map(([v, l]) => h("button", {
    "aria-pressed": String(get() === v),
    onclick: e => { set(v); e.currentTarget.parentNode.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b === e.currentTarget))); },
  }, l)));
}
const row = (lab, small, ctl, forId) => h("div", { class: "setting" }, h("div", {}, h(forId ? "label" : "span", forId ? { for: forId, class: "lab" } : { class: "lab" }, lab), small ? h("small", {}, small) : null), ctl);

const MOODS = [["scene", "The scene"], ["calm", "Calm"], ["wistful", "Wistful"], ["hopeful", "Hopeful"], ["mysterious", "Mysterious"]];
const guideRow = id => row("Ren and The Rōnin", "Sitting beside you in the scene. Tap one to say hello.",
  seg(id, [[true, "Shown"], [false, "Hidden"]], () => settings.ren, v => { settings.ren = v; saveSettings(); applyScene(); }));

/* Tapping the guide: he stirs (drawn in the scene), a soft note sounds, and he says a word. */
let tapTimer, lastTap = "";
Scene.onGuideTap = () => {
  Music.start(); Music.poke(place().guide);
  const lines = guide().taps.filter(l => l !== lastTap); lastTap = pick(lines);
  const el = h("div", { class: "hint fade-in", role: "status" }, h("b", {}, guide().who + ": "), lastTap);
  $("#hint-root").replaceChildren(el);
  clearTimeout(tapTimer); tapTimer = setTimeout(() => el.remove(), 3800);
};

function openSceneSheet() {
  const setScene = (k, v) => {
    sceneCfg[k] = v; if (S.phase !== "revisit") store.set("tb-scene-" + place().id, Object.assign(store.get("tb-scene-" + place().id, {}), { [k]: v }));
    Scene.flash(); applyScene();
    if (S.phase === "title") { const n = $("#panel .name span"); if (n) n.textContent = conditions(); }
  };
  openDrawer(`${place().name}`, { sheet: true },
    row("Time of day", null, seg("set-time", Object.entries(TIME_LABELS), () => sceneCfg.time, v => setScene("time", v))),
    row("Weather", null, seg("set-weather", weathers().map(w => [w, WEATHER_LABELS[w]]), () => sceneCfg.weather, v => setScene("weather", v))),
    row("Fog", null, seg("set-fog", FOG_LABELS.map((l, i) => [i, l.replace(" fog", "")]), () => sceneCfg.fog, v => setScene("fog", v))),
    guideRow("set-ren"),
    h("div", { class: "row", style: "margin-top:12px" }, h("button", { class: "link", onclick: () => {
      sceneCfg = Object.assign({}, place().defaults); store.set("tb-scene-" + place().id, {}); Scene.flash(); applyScene(); closeDrawer(); if (S.phase === "title") showTitle();
    } }, "Back to this place's own weather")),
    h("p", { class: "count", style: "margin:4px 0 0" }, "What you can write about changes with the scene: fog, rain, the moon, fireflies on clear summer nights."));
}

const fmt = ts => new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
function openScroll() {
  const list = h("div", { class: "entries" });
  const render = () => {
    if (!scroll.length) {
      list.replaceChildren(h("div", { class: "empty" }, "Your scroll is empty. Every haiku you finish lands here, newest first. Ren left one to show you:",
        h("span", { class: "verse" }, "silver grass bows low\nthe whole field leans into wind\nand I breathe slowly"), "Sit somewhere to write your first."));
      return;
    }
    list.replaceChildren(...scroll.map(e => {
      const pl = PLACES.find(p => p.id === e.place), actions = h("div", { class: "row" });
      const fill = () => actions.replaceChildren(
        pl ? h("button", { class: "link", onclick: () => revisit(e) }, "See it there") : null,
        pl ? h("button", { class: "link", onclick: () => revisitKeepsake(e) }, "Picture") : null,
        h("button", { class: "link", onclick: () => speak(e.lines) }, "Hear it"),
        h("button", { class: "link", onclick: ev => copy(e, ev.currentTarget) }, "Copy"),
        h("button", { class: "link", onclick: () => actions.replaceChildren(h("span", { class: "meta" }, "Remove this haiku?"),
          h("button", { class: "link", onclick: () => { scroll = scroll.filter(x => x.id !== e.id); store.set("tb-scroll", scroll); render(); } }, "Remove"),
          h("button", { class: "link", onclick: fill }, "Keep")) }, "Remove"));
      fill();
      return h("article", { class: "entry" }, h("div", { class: "verse" }, e.lines.join("\n")),
        h("div", { class: "meta" }, [pl ? pl.name : e.place, e.time && TIME_LABELS[e.time], fmt(e.at), e.feeling && FEELINGS[e.feeling] ? FEELINGS[e.feeling].label : null, e.author === "ren" ? "from " + guide(pl || place()).call : null].filter(Boolean).join(" · ")), actions);
    }));
  };
  render();
  const st = store.get("tb-story", {}), told = Object.keys(STORIES).filter(id => st[id] && st[id].n);
  const stories = told.length ? h("details", { class: "stories" }, h("summary", {}, "Stories told so far"),
    ...told.map(id => h("div", { class: "story" }, h("h3", {}, `${GUIDES[id].who}, ${st[id].n} of ${STORIES[id].length}`),
      ...STORIES[id].slice(0, st[id].n).map(l => h("p", {}, l))))) : null;
  openDrawer(`Your scroll${scroll.length ? ` (${scroll.length})` : ""}`, {}, stories, list);
}
// A picture from the scroll: paint the poem's own scene first, then go back.
async function revisitKeepsake(e) { revisit(e); await new Promise(r => setTimeout(r, 400)); await keepsake(e); }
function range(id, key) {
  return h("input", { type: "range", id, min: "0", max: "1", step: "0.05", value: String(settings[key]), oninput: e => { settings[key] = +e.target.value; saveSettings(); } });
}
function openSettings() {
  const canFull = document.fullscreenEnabled && window.top === window;
  openDrawer("Settings", {},
    row("Sound", null, seg("set-sound", [[true, "On"], [false, "Off"]], () => settings.sound, v => { settings.sound = v; if (v) Music.start(); saveSettings(); })),
    row("Music", "Koto, bamboo flute, singing bowl, chimes, a far bell", range("set-music", "music"), "set-music"),
    row("Nature", "Wind, rain, birds, night insects, an owl, a wind chime", range("set-nature", "nature"), "set-nature"),
    row("Music mood", "The scene follows the time, weather and the feeling you choose", seg("set-mood", MOODS, () => settings.mood, v => { settings.mood = v; saveSettings(); })),
    guideRow("set-ren-settings"),
    row("Time of day", "Follows your clock, until you choose one in Scene", seg("set-clock", [[true, "My clock"], [false, "Each place's own"]], () => settings.clock, v => {
      settings.clock = v; saveSettings(); sceneCfg = loadScene(); applyScene(); })),
    (() => { const st = h("small", { role: "status" });
      return h("div", { class: "setting" }, h("div", {}, h("label", { for: "set-remind", class: "lab" }, "A minute for a haiku"),
        h("small", {}, "A daily reminder in your own calendar"), st),
        h("div", { class: "row", style: "gap:8px;flex-wrap:nowrap" },
          h("input", { type: "time", id: "set-remind", value: settings.remind, onchange: e => { if (e.target.value) { settings.remind = e.target.value; saveSettings(); } } }),
          h("button", { class: "ghost", id: "btn-remind", onclick: () => addReminder(st) }, "Add to calendar"))); })(),
    row("Text size", null, seg("set-text", [[1, "Normal"], [1.18, "Large"], [1.36, "Larger"]], () => settings.text, v => { settings.text = v; saveSettings(); })),
    row("Motion", "Gentle cuts instead of camera moves, slower particles", seg("set-motion", [[false, "Full"], [true, "Gentle"]], () => settings.gentle, v => { settings.gentle = v; saveSettings(); })),
    row("Breathe before writing", null, seg("set-breath", [[true, "On"], [false, "Off"]], () => settings.breath, v => { settings.breath = v; saveSettings(); })),
    row("Syllable guide", "When you write your own lines", seg("set-guide", [[true, "Show"], [false, "Hide"]], () => settings.guide, v => { settings.guide = v; saveSettings(); })),
    canFull ? row("Full screen", null, h("button", { class: "ghost", onclick: () => document.documentElement.requestFullscreen().catch(() => {}) }, "Enter full screen")) : null,
    h("p", { class: "count", style: "margin-top:16px;line-height:1.6" }, "Your haiku stay on this device. When you ask Ren for ideas, only the scene and the lines you are writing are sent to Claude, never your scroll."));
}
/* Keyboard: a "Say hello" button for whoever sits beside you (visible when focused), and the H key. */
const hello = () => { if (settings.ren) { Music.start(); Scene.stirGuide(); } };
$("#btn-hello").addEventListener("click", hello);
addEventListener("keydown", e => {
  if ((e.key === "h" || e.key === "H") && !e.ctrlKey && !e.metaKey && !e.altKey && !$("#drawer-root").firstChild && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.target.isContentEditable) hello();
});
$("#btn-scroll").addEventListener("click", openScroll);
$("#btn-settings").addEventListener("click", openSettings);
$("#btn-help").addEventListener("click", () => openDrawer("Help now", {}, ...Help.body(h)));
$("#btn-scene").addEventListener("click", openSceneSheet);
$("#btn-sound").addEventListener("click", () => { settings.sound = !settings.sound; if (settings.sound) Music.start(); saveSettings(); });
addEventListener("pointerdown", () => Music.start());
addEventListener("keydown", () => Music.start());

applySettings();
applyScene();
Scene.start();
showTitle();

if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol) && window.top === window && !window.claude) {
  addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}
