"use strict";
/* Generative music and nature sound, all synthesised in Web Audio. No audio files.
   Instruments: a plucked koto (Karplus-Strong string), a breathy bamboo flute, a temple bell, a singing
   bowl, a music-box chime, a soft low drum and a low drone, plus wind, rain, drips, birds, insects, a far
   owl at night and a wind chime by the shrine, depending on the scene and the mood.
   Melodies use Japanese pentatonic scales and leave long silences (ma) between phrases. */
const Music = (() => {
  let ctx, master, musicBus, natureBus, revIn, drone, droneGain, droneFilter, noise,
      windFilter, windGain, rainGain, started = false, composeTimer, ambTimer, bellTimer;
  let cfg = { place: "maple", time: "dusk", weather: "leaves", fog: 0 };
  const ROOT = 146.83; // D3
  const SCALES = {
    in:   [0, 1, 5, 7, 8],  // miyako-bushi: D Eb G A Bb, wistful
    yo:   [0, 2, 5, 7, 9],  // D E G A B, open and bright
    hira: [0, 2, 3, 7, 8],  // hirajoshi: D E F A Bb, rain
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[Math.floor(Math.random() * a.length)];
  /* Moods. "The scene" (no mood) lets the time and weather choose; otherwise the mood sets the scale,
     the pace, which instruments play and how the drone sits. In "The scene", the feeling chosen for
     the last line leans the music its way until the poem is done. */
  const MOODS = {
    calm:       { scale: [0, 2, 5, 7, 9],  pace: 1.5,  mix: { koto: 0.35, flute: 0.15, bowl: 0.4, chime: 0.1 }, reg: [3, 8], up: 0, drone: [0.8, 380] },
    wistful:    { scale: [0, 1, 5, 7, 8],  pace: 1.35, mix: { koto: 0.45, flute: 0.45, bowl: 0.1 }, reg: [0, 6], up: -0.2, drone: [1.2, 300] },
    hopeful:    { scale: [0, 2, 4, 7, 9],  pace: 0.8,  mix: { koto: 0.5, chime: 0.3, flute: 0.2 }, reg: [4, 10], up: 0.35, drone: [0.7, 600] },
    mysterious: { scale: [0, 1, 5, 6, 10], pace: 1.5,  mix: { koto: 0.25, flute: 0.25, bowl: 0.3, drum: 0.2 }, reg: [0, 6], up: 0, drone: [1.3, 240] },
  };
  const FEELING_MOOD = { calm: "calm", present: "calm", grateful: "hopeful", hopeful: "hopeful", letgo: "wistful", longing: "wistful" };
  let feelingMood = null;
  const mood = () => MOODS[settings.mood !== "scene" ? settings.mood : feelingMood] || null;
  function scale() {
    const m = mood(); if (m) return m.scale;
    if (cfg.weather === "rain") return SCALES.hira;
    if (cfg.time === "day" || cfg.time === "dawn") return SCALES.yo;
    return SCALES.in;
  }
  function freq(deg) {
    const sc = scale(), oct = Math.floor(deg / 5), i = ((deg % 5) + 5) % 5;
    return ROOT * Math.pow(2, oct + sc[i] / 12);
  }

  function makeNoise() {
    const len = ctx.sampleRate * 4, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; brown = (brown + 0.02 * w) / 1.02; d[i] = brown * 3.2 + w * 0.12; }
    return b;
  }
  function makeImpulse(sec, decay) {
    const len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 40 ? i / 40 : 1);
    }
    return b;
  }

  // Karplus-Strong plucked string, rendered once per pitch and cached.
  const ksCache = new Map();
  function string(f) {
    const key = Math.round(f * 10);
    if (ksCache.has(key)) return ksCache.get(key);
    const sr = ctx.sampleRate, len = Math.floor(sr * 3.4), N = Math.max(2, Math.round(sr / f));
    const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0), ring = new Float32Array(N);
    let prev = 0;
    for (let i = 0; i < N; i++) { prev = prev * 0.45 + (Math.random() * 2 - 1) * 0.55; ring[i] = prev; }
    const damp = 0.9975 - Math.min(0.004, f / 120000);
    let idx = 0, peak = 0;
    for (let i = 0; i < len; i++) {
      const a = ring[idx], b = ring[(idx + 1) % N];
      ring[idx] = (a + b) * 0.5 * damp; d[i] = a; if (Math.abs(a) > peak) peak = Math.abs(a);
      idx = (idx + 1) % N;
    }
    const k = 0.9 / (peak || 1); for (let i = 0; i < len; i++) d[i] *= k;
    ksCache.set(key, buf);
    return buf;
  }
  function out(node, pan, wet, bus = musicBus) {
    const p = ctx.createStereoPanner(); p.pan.value = pan;
    node.connect(p); p.connect(bus);
    const s = ctx.createGain(); s.gain.value = wet; p.connect(s).connect(revIn);
  }

  /* Recorded samples, if any. Drop recordings in audio/ and list them in audio/manifest.json as
     { "koto": { "file": "koto-d3.mp3", "root": 146.83, "gain": 1 }, "bell": …, "bowl": …, "chime": … }.
     Each is pitched from its root note. Anything missing (or no manifest at all) stays synthesised. */
  const samples = {};
  async function loadSamples() {
    try {
      const r = await fetch("audio/manifest.json", { cache: "no-cache" }); if (!r.ok) return;
      const m = await r.json();
      await Promise.all(Object.entries(m).map(async ([name, s]) => {
        try { const b = await (await fetch("audio/" + s.file)).arrayBuffer(); samples[name] = { buf: await ctx.decodeAudioData(b), root: +s.root || ROOT, gain: s.gain ?? 1 }; } catch {}
      }));
    } catch {}
  }
  function sampled(name, f, when, vol, wet = 0.6, bend = false) {
    const s = samples[name]; if (!s) return false;
    const t = ctx.currentTime + when, src = ctx.createBufferSource(), g = ctx.createGain(), r = f / s.root;
    src.buffer = s.buf; src.playbackRate.value = r;
    if (bend) { src.playbackRate.setValueAtTime(r, t + 0.3); src.playbackRate.linearRampToValueAtTime(r * Math.pow(2, 1 / 12), t + 0.55); }
    g.gain.value = vol * s.gain; src.connect(g); out(g, rand(-0.3, 0.3), wet); src.start(t);
    return true;
  }

  function koto(f, when = 0, vel = 1, bend = false) {
    if (sampled("koto", f, when, 0.5 * vel, 0.45, bend)) return;
    const t = ctx.currentTime + when, src = ctx.createBufferSource();
    src.buffer = string(f);
    if (bend) { src.playbackRate.setValueAtTime(1, t + 0.3); src.playbackRate.linearRampToValueAtTime(Math.pow(2, 1 / 12), t + 0.55); }
    const body = ctx.createBiquadFilter(); body.type = "lowpass"; body.frequency.value = 2600 + vel * 1200;
    const g = ctx.createGain(); g.gain.value = 0.34 * vel;
    src.connect(body).connect(g); out(g, rand(-0.35, 0.35), 0.45);
    src.start(t); src.stop(t + 3.5);
  }

  function flute(f, when, dur, vol = 0.06) {
    const t = ctx.currentTime + when, end = t + dur;
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(); o.type = "sine"; o2.type = "triangle";
    [o, o2].forEach(x => { x.frequency.setValueAtTime(f * 0.95, t); x.frequency.exponentialRampToValueAtTime(f, t + 0.32); });
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = rand(4.6, 5.6);
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(0, t + dur * 0.35); lg.gain.linearRampToValueAtTime(f * 0.009, t + dur * 0.8);
    lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    const g2 = ctx.createGain(); g2.gain.value = 0.22;
    const tone = ctx.createGain();
    o.connect(tone); o2.connect(g2).connect(tone);
    const br = ctx.createBufferSource(); br.buffer = noise; br.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = f * 1.5; bp.Q.value = 1.2;
    const bg = ctx.createGain(); bg.gain.setValueAtTime(0.0001, t); bg.gain.linearRampToValueAtTime(vol * 0.9, t + 0.12); bg.gain.linearRampToValueAtTime(vol * 0.3, t + 0.5); bg.gain.linearRampToValueAtTime(0.0001, end);
    br.connect(bp).connect(bg);
    const env = ctx.createGain(); env.gain.setValueAtTime(0.0001, t); env.gain.linearRampToValueAtTime(vol, t + 0.45);
    env.gain.setValueAtTime(vol, end - 0.6); env.gain.exponentialRampToValueAtTime(0.0001, end);
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 2400;
    tone.connect(env).connect(lp); bg.connect(lp);
    out(lp, rand(-0.2, 0.2), 0.75);
    [o, o2, lfo].forEach(x => { x.start(t); x.stop(end + 0.1); });
    br.start(t, rand(0, 3)); br.stop(end + 0.1);
  }

  function bell(f, when = 0, vol = 0.07) {
    if (sampled("bell", f, when, vol * 6, 0.9)) return;
    const t = ctx.currentTime + when;
    [[0.5, 0.35, 9], [1, 1, 7], [2.0, 0.45, 4.5], [2.76, 0.4, 3.5], [5.4, 0.18, 2], [8.9, 0.08, 1.2]].forEach(([r, a, dec]) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = f * r * (1 + (Math.random() - 0.5) * 0.003);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * a, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g); out(g, 0, 0.9); o.start(t); o.stop(t + dec + 0.1);
    });
  }

  // Singing bowl: two near partials beating slowly, a long shimmer.
  function bowl(f, when = 0, vol = 0.05) {
    if (sampled("bowl", f, when, vol * 8, 0.8)) return;
    const t = ctx.currentTime + when;
    [[1, 1, 9], [1.004, 0.6, 8], [2.71, 0.35, 5], [5.18, 0.12, 2.5]].forEach(([r, a, dec]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * r;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol * a, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g); out(g, rand(-0.3, 0.3), 0.8); o.start(t); o.stop(t + dec + 0.1);
    });
  }
  // Music-box chime: bright and short, a little sparkle on top.
  function chime(f, when = 0, vol = 0.05) {
    if (sampled("chime", f, when, vol * 8, 0.6)) return;
    const t = ctx.currentTime + when;
    [[1, 1, 1.6], [3.01, 0.3, 0.5], [5.98, 0.08, 0.25]].forEach(([r, a, dec]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.value = f * r;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * a, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
      o.connect(g); out(g, rand(-0.5, 0.5), 0.6); o.start(t); o.stop(t + dec + 0.05);
    });
  }
  // A soft, low drum, felt more than heard.
  function drum(when = 0, vol = 0.12) {
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.35);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
    o.connect(g); out(g, 0, 0.5); o.start(t); o.stop(t + 1);
  }
  // A far owl: two soft, falling hoots.
  function owl(when = 0) {
    for (const [d, f0] of [[0, 400], [0.55, 380]]) {
      const t = ctx.currentTime + when + d, o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 900;
      o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f0 * 0.9, t + 0.35);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.02, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      o.connect(lp).connect(g); out(g, rand(-0.8, 0.8), 0.8, natureBus); o.start(t); o.stop(t + 0.5);
    }
  }
  // A wind chime (furin) by the shrine: a few high glassy notes, close together.
  function furin(when = 0) {
    const base = pick([1760, 1976, 2217]);
    for (let k = 0, n = 2 + Math.floor(Math.random() * 3); k < n; k++) {
      const t = ctx.currentTime + when + k * rand(0.12, 0.3), o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = base * pick([1, 1.122, 1.335]);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.012, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(g); out(g, rand(0.2, 0.7), 0.7, natureBus); o.start(t); o.stop(t + 1.5);
    }
  }

  function chirp(when, base) {
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * rand(1.2, 1.5), t + 0.06); o.frequency.exponentialRampToValueAtTime(base * 0.9, t + 0.11);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.018, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    o.connect(g); out(g, rand(-0.8, 0.8), 0.6, natureBus); o.start(t); o.stop(t + 0.15);
  }
  function blip(when, f, vol, dec, pan, wet = 0.5) {
    const t = ctx.currentTime + when, o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    o.connect(g); out(g, pan, wet, natureBus); o.start(t); o.stop(t + dec + 0.05);
  }

  function compose() {
    if (!started) return;
    const night = cfg.time === "night", m = mood();
    let len = 0;
    if (m) {
      // a mood picks its instrument by weight
      const r = Math.random() * Object.values(m.mix).reduce((a, b) => a + b, 0); let acc = 0, inst = "koto";
      for (const [k, w] of Object.entries(m.mix)) { acc += w; if (r < acc) { inst = k; break; } }
      if (inst === "flute") { let deg = Math.floor(rand(m.reg[0] + 3, m.reg[1])); const n = 1 + Math.floor(Math.random() * 3); let w = 0.1;
        for (let k = 0; k < n; k++) { const d = rand(2, 3.8); flute(freq(deg), w, d); w += d - 0.25; deg += pick([-1, 1, -2, 2]); } len = w; }
      else if (inst === "bowl") { bowl(freq(pick([0, 2, 5])) / 2, 0, 0.045); if (Math.random() < 0.4) bowl(freq(pick([4, 7])) / 2, rand(2, 4), 0.03); len = 5; }
      else if (inst === "chime") { let deg = Math.floor(rand(8, 12)), w = 0; for (let k = 0, n = 3 + Math.floor(Math.random() * 4); k < n; k++) { chime(freq(deg), w); w += pick([0.25, 0.25, 0.5]); deg += pick([1, 1, 2, -1]); } len = w + 1; }
      else if (inst === "drum") { drum(0); drum(1.6, 0.08); if (Math.random() < 0.5) koto(freq(m.reg[0]), 0.8, 0.5, true); len = 3; }
      else {
        let deg = Math.floor(rand(m.reg[0], m.reg[1])); let w = 0.05;
        for (let k = 0, n = 2 + Math.floor(Math.random() * 4); k < n; k++) {
          koto(freq(deg), w, rand(0.5, 0.95), Math.random() < 0.12);
          w += pick([0.38, 0.5, 0.5, 0.75, 1.1]);
          deg += Math.random() < 0.5 + m.up ? pick([1, 1, 2]) : pick([-1, -1, -2]); deg = Math.max(m.reg[0], Math.min(m.reg[1] + 2, deg));
        }
        len = w;
      }
      composeTimer = setTimeout(compose, (len + rand(3.5, 8) * m.pace) * 1000);
      return;
    }
    if (Math.random() < (night ? 0.42 : 0.28)) {
      // flute: one to three long tones, high register
      let deg = Math.floor(rand(5, 9)); const n = 1 + Math.floor(Math.random() * 3); let w = 0.1;
      for (let k = 0; k < n; k++) { const d = rand(1.8, 3.6); flute(freq(deg), w, d); w += d - 0.25; deg += pick([-1, -1, 1, 2, -2]); deg = Math.max(4, Math.min(10, deg)); }
      len = w;
    } else {
      // koto: a short phrase, stepwise, sometimes a two-note chord, sometimes a bent note
      let deg = Math.floor(rand(2, 8)); const n = 1 + Math.floor(Math.random() * 5); let w = 0.05;
      for (let k = 0; k < n; k++) {
        koto(freq(deg), w, rand(0.55, 1), Math.random() < 0.14);
        if (Math.random() < 0.18) koto(freq(deg - 2), w + 0.02, 0.5);
        w += pick([0.38, 0.5, 0.5, 0.75, 1.1]) * (night ? 1.25 : 1);
        deg += pick([-2, -1, -1, 1, 1, 2]); deg = Math.max(0, Math.min(9, deg));
      }
      len = w;
    }
    composeTimer = setTimeout(compose, (len + (night ? rand(5, 11) : rand(3.5, 8))) * 1000);
  }

  function ambience() {
    if (!started) return;
    const { time, weather, place } = cfg, warm = place !== "pine";
    if ((time === "dawn" || time === "day") && weather !== "rain" && Math.random() < (warm ? 0.08 : 0.025)) {
      const base = rand(2300, 3900), n = 2 + Math.floor(Math.random() * 3);
      for (let k = 0; k < n; k++) chirp(k * rand(0.1, 0.18), base * rand(0.95, 1.05));
    }
    if (time === "night" && weather === "clear" && warm && Math.random() < 0.3) {
      const f = rand(4200, 4700), pan = rand(-0.7, 0.7);
      for (let k = 0; k < 3; k++) blip(k * 0.055, f, 0.008, 0.03, pan, 0.2);
    }
    if (weather === "rain" && Math.random() < 0.55) blip(0, rand(1500, 3200), rand(0.008, 0.02), 0.06, rand(-0.9, 0.9));
    if (time === "night" && weather !== "rain" && Math.random() < 0.0035) owl();
    if (place === "bamboo" && weather !== "rain" && Math.random() < 0.006) furin();
    // wind slowly breathing
    const tnow = ctx.currentTime, base = place === "pine" ? 380 : 620;
    windFilter.frequency.setTargetAtTime(base + Math.sin(tnow * 0.23) * 220 + Math.sin(tnow * 0.61) * 90, tnow, 0.3);
  }
  function scheduleBell() {
    clearTimeout(bellTimer);
    bellTimer = setTimeout(() => { if (started) bell(cfg.place === "bamboo" ? 196 : 98, 0, cfg.place === "bamboo" ? 0.05 : 0.03); scheduleBell(); },
      rand(40, 90) * 1000);
  }

  function applyScene() {
    if (!started) return;
    const t = ctx.currentTime, { place, time, weather, fog } = cfg;
    const wind = (place === "bamboo" ? 0.05 : place === "pine" ? 0.1 : place === "dunes" ? 0.1 : 0.13) * (1 + fog * 0.3) * (weather === "sand" ? 2.2 : 1);
    windGain.gain.setTargetAtTime(wind, t, 1.5);
    rainGain.gain.setTargetAtTime(weather === "rain" ? 0.15 : 0, t, 1.5);
    const m = mood(), dm = m ? m.drone : [1, time === "night" ? 300 : 460];
    droneGain.gain.setTargetAtTime((time === "night" ? 0.06 : time === "day" ? 0.035 : 0.05) * dm[0], t, 3);
    droneFilter.frequency.setTargetAtTime(dm[1], t, 2);
  }

  function start() {
    if (started || !settings.sound) return;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
    started = true;
    noise = makeNoise();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3;
    master.connect(comp).connect(ctx.destination);
    musicBus = ctx.createGain(); natureBus = ctx.createGain(); musicBus.connect(master); natureBus.connect(master);
    musicBus.gain.value = 0; natureBus.gain.value = 0;
    // a long, soft hall
    revIn = ctx.createGain(); const pre = ctx.createDelay(0.2); pre.delayTime.value = 0.035;
    const conv = ctx.createConvolver(); conv.buffer = makeImpulse(5.5, 2.6);
    const revOut = ctx.createGain(); revOut.gain.value = 0.55;
    revIn.connect(pre).connect(conv).connect(revOut).connect(master);
    // drone
    droneFilter = ctx.createBiquadFilter(); droneFilter.type = "lowpass"; droneFilter.frequency.value = 420;
    droneGain = ctx.createGain(); droneGain.gain.value = 0;
    drone = [[73.42, "triangle", 0.5], [110.0, "sine", 0.45], [146.83 * 1.004, "sine", 0.2]].map(([f, type, a]) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.value = a; o.connect(g).connect(droneFilter); o.start(); return o;
    });
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.05; lg.gain.value = 120; lfo.connect(lg).connect(droneFilter.frequency); lfo.start();
    droneFilter.connect(droneGain); out(droneGain, 0, 0.4);
    // wind
    const wind = ctx.createBufferSource(); wind.buffer = noise; wind.loop = true;
    windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass"; windFilter.frequency.value = 500; windFilter.Q.value = 0.7;
    windGain = ctx.createGain(); windGain.gain.value = 0;
    wind.connect(windFilter).connect(windGain).connect(natureBus); wind.start();
    // rain hiss
    const rain = ctx.createBufferSource(); rain.buffer = noise; rain.loop = true; rain.playbackRate.value = 2.2;
    const hp = ctx.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 1700;
    rainGain = ctx.createGain(); rainGain.gain.value = 0;
    rain.connect(hp).connect(rainGain).connect(natureBus); rain.start();

    update(); applyScene(); loadSamples();
    composeTimer = setTimeout(compose, 1200);
    ambTimer = setInterval(ambience, 200);
    scheduleBell();
  }
  function update() {
    if (!started) return;
    const t = ctx.currentTime;
    musicBus.gain.setTargetAtTime(settings.sound ? settings.music : 0, t, 0.4);
    natureBus.gain.setTargetAtTime(settings.sound ? settings.nature : 0, t, 0.4);
    if (settings.sound && ctx.state === "suspended") ctx.resume();
    applyScene();
  }
  return {
    start, update,
    setScene(c) { cfg = Object.assign({}, cfg, c); applyScene(); },
    chime() { if (started) koto(freq(7), 0, 0.7); },
    setFeeling(f) { feelingMood = FEELING_MOOD[f] || null; applyScene(); },
    // A tap on the guide: Ren answers with two rising koto notes, The Rōnin with a low bowl and one bent string.
    poke(who) {
      if (!started) return;
      if (who === "ronin") { bowl(freq(0) / 2, 0, 0.05); koto(freq(2), 0.15, 0.6, true); }
      else { koto(freq(5), 0, 0.6); koto(freq(7), 0.22, 0.7); }
    },
    breath(inhale) { if (started) flute(freq(inhale ? 5 : 3), 0, 3.6, 0.035); },
    /* The poem is done: a low bell and bowl, a rising koto phrase that lingers on the fourth,
       then comes home to the root, with a high chime on top. */
    finale() {
      if (!started) return;
      bell(freq(0) / 2, 0, 0.06); bowl(freq(0) / 2, 0.1, 0.045);
      [0, 2, 4, 5, 7].forEach((d, i) => koto(freq(d + 2), 0.3 + i * 0.36, 0.85));
      koto(freq(8), 2.3, 0.6); koto(freq(5), 3.3, 0.75); koto(freq(5) / 2, 3.32, 0.5);
      chime(freq(10), 3.5, 0.03); bowl(freq(0), 4.2, 0.03);
    },
  };
})();
