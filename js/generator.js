"use strict";
/* Ren's generator: new haiku lines made on the device, free and offline.
   Lines are built from hand-written templates and small word lists for each subject. Every word
   and phrase carries its syllable count, and a line is only accepted when the total is exactly
   5 or 7. The time of day, weather and fog shape which phrases can appear. */
const Gen = (() => {
  const pick = a => a[Math.floor(Math.random() * a.length)];

  // Shared phrases: [text, syllables]
  const ADV = [["slowly", 2], ["softly", 2], ["gently", 2], ["again", 2], ["at last", 2], ["alone", 2], ["in silence", 3], ["without sound", 3]];
  const TIME = {
    dawn: [["at first light", 3], ["in the dawn", 3], ["before sunrise", 4]],
    day: [["in the noon light", 4], ["all day long", 3], ["at midday", 3]],
    dusk: [["at dusk", 2], ["in the last light", 4], ["as the day ends", 4]],
    night: [["in the dark", 3], ["late at night", 3], ["past midnight", 3]],
  };
  const WX = {
    rain: [["in the rain", 3], ["through the rain", 3]],
    snow: [["in the snow", 3], ["under the snow", 4]],
    leaves: [],
    sand: [["in the wind", 3], ["through blown sand", 3]],
    clear: [],
  };
  const FOGWX = [["in the fog", 3], ["through the mist", 3]];

  /* Subjects. np: noun phrases [text, syllables, plural?]. v: verbs [singular, plural, syllables]
     that suit every np. pp: phrases of place. */
  const S = {
    maple: {
      np: [["the old maple", 4, 0], ["the maple", 3, 0], ["red leaves", 2, 1], ["one red leaf", 3, 0], ["a branch", 2, 0], ["the red crown", 3, 0]],
      v: [["sways", "sway", 1], ["lets go", "let go", 2], ["burns red", "burn red", 2], ["stirs", "stir", 1], ["waits", "wait", 1], ["glows", "glow", 1], ["trembles", "tremble", 2], ["holds on", "hold on", 2]],
      pp: [["in the wind", 3], ["on the hill", 3], ["against the sky", 4], ["over the grass", 4], ["to the ground", 3]],
    },
    grass: {
      np: [["silver grass", 3, 0], ["the tall grass", 3, 0], ["the meadow", 3, 0], ["the whole field", 3, 0], ["each blade", 2, 0], ["pampas plumes", 3, 1]],
      v: [["bows", "bow", 1], ["sways", "sway", 1], ["ripples", "ripple", 2], ["bends", "bend", 1], ["leans", "lean", 1], ["whispers", "whisper", 2], ["shivers", "shiver", 2], ["rolls", "roll", 1]],
      pp: [["in the wind", 3], ["like the sea", 3], ["on the hill", 3], ["in long waves", 3]],
    },
    bamboo: {
      np: [["the bamboo", 3, 0], ["the grove", 2, 0], ["tall stalks", 2, 1], ["green stalks", 2, 1], ["the bamboo grove", 4, 0], ["a hollow stalk", 4, 0]],
      v: [["sways", "sway", 1], ["creaks", "creak", 1], ["bends", "bend", 1], ["knocks", "knock", 1], ["whispers", "whisper", 2], ["rustles", "rustle", 2], ["leans", "lean", 1], ["hums", "hum", 1]],
      pp: [["in the wind", 3], ["by the shrine", 3], ["overhead", 3], ["all as one", 3]],
    },
    lantern: {
      np: [["the lantern", 3, 0], ["the stone lantern", 4, 0], ["a small flame", 3, 0], ["the old lamp", 3, 0]],
      v: [["glows", "glow", 1], ["waits", "wait", 1], ["burns", "burn", 1], ["flickers", "flicker", 2], ["keeps watch", "keep watch", 2], ["stays lit", "stay lit", 2]],
      pp: [["by the shrine", 3], ["on the path", 3], ["inside the stone", 4]],
    },
    gate: {
      np: [["the old gate", 3, 0], ["the red gate", 3, 0], ["the gate", 2, 0], ["the torii", 3, 0]],
      v: [["stands", "stand", 1], ["waits", "wait", 1], ["fades", "fade", 1], ["rests", "rest", 1], ["keeps watch", "keep watch", 2], ["stands open", "stand open", 3]],
      pp: [["on the hill", 3], ["by the path", 3], ["for no one", 3]],
    },
    pine: {
      np: [["the old pine", 3, 0], ["the pine", 2, 0], ["one branch", 2, 0], ["green needles", 3, 1], ["the dark pine", 3, 0]],
      v: [["bends", "bend", 1], ["holds on", "hold on", 2], ["waits", "wait", 1], ["sways", "sway", 1], ["sheds snow", "shed snow", 2], ["stands still", "stand still", 2], ["creaks", "creak", 1]],
      pp: [["in the cold", 3], ["by the lake", 3], ["on the shore", 3], ["under snow", 3]],
    },
    lake: {
      np: [["the lake", 2, 0], ["the ice", 2, 0], ["the frozen lake", 4, 0], ["the still lake", 3, 0], ["the water", 3, 0]],
      v: [["sleeps", "sleep", 1], ["waits", "wait", 1], ["holds still", "hold still", 2], ["shines", "shine", 1], ["listens", "listen", 2], ["keeps quiet", "keep quiet", 3]],
      pp: [["from shore to shore", 4], ["beneath the sky", 4], ["in the cold", 3], ["below the pines", 4]],
    },
    dunes: {
      np: [["the dunes", 2, 1], ["the sand", 2, 0], ["one dune", 2, 0], ["the pale crest", 3, 0], ["the long dunes", 3, 1], ["a sand ridge", 3, 0]],
      v: [["rests", "rest", 1], ["drifts", "drift", 1], ["shifts", "shift", 1], ["waits", "wait", 1], ["glows", "glow", 1], ["sleeps", "sleep", 1], ["lies still", "lie still", 2], ["rolls on", "roll on", 2]],
      pp: [["under the moon", 4], ["in long waves", 3], ["to the far ridge", 4], ["all around", 3]],
    },
    tree: {
      np: [["the dead tree", 3, 0], ["the dry tree", 3, 0], ["bare branches", 3, 1], ["one bare limb", 3, 0], ["the old tree", 3, 0]],
      v: [["stands", "stand", 1], ["waits", "wait", 1], ["reaches", "reach", 2], ["holds on", "hold on", 2], ["points up", "point up", 2], ["keeps watch", "keep watch", 2]],
      pp: [["on the crest", 3], ["against the stars", 4], ["in the sand", 3], ["above the dunes", 4]],
    },
    sand: {
      np: [["the sand", 2, 0], ["blown sand", 2, 0], ["fine sand", 2, 0], ["each grain", 2, 0], ["the dune crest", 3, 0]],
      v: [["drifts", "drift", 1], ["hisses", "hiss", 2], ["runs", "run", 1], ["streams", "stream", 1], ["settles", "settle", 2], ["blows", "blow", 1]],
      pp: [["down the slope", 3], ["over the crest", 4], ["across the dunes", 4], ["at my feet", 3]],
    },
    peaks: {
      np: [["the far hills", 3, 1], ["the mountains", 3, 1], ["the ridges", 3, 1], ["a far peak", 3, 0], ["the old hills", 3, 1]],
      v: [["waits", "wait", 1], ["rests", "rest", 1], ["fades", "fade", 1], ["sleeps", "sleep", 1], ["stands", "stand", 1], ["holds still", "hold still", 2], ["grows dim", "grow dim", 2]],
      pp: [["in the haze", 3], ["far away", 3], ["against the sky", 4], ["at the edge", 3]],
    },
    sky_dawn: {
      np: [["the sky", 2, 0], ["first light", 2, 0], ["the dawn", 2, 0], ["a pale sun", 3, 0], ["the east", 2, 0]],
      v: [["wakes", "wake", 1], ["blooms", "bloom", 1], ["brightens", "brighten", 2], ["opens", "open", 2], ["warms", "warm", 1], ["spreads", "spread", 1]],
      pp: [["on the hills", 3], ["over the ridge", 4], ["behind the hills", 4]],
    },
    sky_day: {
      np: [["the sky", 2, 0], ["one cloud", 2, 0], ["white clouds", 2, 1], ["the noon sun", 3, 0], ["the blue sky", 3, 0]],
      v: [["drifts", "drift", 1], ["rests", "rest", 1], ["waits", "wait", 1], ["wanders", "wander", 2], ["shines", "shine", 1]],
      pp: [["over the hills", 4], ["above it all", 4], ["far above", 3], ["in the blue", 3]],
    },
    sky_dusk: {
      np: [["the sun", 2, 0], ["the low sun", 3, 0], ["the last light", 3, 0], ["the red sky", 3, 0], ["the evening", 3, 0]],
      v: [["sinks", "sink", 1], ["fades", "fade", 1], ["burns", "burn", 1], ["glows", "glow", 1], ["lingers", "linger", 2], ["softens", "soften", 2]],
      pp: [["on the hills", 3], ["behind the ridge", 4], ["into the hills", 4], ["across the sky", 4]],
    },
    sky_night: {
      np: [["the moon", 2, 0], ["the full moon", 3, 0], ["the stars", 2, 1], ["moonlight", 2, 0]],
      v: [["rises", "rise", 2], ["waits", "wait", 1], ["watches", "watch", 2], ["wanders", "wander", 2], ["glows", "glow", 1]],
      pp: [["over the hills", 4], ["high above", 3], ["in the dark", 3]],
    },
    rain: {
      np: [["the rain", 2, 0], ["soft rain", 2, 0], ["each drop", 2, 0], ["the raindrops", 3, 1]],
      v: [["falls", "fall", 1], ["taps", "tap", 1], ["drums", "drum", 1], ["drips", "drip", 1], ["whispers", "whisper", 2], ["keeps time", "keep time", 2]],
      pp: [["on the roof", 3], ["on the stones", 3], ["on the leaves", 3]],
    },
    snow: {
      np: [["the snow", 2, 0], ["soft snow", 2, 0], ["each flake", 2, 0], ["snowflakes", 2, 1], ["the white snow", 3, 0]],
      v: [["falls", "fall", 1], ["drifts", "drift", 1], ["settles", "settle", 2], ["rests", "rest", 1], ["gathers", "gather", 2], ["sifts", "sift", 1]],
      pp: [["on the ground", 3], ["on my sleeve", 3], ["without a sound", 4]],
    },
    leaves: {
      np: [["a red leaf", 3, 0], ["one leaf", 2, 0], ["the leaves", 2, 1], ["red leaves", 2, 1], ["a leaf", 2, 0]],
      v: [["falls", "fall", 1], ["drifts", "drift", 1], ["spins", "spin", 1], ["tumbles", "tumble", 2], ["lands", "land", 1], ["lets go", "let go", 2]],
      pp: [["to the ground", 3], ["on the wind", 3], ["through the air", 3], ["at my feet", 3]],
    },
    fog: {
      np: [["the fog", 2, 0], ["white mist", 2, 0], ["the mist", 2, 0], ["the grey fog", 3, 0]],
      v: [["drifts", "drift", 1], ["settles", "settle", 2], ["thickens", "thicken", 2], ["wanders", "wander", 2], ["rolls in", "roll in", 2]],
      pp: [["over the hills", 4], ["through the trees", 3], ["down the slope", 3], ["across the path", 4]],
    },
    fireflies: {
      np: [["fireflies", 2, 1], ["one firefly", 3, 0], ["small lights", 2, 1], ["one small light", 3, 0]],
      v: [["blinks", "blink", 1], ["drifts", "drift", 1], ["glows", "glow", 1], ["flickers", "flicker", 2], ["wanders", "wander", 2], ["fades", "fade", 1]],
      pp: [["in the dark", 3], ["over the grass", 4], ["near the ground", 3]],
    },
  };

  // Templates for lines about what you see. Slots: np v adv pp time wx; "and" joins two verbs.
  const TEMPLATES = [
    "{np} {v} {adv}", "{np} {v}", "{np} {v} {pp}", "{time}, {np} {v}", "{np} {v} {time}",
    "{np} {wx}", "{np} {v} and {v}", "{adv}, {np} {v}",
    "{np} {v} {adv} {pp}", "{time}, {np} {v} {adv}", "{np} {v} {wx}",
  ];
  // (Bare-noun patterns like "soft stone, old moss" were tried and dropped: they read as filler.)
  const LITERAL = { and: 1 };

  function fill(tpl, lex, ctx, target) {
    const slots = { time: TIME[ctx.time] || [], wx: [...(WX[ctx.weather] || []), ...(ctx.fog ? FOGWX : [])], adv: ADV, pp: lex.pp };
    if (ctx.self) slots.wx = slots.wx.filter(w => !ctx.self.some(k => w[0].includes(k)));
    const parts = tpl.match(/\{\w+\}|[^{}]+/g);
    let np = null, total = 0; const used = new Set();
    const out = parts.map(p => {
      const m = p.match(/^\{(\w+)\}$/);
      if (!m) { const words = p.trim().split(/[\s,]+/).filter(Boolean); words.forEach(w => (total += LITERAL[w] || 1)); return p; }
      const k = m[1];
      if (k === "np") { np = pick(lex.np); total += np[1]; return np[0]; }
      if (k === "v") {
        const opts = lex.v.filter(v => !used.has(v[0])); if (!opts.length) return null;
        const v = pick(opts); used.add(v[0]); total += v[2]; return np && np[2] ? v[1] : v[0];
      }
      const list = (slots[k] || []).filter(x => !used.has(x[0])); if (!list.length) return null;
      const x = pick(list); used.add(x[0]); total += x[1]; return x[0];
    });
    if (out.includes(null) || total !== target) return null;
    return out.join("").replace(/\s+/g, " ").trim();
  }

  // Reject a line that says the same word twice ("in in", "here ... right here", "slow down slowly").
  function repeats(line) {
    const w = line.toLowerCase().match(/[a-z]+/g) || [], seen = new Set();
    for (let i = 0; i < w.length; i++) {
      if (i && w[i] === w[i - 1]) return true;
      if (w[i].length < 4) continue;
      const stem = w[i].slice(0, 4); if (seen.has(stem)) return true; seen.add(stem);
    }
    return false;
  }

  function keyFor(subject, ctx) {
    if (subject === "sky") return "sky_" + ctx.time;
    if (subject === "weather") return ctx.weather;
    return subject;
  }

  /** New lines about a subject, for a 5- or 7-syllable line. */
  function lines(subject, count, n, ctx, avoid = []) {
    const key = keyFor(subject, ctx), lex = S[key];
    if (!lex) return [];
    const c = { ...ctx, self: key === "rain" ? ["rain"] : key === "snow" ? ["snow"] : key === "leaves" ? ["leaves"] : key === "sand" || key === "dunes" ? ["sand"] : key === "fog" ? ["fog", "mist"] : null };
    const seen = new Set(avoid), res = [];
    for (let i = 0; i < 600 && res.length < n; i++) {
      const l = fill(pick(TEMPLATES), lex, c, count);
      if (l && !seen.has(l) && !repeats(l)) { seen.add(l); res.push(l); }
    }
    return res;
  }

  /* Closing lines for each feeling: [template, literal syllables] plus its own word lists. */
  const FEEL = {
    calm: { t: [["and I {v} {e}", 2], ["I {v} {e}", 1], ["my breath {b} {e}", 2], ["my heart {b} {e}", 2]],
      v: [["breathe", 1], ["rest", 1], ["slow down", 2], ["settle", 2], ["soften", 2]],
      b: [["slows", 1], ["deepens", 2], ["settles", 2], ["softens", 2]],
      e: [["slowly", 2], ["here", 1], ["a while", 2], ["at last", 2], ["with the wind", 3]] },
    grateful: { t: [["I {v} {e}", 1], ["and I {v} {e}", 2], ["thank you for {o}", 3]],
      v: [["am glad", 2], ["give thanks", 2], ["feel lucky", 3]],
      e: [["for this", 2], ["to be here", 3], ["today", 2], ["for it all", 3]],
      o: [["this day", 2], ["the light", 2], ["this place", 2], ["the wind", 2], ["all this", 2]] },
    letgo: { t: [["I {v} {e}", 1], ["and I {v} {e}", 2]],
      v: [["let go", 2], ["let it go", 3], ["loosen up", 3], ["set it down", 3], ["unclench", 2], ["let it fall", 3]],
      e: [["now", 1], ["slowly", 2], ["at last", 2], ["gently", 2], ["for now", 2]] },
    longing: { t: [["I {v} {o}", 1], ["and I {v} {o}", 2]],
      v: [["miss", 1], ["think of", 2], ["dream of", 2], ["long for", 2], ["remember", 3]],
      o: [["home", 1], ["old friends", 2], ["someone", 2], ["a far place", 3], ["a voice", 2], ["the old days", 3], ["someone dear", 3]] },
    hopeful: { t: [["{s} {v} {e}", 0], ["{s} {v}", 0]],
      s: [["spring", 1], ["the day", 2], ["morning", 2], ["something", 2], ["a new day", 3], ["tomorrow", 3]],
      v: [["will rise", 2], ["begins", 2], ["will bloom", 2], ["will come", 2], ["returns", 2]],
      e: [["again", 2], ["soon", 1], ["in time", 2], ["slowly", 2]] },
    present: { t: [["I {v} {e}", 1], ["and I {v} {e}", 2], ["{p}, only this", 3], ["{p} and nothing else", 4]],
      v: [["am here", 2], ["sit here", 2], ["breathe here", 2], ["stay", 1], ["listen", 2]],
      e: [["now", 1], ["just now", 2], ["for now", 2], ["right here", 2]],
      p: [["here", 1], ["now", 1], ["this breath", 2]] },
  };
  function feelingLines(f, n, avoid = []) {
    const F = FEEL[f]; if (!F) return [];
    const seen = new Set(avoid), res = [];
    for (let i = 0; i < 400 && res.length < n; i++) {
      const [tpl, lit] = pick(F.t); let total = lit, ok = true;
      const line = tpl.replace(/\{(\w+)\}/g, (_, k) => { const x = F[k] && pick(F[k]); if (!x) { ok = false; return ""; } total += x[1]; return x[0]; });
      if (ok && total === 5 && !seen.has(line) && !repeats(line)) { seen.add(line); res.push(line); }
    }
    return res;
  }

  return { lines, feelingLines, _lex: S, _feel: FEEL };
})();
