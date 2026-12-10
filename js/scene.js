"use strict";
/* The painting. Everything is drawn procedurally on one canvas in a 1600x900 "world" with a camera.
   Lighting: each time of day multiplies the base (daylight) colours and sets the sky; distant ridges
   fade into the horizon colour; fog adds haze and drifting banks. The guide (Ren, or the ronin in
   the dunes) is drawn in screen space, sitting beside the viewer in the foreground. */
const Scene = (() => {
  const W = 1600, H = 900;
  const cv = document.getElementById("scene"), cx = cv.getContext("2d");
  let vw = 0, vh = 0, dpr = 1, last = performance.now(), fade = 0, onLook = null, panelTop = 0, panelCheck = 0;
  const cam = { x: 800, y: 450, z: 1, tx: 800, ty: 450, tz: 1, rx: 800, ry: 450, rz: 1 };
  // (x,y,z) what is drawn; (tx,ty,tz) where it is heading; (rx,ry,rz) the subject it rests on.
  let holding = false, lastLook = -10;
  // A memory (the ronin's past): the scene drains to an old sepia photograph, grain and all.
  const memory = { on: false, v: 0 };
  let grain = null;
  function grainPattern() {
    if (grain) return grain;
    const g = document.createElement("canvas"); g.width = g.height = 160; const gx = g.getContext("2d"), id = gx.createImageData(160, 160);
    for (let i = 0; i < id.data.length; i += 4) { const v = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    gx.putImageData(id, 0, 0); return (grain = cx.createPattern(g, "repeat"));
  }
  function sepia(a, t) {
    cx.save();
    cx.globalCompositeOperation = "saturation"; cx.fillStyle = `rgba(128,128,128,${a})`; cx.fillRect(0, 0, vw, vh);
    cx.globalCompositeOperation = "multiply"; cx.fillStyle = `rgba(222,188,140,${a * 0.75})`; cx.fillRect(0, 0, vw, vh);
    cx.globalCompositeOperation = "screen"; cx.fillStyle = `rgba(60,44,30,${a * 0.35})`; cx.fillRect(0, 0, vw, vh);
    cx.globalCompositeOperation = "overlay"; cx.globalAlpha = a * (settings.gentle ? 0.12 : 0.18);
    const o = settings.gentle ? 0 : Math.floor(t * 24) % 8 * 19;
    cx.translate(-o, -o * 0.6); cx.fillStyle = grainPattern(); cx.fillRect(0, 0, vw + 200, vh + 200);
    cx.restore();
  }
  let placeIdx = 0, cfg = { time: "dusk", weather: "leaves", fog: 0 }, light = null, accent = "#e8a25c";

  /* ---------- colour helpers ---------- */
  const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const hex = ([r, g, b]) => "#" + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
  const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return hex(A.map((v, i) => v + (B[i] - v) * t)); };
  const desat = (h, t) => { const c = rgb(h), l = (c[0] + c[1] + c[2]) / 3; return hex(c.map(v => v + (l - v) * t)); };
  function tone(h, a = 1) {
    const k = h + a; let v = light.cache.get(k);
    if (!v) { const c = rgb(h); v = `rgba(${Math.round(c[0] * light.mul[0])},${Math.round(c[1] * light.mul[1])},${Math.round(c[2] * light.mul[2])},${a})`; light.cache.set(k, v); }
    return v;
  }
  const toneHex = h => { const c = rgb(h); return hex([c[0] * light.mul[0], c[1] * light.mul[1], c[2] * light.mul[2]]); };

  const TIMES = {
    dawn:  { sky: ["#2a2f55", "#8a6a8e", "#f0a58a", "#ffd9a8"], mul: [0.95, 0.82, 0.86], stars: false, lantern: 0.7,
             cel: { moon: false, x: 430, y: 470, r: 46, core: "#ffe6c4", halo: "rgba(255,196,170,0.5)", hr: 380 }, cloud: "#f6c6b0" },
    day:   { sky: ["#3d74b0", "#6a9fd0", "#a6c8e4", "#dbe7ea"], mul: [1, 1, 1], stars: false, lantern: 0.35,
             cel: { moon: false, x: 1180, y: 150, r: 38, core: "#fffbe8", halo: "rgba(255,250,225,0.45)", hr: 300 }, cloud: "#ffffff" },
    dusk:  { sky: ["#24223f", "#7b3f5a", "#d9694a", "#f4b86a"], mul: [1, 0.8, 0.66], stars: false, lantern: 0.85,
             cel: { moon: false, x: 1150, y: 470, r: 52, core: "#ffe2b0", halo: "rgba(255,190,120,0.55)", hr: 420 }, cloud: "#f6b98a" },
    night: { sky: ["#070b1d", "#111d40", "#24386a", "#3f5788"], mul: [0.34, 0.4, 0.62], stars: true, lantern: 1.3,
             cel: { moon: true, x: 1100, y: 220, r: 46, core: "#f6f2e6", halo: "rgba(200,215,250,0.35)", hr: 330 }, cloud: "#56688f" },
  };
  function computeLight() {
    const T = TIMES[cfg.time];
    let sky = T.sky.slice(), mul = T.mul.slice(), celA = 1;
    if (cfg.weather === "rain") { sky = sky.map(c => desat(c, 0.7)); mul = mul.map(v => v * 0.82); celA = 0.15; }
    if (cfg.weather === "snow") { sky = sky.map(c => mix(desat(c, 0.35), "#c8d4ea", cfg.time === "night" ? 0.05 : 0.15)); celA = 0.6; }
    if (cfg.fog === 2) celA *= 0.5;
    const fogCol = mix(desat(sky[3], 0.5), cfg.time === "night" ? "#4a5a80" : "#e6ecee", 0.35);
    light = { T, sky, mul, celA, horizon: sky[3], fogCol, cache: new Map() };
  }

  /* ---------- geometry ---------- */
  function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function ridge(seed, base, amp, step = 16) {
    const r = rng(seed), ph = [r() * 6, r() * 6, r() * 6, r() * 6], pts = [];
    for (let x = -900; x <= 2500; x += step) {
      pts.push([x, base - amp * (0.55 * Math.sin(x * 0.0021 + ph[0]) + 0.3 * Math.sin(x * 0.0057 + ph[1]) + 0.12 * Math.sin(x * 0.017 + ph[2]) + 0.05 * Math.sin(x * 0.041 + ph[3]))]);
    }
    return pts;
  }
  function makeTree(seed, x, y, len, depthMax, spread) {
    const r = rng(seed), segs = [], tips = [];
    (function br(x1, y1, a, l, d) {
      const x2 = x1 + Math.cos(a) * l, y2 = y1 + Math.sin(a) * l;
      segs.push([x1, y1, x2, y2, Math.max(1.2, (depthMax - d + 1) * 2.6)]);
      if (d >= depthMax) { tips.push([x2, y2]); return; }
      const n = d < 2 ? 2 : 2 + (r() < 0.4 ? 1 : 0);
      for (let i = 0; i < n; i++) br(x2, y2, a + (r() - 0.5) * spread + (i - (n - 1) / 2) * 0.45, l * (0.68 + r() * 0.12), d + 1);
    })(x, y, -Math.PI / 2 + 0.12, len, 0);
    const leaves = [];
    for (const [tx, ty] of tips) for (let i = 0; i < 9; i++) leaves.push([tx + (r() - 0.5) * 70, ty + (r() - 0.5) * 46, 8 + r() * 16, r()]);
    return { segs, leaves, baseY: y };
  }
  // A row of dunes. Each crest has a long, gentle windward slope on its right and a short, steep slip
  // face on its left (the wind comes from the right); where two dunes meet, the lower one gives way.
  function dune(seed, base, amp, gap, step = 8) {
    const r = rng(seed), crests = [];
    for (let x = -900 + r() * gap; x < 2600; x += gap * (0.7 + r() * 0.6))
      crests.push({ x, h: amp * (0.55 + r() * 0.45), lw: gap * (0.35 + r() * 0.2), ww: gap * (0.9 + r() * 0.5) });
    const pts = [];
    for (let x = -900; x <= 2500; x += step) {
      let hgt = 0;
      for (const c of crests) {
        const d = x - c.x, u = d < 0 ? -d / c.lw : d / c.ww;
        if (u < 1) hgt = Math.max(hgt, c.h * (1 - Math.pow(u, d < 0 ? 1.15 : 1.7)));
      }
      pts.push([x, base - hgt]);
    }
    for (const c of crests) { c.i = Math.max(0, Math.min(pts.length - 1, Math.round((c.x + 900) / step))); c.y = pts[c.i][1]; }
    return { pts, crests: crests.filter(c => Math.abs(pts[c.i][1] - (base - c.h)) < 0.5) };
  }
  function grassField(r, n, y0, spread, lenMax) {
    const g = [];
    for (let k = 0; k < n; k++) { const y = y0 + Math.pow(r(), 0.8) * spread; g.push([-500 + r() * 2600, y, 10 + r() * lenMax * Math.max(0.3, (y - y0 + 40) / spread), r() * 6, r()]); }
    return g.sort((a, b) => a[1] - b[1]);
  }
  const GEO = PLACES.map((p, i) => {
    const r = rng(100 + i * 7), g = { id: p.id };
    if (p.id === "maple") {
      g.ridges = [ridge(11, 500, 70), ridge(12, 545, 90), ridge(13, 590, 60)];
      g.ridgeCol = ["#7d8fb0", "#5f7396", "#465a78"];
      g.hill = ridge(14, 660, 40, 24);
      g.tree = makeTree(5, 400, 690, 150, 6, 0.9);
      g.grass = grassField(r, 520, 650, 300, 80);
    } else if (p.id === "bamboo") {
      g.ridges = [ridge(21, 520, 80), ridge(22, 575, 70), ridge(23, 625, 40)];
      g.ridgeCol = ["#86a093", "#68857a", "#4c665c"];
      g.hill = ridge(24, 700, 18, 24);
      g.stalks = []; for (let k = 0; k < 26; k++) g.stalks.push([-60 + r() * 620, 740 + r() * 90, 6 + r() * 9, r() * 6, 0.6 + r() * 0.4]);
      g.stalks.sort((a, b) => a[1] - b[1]);
      g.grass = grassField(r, 300, 720, 190, 30);
      g.puddles = [[880, 820, 120, 16], [1350, 860, 160, 18], [560, 875, 90, 12]];
      g.ripples = [];
    } else if (p.id === "dunes") {
      g.ridges = [ridge(41, 540, 60), ridge(42, 575, 45), ridge(43, 600, 25)];
      g.ridgeCol = ["#7a6f86", "#655b70", "#544a5c"];
      // Dune layers, back to front: sharp crests, soft hollows, each a little taller and warmer.
      g.dunes = [[51, 615, 40, 380, "#c9ae86"], [52, 670, 70, 520, "#cfb185"], [53, 750, 95, 680, "#d4b384"], [54, 860, 90, 900, "#d8b582"]]
        .map(([sd, base, amp, gap, col]) => ({ ...dune(sd, base, amp, gap), col }));
      const best = g.dunes[1].pts.reduce((a, q) => (Math.abs(q[0] - 1080) < Math.abs(a[0] - 1080) ? q : a));
      g.tree = makeTree(9, best[0], best[1] + 4, 52, 4, 1.1);
      g.ripples = Array.from({ length: 70 }, () => [-300 + r() * 2200, 790 + r() * 110, 30 + r() * 70, r()]);
    } else {
      g.ridges = [ridge(31, 480, 110), ridge(32, 540, 80), ridge(33, 590, 40)];
      g.ridgeCol = ["#8fa3c4", "#6f84a8", "#566a8e"];
      g.grass = grassField(r, 160, 760, 150, 26);
    }
    return g;
  });
  const starR = rng(77), STARS = Array.from({ length: 150 }, () => [starR() * 2400 - 400, starR() * 440, starR() * 1.4 + 0.3, starR() * 6]);
  let parts = [], partKind = "";
  function makeParts() {
    const R = Math.random, w = cfg.weather;
    partKind = w;
    if (w === "leaves") parts = Array.from({ length: 46 }, () => ({ x: R() * 1800 - 100, y: R() * 900, s: 5 + R() * 6, a: R() * 6, v: 0.4 + R() * 0.6, c: ["#c8432f", "#e07a3a", "#a8322a", "#e9a24a"][(R() * 4) | 0] }));
    else if (w === "rain") parts = Array.from({ length: 260 }, () => ({ x: R() * 2600 - 500, y: R() * 1000, v: 9 + R() * 8, l: 14 + R() * 22 }));
    else if (w === "sand") parts = Array.from({ length: 240 }, () => ({ x: R() * 2600 - 500, y: 560 + R() * 360, v: 5 + R() * 7, l: 14 + R() * 50, a: 0.3 + R() * 0.45 }));
    else if (w === "snow") parts = Array.from({ length: 170 }, () => ({ x: R() * 2600 - 500, y: R() * 1000, s: 1 + R() * 2.6, v: 0.3 + R() * 0.8, a: R() * 6 }));
    else parts = [];
  }
  const FLIES = Array.from({ length: 38 }, () => ({ x: 200 + Math.random() * 1300, y: 600 + Math.random() * 260, p: Math.random() * 10, s: 0.3 + Math.random() * 0.7 }));
  const BANKS = Array.from({ length: 6 }, (_, i) => ({ x: i * 420 - 300, y: 520 + (i % 3) * 110, r: 380 + (i % 2) * 160, v: 6 + i * 2 }));

  /* ---------- drawing pieces ---------- */
  function fillRidge(pts, color, bottom = 1300) {
    cx.beginPath(); cx.moveTo(pts[0][0], bottom); for (const [x, y] of pts) cx.lineTo(x, y); cx.lineTo(pts[pts.length - 1][0], bottom); cx.closePath(); cx.fillStyle = color; cx.fill();
  }
  function sway(t, baseY, y, amp, ph = 0) { const k = Math.max(0, (baseY - y) / 500); return Math.sin(t * 0.9 + ph) * k * k * amp + Math.sin(t * 2.1 + ph) * k * amp * 0.15; }
  function band(y, hgt, col) { const g = cx.createLinearGradient(0, y - hgt, 0, y + hgt); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.5, col); g.addColorStop(1, "rgba(0,0,0,0)"); cx.fillStyle = g; cx.fillRect(-1200, y - hgt, 4000, hgt * 2); }
  const rgba = (h, a) => { const c = rgb(h); return `rgba(${c[0]},${c[1]},${c[2]},${a})`; };

  function drawSky(t) {
    const s = light.sky, g = cx.createLinearGradient(0, -400, 0, 650);
    g.addColorStop(0, s[0]); g.addColorStop(0.45, s[1]); g.addColorStop(0.78, s[2]); g.addColorStop(1, s[3]);
    cx.fillStyle = g; cx.fillRect(-1200, -1200, 4000, 3200);
    if (light.T.stars && cfg.weather !== "rain" && cfg.fog < 2) {
      cx.fillStyle = "#e9eefc";
      for (const [x, y, sz, ph] of STARS) { cx.globalAlpha = (0.45 + 0.4 * Math.sin(t * 1.1 + ph)) * (cfg.weather === "snow" ? 0.4 : 1); cx.fillRect(x, y, sz, sz); }
      cx.globalAlpha = 1;
    }
    const c = light.T.cel;
    cx.globalAlpha = light.celA;
    const g2 = cx.createRadialGradient(c.x, c.y, c.r * 0.2, c.x, c.y, c.hr); g2.addColorStop(0, c.halo); g2.addColorStop(1, "rgba(0,0,0,0)");
    cx.fillStyle = g2; cx.fillRect(c.x - c.hr, c.y - c.hr, c.hr * 2, c.hr * 2);
    cx.beginPath(); cx.arc(c.x, c.y, c.r, 0, Math.PI * 2); cx.fillStyle = c.core; cx.fill();
    if (c.moon) { cx.fillStyle = "rgba(180,185,200,0.25)"; [[-12, -8, 9], [10, 6, 7], [4, -16, 5]].forEach(([dx, dy, r]) => { cx.beginPath(); cx.arc(c.x + dx, c.y + dy, r, 0, Math.PI * 2); cx.fill(); }); }
    cx.globalAlpha = 1;
    // clouds
    if (cfg.weather !== "rain") {
      cx.fillStyle = rgba(mix(light.T.cloud, light.horizon, 0.3), light.T.stars ? 0.25 : 0.45);
      for (let i = 0; i < 4; i++) { const x = ((i * 520 + t * 6) % 2600) - 500; cx.beginPath(); cx.ellipse(x, 200 + i * 45, 220, 14, 0, 0, Math.PI * 2); cx.fill(); cx.beginPath(); cx.ellipse(x + 80, 190 + i * 45, 120, 12, 0, 0, Math.PI * 2); cx.fill(); }
    } else {
      const cc = desat(light.sky[1], 0.5);
      for (let i = 0; i < 7; i++) {
        const x = ((i * 400 + t * 10) % 2800) - 600, y = 110 + (i % 3) * 70, r = 260 + (i % 2) * 90;
        const g = cx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(cc, 0.55)); g.addColorStop(1, rgba(cc, 0));
        cx.fillStyle = g; cx.save(); cx.translate(x, y); cx.scale(1, 0.35); cx.translate(-x, -y); cx.fillRect(x - r, y - r, r * 2, r * 2); cx.restore();
      }
    }
  }
  function drawRidges(geo, capSnow) {
    const baseHaze = [0.55, 0.35, 0.18];
    geo.ridges.forEach((r, i) => {
      const haze = Math.min(0.92, baseHaze[i] + cfg.fog * 0.16 + (cfg.weather === "rain" ? 0.15 : 0));
      fillRidge(r, mix(toneHex(geo.ridgeCol[i]), light.horizon, haze));
      if (capSnow && i === 0) {
        cx.save(); cx.beginPath(); cx.moveTo(r[0][0], 1300); for (const [x, y] of r) cx.lineTo(x, y); cx.lineTo(r[r.length - 1][0], 1300); cx.clip();
        const g = cx.createLinearGradient(0, 360, 0, 480); g.addColorStop(0, tone("#eef3ff", 0.85)); g.addColorStop(1, tone("#eef3ff", 0)); cx.fillStyle = g; cx.fillRect(-1200, 300, 4000, 200); cx.restore();
      }
      band(r[110][1] + 35, 40 + cfg.fog * 20, rgba(light.fogCol, 0.12 + cfg.fog * 0.12));
    });
  }
  function drawGrass(geo, t, cols, tip) {
    cx.lineCap = "round";
    const tc = cols.map(c => tone(c)), tt = tip ? tone(tip, 0.75) : null;
    for (const [x, y, len, ph, v] of geo.grass) {
      const w = Math.sin(t * 1.3 + x * 0.004 + ph * 0.3) * 0.5 + Math.sin(t * 0.6 + x * 0.0015) * 0.6, bend = len * 0.45 * w;
      cx.strokeStyle = tc[(v * tc.length) | 0]; cx.lineWidth = 1 + Math.max(0, y - 600) / 160;
      cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x + bend * 0.3, y - len * 0.6, x + bend, y - len); cx.stroke();
      if (tt && v > 0.55) { cx.fillStyle = tt; cx.beginPath(); cx.ellipse(x + bend, y - len, 2.5 + len * 0.03, 7 + len * 0.08, w * 0.6, 0, Math.PI * 2); cx.fill(); }
    }
  }
  function groundShade(top, colA, colB) {
    const g = cx.createLinearGradient(0, top, 0, 900); g.addColorStop(0, tone(colA)); g.addColorStop(1, tone(colB)); cx.fillStyle = g; cx.fillRect(-1200, top, 4000, 700);
  }

  function drawMaple(geo, t) {
    drawRidges(geo, false);
    fillRidge(geo.hill, tone("#9a7a3e"));
    const gg = cx.createLinearGradient(0, 640, 0, 900); gg.addColorStop(0, tone("#8a6a34", 0)); gg.addColorStop(1, tone("#2e2013", 0.9)); cx.fillStyle = gg; cx.fillRect(-1200, 620, 4000, 700);
    const tr = geo.tree; cx.strokeStyle = tone("#2a1712"); cx.lineCap = "round";
    for (const [x1, y1, x2, y2, w] of tr.segs) { cx.lineWidth = w; cx.beginPath(); cx.moveTo(x1 + sway(t, tr.baseY, y1, 7), y1); cx.lineTo(x2 + sway(t, tr.baseY, y2, 7), y2); cx.stroke(); }
    const lc = [tone("#b8322a", 0.75), tone("#d65232", 0.75), tone("#e98a3e", 0.75)];
    for (const [x, y, r, v] of tr.leaves) { cx.fillStyle = lc[(v * 3) | 0]; cx.beginPath(); cx.arc(x + sway(t, tr.baseY, y, 7, v), y, r, 0, Math.PI * 2); cx.fill(); }
    drawGrass(geo, t, ["#c9a560", "#b38d4c", "#9c7a3e"], "#f2e8d2");
  }
  function drawLantern(x, y, t) {
    const fl = 0.85 + Math.sin(t * 7) * 0.05 + Math.sin(t * 13.3) * 0.04, k = light.T.lantern;
    const g = cx.createRadialGradient(x, y - 95, 4, x, y - 95, 230); g.addColorStop(0, `rgba(255,190,110,${0.42 * fl * k})`); g.addColorStop(1, "rgba(255,190,110,0)");
    cx.fillStyle = g; cx.fillRect(x - 240, y - 330, 480, 480);
    if (k > 1) { cx.fillStyle = `rgba(255,190,110,${0.12 * fl})`; cx.beginPath(); cx.ellipse(x, y + 4, 170, 26, 0, 0, Math.PI * 2); cx.fill(); }
    const st = tone("#7a827a"), st2 = tone("#6a726b");
    cx.fillStyle = st; cx.fillRect(x - 46, y - 14, 92, 18); cx.fillRect(x - 14, y - 70, 28, 58); cx.fillRect(x - 36, y - 82, 72, 14); cx.fillRect(x - 30, y - 126, 60, 46);
    cx.fillStyle = `rgba(255,205,125,${Math.min(1, fl * (0.55 + k * 0.4))})`; cx.fillRect(x - 15, y - 118, 30, 30);
    cx.fillStyle = st2; cx.beginPath(); cx.moveTo(x - 64, y - 124); cx.quadraticCurveTo(x, y - 168, x + 64, y - 124); cx.closePath(); cx.fill();
    cx.beginPath(); cx.arc(x, y - 160, 9, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = tone("#5f8a4e", 0.7); cx.fillRect(x - 46, y - 14, 30, 6); cx.fillRect(x + 6, y - 84, 26, 4);
  }
  function drawTorii(x, y, s) {
    cx.fillStyle = mix(toneHex("#a3402f"), light.horizon, 0.35 + cfg.fog * 0.2);
    cx.fillRect(x - 40 * s, y - 110 * s, 8 * s, 110 * s); cx.fillRect(x + 32 * s, y - 110 * s, 8 * s, 110 * s); cx.fillRect(x - 50 * s, y - 92 * s, 100 * s, 7 * s);
    cx.beginPath(); cx.moveTo(x - 64 * s, y - 118 * s); cx.quadraticCurveTo(x, y - 108 * s, x + 64 * s, y - 118 * s); cx.lineTo(x + 58 * s, y - 108 * s); cx.quadraticCurveTo(x, y - 100 * s, x - 58 * s, y - 108 * s); cx.fill();
  }
  function drawBamboo(geo, t, dt) {
    drawRidges(geo, false);
    drawTorii(1360, 620, 0.9);
    band(600, 80, rgba(light.fogCol, 0.3 + cfg.fog * 0.1));
    fillRidge(geo.hill, tone("#3d5a40"));
    groundShade(690, "#3d5a40", "#141d16");
    cx.fillStyle = tone("#8a928a", 0.55); for (let i = 0; i < 6; i++) { cx.beginPath(); cx.ellipse(960 + i * 40 - i * i * 6, 760 + i * 26, 46 + i * 8, 10 + i * 2, 0, 0, Math.PI * 2); cx.fill(); }
    const pc = rgba(mix(light.sky[2], "#2a3a30", 0.4), 0.55);
    for (const [x, y, rx, ry] of geo.puddles) { cx.fillStyle = pc; cx.beginPath(); cx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); cx.fill(); }
    if (cfg.weather === "rain" && Math.random() < (settings.gentle ? 0.1 : 0.35)) { const p = geo.puddles[(Math.random() * 3) | 0]; geo.ripples.push([p[0] + (Math.random() - 0.5) * p[2] * 1.4, p[1] + (Math.random() - 0.5) * p[3], 0]); }
    geo.ripples = geo.ripples.filter(r => (r[2] += dt) < 1.2);
    cx.lineWidth = 1;
    for (const [x, y, a] of geo.ripples) { cx.strokeStyle = tone("#dcebe6", 0.6 * (1 - a / 1.2)); cx.beginPath(); cx.ellipse(x, y, 4 + a * 22, 1 + a * 5, 0, 0, Math.PI * 2); cx.stroke(); }
    drawLantern(1110, 760, t);
    for (const [x, base, w, ph, shade] of geo.stalks) {
      const top = base - 1100, sw = y => sway(t, base, y, 26, ph) * 0.25;
      cx.strokeStyle = tone(mix("#2f5a35", "#7aa860", shade - 0.4)); cx.lineWidth = w; cx.lineCap = "butt";
      cx.beginPath(); cx.moveTo(x, base); for (let y = base; y > top; y -= 40) cx.lineTo(x + sw(y), y); cx.stroke();
      cx.strokeStyle = tone("#142816", 0.7); cx.lineWidth = 2;
      for (let y = base - 70; y > top; y -= 72) { const xx = x + sw(y); cx.beginPath(); cx.moveTo(xx - w / 2 - 1, y); cx.lineTo(xx + w / 2 + 1, y); cx.stroke(); }
      cx.fillStyle = tone(mix("#2e5a33", "#7aa860", shade - 0.3));
      for (let y = base - 300; y > top + 60; y -= 140) {
        const xx = x + sw(y);
        for (let k = 0; k < 4; k++) { const a = (k % 2 ? 1 : -1) * (0.5 + k * 0.18) + Math.sin(t * 1.4 + ph + k) * 0.12; cx.save(); cx.translate(xx, y); cx.rotate(a); cx.beginPath(); cx.ellipse(28, 0, 30, 4.5, 0, 0, Math.PI * 2); cx.fill(); cx.restore(); }
      }
    }
    drawGrass(geo, t, ["#3c6b3e", "#4e7d47", "#2d5131"]);
  }
  function drawPine(geo, t) {
    drawRidges(geo, true);
    cx.fillStyle = tone("#e6eef8"); cx.fillRect(-1200, 595, 4000, 14);
    const lg = cx.createLinearGradient(0, 605, 0, 735);
    lg.addColorStop(0, mix(light.sky[2], "#0e1630", 0.45)); lg.addColorStop(1, mix(light.sky[3], "#0e1630", 0.3)); cx.fillStyle = lg; cx.fillRect(-1200, 605, 4000, 130);
    const c = light.T.cel;
    for (let i = 0; i < 22; i++) {
      const y = 612 + i * 5.6, w = 18 + i * 3 + Math.sin(t * 1.6 + i) * 8;
      cx.fillStyle = rgba(c.core, (0.55 - i * 0.02) * light.celA);
      cx.fillRect(c.x - w / 2 + Math.sin(t * 0.8 + i * 1.7) * 4, y, w, 2);
    }
    cx.strokeStyle = tone("#dce6fa", 0.25); cx.lineWidth = 1; for (let i = 0; i < 6; i++) { cx.beginPath(); cx.moveTo(100 + i * 260, 640 + (i * 13) % 60); cx.lineTo(240 + i * 260, 646 + (i * 13) % 60); cx.stroke(); }
    const gg = cx.createLinearGradient(0, 730, 0, 900); gg.addColorStop(0, tone("#eef3fb")); gg.addColorStop(1, tone("#9eaecb")); cx.fillStyle = gg;
    cx.beginPath(); cx.moveTo(-1200, 1300); cx.lineTo(-1200, 740); for (let x = -1200; x <= 2800; x += 40) cx.lineTo(x, 735 + Math.sin(x * 0.006) * 8 + Math.sin(x * 0.019) * 4); cx.lineTo(2800, 1300); cx.fill();
    const px = 420, py = 760, s = y => sway(t, py, y, 3);
    cx.fillStyle = tone("#2a211a"); cx.beginPath(); cx.moveTo(px - 16, py); cx.lineTo(px - 6 + s(300), 300); cx.lineTo(px + 6 + s(300), 300); cx.lineTo(px + 16, py); cx.fill();
    const nd = tone("#1f3d2c"), sn = tone("#f4f8ff");
    for (let i = 0; i < 7; i++) {
      const y = 680 - i * 58, w = 230 - i * 26, off = (i % 2 ? 1 : -1) * 22 + s(y);
      cx.fillStyle = nd; cx.beginPath(); cx.ellipse(px + off, y, w, 30, (i % 2 ? 1 : -1) * 0.05, 0, Math.PI * 2); cx.fill();
      for (let k = -2; k <= 2; k++) { cx.beginPath(); cx.ellipse(px + off + k * w * 0.38, y + 10, w * 0.2, 22, 0, 0, Math.PI * 2); cx.fill(); }
      cx.fillStyle = sn; cx.beginPath(); cx.ellipse(px + off, y - 16, w * 0.92, 13, (i % 2 ? 1 : -1) * 0.05, Math.PI, Math.PI * 2); cx.fill();
    }
    drawGrass(geo, t, ["#7f8ca8", "#6b7896", "#9aa6bd"]);
  }

  function drawDunes(geo, t) {
    drawRidges(geo, false);
    const moonX = light.T.cel.x;
    geo.dunes.forEach((d, i) => {
      const pts = d.pts, lit = toneHex(d.col), haze = Math.max(0, 0.45 - i * 0.14) + cfg.fog * 0.12;
      fillRidge(pts, mix(lit, light.horizon, haze));
      // The side of each crest turned away from the sun or moon falls into shadow: a wedge between
      // the slope and a curve that runs from the crest down the face of the dune.
      cx.fillStyle = rgba(mix(toneHex("#2e2536"), light.horizon, haze * 0.6), 0.55);
      for (const c of d.crests) {
        const dir = c.x < moonX ? -1 : 1;
        let j = c.i; while (j + dir > 0 && j + dir < pts.length - 1 && pts[j + dir][1] >= pts[j][1] - 0.01) j += dir;
        const hx = pts[j][0], hy = pts[j][1]; if (Math.abs(hx - c.x) < 20) continue;
        cx.beginPath(); cx.moveTo(c.x, c.y);
        for (let q = c.i + dir; q !== j + dir; q += dir) cx.lineTo(pts[q][0], pts[q][1]);
        cx.quadraticCurveTo(c.x + (hx - c.x) * 0.12, hy + 170, c.x, c.y);
        cx.closePath(); cx.fill();
      }
      // soft fade to the next layer, and the crest line catching the light
      const top = Math.min(...d.crests.map(c => c.y)), g = cx.createLinearGradient(0, top + 60, 0, top + 300); g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, `rgba(10,8,14,${0.2 + i * 0.06})`);
      cx.fillStyle = g; cx.fillRect(-1200, top + 60, 4000, 400);
      cx.strokeStyle = rgba(accent, 0.18 + i * 0.05); cx.lineWidth = 1.2; cx.beginPath(); pts.forEach(([x, y], j) => (j ? cx.lineTo(x, y) : cx.moveTo(x, y))); cx.stroke();
      if (i === 1) {
        const tr = geo.tree; cx.strokeStyle = mix(toneHex("#1d1714"), light.horizon, 0.12); cx.lineCap = "round";
        for (const [x1, y1, x2, y2, w] of tr.segs) { cx.lineWidth = w * 0.7; cx.beginPath(); cx.moveTo(x1, y1); cx.lineTo(x2, y2); cx.stroke(); }
      }
    });
    // wind ripples in the near sand
    cx.lineWidth = 1.4; cx.lineCap = "round";
    for (const [x, y, w, v] of geo.ripples) {
      cx.strokeStyle = tone(v > 0.5 ? "#8e7656" : "#efd9b0", 0.28);
      cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x + w / 2, y - 5 - v * 4, x + w, y + 1); cx.stroke();
    }
  }
  function drawWeather(t, dt) {
    if (partKind !== cfg.weather) makeParts();
    const m = settings.gentle ? 0.35 : 1, step = dt * 60 * m;
    if (cfg.weather === "leaves") {
      for (const p of parts) {
        p.x += (0.6 + Math.sin(t + p.a) * 0.6) * p.v * step; p.y += p.v * 0.7 * step; p.a += dt * 1.6 * m;
        if (p.y > 920 || p.x > 2200) { p.y = -20 - Math.random() * 200; p.x = (PLACES[placeIdx].id === "maple" ? 150 : -300) + Math.random() * 900; }
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.a); cx.scale(1, Math.abs(Math.sin(p.a * 1.3)) * 0.8 + 0.2); cx.fillStyle = tone(p.c); cx.beginPath(); cx.ellipse(0, 0, p.s, p.s * 0.6, 0, 0, Math.PI * 2); cx.fill(); cx.restore();
      }
    } else if (cfg.weather === "rain") {
      cx.strokeStyle = tone("#d2e1e6", cfg.time === "night" ? 0.6 : 0.38); cx.lineWidth = 1.2; cx.beginPath();
      for (const p of parts) { p.y += p.v * step; p.x += p.v * 0.18 * step; if (p.y > 950) { p.y = -40 - Math.random() * 100; p.x = Math.random() * 2600 - 500; } cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.l * 0.18, p.y - p.l); }
      cx.stroke();
    } else if (cfg.weather === "sand") {
      cx.lineCap = "round"; cx.lineWidth = 1.2;
      for (const p of parts) {
        p.x += p.v * step; p.y += Math.sin(t * 2 + p.x * 0.01) * 0.15 * step;
        if (p.x > 2200) { p.x = -500 - Math.random() * 200; p.y = 560 + Math.random() * 360; }
        cx.strokeStyle = rgba(mix(toneHex("#e6cfa4"), "#e6cfa4", 0.35), p.a); cx.beginPath(); cx.moveTo(p.x, p.y); cx.lineTo(p.x - p.l, p.y + 1); cx.stroke();
      }
      band(800, 120, rgba(mix(toneHex("#d8bf94"), "#d8bf94", 0.3), 0.2)); band(700, 90, rgba(mix(toneHex("#d8bf94"), "#d8bf94", 0.3), 0.12));
    } else if (cfg.weather === "snow") {
      cx.fillStyle = tone("#f6f8ff");
      for (const p of parts) { p.y += p.v * step; p.a += dt * m; p.x += Math.sin(p.a) * 0.4 * m; if (p.y > 920) { p.y = -10; p.x = Math.random() * 2600 - 500; } cx.globalAlpha = Math.min(1, 0.5 + p.s * 0.15 + (cfg.time === "night" ? 0.2 : 0)); cx.beginPath(); cx.arc(p.x, p.y, p.s, 0, Math.PI * 2); cx.fill(); }
      cx.globalAlpha = 1;
    }
    if (hasFireflies()) {
      cx.save(); cx.globalCompositeOperation = "lighter";
      for (const f of FLIES) {
        const x = f.x + Math.sin(t * 0.3 * f.s + f.p) * 40, y = f.y + Math.sin(t * 0.5 * f.s + f.p * 2) * 18;
        const a = Math.max(0, Math.sin(t * 1.2 * f.s + f.p)) ** 3;
        const g = cx.createRadialGradient(x, y, 0, x, y, 14); g.addColorStop(0, `rgba(220,255,150,${0.9 * a})`); g.addColorStop(1, "rgba(220,255,150,0)");
        cx.fillStyle = g; cx.fillRect(x - 14, y - 14, 28, 28);
      }
      cx.restore();
    }
  }
  function hasFireflies() { return cfg.time === "night" && cfg.weather === "clear" && PLACES[placeIdx].id !== "pine" && PLACES[placeIdx].id !== "dunes"; }
  function drawFog(t) {
    if (!cfg.fog) return;
    const a = cfg.fog === 2 ? 0.34 : 0.18;
    for (const b of BANKS) {
      const x = ((b.x + t * b.v * (settings.gentle ? 0.3 : 1)) % 2800) - 600;
      const g = cx.createRadialGradient(x, b.y, 0, x, b.y, b.r); g.addColorStop(0, rgba(light.fogCol, a)); g.addColorStop(1, rgba(light.fogCol, 0));
      cx.fillStyle = g; cx.fillRect(x - b.r, b.y - b.r, b.r * 2, b.r * 2);
    }
    band(640, 160, rgba(light.fogCol, a * 0.9));
    cx.fillStyle = rgba(light.fogCol, cfg.fog * 0.06); cx.fillRect(-1200, -1200, 4000, 3200);
  }

  /* Ren: the retired ronin in the straw hat, the sword laid in the grass beside him. */
  function drawRen(t, b, w1, w2, w3, look) {
    // shadow
    cx.fillStyle = "rgba(0,0,0,0.32)"; cx.beginPath(); cx.ellipse(40, 4, 160, 16, 0, 0, Math.PI * 2); cx.fill();
    // sheathed sword laid beside, never drawn
    cx.lineCap = "round";
    cx.strokeStyle = tone("#141114"); cx.lineWidth = 8; cx.beginPath(); cx.moveTo(84, 1); cx.lineTo(206, -7); cx.stroke();
    cx.strokeStyle = tone("#2b2420"); cx.lineWidth = 7; cx.beginPath(); cx.moveTo(48, 4); cx.lineTo(78, 1.5); cx.stroke();
    cx.strokeStyle = tone("#d8cfb8", 0.7); cx.lineWidth = 1; for (let k = 0; k < 4; k++) { cx.beginPath(); cx.moveTo(52 + k * 7, 1); cx.lineTo(56 + k * 7, 6); cx.stroke(); }
    cx.fillStyle = tone("#a8874a"); cx.beginPath(); cx.ellipse(80, 1, 3, 9, -0.06, 0, Math.PI * 2); cx.fill();
    // hakama, legs crossed
    cx.fillStyle = tone("#2b2f3a"); cx.beginPath(); cx.moveTo(-92, 2); cx.quadraticCurveTo(-98, -26, -56, -36); cx.lineTo(60, -36); cx.quadraticCurveTo(100, -26, 94, 2); cx.closePath(); cx.fill();
    cx.strokeStyle = tone("#1c1f27"); cx.lineWidth = 2; cx.beginPath(); cx.moveTo(-60, -20); cx.quadraticCurveTo(-20, -8, 0, -22); cx.moveTo(10, -20); cx.quadraticCurveTo(40, -6, 70, -18); cx.stroke();
    // haori (jacket), breathing
    cx.fillStyle = tone("#2e3d63"); cx.beginPath(); cx.moveTo(-58, -28); cx.bezierCurveTo(-68, -80, -54, -120 - b, -24, -130 - b); cx.lineTo(26, -130 - b); cx.bezierCurveTo(54, -118 - b, 64, -80, 58, -28); cx.closePath(); cx.fill();
    cx.fillStyle = tone("#7a4b2a"); cx.fillRect(-57, -46, 114, 8);
    // a small crest on the back
    cx.strokeStyle = tone("#e8e0cc", 0.75); cx.lineWidth = 1.6; cx.beginPath(); cx.arc(0, -100 - b, 7, 0, Math.PI * 2); cx.stroke();
    cx.fillStyle = tone("#e8e0cc", 0.75); for (let k = 0; k < 3; k++) { const a = k * 2.094 - 1.57; cx.beginPath(); cx.arc(Math.cos(a) * 3.2, -100 - b + Math.sin(a) * 3.2, 1.6, 0, Math.PI * 2); cx.fill(); }
    // sleeves, stirring in the wind
    const sl = tone("#28365a");
    cx.fillStyle = sl; cx.beginPath(); cx.moveTo(-36, -122 - b); cx.quadraticCurveTo(-82, -104, -84 + w1 * 0.3, -44); cx.lineTo(-56, -38); cx.quadraticCurveTo(-50, -84, -26, -108 - b); cx.closePath(); cx.fill();
    cx.beginPath(); cx.moveTo(36, -122 - b); cx.quadraticCurveTo(80, -104, 84 + w1 * 0.2, -44); cx.lineTo(58, -38); cx.quadraticCurveTo(52, -84, 28, -108 - b); cx.closePath(); cx.fill();
    cx.fillStyle = tone("#c79a76"); cx.beginPath(); cx.ellipse(-70, -36, 8, 5, 0.2, 0, Math.PI * 2); cx.fill(); cx.beginPath(); cx.ellipse(72, -36, 8, 5, -0.2, 0, Math.PI * 2); cx.fill();
    // collar and head
    cx.fillStyle = tone("#ddd3c2"); cx.beginPath(); cx.moveTo(-24, -129 - b); cx.lineTo(-8, -122 - b); cx.lineTo(-28, -114 - b); cx.closePath(); cx.fill();
    cx.fillStyle = tone("#16110f"); cx.beginPath(); cx.arc(-4, -146 - b, 18, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = tone("#c99a78"); cx.beginPath(); cx.ellipse(-17 + look, -142 - b, 6, 11, 0, 0, Math.PI * 2); cx.fill();
    // straw kasa hat with weave lines
    const rimY = -156 - b, ap = -194 - b;
    cx.fillStyle = tone("#b2945c"); cx.beginPath(); cx.moveTo(-82, rimY + 4); cx.quadraticCurveTo(-6, ap - 8, 70, rimY + 4); cx.quadraticCurveTo(-6, rimY + 15, -82, rimY + 4); cx.fill();
    cx.strokeStyle = tone("#8a7046"); cx.lineWidth = 1;
    for (let k = -4; k <= 4; k++) { cx.beginPath(); cx.moveTo(-6, ap + 4); cx.quadraticCurveTo(-6 + k * 10, rimY - 10, -6 + k * 18, rimY + 7); cx.stroke(); }
    cx.strokeStyle = tone("#6f5a38"); cx.lineWidth = 2; cx.beginPath(); cx.moveTo(-82, rimY + 4); cx.quadraticCurveTo(-6, rimY + 15, 70, rimY + 4); cx.stroke();
    // hat cord fluttering behind
    cx.strokeStyle = tone("#8a2f2a"); cx.lineWidth = 2.2; cx.beginPath(); cx.moveTo(18, rimY + 10); cx.bezierCurveTo(38, rimY + 18 + w1, 58, rimY + 8 + w2, 82, rimY + 16 + w3); cx.stroke();
    // rim light from the scene's accent
    cx.strokeStyle = rgba(accent, 0.5); cx.lineWidth = 1.6;
    cx.beginPath(); cx.moveTo(-82, rimY + 4); cx.quadraticCurveTo(-6, ap - 8, 70, rimY + 4); cx.stroke();
    cx.beginPath(); cx.moveTo(-36, -122 - b); cx.quadraticCurveTo(-82, -104, -84 + w1 * 0.3, -44); cx.stroke();
  }

  /* The ronin: a lone wanderer in black, a short earth-coloured cloak over his left shoulder,
     a red armband on his right upper arm, a flat black triangular hat with a sharp point. He sits in the dunes, facing the scene. */
  function drawRonin(t, b, w1, w2, w3, look) {
    // shadow
    cx.fillStyle = "rgba(0,0,0,0.32)"; cx.beginPath(); cx.ellipse(10, 4, 150, 15, 0, 0, Math.PI * 2); cx.fill();
    cx.lineCap = "round"; cx.lineJoin = "round";
    // slim black trousers, legs crossed; boot toes show at the knees
    cx.fillStyle = tone("#17171b"); cx.beginPath(); cx.moveTo(-86, 0); cx.quadraticCurveTo(-92, -22, -48, -32); cx.lineTo(50, -32); cx.quadraticCurveTo(94, -22, 88, 0); cx.closePath(); cx.fill();
    cx.strokeStyle = tone("#0c0c0f"); cx.lineWidth = 2; cx.beginPath(); cx.moveTo(-58, -16); cx.quadraticCurveTo(-24, -6, -2, -20); cx.moveTo(8, -18); cx.quadraticCurveTo(40, -6, 66, -16); cx.stroke();
    cx.fillStyle = tone("#0b0b0d"); cx.beginPath(); cx.ellipse(-84, -6, 12, 8, -0.3, 0, Math.PI * 2); cx.fill(); cx.beginPath(); cx.ellipse(86, -6, 12, 8, 0.3, 0, Math.PI * 2); cx.fill();
    cx.strokeStyle = tone("#4a4744", 0.5); cx.lineWidth = 1.2; cx.beginPath(); cx.arc(-84, -6, 10, 3.6, 4.6); cx.stroke(); cx.beginPath(); cx.arc(86, -6, 10, 4.8, 5.8); cx.stroke();
    // slim black turtleneck, breathing
    cx.fillStyle = tone("#1b1b20"); cx.beginPath(); cx.moveTo(-42, -30); cx.bezierCurveTo(-48, -70, -46, -112 - b, -18, -124 - b); cx.lineTo(20, -124 - b); cx.bezierCurveTo(48, -112 - b, 50, -70, 44, -30); cx.closePath(); cx.fill();
    cx.strokeStyle = tone("#101014"); cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(4, -116 - b); cx.quadraticCurveTo(0, -80, 6, -36); cx.moveTo(-30, -60); cx.quadraticCurveTo(-14, -52, -4, -58); cx.stroke();
    // arms, slim sleeves down to the knees, black gloves
    const sl = tone("#19191e");
    cx.fillStyle = sl; cx.beginPath(); cx.moveTo(-26, -120 - b); cx.quadraticCurveTo(-58, -108, -66 + w1 * 0.1, -44); cx.lineTo(-50, -40); cx.quadraticCurveTo(-44, -84, -20, -104 - b); cx.closePath(); cx.fill();
    cx.beginPath(); cx.moveTo(28, -120 - b); cx.quadraticCurveTo(60, -108, 68, -44); cx.lineTo(52, -40); cx.quadraticCurveTo(46, -84, 22, -104 - b); cx.closePath(); cx.fill();
    cx.fillStyle = tone("#0a0a0c"); cx.beginPath(); cx.ellipse(-60, -36, 9, 6, 0.25, 0, Math.PI * 2); cx.fill(); cx.beginPath(); cx.ellipse(62, -36, 9, 6, -0.25, 0, Math.PI * 2); cx.fill();
    // katana at his left hip, sheathed, the end of the scabbard showing behind him
    cx.strokeStyle = tone("#0e0d10"); cx.lineWidth = 7; cx.beginPath(); cx.moveTo(-30, -30); cx.lineTo(-148, -4); cx.stroke();
    cx.strokeStyle = tone("#6b625a", 0.45); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(-40, -31); cx.lineTo(-146, -8); cx.stroke();
    cx.strokeStyle = tone("#5a4c3a"); cx.lineWidth = 3; cx.beginPath(); cx.moveTo(-40, -34); cx.lineTo(-38, -24); cx.stroke();
    // the harness of a compact chest pack, worn on the front: from behind, only its straps show,
    // crossing in an X between his shoulder blades, with a small ring where they meet
    cx.strokeStyle = tone("#2d2c31"); cx.lineWidth = 4.5; cx.lineCap = "butt";
    cx.beginPath(); cx.moveTo(-24, -118 - b); cx.quadraticCurveTo(0, -96 - b * 0.6, 40, -64); cx.moveTo(26, -118 - b); cx.quadraticCurveTo(2, -96 - b * 0.6, -38, -64); cx.stroke();
    cx.strokeStyle = tone("#3a393f"); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(-24, -116 - b); cx.quadraticCurveTo(0, -94 - b * 0.6, 40, -62); cx.stroke();
    cx.strokeStyle = tone("#55524f"); cx.lineWidth = 1.6; cx.beginPath(); cx.arc(1, -95 - b * 0.6, 3.6, 0, Math.PI * 2); cx.stroke();
    cx.lineCap = "round";
    // turtleneck collar
    cx.fillStyle = tone("#222228"); cx.beginPath(); cx.moveTo(-16, -122 - b); cx.quadraticCurveTo(0, -116 - b, 16, -122 - b); cx.lineTo(14, -134 - b); cx.quadraticCurveTo(0, -130 - b, -14, -134 - b); cx.closePath(); cx.fill();
    // head from behind: black hair down the middle, the shaved sides a shade lighter, ear lost in shadow
    cx.fillStyle = tone("#34302e"); cx.beginPath(); cx.arc(-1, -147 - b, 16, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = tone("#0d0b0b"); cx.beginPath(); cx.moveTo(-9, -162 - b); cx.quadraticCurveTo(-11, -146 - b, -6, -133 - b); cx.lineTo(4, -133 - b); cx.quadraticCurveTo(9, -146 - b, 7, -162 - b); cx.closePath(); cx.fill();
    cx.fillStyle = tone("#1c1715"); cx.beginPath(); cx.ellipse(-16 + look * 0.4, -145 - b, 4, 8, 0, 0, Math.PI * 2); cx.fill();
    // half-cropped cloak, dark earth, draped over his left shoulder; the hem stirs in the wind
    cx.fillStyle = tone("#4e3f2e"); cx.beginPath(); cx.moveTo(-10, -132 - b); cx.quadraticCurveTo(-40, -130 - b, -52, -114 - b);
    cx.quadraticCurveTo(-62, -92, -64 + w1 * 0.4, -66); cx.lineTo(-50 + w2 * 0.3, -70); cx.lineTo(-38 + w1 * 0.2, -62); cx.lineTo(-24, -74); cx.lineTo(-10, -70);
    cx.quadraticCurveTo(-4, -100 - b, -2, -124 - b); cx.closePath(); cx.fill();
    cx.strokeStyle = tone("#382c20"); cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(-28, -124 - b); cx.quadraticCurveTo(-38, -100, -44, -72); cx.moveTo(-14, -120 - b); cx.quadraticCurveTo(-18, -96, -24, -76); cx.stroke();
    cx.strokeStyle = tone("#6a5640", 0.6); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(-10, -132 - b); cx.quadraticCurveTo(-40, -130 - b, -52, -114 - b); cx.stroke();
    // the red armband high on his right arm, its tied ends lifting in the wind:
    // with the hat, the one thing you know him by, and the only strong colour on him
    { // wrapped across the arm, square to the way it hangs, a little round where it turns out of sight
      const o = -b * 0.5;
      cx.fillStyle = tone("#a3212a"); cx.beginPath(); cx.moveTo(41, -90 + o); cx.quadraticCurveTo(49, -95 + o, 54.5, -97 + o); cx.lineTo(57.5, -90.5 + o); cx.quadraticCurveTo(51, -88 + o, 44, -83.5 + o); cx.closePath(); cx.fill();
      cx.strokeStyle = tone("#6e1218"); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(42.5, -86.8 + o); cx.quadraticCurveTo(50, -91 + o, 56, -93.8 + o); cx.stroke();
      cx.strokeStyle = tone("#a3212a"); cx.lineWidth = 2.2;
      cx.beginPath(); cx.moveTo(56, -94 + o); cx.quadraticCurveTo(64, -95 + w2 * 0.3, 72 + w1 * 0.4, -90 + w3 * 0.4); cx.stroke();
      cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(56.5, -92 + o); cx.quadraticCurveTo(63, -86 + w3 * 0.25, 69 + w2 * 0.3, -80 + w1 * 0.3); cx.stroke();
      cx.strokeStyle = rgba(accent, 0.45); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(41, -90 + o); cx.quadraticCurveTo(49, -95 + o, 54.5, -97 + o); cx.stroke();
    }
    // the black hat: a flat triangle about as wide as Ren's, straight sides rising to a sharp point
    const rimY = -152 - b, ap = rimY - 34, tipX = -4, HW = 78, L = tipX - HW, Rr = tipX + HW;
    cx.fillStyle = tone("#121114"); cx.beginPath(); cx.moveTo(L, rimY); cx.lineTo(tipX, ap); cx.lineTo(Rr, rimY); cx.quadraticCurveTo(tipX, rimY + 5, L, rimY); cx.closePath(); cx.fill();
    cx.strokeStyle = tone("#2a282d"); cx.lineWidth = 1;
    for (let k = -6; k <= 6; k++) { cx.beginPath(); cx.moveTo(tipX, ap + 4); cx.lineTo(tipX + k * HW / 6.4, rimY + 1); cx.stroke(); }
    cx.strokeStyle = tone("#08080a"); cx.lineWidth = 2.6; cx.beginPath(); cx.moveTo(L, rimY); cx.quadraticCurveTo(tipX, rimY + 5, Rr, rimY); cx.stroke();
    cx.fillStyle = tone("#08080a"); cx.beginPath(); cx.moveTo(tipX - 3, ap + 7); cx.lineTo(tipX, ap - 4); cx.lineTo(tipX + 3, ap + 7); cx.closePath(); cx.fill(); // the point itself
    // a dark hat cord, fluttering behind
    cx.strokeStyle = tone("#262220"); cx.lineWidth = 1.8; cx.beginPath(); cx.moveTo(14, rimY + 4); cx.bezierCurveTo(34, rimY + 12 + w1, 54, rimY + 4 + w2, 78, rimY + 12 + w3); cx.stroke();
    // rim light from the scene's accent: hat brim and the cloak's shoulder
    cx.strokeStyle = rgba(accent, 0.55); cx.lineWidth = 1.6;
    cx.beginPath(); cx.moveTo(L, rimY); cx.lineTo(tipX, ap - 4); cx.lineTo(Rr, rimY); cx.stroke();
    cx.beginPath(); cx.moveTo(-10, -132 - b); cx.quadraticCurveTo(-40, -130 - b, -52, -114 - b); cx.quadraticCurveTo(-62, -92, -64 + w1 * 0.4, -66); cx.stroke();
  }

  /* The ronin years ago, in a memory, before the hat and the desert: the undercut bare, a cropped
     dark brown jacket with a high collar, a pistol in his waistband at six o'clock with the grip
     turned to his right, and a red thread tied on his left wrist (drawn by roninThread, after the
     memory's sepia, so it keeps its colour). */
  function drawRoninPast(t, b, w1, w2, w3, look) {
    // a memory keeps most of its own colour, whatever the light is like tonight
    const tone = h => mix(toneHex(h), h, 0.65);
    cx.fillStyle = "rgba(0,0,0,0.32)"; cx.beginPath(); cx.ellipse(10, 4, 140, 15, 0, 0, Math.PI * 2); cx.fill();
    cx.lineCap = "round"; cx.lineJoin = "round";
    // dark trousers, legs crossed, boots at the knees
    cx.fillStyle = tone("#1c1a19"); cx.beginPath(); cx.moveTo(-86, 0); cx.quadraticCurveTo(-92, -22, -48, -32); cx.lineTo(50, -32); cx.quadraticCurveTo(94, -22, 88, 0); cx.closePath(); cx.fill();
    cx.strokeStyle = tone("#0f0e0d"); cx.lineWidth = 2; cx.beginPath(); cx.moveTo(-58, -16); cx.quadraticCurveTo(-24, -6, -2, -20); cx.moveTo(8, -18); cx.quadraticCurveTo(40, -6, 66, -16); cx.stroke();
    cx.fillStyle = tone("#0d0c0b"); cx.beginPath(); cx.ellipse(-84, -6, 12, 8, -0.3, 0, Math.PI * 2); cx.fill(); cx.beginPath(); cx.ellipse(86, -6, 12, 8, 0.3, 0, Math.PI * 2); cx.fill();
    // dark shirt under the jacket, showing between its cropped hem and the belt
    cx.fillStyle = tone("#2a2623"); cx.beginPath(); cx.moveTo(-42, -30); cx.bezierCurveTo(-48, -70, -46, -112 - b, -18, -124 - b); cx.lineTo(20, -124 - b); cx.bezierCurveTo(48, -112 - b, 50, -70, 44, -30); cx.closePath(); cx.fill();
    // belt
    cx.fillStyle = tone("#121110"); cx.fillRect(-43, -38, 87, 7);
    // the pistol, tucked in the waistband at six o'clock: the back of the slide at the belt, the grip rising out of it and turned to his right
    cx.save(); cx.translate(2, -36); cx.rotate(0.5); // grip leaning out toward his right side
    // the rear of the slide and the beavertail, just showing above the belt
    cx.fillStyle = tone("#0c0c0d"); cx.beginPath(); cx.roundRect(-9, -3, 18, 7, 1.5); cx.fill();
    // the grip, rising out of the waistband, a touch wider at the base of the magazine
    cx.beginPath(); cx.moveTo(-5, -1); cx.lineTo(-7, -27); cx.quadraticCurveTo(-7, -30, -4, -30); cx.lineTo(6, -30); cx.quadraticCurveTo(8, -30, 8, -27); cx.lineTo(6, -1); cx.closePath(); cx.fill();
    cx.strokeStyle = tone("#3a3836"); cx.lineWidth = 0.8; for (let k = 0; k < 5; k++) { cx.beginPath(); cx.moveTo(-4.5, -24 + k * 4.4); cx.lineTo(4.5, -24 + k * 4.4); cx.stroke(); }
    cx.strokeStyle = rgba(mix(accent, "#c8b8a0", 0.5), 0.75); cx.lineWidth = 1; cx.beginPath(); cx.moveTo(-5, -1); cx.lineTo(-7, -27); cx.quadraticCurveTo(-7, -30, -4, -30); cx.lineTo(6, -30); cx.stroke();
    cx.restore();
    // cropped dark brown jacket, ending high above the belt
    const jk = tone("#5a3d27"), jk2 = tone("#3a2719");
    cx.fillStyle = jk; cx.beginPath(); cx.moveTo(-45, -56); cx.bezierCurveTo(-48, -84, -46, -114 - b, -18, -126 - b); cx.lineTo(20, -126 - b); cx.bezierCurveTo(48, -114 - b, 50, -84, 47, -56);
    cx.quadraticCurveTo(1, -50, -45, -56); cx.closePath(); cx.fill();
    cx.strokeStyle = jk2; cx.lineWidth = 2.4; cx.beginPath(); cx.moveTo(-45, -57); cx.quadraticCurveTo(1, -51, 47, -57); cx.stroke();
    cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(1, -118 - b); cx.lineTo(1, -54); cx.moveTo(-30, -112 - b); cx.quadraticCurveTo(-34, -86, -30, -58); cx.moveTo(32, -112 - b); cx.quadraticCurveTo(36, -86, 32, -58); cx.stroke();
    // sleeves, brown, down to dark cuffs; bare hands lost in shadow
    cx.fillStyle = jk; cx.beginPath(); cx.moveTo(-26, -122 - b); cx.quadraticCurveTo(-58, -110, -66, -48); cx.lineTo(-50, -44); cx.quadraticCurveTo(-44, -86, -20, -106 - b); cx.closePath(); cx.fill();
    cx.beginPath(); cx.moveTo(28, -122 - b); cx.quadraticCurveTo(60, -110, 68, -48); cx.lineTo(52, -44); cx.quadraticCurveTo(46, -86, 22, -106 - b); cx.closePath(); cx.fill();
    cx.strokeStyle = jk2; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(-66, -48); cx.lineTo(-50, -44); cx.moveTo(68, -48); cx.lineTo(52, -44); cx.stroke();
    cx.fillStyle = tone("#1a1411"); cx.beginPath(); cx.ellipse(-60, -37, 8, 6, 0.25, 0, Math.PI * 2); cx.fill(); cx.beginPath(); cx.ellipse(62, -37, 8, 6, -0.25, 0, Math.PI * 2); cx.fill();
    // high, stand-up collar
    cx.fillStyle = jk; cx.beginPath(); cx.moveTo(-19, -124 - b); cx.quadraticCurveTo(0, -118 - b, 21, -124 - b); cx.lineTo(18, -142 - b); cx.quadraticCurveTo(0, -137 - b, -16, -142 - b); cx.closePath(); cx.fill();
    cx.strokeStyle = jk2; cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(-16, -142 - b); cx.quadraticCurveTo(0, -137 - b, 18, -142 - b); cx.stroke();
    // bare head: the undercut, shaved sides a shade lighter, the longer black hair on top swept back
    cx.fillStyle = tone("#4a433d"); cx.beginPath(); cx.arc(0, -156 - b, 16, 0, Math.PI * 2); cx.fill();
    cx.fillStyle = tone("#0d0b0b"); cx.beginPath(); cx.moveTo(-15, -160 - b); cx.quadraticCurveTo(-16, -176 - b, 0, -177 - b); cx.quadraticCurveTo(16, -176 - b, 15, -160 - b);
    cx.quadraticCurveTo(9, -152 - b, 6, -144 - b); cx.lineTo(-5, -144 - b); cx.quadraticCurveTo(-9, -152 - b, -15, -160 - b); cx.closePath(); cx.fill();
    cx.strokeStyle = tone("#2a2421"); cx.lineWidth = 1; for (const k of [-3, 3]) { cx.beginPath(); cx.moveTo(k * 1.6, -173 - b); cx.quadraticCurveTo(k * 1.2, -160 - b, k * 0.5, -148 - b); cx.stroke(); }
    cx.fillStyle = tone("#2a2320"); cx.beginPath(); cx.ellipse(-14.5 + look * 0.3, -154 - b, 2.6, 6, 0, 0, Math.PI * 2); cx.fill(); cx.beginPath(); cx.ellipse(14.5 + look * 0.3, -154 - b, 2.6, 6, 0, 0, Math.PI * 2); cx.fill();
    // rim light from the scene: the collar and the left shoulder
    cx.strokeStyle = rgba(accent, 0.45); cx.lineWidth = 1.4; cx.beginPath(); cx.moveTo(-16, -142 - b); cx.lineTo(-19, -124 - b); cx.quadraticCurveTo(-46, -116 - b, -48, -84); cx.stroke();
    cx.beginPath(); cx.arc(0, -160 - b, 16.5, 3.4, 4.4); cx.stroke();
  }
  function roninThread(t, b, w1, w2, w3) {
    cx.lineCap = "round";
    cx.strokeStyle = "#a3212a"; cx.lineWidth = 1.8; cx.beginPath(); cx.moveTo(-66, -45); cx.quadraticCurveTo(-58, -41, -51, -46); cx.stroke();
    cx.strokeStyle = "#8c1b22"; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(-55, -44); cx.quadraticCurveTo(-52, -39 + w2 * 0.15, -49, -35 + w2 * 0.2); cx.moveTo(-54, -44); cx.quadraticCurveTo(-55, -38, -54 + w3 * 0.1, -33); cx.stroke();
  }

  /* The guide sits beside you, in the foreground, facing the scene: Ren in most places, the ronin in the dunes. */
  function guideXf(t) {
    if (t - panelCheck > 0.25) { panelCheck = t; const p = document.getElementById("panel"); panelTop = p ? p.getBoundingClientRect().top : vh; }
    const narrow = vw < 1100;
    const s = Math.min(1.2, Math.max(0.5, vh / 900)) * (narrow ? 0.62 : 0.9);
    const x = vw - 180 * s - (cam.x - 800) * 0.025, y = narrow ? Math.min(vh - 8, panelTop - 4) : vh - 14 * s;
    const b = Math.sin(t * 0.8) * 1.6, w1 = Math.sin(t * 2.1) * 6, w2 = Math.sin(t * 2.7 + 1) * 8, w3 = Math.sin(t * 3.3 + 2) * 10;
    const look = Math.max(-1, Math.min(1, (cam.tx - 800) / 450)) * 6;
    return [x, y, s, [t, b, w1, w2, w3, look]];
  }
  const inMemory = () => PLACES[placeIdx].guide === "ronin" && memory.v > 0.5;
  function drawGuide(t, fn) {
    if (!settings.ren) return;
    const [x, y, s, args] = guideXf(t);
    cx.save(); cx.translate(x, y); cx.scale(s, s);
    (fn || (PLACES[placeIdx].guide !== "ronin" ? drawRen : inMemory() ? drawRoninPast : drawRonin))(...args);
    cx.restore();
  }


  /* ---------- camera ---------- */
  const baseScale = () => Math.max(vw / W, vh / H) * cam.z;
  function clampCam() {
    const bs = baseScale(), hw = vw / 2 / bs, hh = vh / 2 / bs;
    cam.tx = Math.min(Math.max(cam.tx, -300 + hw), 1900 - hw); cam.ty = Math.min(Math.max(cam.ty, hh), 900 - hh);
  }
  function camTo(x, y, z) {
    cam.rx = cam.tx = x; cam.ry = cam.ty = y; cam.rz = cam.tz = z;
    if (settings.gentle) { cam.x = x; cam.y = y; cam.z = z; }
  }
  // Looking around: the gaze follows your hand with a little weight, resists as it strays
  // from the subject, and when you let go it drifts slowly back to what you were looking at.
  const looked = () => { lastLook = performance.now() / 1000; if (onLook) onLook(); };
  function nudge(dx, dy) {
    const pull = v => 1 / (1 + Math.abs(v) / 260);
    cam.tx += dx * pull(cam.tx - cam.rx); cam.ty += dy * pull(cam.ty - cam.ry);
    clampCam(); looked();
  }
  const pointers = new Map(); let pinch = 0;
  cv.addEventListener("pointerdown", e => { pointers.set(e.pointerId, [e.clientX, e.clientY]); cv.setPointerCapture(e.pointerId); cv.classList.add("looking"); holding = true; });
  cv.addEventListener("pointermove", e => {
    if (!pointers.has(e.pointerId)) return;
    const [px, py] = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) cam.tz = Math.min(2.2, Math.max(1, cam.tz * d / pinch)); pinch = d; clampCam(); looked();
    } else {
      const bs = baseScale(); nudge(-(e.clientX - px) / bs, -(e.clientY - py) / bs);
    }
  });
  const up = e => {
    pointers.delete(e.pointerId); if (pointers.size < 2) pinch = 0;
    if (!pointers.size) { cv.classList.remove("looking"); holding = false; lastLook = performance.now() / 1000; }
  };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", e => { e.preventDefault(); cam.tz = Math.min(2.2, Math.max(1, cam.tz * (e.deltaY < 0 ? 1.08 : 0.93))); clampCam(); looked(); }, { passive: false });
  addEventListener("keydown", e => {
    if (e.target.closest && e.target.closest("input, textarea, [role=dialog]")) return;
    const step = 70 / cam.z, map = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (!map[e.key]) return;
    e.preventDefault(); nudge(map[e.key][0], map[e.key][1]);
  });

  function resize() { dpr = Math.min(2, devicePixelRatio || 1); vw = innerWidth; vh = innerHeight; cv.width = vw * dpr; cv.height = vh * dpr; }
  addEventListener("resize", resize); resize();

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = now / 1000;
    // Drift back to the subject once you let go: a short pause, then a slow, eased return.
    if (!holding && t - lastLook > 0.6 && (cam.tx !== cam.rx || cam.ty !== cam.ry || cam.tz !== cam.rz)) {
      if (settings.gentle) { cam.tx = cam.rx; cam.ty = cam.ry; cam.tz = cam.rz; }
      else {
        const r = 1 - Math.pow(0.45, dt);
        cam.tx += (cam.rx - cam.tx) * r; cam.ty += (cam.ry - cam.ty) * r; cam.tz += (cam.rz - cam.tz) * r;
        if (Math.abs(cam.tx - cam.rx) + Math.abs(cam.ty - cam.ry) < 0.5 && Math.abs(cam.tz - cam.rz) < 0.002) { cam.tx = cam.rx; cam.ty = cam.ry; cam.tz = cam.rz; }
      }
    }
    // The view follows its heading with weight: quicker under your hand, slower when gliding on its own.
    const k = settings.gentle ? 1 : 1 - Math.pow(holding ? 0.004 : 0.12, dt);
    cam.x += (cam.tx - cam.x) * k; cam.y += (cam.ty - cam.y) * k; cam.z += (cam.tz - cam.z) * k;
    const bs = baseScale(), hw = vw / 2 / bs, hh = vh / 2 / bs;
    const vx = Math.min(Math.max(cam.x, -300 + hw), 1900 - hw), vy = Math.min(Math.max(cam.y, hh), 900 - hh);
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.save(); cx.translate(vw / 2, vh / 2); cx.scale(bs, bs); cx.translate(-vx, -vy);
    const geo = GEO[placeIdx];
    drawSky(t);
    if (geo.id === "maple") drawMaple(geo, t); else if (geo.id === "bamboo") drawBamboo(geo, t, dt); else if (geo.id === "dunes") drawDunes(geo, t); else drawPine(geo, t);
    drawWeather(t, dt);
    drawFog(t);
    cx.restore();
    const mt = memory.on ? 1 : 0;
    memory.v += (mt - memory.v) * (settings.gentle ? 1 : 1 - Math.pow(0.02, dt));
    if (Math.abs(memory.v - mt) < 0.002) memory.v = mt;
    // In a memory the place turns to old sepia; the ronin's past self is drawn over it in his own
    // muted colours, so the brown jacket and the pistol still read, and the red thread stays red.
    if (memory.v > 0) sepia(memory.v, t);
    drawGuide(t);
    if (inMemory()) drawGuide(t, roninThread);
    const vg = cx.createRadialGradient(vw / 2, vh * 0.45, Math.min(vw, vh) * 0.35, vw / 2, vh / 2, Math.max(vw, vh) * 0.8);
    vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, `rgba(0,0,0,${0.5 + memory.v * 0.25})`); cx.fillStyle = vg; cx.fillRect(0, 0, vw, vh);
    if (fade > 0) { cx.fillStyle = `rgba(8,9,12,${fade})`; cx.fillRect(0, 0, vw, vh); fade = Math.max(0, fade - dt * 1.6); }
    requestAnimationFrame(frame);
  }

  return {
    start() { requestAnimationFrame(frame); },
    set(i, c, acc) { const changed = i !== placeIdx; placeIdx = i; cfg = Object.assign({}, c); accent = acc; computeLight(); if (changed) fade = settings.gentle ? 0.4 : 0.9; },
    flash() { fade = settings.gentle ? 0.3 : 0.6; },
    memory(on) { if (memory.on !== !!on) { memory.on = !!on; fade = settings.gentle ? 0.4 : 0.85; } },
    camTo, camHome() { camTo(800, 450, 1); },
    celCam() { const c = TIMES[cfg.time].cel; return [c.x, c.y + 60, 1.45]; },
    hasFireflies, set onLook(fn) { onLook = fn; },
  };
})();
