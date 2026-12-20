/* Neige légère en arrière-plan. */
(function () {
  const c = document.getElementById("snow");
  const g = c.getContext("2d");
  let flakes = [], W = 0, H = 0;
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    c.width = W * dpr; c.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(W * H / 14000);
    flakes = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: 1 + Math.random() * 2.6, s: 12 + Math.random() * 28, d: Math.random() * 6 }));
  }
  addEventListener("resize", resize);
  resize();
  let last = performance.now();
  function f(t) {
    const dt = Math.min(0.05, (t - last) / 1000); last = t;
    g.clearRect(0, 0, W, H);
    const night = document.body.classList.contains("night");
    g.fillStyle = night ? "rgba(255,255,255,.8)" : "rgba(160,200,225,.55)";
    for (const p of flakes) {
      p.y += p.s * dt; p.x += Math.sin(t / 1000 + p.d) * 8 * dt;
      if (p.y > H + 5) { p.y = -5; p.x = Math.random() * W; }
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, Math.PI * 2); g.fill();
    }
    requestAnimationFrame(f);
  }
  requestAnimationFrame(f);
})();
