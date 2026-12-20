/* Petits sons synthétisés (WebAudio), aucun fichier à charger. */
(function () {
  let ctx = null;
  let muted = localStorage.getItem("nativity-muted") === "1";

  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C();
    }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, dur, opts) {
    if (muted) return;
    const a = ac(); if (!a) return;
    const o = opts || {};
    const t0 = a.currentTime + (o.delay || 0);
    const osc = a.createOscillator();
    const g = a.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(o.slide, t0 + dur);
    const v = (o.vol == null ? 0.18 : o.vol);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(v, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  const Sfx = {
    get muted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem("nativity-muted", muted ? "1" : "0");
      return muted;
    },
    unlock() { ac(); },
    tap() { tone(660, 0.06, { type: "triangle", vol: 0.12 }); },
    select() { tone(520, 0.07, { type: "triangle", vol: 0.12 }); tone(780, 0.08, { type: "triangle", vol: 0.1, delay: 0.05 }); },
    ok() { [523, 659, 784].forEach((f, i) => tone(f, 0.16, { type: "triangle", delay: i * 0.08 })); },
    fail() { tone(220, 0.25, { type: "square", vol: 0.07, slide: 150 }); },
    alert() { tone(880, 0.1, { type: "square", vol: 0.06 }); tone(880, 0.1, { type: "square", vol: 0.06, delay: 0.16 }); },
    coin() { tone(988, 0.07, { type: "square", vol: 0.06 }); tone(1319, 0.18, { type: "square", vol: 0.06, delay: 0.07 }); },
    heart(v) {
      const vol = 0.05 + 0.25 * (v == null ? 1 : v);
      tone(70, 0.12, { vol, slide: 45 });
      tone(65, 0.12, { vol: vol * 0.8, slide: 42, delay: 0.16 });
    },
    gulp() { tone(300, 0.08, { vol: 0.08, slide: 180 }); },
    burp() { tone(140, 0.35, { type: "sawtooth", vol: 0.08, slide: 90 }); },
    push() { tone(200, 0.2, { type: "triangle", vol: 0.12, slide: 320 }); },
    // « Il est né le divin enfant » (air traditionnel), quelques mesures
    born() {
      const n = { D: 587, E: 659, F: 740, G: 784, A: 880, B: 988, C: 1047, d: 1175 };
      const seq = [["D", 1], ["G", 1], ["G", 1], ["G", 1], ["A", 1], ["B", 2], ["G", 2], ["A", 1], ["B", 1], ["C", 1], ["B", 1], ["A", 4]];
      let t = 0;
      for (const [k, d] of seq) { tone(n[k], d * 0.16, { type: "triangle", vol: 0.14, delay: t }); t += d * 0.17; }
    },
    jingle() {
      const n = [659, 659, 659, 0, 659, 659, 659, 0, 659, 784, 523, 587, 659];
      n.forEach((f, i) => f && tone(f, 0.14, { type: "triangle", vol: 0.12, delay: i * 0.13 }));
    },
  };

  window.Sfx = Sfx;
})();
