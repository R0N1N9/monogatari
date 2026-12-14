"use strict";
/* Keepsakes: a finished poem as a picture to keep or share. The painted scene (as it is on screen,
   guide and all) fills the card; the poem sits over the sky in brush type, with the place, the date
   and a small red seal. Rendered on a canvas at 1600 x 1000, saved as PNG. */
const Keepsake = (() => {
  const W = 1600, H = 1000;

  async function fonts() {
    if (!document.fonts || !document.fonts.load) return;
    try { await Promise.all(["600 64px 'Shippori Mincho'", "400 22px 'Zen Kaku Gothic New'"].map(f => document.fonts.load(f))); } catch {}
  }

  // Draw the live scene canvas into the card, cropped to fill it, keeping the right side (where the guide sits).
  function drawScene(x, src) {
    const sw = src.width, sh = src.height, k = Math.max(W / sw, H / sh), dw = sw * k, dh = sh * k;
    x.drawImage(src, W - dw + (dw - W) * 0.25, (H - dh) / 2, dw, dh);
  }

  function seal(x, cx, cy, s, glyphs) {
    x.save(); x.translate(cx, cy); x.rotate(-0.04);
    x.fillStyle = "#a3212a"; x.globalAlpha = 0.92;
    x.beginPath(); x.roundRect(-s / 2, -s / 2, s, s, s * 0.12); x.fill();
    x.globalAlpha = 1; x.fillStyle = "#f6ecd8"; x.textAlign = "center"; x.textBaseline = "middle";
    const g = [...glyphs];
    if (g.length === 1) { x.font = `600 ${s * 0.62}px 'Shippori Mincho', serif`; x.fillText(g[0], 0, s * 0.03); }
    else { x.font = `600 ${s * 0.38}px 'Shippori Mincho', serif`; x.fillText(g[0], 0, -s * 0.2); x.fillText(g[1], 0, s * 0.24); }
    x.restore();
  }

  /** p: { lines[], place, date, meta, mon } -> canvas */
  async function render(p) {
    await fonts();
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    drawScene(x, document.getElementById("scene"));
    // a soft darkening behind the words, and a warm paper edge
    let g = x.createRadialGradient(W * 0.42, H * 0.36, 60, W * 0.42, H * 0.36, W * 0.62);
    g.addColorStop(0, "rgba(8,9,12,0.62)"); g.addColorStop(1, "rgba(8,9,12,0.12)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    g = x.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, "rgba(8,9,12,0)"); g.addColorStop(1, "rgba(8,9,12,0.55)"); x.fillStyle = g; x.fillRect(0, 0, W, H);
    x.strokeStyle = "rgba(246,236,216,0.35)"; x.lineWidth = 2; x.strokeRect(28, 28, W - 56, H - 56);

    // the poem
    x.textAlign = "center"; x.textBaseline = "alphabetic"; x.fillStyle = "#f6ecd8";
    x.shadowColor = "rgba(0,0,0,0.85)"; x.shadowBlur = 24; x.shadowOffsetY = 2;
    const longest = Math.max(...p.lines.map(l => l.length)), size = Math.min(66, Math.floor(1150 / Math.max(14, longest) * 1.7));
    x.font = `600 ${size}px 'Shippori Mincho', serif`;
    const lh = size * 1.55, top = H * 0.36 - lh * (p.lines.length - 1) / 2;
    p.lines.forEach((l, i) => x.fillText(l, W * 0.42, top + i * lh));
    // a short brush stroke under it
    x.shadowBlur = 0; x.strokeStyle = "rgba(246,236,216,0.55)"; x.lineCap = "round";
    const sy = top + (p.lines.length - 1) * lh + size * 0.9;
    x.lineWidth = 3; x.beginPath(); x.moveTo(W * 0.42 - 70, sy); x.quadraticCurveTo(W * 0.42, sy - 6, W * 0.42 + 80, sy + 2); x.stroke();
    // place, date, how it was made
    x.font = `400 24px 'Zen Kaku Gothic New', sans-serif`; x.fillStyle = "rgba(246,236,216,0.82)";
    x.fillText(p.meta.toUpperCase().split("").join(" "), W * 0.42, sy + 56);

    // wordmark and seal
    x.textAlign = "left"; x.font = `600 30px 'Shippori Mincho', serif`; x.fillStyle = "rgba(246,236,216,0.9)";
    x.shadowColor = "rgba(0,0,0,0.8)"; x.shadowBlur = 12; x.fillText("Three Breaths", 70, H - 70); x.shadowBlur = 0;
    seal(x, 70 + x.measureText("Three Breaths").width + 46, H - 80, 52, p.mon || "俳句");
    return c;
  }

  const blobOf = c => new Promise(r => c.toBlob(r, "image/png"));
  async function save(c, name) {
    const b = await blobOf(c), url = URL.createObjectURL(b), a = document.createElement("a");
    a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  }
  async function share(c, name, text) {
    const b = await blobOf(c), file = new File([b], name, { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text }); return true; }
    return false;
  }
  const canShareFiles = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([""], "a.png", { type: "image/png" })] })); } catch { return false; } };

  return { render, save, share, canShareFiles };
})();
