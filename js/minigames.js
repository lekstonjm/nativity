/*
 * Mini-jeux : échographie, péridurale, biberon, accouchement, visite prénatale.
 * Chaque mini-jeu s'ouvre dans la fenêtre modale et renvoie une promesse :
 *   { cancel: true }                     → fermé sans jouer (la demande reste en attente)
 *   { success: bool, ...détails }        → résultat
 */
(function () {
  const modal = () => document.getElementById("modal");

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

  function open(icon, title, hint, allowLater) {
    const m = modal();
    m.innerHTML = `<div class="modal-card mg">
      <div class="mg-head"><span class="mg-icon">${icon}</span>
        <div class="mg-titles"><h2>${title}</h2><p class="mg-hint">${hint}</p></div>
        ${allowLater ? `<button class="btn small ghost mg-later">Plus tard</button>` : ""}
      </div>
      <div class="mg-top"></div>
      <div class="mg-body"></div>
      <div class="mg-actions"></div>
    </div>`;
    m.classList.remove("hidden");
    const card = m.querySelector(".modal-card");
    return {
      card,
      top: card.querySelector(".mg-top"),
      body: card.querySelector(".mg-body"),
      actions: card.querySelector(".mg-actions"),
      hint: (t) => { card.querySelector(".mg-hint").innerHTML = t; },
      later: card.querySelector(".mg-later"),
      close: () => { m.classList.add("hidden"); m.innerHTML = ""; },
    };
  }

  function makeCanvas(parent, w, h) {
    const c = document.createElement("canvas");
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr;
    c.style.aspectRatio = w + " / " + h;
    const g = c.getContext("2d");
    g.scale(dpr, dpr);
    parent.appendChild(c);
    return {
      c, g, w, h,
      pos(e) { const r = c.getBoundingClientRect(); return { x: (e.clientX - r.left) * w / r.width, y: (e.clientY - r.top) * h / r.height }; },
    };
  }

  function loop(fn) {
    let last = performance.now(), alive = true;
    function f(t) {
      if (!alive) return;
      const dt = Math.min(0.05, (t - last) / 1000); last = t;
      fn(dt, t / 1000);
      requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
    return () => { alive = false; };
  }

  function button(parent, label, cls) {
    const b = document.createElement("button");
    b.className = "btn " + (cls || "");
    b.innerHTML = label;
    parent.appendChild(b);
    return b;
  }

  /** Affiche un bandeau résultat puis résout après « Continuer ». */
  function finish(ui, resolve, res, html) {
    (res.success ? Sfx.ok : Sfx.fail)();
    ui.actions.innerHTML = "";
    const r = document.createElement("div");
    r.className = "mg-result " + (res.success ? "good" : "bad");
    r.innerHTML = html;
    ui.actions.appendChild(r);
    const b = button(ui.actions, "Continuer", "primary");
    b.onclick = () => { ui.close(); resolve(res); };
  }

  function timerBar(parent) {
    const t = document.createElement("div");
    t.className = "timer"; t.innerHTML = "<i></i>";
    parent.appendChild(t);
    return (f) => { t.firstChild.style.width = clamp(f, 0, 1) * 100 + "%"; t.classList.toggle("low", f < 0.25); };
  }

  /* ------------------------------------------------------------------ */
  /* ÉCHOGRAPHIE : trouver le fœtus avec la sonde, puis deviner le sexe  */
  /* ------------------------------------------------------------------ */
  function echo(p) {
    return new Promise((resolve) => {
      const ui = open("🖥️", "Échographie", "Glissez la sonde sur le ventre pour trouver bébé.", true);
      const { c, g, w, h, pos } = makeCanvas(ui.body, 360, 440);
      const setTimer = timerBar(ui.top);
      const LIMIT = 30;
      let time = 0, lock = 0, locked = false, done = false, beat = 0;
      const tgt = { u: (Math.random() * 1.3 - 0.65), v: (Math.random() * 1.1 - 0.55) };
      const probe = { u: tgt.u > 0 ? -0.7 : 0.7, v: 0.5 };
      const pose = Math.random() * Math.PI * 2;
      const belly = { x: 180, y: 352, rx: 150, ry: 74 };
      const fan = { x: 180, y: 14, r: 230, a0: Math.PI * 0.28, a1: Math.PI * 0.72 };
      const view = { x: 180, y: 140 };

      // grain : petit canevas de bruit, régénéré régulièrement
      const nz = document.createElement("canvas"); nz.width = 120; nz.height = 90;
      const ng = nz.getContext("2d");
      const nimg = ng.createImageData(120, 90);
      function regenNoise(amount) {
        const d = nimg.data;
        for (let i = 0; i < d.length; i += 4) {
          const v = Math.random() < 0.5 ? Math.random() * 255 * amount : 0;
          d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
        }
        ng.putImageData(nimg, 0, 0);
      }

      let dragging = false;
      function setProbe(e) {
        const q = pos(e);
        let u = (q.x - belly.x) / belly.rx, v = (q.y - belly.y) / belly.ry;
        const d = Math.hypot(u, v);
        if (d > 0.92) { u *= 0.92 / d; v *= 0.92 / d; }
        probe.u = u; probe.v = v;
      }
      c.addEventListener("pointerdown", (e) => { if (locked) return; dragging = true; c.setPointerCapture(e.pointerId); setProbe(e); });
      c.addEventListener("pointermove", (e) => { if (dragging && !locked) setProbe(e); });
      c.addEventListener("pointerup", () => { dragging = false; });

      function drawFetus(x, y, a, clear) {
        g.save();
        g.translate(x, y); g.rotate(pose);
        g.globalAlpha = a;
        g.fillStyle = "#e9e9e9";
        g.beginPath(); g.arc(-34, -6, 26, 0, Math.PI * 2); g.fill(); // tête
        g.beginPath(); g.ellipse(10, 4, 34, 22, 0.25, 0, Math.PI * 2); g.fill(); // corps
        g.lineWidth = 8; g.lineCap = "round"; g.strokeStyle = "#e9e9e9";
        g.beginPath(); g.moveTo(-6, 18); g.quadraticCurveTo(-20, 34, -34, 24); g.stroke(); // bras
        g.beginPath(); g.moveTo(36, 16); g.quadraticCurveTo(30, 44, 6, 40); g.stroke(); // jambe
        g.beginPath(); g.moveTo(40, 4); g.quadraticCurveTo(52, 30, 26, 34); g.stroke();
        g.fillStyle = "#555";
        g.beginPath(); g.arc(-42, -10, 4, 0, Math.PI * 2); g.fill(); // œil
        // cœur qui bat
        const hb = 3 + 2.5 * Math.max(0, Math.sin(time * 9));
        g.fillStyle = "#fff"; g.beginPath(); g.arc(4, -2, hb, 0, Math.PI * 2); g.fill();
        if (clear) {
          // indice : le symbole apparaît plus ou moins nettement selon la position du bébé
          g.rotate(-pose);
          g.globalAlpha = a * p.visibility;
          g.fillStyle = "#fff";
          g.font = "900 34px Nunito, sans-serif";
          g.textAlign = "center";
          g.fillText(p.sex === "F" ? "♀" : "♂", 46, 62);
        }
        g.restore();
      }

      let noiseT = 0;
      const stop = loop((dt) => {
        if (!done) time += dt;
        const du = tgt.u - probe.u, dv = tgt.v - probe.v;
        const d = Math.hypot(du, dv);
        const clarity = locked ? 1 : clamp(1 - d / 0.55, 0, 1);
        if (!locked && !done) {
          if (clarity > 0.6) lock += dt; else lock = Math.max(0, lock - dt);
          if (lock > 0.9) { locked = true; onLocked(); }
          setTimer(1 - time / LIMIT);
          if (time > LIMIT) {
            done = true;
            finish(ui, resolve, { success: false, timeout: true }, "⏰ Trop tard, bébé est resté caché…");
          }
        }
        beat += dt;
        if (beat > 0.75 && clarity > 0.12 && !done) { beat = 0; Sfx.heart(clarity); }

        noiseT += dt;
        if (noiseT > 0.08) { noiseT = 0; regenNoise(locked ? 0.25 : 0.95 - clarity * 0.5); }

        // fond
        g.fillStyle = "#1b2530"; g.fillRect(0, 0, w, h);
        // écran en éventail
        g.save();
        g.beginPath(); g.moveTo(fan.x, fan.y); g.arc(fan.x, fan.y, fan.r, fan.a0, fan.a1); g.closePath();
        g.clip();
        g.fillStyle = "#000"; g.fillRect(0, 0, w, h);
        g.imageSmoothingEnabled = true;
        g.globalAlpha = 0.85; g.drawImage(nz, 0, 0, w, 250); g.globalAlpha = 1;
        // poche amniotique
        g.fillStyle = "rgba(0,0,0,.65)";
        g.beginPath(); g.ellipse(view.x + du * 170, view.y + dv * 120, 95, 70, 0, 0, Math.PI * 2); g.fill();
        drawFetus(view.x + du * 170, view.y + dv * 120, Math.pow(clarity, 1.4) * 0.95, locked);
        g.restore();
        g.strokeStyle = "#4c6272"; g.lineWidth = 2;
        g.beginPath(); g.moveTo(fan.x, fan.y); g.arc(fan.x, fan.y, fan.r, fan.a0, fan.a1); g.closePath(); g.stroke();
        g.fillStyle = "#8fb3c9"; g.font = "700 11px Nunito, sans-serif"; g.textAlign = "left";
        g.fillText("MATERNITÉ · 12 SA · " + p.name.toUpperCase(), 10, 18);

        // jauge de netteté
        rr(g, 14, 236, 70, 10, 5); g.fillStyle = "#2f3f4c"; g.fill();
        rr(g, 14, 236, 70 * (locked ? 1 : clamp(lock / 0.9, 0, 1)), 10, 5); g.fillStyle = "#5fd38d"; g.fill();

        // ventre
        g.fillStyle = Avatar.shade(p.look.skin, -0.05);
        g.beginPath(); g.ellipse(belly.x, belly.y + 6, belly.rx, belly.ry, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = p.look.skin;
        g.beginPath(); g.ellipse(belly.x, belly.y, belly.rx, belly.ry, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = "rgba(255,255,255,.35)";
        g.beginPath(); g.ellipse(belly.x - 50, belly.y - 30, 40, 14, -0.2, 0, Math.PI * 2); g.fill();
        g.strokeStyle = Avatar.shade(p.look.skin, -0.2); g.lineWidth = 2.5;
        g.beginPath(); g.arc(belly.x, belly.y + 22, 4, 0, Math.PI * 2); g.stroke();
        // sonde
        const px = belly.x + probe.u * belly.rx, py = belly.y + probe.v * belly.ry;
        g.strokeStyle = "#7d8b96"; g.lineWidth = 4;
        g.beginPath(); g.moveTo(px, py + 20); g.bezierCurveTo(px + 20, py + 70, w - 30, h - 10, w, h); g.stroke();
        g.fillStyle = "rgba(160,220,255,.35)";
        g.beginPath(); g.ellipse(px, py, 30, 14, 0, 0, Math.PI * 2); g.fill();
        rr(g, px - 13, py - 6, 26, 34, 10); g.fillStyle = "#f4f7fa"; g.fill();
        g.strokeStyle = "#b8c6d1"; g.lineWidth = 2; g.stroke();
        rr(g, px - 11, py - 8, 22, 8, 4); g.fillStyle = "#3b4b57"; g.fill();
      });

      function onLocked() {
        Sfx.ok();
        ui.hint("Image nette ! Alors… fille ou garçon ?");
        ui.actions.innerHTML = "";
        const choose = (ans) => {
          done = true;
          const good = ans === p.sex;
          if (ans === "?") return finish(ui, (r) => { stop(); resolve(r); }, { success: true, guess: "?" }, "🤫 Les parents garderont la surprise !");
          finish(ui, (r) => { stop(); resolve(r); }, { success: good, guess: ans },
            good ? `🎉 Bien vu, c'est ${p.sex === "F" ? "une fille" : "un garçon"} !`
              : "😅 Raté… Les parents vont devoir repeindre la chambre.");
        };
        button(ui.actions, "👧 Fille", "pink").onclick = () => choose("F");
        button(ui.actions, "👦 Garçon", "blue").onclick = () => choose("M");
        button(ui.actions, "🤷 Surprise", "ghost").onclick = () => choose("?");
      }

      ui.later.onclick = () => { stop(); ui.close(); resolve({ cancel: true }); };
    });
  }

  /* ------------------------------------------------------------------ */
  /* PÉRIDURALE : viser l'espace L3-L4 entre deux contractions, injecter */
  /* ------------------------------------------------------------------ */
  function peridurale(p, level) {
    return new Promise((resolve) => {
      const ui = open("💉", "Péridurale", "Touchez quand la mire est sur <b>L3-L4</b>… et pas pendant une contraction !", true);
      const { c, g, w, h } = makeCanvas(ui.body, 360, 440);
      const speed = 1.6 + level * 0.25;
      const verts = ["T12", "L1", "L2", "L3", "L4", "L5"];
      const top = 50, gap = 62;
      const targetY = top + gap * 3.5;
      let t = 0, phase = 1, tries = 3, cross = 0, msg = "", msgT = 0;
      let nextContr = 2 + Math.random() * 2, contr = 0;
      let pressure = 0, filled = 0, holding = false, ended = false;

      const shoot = button(ui.actions, "🎯 Piquer", "primary big");

      function shootNow() {
        if (phase !== 1 || ended) return;
        const okZone = Math.abs(cross - targetY) < 14;
        if (contr > 0) { msg = "Elle a bougé !"; tries--; Sfx.fail(); }
        else if (okZone) { msg = "Pile dans l'espace L3-L4 !"; Sfx.ok(); toPhase2(); }
        else { msg = "À côté…"; tries--; Sfx.fail(); }
        msgT = 1.2;
        if (tries <= 0 && phase === 1) end(false, "😣 Trois essais ratés… Elle accouchera sans péridurale.");
      }
      shoot.onclick = shootNow;

      function toPhase2() {
        phase = 2;
        ui.hint("Maintenez <b>Injecter</b> pour garder la pression dans la zone verte.");
        ui.actions.innerHTML = "";
        const b = button(ui.actions, "💧 Injecter (maintenir)", "primary big");
        const down = (e) => { e.preventDefault(); holding = true; };
        const up = () => { holding = false; };
        b.addEventListener("pointerdown", down);
        b.addEventListener("pointerup", up);
        b.addEventListener("pointerleave", up);
        b.addEventListener("pointercancel", up);
      }

      function end(ok, text) {
        ended = true;
        stop();
        finish(ui, resolve, { success: ok }, text);
      }

      const stop = loop((dt) => {
        t += dt;
        if (phase === 1) {
          cross = targetY + Math.sin(t * speed) * 125 + Math.sin(t * speed * 2.3) * 18;
          nextContr -= dt;
          if (nextContr <= 0 && contr <= 0) { contr = 1.6; nextContr = 3 + Math.random() * 2.5; }
          if (contr > 0) contr -= dt;
        } else if (phase === 2 && !ended) {
          pressure += (holding ? 0.55 : -0.45) * dt;
          pressure = clamp(pressure, 0, 1);
          if (pressure > 0.45 && pressure < 0.78) filled += dt / 3;
          if (pressure >= 0.97) end(false, "💥 Trop vite ! L'injection a été interrompue.");
          if (filled >= 1) end(true, "😌 Péridurale posée. Soulagement immédiat !");
        }
        if (msgT > 0) msgT -= dt;

        const shake = contr > 0 ? Math.sin(t * 50) * 5 : 0;
        g.fillStyle = "#eef4f8"; g.fillRect(0, 0, w, h);
        // dos
        g.save(); g.translate(shake, 0);
        g.fillStyle = p.look.skin;
        rr(g, 50, 10, 260, 440, 110); g.fill();
        g.fillStyle = Avatar.shade(p.look.skin, -0.08);
        rr(g, 172, 20, 16, 420, 8); g.fill();
        // vertèbres
        verts.forEach((v, i) => {
          const y = top + gap * i;
          rr(g, 150, y - 16, 60, 32, 12);
          g.fillStyle = "rgba(255,255,255,.55)"; g.fill();
          g.strokeStyle = Avatar.shade(p.look.skin, -0.25); g.lineWidth = 2; g.stroke();
          g.fillStyle = "#6b7b88"; g.font = "800 13px Nunito, sans-serif"; g.textAlign = "left";
          g.fillText(v, 222, y + 5);
        });
        // zone cible (discrète)
        if (level < 3) {
          g.strokeStyle = "rgba(60,180,110,.55)"; g.setLineDash([5, 5]); g.lineWidth = 2;
          g.strokeRect(140, targetY - 14, 80, 28); g.setLineDash([]);
        }
        g.restore();

        if (phase === 1) {
          // mire
          g.strokeStyle = contr > 0 ? "#e2453c" : "#29a3e0"; g.lineWidth = 3;
          g.beginPath(); g.arc(180, cross, 16, 0, Math.PI * 2); g.stroke();
          g.beginPath(); g.moveTo(150, cross); g.lineTo(210, cross); g.moveTo(180, cross - 26); g.lineTo(180, cross + 26); g.stroke();
          g.fillStyle = "#4a5560"; g.font = "800 14px Nunito, sans-serif"; g.textAlign = "left";
          g.fillText("Essais : " + "💉".repeat(tries), 12, 24);
          if (contr > 0) {
            rr(g, 90, 200, 180, 40, 20); g.fillStyle = "#e2453c"; g.fill();
            g.fillStyle = "#fff"; g.textAlign = "center"; g.font = "900 18px Nunito, sans-serif";
            g.fillText("Contraction !", 180, 227);
          }
        } else {
          // seringue + jauge de pression
          g.fillStyle = "#4a5560"; g.font = "800 14px Nunito, sans-serif"; g.textAlign = "left";
          g.fillText("Pression", 300, 30);
          rr(g, 310, 40, 30, 360, 15); g.fillStyle = "#dde7ee"; g.fill();
          g.fillStyle = "rgba(95,211,141,.6)"; g.fillRect(310, 40 + 360 * (1 - 0.78), 30, 360 * (0.78 - 0.45));
          g.fillStyle = "rgba(226,69,60,.35)"; g.fillRect(310, 40, 30, 360 * 0.05);
          const py = 40 + 360 * (1 - pressure);
          rr(g, 304, py - 5, 42, 10, 5); g.fillStyle = "#29a3e0"; g.fill();
          // progression
          rr(g, 20, 410, 270, 16, 8); g.fillStyle = "#dde7ee"; g.fill();
          rr(g, 20, 410, 270 * clamp(filled, 0, 1), 16, 8); g.fillStyle = "#5fd38d"; g.fill();
          g.save(); g.translate(180, targetY); g.rotate(-0.5);
          rr(g, 20, -6, 110, 12, 4); g.fillStyle = "#f7fbfe"; g.fill(); g.strokeStyle = "#9fb2c0"; g.stroke();
          g.fillStyle = "#bfe6ff"; g.fillRect(24 + 100 * filled, -4, 100 * (1 - filled), 8);
          g.strokeStyle = "#9fb2c0"; g.beginPath(); g.moveTo(0, 0); g.lineTo(20, 0); g.stroke();
          g.restore();
        }
        if (msgT > 0) {
          g.fillStyle = "rgba(74,85,96,.9)"; rr(g, 70, 380, 220, 34, 17); g.fill();
          g.fillStyle = "#fff"; g.font = "800 15px Nunito, sans-serif"; g.textAlign = "center";
          g.fillText(msg, 180, 402);
        }
      });

      ui.later.onclick = () => { stop(); ui.close(); resolve({ cancel: true }); };
    });
  }

  /* ------------------------------------------------------------------ */
  /* BIBERON : garder la tétine dans la bouche qui bouge, puis le rot    */
  /* ------------------------------------------------------------------ */
  function biberon(p, level) {
    return new Promise((resolve) => {
      const ui = open("🍼", "Biberon", "Faites glisser le biberon jusqu'à la bouche de bébé et suivez-la.", true);
      const { c, g, w, h, pos } = makeCanvas(ui.body, 360, 420);
      const setTimer = timerBar(ui.top);
      const LIMIT = 25;
      const bb = p.baby;
      const babyImg = new Image();
      babyImg.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(Avatar.svg(Object.assign({}, bb.look, { kind: "baby", still: true })));
      let t = 0, sat = 0, milk = 1, away = 0, stage = 1, taps = 0, tapT = 0, ended = false;
      const finger = { x: 300, y: 360, on: false };
      let gulpT = 0;

      c.addEventListener("pointerdown", (e) => { finger.on = true; c.setPointerCapture(e.pointerId); Object.assign(finger, pos(e)); });
      c.addEventListener("pointermove", (e) => { if (finger.on) Object.assign(finger, pos(e)); });
      c.addEventListener("pointerup", () => { finger.on = false; });

      function end(ok, text) { ended = true; stop(); finish(ui, resolve, { success: ok }, text); }

      const stop = loop((dt) => {
        t += dt;
        const amp = 22 + level * 6;
        const head = { x: 180 + Math.sin(t * 0.9) * amp + Math.sin(t * 2.1) * 8, y: 170 + Math.sin(t * 1.3) * amp * 0.6 };
        const mouth = { x: head.x, y: head.y + 28 };
        const tip = { x: finger.x - 46, y: finger.y - 70 };
        let feeding = false;
        if (stage === 1 && !ended) {
          setTimer(1 - t / LIMIT);
          feeding = Math.hypot(tip.x - mouth.x, tip.y - mouth.y) < 24;
          if (feeding) { sat += dt / 5.5; milk = 1 - sat; away = 0; gulpT += dt; if (gulpT > 0.45) { gulpT = 0; Sfx.gulp(); } }
          else away += dt;
          if (sat >= 1) {
            stage = 2;
            ui.hint("Bébé a tout bu ! Tapotez son dos pour le rot.");
            ui.actions.innerHTML = "";
            const b = button(ui.actions, "👋 Tapoter le dos", "primary big");
            b.onclick = () => { taps++; Sfx.tap(); if (taps >= 6 && !ended) { Sfx.burp(); end(true, "😋 « Burp ! » Bébé est repu et s'endort."); } };
          }
          if (t > LIMIT) end(false, "😭 Bébé a pleuré trop longtemps…");
        } else if (stage === 2 && !ended) {
          tapT += dt;
          setTimer(1 - tapT / 6);
          if (tapT > 6) end(true, "🙂 Pas de rot, mais bébé est rassasié.");
        }

        const crying = stage === 1 && away > 2.2 && t > 2;
        g.fillStyle = "#fff7ec"; g.fillRect(0, 0, w, h);
        g.fillStyle = "#ffe6c2";
        for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(20 + i * 48, 400, 26, 0, Math.PI * 2); g.fill(); }
        // bébé (dessin SVG agrandi)
        const s = 230;
        if (babyImg.complete) g.drawImage(babyImg, head.x - s / 2, head.y - s * 0.42, s, s);
        // bouche dynamique (par-dessus)
        g.fillStyle = Avatar.shade(bb.look.skin, 0);
        g.beginPath(); g.ellipse(mouth.x, mouth.y + 1, 15, 10, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = "#9b3b3b";
        if (feeding) { g.beginPath(); g.ellipse(mouth.x, mouth.y + 1, 7, 7, 0, 0, Math.PI * 2); g.fill(); }
        else if (crying) { g.beginPath(); g.ellipse(mouth.x, mouth.y + 2, 10, 8, 0, 0, Math.PI * 2); g.fill(); }
        else if (stage === 2) { g.strokeStyle = "#9b3b3b"; g.lineWidth = 3; g.beginPath(); g.arc(mouth.x, mouth.y - 4, 7, 0.2, Math.PI - 0.2); g.stroke(); }
        else { g.beginPath(); g.ellipse(mouth.x, mouth.y + 1, 5, 6, 0, 0, Math.PI * 2); g.fill(); }
        if (crying) {
          g.fillStyle = "#8fd0ff";
          g.beginPath(); g.ellipse(head.x - 30, head.y + 30 + (t * 60) % 30, 4, 7, 0, 0, Math.PI * 2); g.fill();
          g.beginPath(); g.ellipse(head.x + 30, head.y + 30 + (t * 60 + 15) % 30, 4, 7, 0, 0, Math.PI * 2); g.fill();
          g.fillStyle = "#e2453c"; g.font = "900 20px Nunito, sans-serif"; g.textAlign = "center";
          g.fillText("OUIIINNN !", head.x, head.y - 92);
        }
        // biberon
        if (stage === 1) {
          g.save(); g.translate(tip.x, tip.y); g.rotate(-Math.PI * 0.8);
          g.fillStyle = "#f0c27b"; rr(g, -7, -24, 14, 26, 7); g.fill(); // tétine
          g.fillStyle = "#8fd0ff"; rr(g, -16, -34, 32, 12, 4); g.fill(); // bague
          g.fillStyle = "rgba(255,255,255,.85)"; rr(g, -20, -120, 40, 88, 12); g.fill();
          g.strokeStyle = "#b8c6d1"; g.lineWidth = 2; g.stroke();
          g.fillStyle = "#fffdf6"; rr(g, -17, -36 - 80 * milk, 34, 80 * milk + 2, 9); g.fill();
          g.fillStyle = "#b8c6d1"; for (let i = 0; i < 4; i++) g.fillRect(8, -110 + i * 20, 8, 2);
          g.restore();
        }
        // satiété
        g.fillStyle = "#4a5560"; g.font = "800 13px Nunito, sans-serif"; g.textAlign = "left";
        g.fillText("Ventre plein", 14, 22);
        rr(g, 14, 30, 120, 12, 6); g.fillStyle = "#f1e3cf"; g.fill();
        rr(g, 14, 30, 120 * clamp(sat, 0, 1), 12, 6); g.fillStyle = "#ffb347"; g.fill();
        if (stage === 2) {
          g.fillStyle = "#4a5560"; g.font = "900 18px Nunito, sans-serif"; g.textAlign = "center";
          g.fillText("Tapotements : " + taps + " / 6", 180, 395);
        }
      });

      ui.later.onclick = () => { stop(); ui.close(); resolve({ cancel: true }); };
    });
  }

  /* ------------------------------------------------------------------ */
  /* ACCOUCHEMENT : pousser au pic des contractions                      */
  /* ------------------------------------------------------------------ */
  function accouchement(p, level) {
    return new Promise((resolve) => {
      const ui = open("✨", "Accouchement", "Appuyez sur <b>Poussez !</b> quand la contraction atteint la zone dorée.", false);
      const face = Avatar.el(p.look, "neutral");
      face.classList.add("mg-face");
      ui.top.appendChild(face);
      const { g, w, h } = makeCanvas(ui.body, 360, 300);
      let t = 0, prog = 0, energy = 1, cool = 0, ended = false, flash = 0, flashGood = false;
      const hist = [];
      // une contraction = bosse de durée d, suivie d'une pause
      let cStart = 0.8, cDur = 3.2, cGap = 2;
      function intensity(tt) {
        if (tt < cStart) return 0.05;
        const x = (tt - cStart) / cDur;
        if (x > 1) return 0.05;
        return 0.05 + 0.95 * Math.pow(Math.sin(x * Math.PI), 1.6);
      }
      const btn = button(ui.actions, "💪 Poussez !", "primary big");
      btn.onclick = () => {
        if (ended || cool > 0) return;
        cool = 0.7;
        const v = intensity(t);
        if (v > 0.72) { prog += 0.26 + (v - 0.72) * 0.5; flashGood = true; Sfx.push(); }
        else { energy -= 0.25; flashGood = false; Sfx.fail(); }
        flash = 0.5;
        if (prog >= 1) {
          ended = true; stop(); Sfx.born();
          Avatar.setMood(face, "happy");
          finish(ui, resolve, { success: true }, "🎉 Bébé est né ! Tout le monde va bien.");
        } else if (energy <= 0.01) {
          ended = true; stop();
          Avatar.setMood(face, "sad");
          finish(ui, resolve, { success: false }, "🚑 La maman est épuisée : césarienne. Bébé va bien, mais c'est plus long.");
        }
      };
      const stop = loop((dt) => {
        t += dt; if (cool > 0) cool -= dt; if (flash > 0) flash -= dt;
        if (t > cStart + cDur + cGap) { cStart = t; cDur = Math.max(2.1, 3.2 - level * 0.2) + Math.random() * 0.8; cGap = 1.2 + Math.random() * 1.4; }
        const v = intensity(t);
        hist.push(v); if (hist.length > 260) hist.shift();
        Avatar.setMood(face, v > 0.55 ? "pain" : "neutral");

        g.fillStyle = "#f7fbfe"; g.fillRect(0, 0, w, h);
        // grille du moniteur
        g.strokeStyle = "#e3edf3"; g.lineWidth = 1;
        for (let x = 0; x < w; x += 20) { g.beginPath(); g.moveTo(x, 20); g.lineTo(x, 200); g.stroke(); }
        for (let y = 20; y <= 200; y += 20) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
        const yOf = (val) => 200 - val * 170;
        g.fillStyle = "rgba(244,197,66,.28)"; g.fillRect(0, yOf(1), w, yOf(0.72) - yOf(1));
        g.strokeStyle = "#e0a800"; g.setLineDash([6, 4]); g.beginPath(); g.moveTo(0, yOf(0.72)); g.lineTo(w, yOf(0.72)); g.stroke(); g.setLineDash([]);
        g.strokeStyle = "#e2453c"; g.lineWidth = 3; g.beginPath();
        hist.forEach((val, i) => { const x = w - 30 - (hist.length - 1 - i) * 1.3; const y = yOf(val); i ? g.lineTo(x, y) : g.moveTo(x, y); });
        g.stroke();
        g.fillStyle = "#e2453c"; g.beginPath(); g.arc(w - 30, yOf(v), 7, 0, Math.PI * 2); g.fill();
        if (flash > 0) {
          g.fillStyle = flashGood ? "rgba(95,211,141," + flash + ")" : "rgba(226,69,60," + flash + ")";
          g.fillRect(0, 0, w, 205);
        }
        // barres
        g.fillStyle = "#4a5560"; g.font = "800 13px Nunito, sans-serif"; g.textAlign = "left";
        g.fillText("Bébé arrive", 14, 228);
        rr(g, 14, 236, 332, 16, 8); g.fillStyle = "#e3edf3"; g.fill();
        rr(g, 14, 236, 332 * clamp(prog, 0, 1), 16, 8); g.fillStyle = "#5fd38d"; g.fill();
        g.fillStyle = "#4a5560"; g.fillText("Énergie de la maman", 14, 272);
        rr(g, 14, 280, 332, 12, 6); g.fillStyle = "#e3edf3"; g.fill();
        rr(g, 14, 280, 332 * clamp(energy, 0, 1), 12, 6); g.fillStyle = "#ffb347"; g.fill();
      });
    });
  }

  /* ------------------------------------------------------------------ */
  /* VISITE PRÉNATALE : trois mesures, arrêter l'aiguille dans le vert   */
  /* ------------------------------------------------------------------ */
  function visite(p, level) {
    return new Promise((resolve) => {
      const ui = open("🩺", "Visite prénatale", "Arrêtez l'aiguille dans la zone verte.", true);
      const { g, w, h } = makeCanvas(ui.body, 360, 280);
      const rounds = [["Tension", "🫀"], ["Poids", "⚖️"], ["Cœur de bébé", "💓"]];
      let r = 0, score = 0, t = 0, a = 0, zone = newZone(), freeze = 0, lastOk = null, ended = false;
      const results = [];
      function newZone() { const wd = 0.22 - level * 0.02; return { c: 0.2 + Math.random() * 0.6, w: wd }; }
      const btn = button(ui.actions, "✋ Stop !", "primary big");
      btn.onclick = () => {
        if (freeze > 0 || ended) return;
        lastOk = Math.abs(a - zone.c) < zone.w / 2;
        if (lastOk) { score++; Sfx.ok(); } else Sfx.fail();
        results.push(lastOk);
        freeze = 0.9;
      };
      const stop = loop((dt) => {
        t += dt;
        if (freeze > 0) {
          freeze -= dt;
          if (freeze <= 0) {
            r++;
            if (r >= rounds.length) {
              ended = true; stop();
              const ok = score >= 2;
              finish(ui, resolve, { success: ok, score },
                (ok ? "✅ " : "⚠️ ") + `${score}/3 mesures réussies. ` + (ok ? "Tout va bien pour maman et bébé !" : "Il faudra revoir ça…"));
              return;
            }
            zone = newZone();
          }
        } else {
          const sp = 1.6 + level * 0.3 + r * 0.4;
          a = 0.5 + 0.5 * Math.sin(t * sp);
        }
        g.fillStyle = "#f7fbfe"; g.fillRect(0, 0, w, h);
        const cx = 180, cy = 200, R = 140;
        const ang = (v) => Math.PI + v * Math.PI;
        g.lineWidth = 26; g.lineCap = "butt";
        g.strokeStyle = "#e3edf3"; g.beginPath(); g.arc(cx, cy, R, Math.PI, 2 * Math.PI); g.stroke();
        g.strokeStyle = "#5fd38d"; g.beginPath(); g.arc(cx, cy, R, ang(zone.c - zone.w / 2), ang(zone.c + zone.w / 2)); g.stroke();
        g.strokeStyle = "#4a5560"; g.lineWidth = 5; g.lineCap = "round";
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang(a)) * (R - 6), cy + Math.sin(ang(a)) * (R - 6)); g.stroke();
        g.fillStyle = "#4a5560"; g.beginPath(); g.arc(cx, cy, 10, 0, Math.PI * 2); g.fill();
        const rd = rounds[Math.min(r, rounds.length - 1)];
        g.font = "900 20px Nunito, sans-serif"; g.textAlign = "center";
        g.fillText(rd[1] + " " + rd[0], cx, cy + 50);
        g.font = "800 14px Nunito, sans-serif";
        g.fillText(results.map((x) => (x ? "✅" : "❌")).join(" ") || "Mesure " + (r + 1) + " / 3", cx, 30);
        if (freeze > 0) {
          g.font = "900 22px Nunito, sans-serif"; g.fillStyle = lastOk ? "#2e9e5b" : "#e2453c";
          g.fillText(lastOk ? "Parfait !" : "Raté !", cx, cy - 40);
        }
      });
      ui.later.onclick = () => { stop(); ui.close(); resolve({ cancel: true }); };
    });
  }

  window.MiniGames = { echo, peridurale, biberon, accouchement, visite };
})();
