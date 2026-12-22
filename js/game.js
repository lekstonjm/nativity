/*
 * Maternité de la Nativité — simulation de maternité.
 * Trois journées, du 22 au 24 décembre ; la dernière est la garde de la nuit de Noël.
 */
(function () {
  "use strict";

  const SAVE_KEY = "nativity-save-v2";
  const $ = (s, r) => (r || document).querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const fmt = (n) => Math.round(n).toLocaleString("fr-FR") + " €";

  /* ------------------------------------------------------------------ */
  /* Données                                                            */
  /* ------------------------------------------------------------------ */
  const DAYS = [
    { date: 22, short: "Mar. 22 déc.", long: "Mardi 22 décembre", start: 8, end: 20, len: 220, births: 3, urgent: 0, twins: 0 },
    { date: 23, short: "Mer. 23 déc.", long: "Mercredi 23 décembre", start: 8, end: 20, len: 240, births: 5, urgent: 0.25, twins: 0.12 },
    { date: 24, short: "Nuit de Noël", long: "Jeudi 24 décembre — garde de nuit", start: 18, end: 24, len: 200, births: 3, urgent: 0.3, twins: 0.1, night: true, marie: true },
  ];

  const ROOMS = {
    consult: { name: "Consultation", icon: "🩺", staff: "sf", cost: 400 },
    echo: { name: "Échographie", icon: "🖥️", staff: "med", cost: 600 },
    travail: { name: "Salle de travail", icon: "⏳", staff: null, cost: 500 },
    bloc: { name: "Salle de naissance", icon: "✨", staff: "sf", cost: 800 },
    chambre: { name: "Chambre", icon: "🛏️", staff: null, cost: 300 },
  };
  const MAX_ROOMS = 12;

  const STAFF = {
    sf: { name: "Sage-femme", plural: "Sages-femmes", icon: "👩‍⚕️", salary: 120, coat: "#ff8fb1", role: "consultations & naissances" },
    med: { name: "Échographiste", plural: "Échographistes", icon: "🧑‍⚕️", salary: 150, coat: "#29a3e0", role: "échographies" },
    anesth: { name: "Anesthésiste", plural: "Anesthésistes", icon: "💉", salary: 180, coat: "#8f7bff", role: "péridurales" },
    aux: { name: "Auxiliaire", plural: "Auxiliaires", icon: "🍼", salary: 90, coat: "#5fd38d", role: "biberons" },
  };

  const SUPPLIES = {
    lait: { name: "Lait", icon: "🥛", pack: 6, cost: 40 },
    kit: { name: "Kits péridurale", icon: "🧰", pack: 3, cost: 90 },
  };

  const KINDS = {
    visite: { name: "Visite prénatale", icon: "🩺", pay: 60, patience: 75 },
    echo: { name: "Échographie", icon: "🖥️", pay: 90, patience: 75 },
    naissance: { name: "Accouchement", icon: "🤰", pay: 350, patience: 60 },
  };

  const MOMS = ["Camille", "Léa", "Chloé", "Manon", "Inès", "Sarah", "Emma", "Julie", "Lina", "Zoé", "Amina", "Nora", "Clara", "Jade",
    "Louise", "Alice", "Fatou", "Mei", "Sofia", "Yasmine", "Elsa", "Anaïs", "Margaux", "Rose", "Aïcha", "Maëlle", "Lou", "Salomé", "Agathe", "Hélène"];
  const GIRLS = ["Noëlle", "Gabrielle", "Stella", "Lucie", "Céleste", "Angèle", "Neige", "Héloïse", "Myrrhe", "Étoile", "Joy", "Holly", "Ève", "Aurore"];
  const BOYS = ["Noël", "Gabriel", "Emmanuel", "Léon", "Gaspard", "Melchior", "Balthazar", "Nathan", "Timéo", "Sacha", "Basile", "Côme", "Ange", "Nicolas"];

  /* ------------------------------------------------------------------ */
  /* État                                                               */
  /* ------------------------------------------------------------------ */
  let S = null;        // sauvegarde persistante (entre journées)
  let D = null;        // état de la journée en cours
  let uid = 1;
  const DEBUG = { marieNow: false, speed: 1 };
  let speed = 1, paused = false, inMini = false, selected = null;

  function newSave() {
    return {
      day: 0, money: 1500, rep: 60,
      staff: { sf: 2, med: 1, anesth: 1, aux: 1 },
      rooms: ["consult", "echo", "travail", "bloc", "chambre", "chambre"],
      supplies: { lait: 6, kit: 3 },
      plan: { visite: 3, echo: 2 },
      totals: { babies: 0, patients: 0, earned: 0, sexOk: 0 },
      babies: [],
      tutorial: true,
    };
  }
  const save = () => localStorage.setItem(SAVE_KEY, JSON.stringify(S));
  function load() { try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch (e) { return null; } }

  /* ------------------------------------------------------------------ */
  /* Écrans                                                             */
  /* ------------------------------------------------------------------ */
  function show(id) {
    document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
    document.body.classList.toggle("in-game", id === "screen-game");
    if (id !== "screen-game") $("#toasts").innerHTML = "";
  }

  let lastToast = "", lastToastAt = 0;
  function toast(html, cls) {
    if (html === lastToast && performance.now() - lastToastAt < 2500) return;
    lastToast = html; lastToastAt = performance.now();
    const t = document.createElement("div");
    t.className = "toast " + (cls || "");
    t.innerHTML = html;
    $("#toasts").appendChild(t);
    setTimeout(() => t.classList.add("out"), 2800);
    setTimeout(() => t.remove(), 3300);
    const all = $("#toasts").children;
    if (all.length > 4) all[0].remove();
  }

  function stars(rep) {
    const n = rep / 20;
    let s = "";
    for (let i = 0; i < 5; i++) s += `<span class="star ${n >= i + 0.75 ? "full" : n >= i + 0.25 ? "half" : ""}">★</span>`;
    return s;
  }

  /* ----------------------------- Titre ------------------------------ */
  function titleScreen() {
    const sv = load();
    const el = $("#screen-title");
    const crowd = $(".title-crowd", el);
    crowd.innerHTML = "";
    const people = [
      Avatar.el(Avatar.randomLook({ coat: STAFF.sf.coat, hat: true }), "happy"),
      Avatar.el(Avatar.randomLook({ pregnant: true }), "happy"),
      Avatar.el({ kind: "baby", skin: pick(Avatar.SKINS), hairColor: "#4a2f1d", sex: "F" }, "sleep"),
      Avatar.el(Avatar.randomLook({ pregnant: true }), "happy"),
      Avatar.el(Avatar.randomLook({ coat: STAFF.med.coat, hat: true }), "happy"),
    ];
    people.forEach((p, i) => { p.style.animationDelay = i * 0.15 + "s"; crowd.appendChild(p); });
    $("#btn-continue").hidden = !(sv && sv.day > 0 && sv.day < DAYS.length);
    if (sv && sv.day > 0 && sv.day < DAYS.length) $("#btn-continue").textContent = "▶ Continuer — " + DAYS[sv.day].short;
    show("screen-title");
  }

  /* --------------------------- Planning ----------------------------- */
  function planScreen() {
    const day = DAYS[S.day];
    document.body.classList.toggle("night", !!day.night);
    const el = $("#screen-plan");
    const salaries = Object.keys(STAFF).reduce((a, k) => a + S.staff[k] * STAFF[k].salary, 0);
    const roomCount = (t) => S.rooms.filter((r) => r === t).length;
    el.innerHTML = `
      <div class="panel-scroll">
      <div class="plan-head card">
        <div>
          <div class="eyebrow">Jour ${S.day + 1} / ${DAYS.length}</div>
          <h2>${day.long}</h2>
          <p>${day.night ? "🌙 Garde de nuit, de 18 h à minuit. On raconte qu'un couple venu de loin cherche un endroit où dormir…" : `🕗 Ouverture de ${day.start} h à ${day.end} h.`}</p>
        </div>
        <div class="plan-kpis">
          <div class="kpi"><span>Caisse</span><b>${fmt(S.money)}</b></div>
          <div class="kpi"><span>Réputation</span><b class="stars">${stars(S.rep)}</b></div>
          <div class="kpi"><span>Salaires du jour</span><b>−${fmt(salaries)}</b></div>
        </div>
      </div>

      <div class="card">
        <h3>📅 Planning des rendez-vous</h3>
        <p class="muted">Plus de rendez-vous = plus de recettes… et plus de monde en salle d'attente. Les naissances, elles, ne prennent pas rendez-vous (environ ${day.births} attendues${day.urgent ? ", dont des urgences" : ""}).</p>
        ${["visite", "echo"].map((k) => `
          <div class="row">
            <span class="row-ico">${KINDS[k].icon}</span>
            <span class="row-label">${KINDS[k].name}<small>${fmt(KINDS[k].pay)} par patiente</small></span>
            <div class="stepper" data-plan="${k}">
              <button class="btn small round" data-d="-1">−</button><b>${S.plan[k]}</b><button class="btn small round" data-d="1">+</button>
            </div>
          </div>`).join("")}
      </div>

      <div class="card">
        <h3>👩‍⚕️ Équipe</h3>
        <div class="staff-cards">
        ${Object.keys(STAFF).map((k) => `
          <div class="staff-card">
            <div class="staff-av">${staffAvatar(k)}</div>
            <div class="staff-info"><b>${S.staff[k]} × ${S.staff[k] > 1 ? STAFF[k].plural : STAFF[k].name}</b><small>${STAFF[k].role} · ${STAFF[k].salary} €/jour</small></div>
            <div class="stepper" data-staff="${k}">
              <button class="btn small round" data-d="-1" ${S.staff[k] <= 1 ? "disabled" : ""}>−</button>
              <button class="btn small round" data-d="1" title="Embaucher (${STAFF[k].salary} €)">+</button>
            </div>
          </div>`).join("")}
        </div>
        <p class="muted small">Embaucher coûte une journée de salaire d'avance.</p>
      </div>

      <div class="card">
        <h3>🏥 Locaux <small class="muted">(${S.rooms.length} / ${MAX_ROOMS})</small></h3>
        ${Object.keys(ROOMS).map((k) => `
          <div class="row">
            <span class="row-ico">${ROOMS[k].icon}</span>
            <span class="row-label">${ROOMS[k].name} × ${roomCount(k)}<small>${ROOMS[k].staff ? "occupée avec : " + STAFF[ROOMS[k].staff].name.toLowerCase() : "sans personnel dédié"}</small></span>
            <button class="btn small" data-room="${k}" ${S.rooms.length >= MAX_ROOMS || S.money < ROOMS[k].cost ? "disabled" : ""}>+ ${fmt(ROOMS[k].cost)}</button>
          </div>`).join("")}
      </div>

      <div class="card">
        <h3>📦 Fournitures</h3>
        ${Object.keys(SUPPLIES).map((k) => `
          <div class="row">
            <span class="row-ico">${SUPPLIES[k].icon}</span>
            <span class="row-label">${SUPPLIES[k].name} : ${S.supplies[k]}<small>lot de ${SUPPLIES[k].pack}</small></span>
            <button class="btn small" data-supply="${k}" ${S.money < SUPPLIES[k].cost ? "disabled" : ""}>+${SUPPLIES[k].pack} · ${fmt(SUPPLIES[k].cost)}</button>
          </div>`).join("")}
      </div>
      </div>
      <div class="plan-foot">
        <button class="btn ghost" id="btn-help2">❓ Aide</button>
        <button class="btn primary big" id="btn-open">Ouvrir la maternité ▶</button>
      </div>`;

    el.onclick = (e) => {
      const b = e.target.closest("button");
      if (!b || b.disabled) return;
      Sfx.tap();
      if (b.id === "btn-open") return startDay();
      if (b.id === "btn-help2") return help();
      const st = b.closest(".stepper");
      if (st && st.dataset.plan) {
        const k = st.dataset.plan;
        S.plan[k] = clamp(S.plan[k] + +b.dataset.d, 0, 10);
      } else if (st && st.dataset.staff) {
        const k = st.dataset.staff, d = +b.dataset.d;
        if (d > 0) {
          if (S.money < STAFF[k].salary) return toast("Pas assez d'argent pour embaucher.", "bad");
          S.money -= STAFF[k].salary; S.staff[k]++;
        } else if (S.staff[k] > 1) S.staff[k]--;
      } else if (b.dataset.room) {
        const k = b.dataset.room;
        S.money -= ROOMS[k].cost; S.rooms.push(k);
        Sfx.coin();
      } else if (b.dataset.supply) {
        const k = b.dataset.supply;
        S.money -= SUPPLIES[k].cost; S.supplies[k] += SUPPLIES[k].pack;
        Sfx.coin();
      }
      save();
      const y = $(".panel-scroll", el).scrollTop;
      planScreen();
      $(".panel-scroll", el).scrollTop = y;
    };
    show("screen-plan");
  }

  /* ------------------------------------------------------------------ */
  /* Journée                                                            */
  /* ------------------------------------------------------------------ */
  function startDay() {
    const day = DAYS[S.day];
    save();
    D = {
      t: 0, day, patients: [], arrivals: [], cooldowns: [],
      rooms: [], stats: { served: 0, babies: 0, angry: 0, earned: 0, sexOk: 0, sexTotal: 0 },
      repStart: S.rep, moneyStart: S.money, ended: false, finale: null, overtimeWarned: false,
    };
    // ordre d'affichage des salles : regroupées par type
    const order = Object.keys(ROOMS);
    S.rooms.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b))
      .forEach((type, i) => D.rooms.push({ id: "r" + i, type, occ: null }));

    // rendez-vous : répartis sur la journée
    const spread = (n, from, to) => Array.from({ length: n }, (_, i) => from + (to - from) * (i + 0.5) / Math.max(1, n) + rnd(-0.03, 0.03));
    spread(S.plan.visite, 0.02, 0.8).forEach((f) => D.arrivals.push({ at: f * day.len, kind: "visite" }));
    spread(S.plan.echo, 0.04, 0.82).forEach((f) => D.arrivals.push({ at: f * day.len, kind: "echo" }));
    for (let i = 0; i < day.births; i++) {
      D.arrivals.push({ at: rnd(0.03, 0.78) * day.len, kind: "naissance", urgent: Math.random() < day.urgent, twins: Math.random() < day.twins });
    }
    if (day.marie) D.arrivals.push({ at: day.len * (DEBUG.marieNow ? 0.03 : 0.5), kind: "naissance", marie: true });
    D.arrivals.sort((a, b) => a.at - b.at);

    selected = null; paused = false; speed = DEBUG.speed; inMini = false;
    buildFloor();
    $("#queue").innerHTML = "";
    updateHud(true);
    show("screen-game");
    toast(`☀️ ${day.long} : la maternité ouvre ses portes !`);
    if (S.tutorial) { S.tutorial = false; save(); help(); }
  }

  /* --------------------------- Patientes ---------------------------- */
  function newPatient(a) {
    const p = {
      id: uid++, kind: a.kind, name: pick(MOMS), loc: "queue", phase: "wait", t: 0,
      patience: 1, req: null, urgent: !!a.urgent, twins: !!a.twins, marie: !!a.marie,
      look: Avatar.randomLook({ pregnant: true }),
      dil: 0, dilRate: 0, wantsEpi: false, epiAsked: false, epiDone: false,
      sex: Math.random() < 0.5 ? "F" : "M", visibility: rnd(0.25, 1), bonus: 0,
      feeds: 0, feedsNeeded: 0, nextFeed: 0, baby: null, readyT: 0,
    };
    if (p.kind === "naissance") {
      p.dil = rnd(2, 4);
      p.dilRate = p.urgent ? rnd(0.22, 0.3) : rnd(0.085, 0.12);
      p.wantsEpi = Math.random() < 0.7;
    }
    if (p.marie) {
      p.name = "Marie";
      p.look = { skin: "#eebb94", hair: "veil", hairColor: "#3b6fd8", shirt: "#f5f0e6", eyes: "oval", browTilt: 0, pregnant: true };
      p.dil = 5; p.dilRate = 0.09; p.wantsEpi = false; p.sex = "M"; p.visibility = 1;
    }
    return p;
  }

  function arrive(a) {
    const p = newPatient(a);
    D.patients.push(p);
    p.el = patientEl(p);
    $("#queue").appendChild(p.el);
    if (p.marie) {
      Sfx.jingle();
      const full = !D.rooms.some((r) => r.type === "travail" && !r.occ);
      toast(`🫏 Marie et Joseph arrivent de Nazareth${full ? "… « Il n'y a pas de place à l'hôtellerie ? » Libérez une salle !" : " ! Joseph est un peu inquiet."}`, "gold");
    } else if (p.urgent) {
      Sfx.alert();
      toast(`🚨 Urgence : ${p.name} arrive en plein travail !`, "bad");
    } else if (p.kind === "naissance") {
      Sfx.alert();
      toast(`🤰 ${p.name} arrive pour accoucher${p.twins ? " — ce sont des jumeaux !" : ""}`);
    } else Sfx.tap();
  }

  function patientEl(p) {
    const d = document.createElement("div");
    d.className = "pt" + (p.urgent ? " urgent" : "") + (p.marie ? " marie" : "");
    d.dataset.id = p.id;
    p.av = Avatar.el(p.look, "happy");
    p.av.classList.add("pt-av");
    d.appendChild(p.av);
    d.insertAdjacentHTML("beforeend", `
      <span class="pt-need">${p.marie ? "⭐" : KINDS[p.kind].icon}</span>
      <button class="pt-req hidden"></button>
      <span class="pt-name">${p.name}${p.twins ? " 👯" : ""}</span>
      <span class="pt-tag"></span>
      <span class="pt-pat"><i></i></span>`);
    p.reqEl = $(".pt-req", d);
    p.tagEl = $(".pt-tag", d);
    p.patEl = $(".pt-pat i", d);
    p.needEl = $(".pt-need", d);
    return d;
  }

  const staffUsed = (k) => D.patients.filter((p) => p.holds === k).length + D.cooldowns.filter((c) => c.k === k).length;
  const staffFree = (k) => S.staff[k] - staffUsed(k);

  function canEnter(p, room) {
    if (room.occ) return "Salle occupée.";
    const t = room.type;
    const ok =
      (t === "consult" && p.kind === "visite" && p.loc === "queue") ||
      (t === "echo" && p.kind === "echo" && p.loc === "queue") ||
      (t === "travail" && p.kind === "naissance" && p.loc === "queue" && p.phase === "wait") ||
      (t === "bloc" && p.kind === "naissance" && p.phase === "ready") ||
      (t === "chambre" && p.phase === "born");
    if (!ok) return null;
    const sk = ROOMS[t].staff;
    if (sk && staffFree(sk) <= 0) return `Aucun·e ${STAFF[sk].name.toLowerCase()} disponible.`;
    return true;
  }

  function selectable(p) {
    return p.loc === "queue" || p.phase === "ready" || p.phase === "born";
  }

  function moveTo(p, room) {
    if (p.loc !== "queue") {
      const old = D.rooms.find((r) => r.id === p.loc);
      if (old) old.occ = null;
    }
    p.holds = null;
    room.occ = p.id;
    p.loc = room.id;
    p.t = 0;
    $(`.room[data-room="${room.id}"] .room-slot`).appendChild(p.el);
    switch (room.type) {
      case "consult": p.phase = "exam"; p.holds = "sf"; break;
      case "echo": p.phase = "exam"; p.holds = "med"; break;
      case "travail": p.phase = "labor"; break;
      case "bloc": p.phase = "delivery"; p.holds = "sf"; p.req = "accouchement"; Sfx.alert(); break;
      case "chambre":
        p.phase = "rest"; p.feeds = 0; p.feedsNeeded = p.twins ? 3 : 2; p.nextFeed = rnd(5, 8);
        break;
    }
    p.patience = Math.min(1, p.patience + 0.25);
    Sfx.select();
  }

  function leave(p, happy, why) {
    if (p.loc !== "queue") {
      const r = D.rooms.find((x) => x.id === p.loc);
      if (r) r.occ = null;
    }
    p.loc = "gone"; p.holds = null;
    if (selected === p.id) select(null);
    D.patients = D.patients.filter((x) => x !== p);
    if (happy) {
      let pay = KINDS[p.kind].pay * (p.twins ? 1.7 : 1) + p.bonus;
      if (p.marie) pay = 0;
      S.money += pay; D.stats.earned += pay;
      const gain = 2 + (p.patience > 0.5 ? 2 : 0) + (p.urgent ? 2 : 0);
      S.rep = clamp(S.rep + gain, 0, 100);
      D.stats.served++;
      if (pay > 0) floatText(p.el, "+" + fmt(pay));
      Sfx.coin();
    } else {
      S.rep = clamp(S.rep - (p.urgent ? 12 : 8), 0, 100);
      D.stats.angry++;
      toast(why || `😤 ${p.name} est partie mécontente.`, "bad");
      Sfx.fail();
    }
    p.el.classList.add("leaving");
    setTimeout(() => p.el.remove(), 450);
  }

  function makeBaby(p, quality) {
    const n = p.twins ? 2 : 1;
    const babies = [];
    for (let i = 0; i < n; i++) {
      const sex = i === 0 ? p.sex : (Math.random() < 0.5 ? "F" : "M");
      const name = p.marie ? "Jésus" : pick(sex === "F" ? GIRLS : BOYS);
      babies.push({ name, sex, weight: p.marie ? 3.4 : +(rnd(2.7, 4.1) * (p.twins ? 0.8 : 1)).toFixed(2), mom: p.name, day: S.day,
        look: { kind: "baby", skin: p.look.skin, hairColor: p.look.hair === "veil" ? "#4a2f1d" : p.look.hairColor, sex, halo: p.marie } });
    }
    p.baby = babies[0];
    p.babies = babies;
    babies.forEach((b) => S.babies.push({ name: b.name, sex: b.sex, weight: b.weight, mom: b.mom, day: b.day, skin: b.look.skin }));
    S.totals.babies += n; D.stats.babies += n;
    p.phase = "born"; p.req = null; p.holds = null;
    // petit bébé à côté de la maman
    const bEl = Avatar.el(p.baby.look, "sleep");
    bEl.classList.add("pt-baby");
    p.el.appendChild(bEl);
    p.needEl.textContent = "🛏️";
    const names = babies.map((b) => b.name).join(" et ");
    if (!p.marie) toast(`👶 Bienvenue à ${names} ! (${babies.map((b) => b.weight + " kg").join(", ")})`, "good");
    if (p.marie) finaleBirth(p, quality);
  }

  /* ----------------------------- Boucle ------------------------------ */
  function update(dt) {
    D.t += dt;
    const day = D.day;
    const over = D.t >= day.len;

    while (D.arrivals.length && D.arrivals[0].at <= D.t) arrive(D.arrivals.shift());
    D.cooldowns = D.cooldowns.filter((c) => (c.left -= dt) > 0);

    for (const p of D.patients.slice()) {
      p.t += dt;
      const room = D.rooms.find((r) => r.id === p.loc);
      // patience
      let drain = 0;
      if (p.loc === "queue" && p.phase === "wait") drain = 1 / (p.marie ? 140 : p.urgent ? 38 : KINDS[p.kind].patience);
      else if (p.req) drain = 1 / (p.marie ? 120 : 45);
      else if (p.phase === "ready" || p.phase === "born" && (!room || room.type !== "chambre")) drain = 1 / 50;
      else p.patience = Math.min(1, p.patience + dt / 40);
      p.patience -= drain * dt;
      if (p.patience <= 0) {
        if (p.marie) { stableEnding(p); continue; }
        if (p.phase === "born" && room && room.type === "chambre") { leave(p, true); continue; }
        leave(p, false, p.kind === "naissance" && p.phase !== "born"
          ? `😤 ${p.name} est partie accoucher dans une autre maternité !`
          : `😤 ${p.name} en a eu assez d'attendre.`);
        continue;
      }

      if (p.kind === "visite" && p.phase === "exam") {
        if (p.t > 2.5 && !p.req && !p.done) p.req = "visite";
        if (p.done) { p.phase = "finish"; p.t = 0; }
      } else if (p.kind === "echo" && p.phase === "exam") {
        if (p.t > 1.5 && !p.req && !p.done) p.req = "echo";
        if (p.done) { p.phase = "finish"; p.t = 0; }
      } else if (p.phase === "finish") {
        if (p.t > 2.5) leave(p, true);
      }

      if (p.kind === "naissance" && (p.phase === "wait" || p.phase === "labor")) {
        p.dil = Math.min(10, p.dil + p.dilRate * dt * (p.epiDone ? 0.9 : 1));
        if (p.phase === "labor" && p.wantsEpi && !p.epiAsked && p.dil >= 4.5) { p.epiAsked = true; p.req = "peridurale"; Sfx.alert(); }
        if (p.req === "peridurale" && p.dil >= 9) {
          p.req = null; p.patience -= 0.15;
          toast(`⌛ Trop tard pour la péridurale de ${p.name}…`, "bad");
        }
        if (p.dil >= 10) {
          p.phase = "ready"; p.readyT = 0; p.req = null;
          Sfx.alert();
          toast(`🔔 ${p.name} est prête à accoucher : vite, en salle de naissance !`, "gold");
        }
      } else if (p.phase === "ready") {
        p.readyT += dt;
        if (p.readyT > (p.marie ? 60 : 28)) {
          const where = p.loc === "queue" ? "en salle d'attente" : "en salle de travail";
          if (p.marie) { stableEnding(p); continue; }
          S.rep = clamp(S.rep - 6, 0, 100);
          toast(`😱 Le bébé de ${p.name} est né ${where}, sans sage-femme !`, "bad");
          makeBaby(p, 0);
        }
      } else if (p.phase === "rest") {
        if (!p.req && p.feeds < p.feedsNeeded) {
          p.nextFeed -= dt;
          if (p.nextFeed <= 0) { p.req = "biberon"; Sfx.alert(); }
        }
        if (p.feeds >= p.feedsNeeded && !p.req && p.t > 12) { p.babyLeft = true; leave(p, true); }
      }
    }

    if (D.finaleAt && D.t >= D.finaleAt && !D.ended) { finishNight(); return; }
    if (over && !D.overtimeWarned) {
      D.overtimeWarned = true;
      toast(day.night ? "🕛 Minuit ! Terminez les soins en cours." : `🕗 ${day.end} h : plus d'admissions. Terminez les soins en cours !`);
    }
    if (over && !D.arrivals.length && !D.patients.length && !D.ended) endDay();
    if (D.t > day.len * 1.35 && !D.ended && !D.patients.some((p) => p.marie) && !D.finale) {
      // relève par l'équipe suivante
      if (D.patients.length) toast(`🌙 L'équipe ${day.night ? "du matin" : "de nuit"} prend le relais pour ${D.patients.length} patiente(s).`);
      D.patients.slice().forEach((p) => { p.el.remove(); });
      D.patients = [];
      endDay();
    }
    if (S.rep <= 0 && !D.ended) gameOver();
  }

  /* ---------------------------- Affichage ---------------------------- */
  function buildFloor() {
    const f = $("#floor");
    f.innerHTML = "";
    for (const r of D.rooms) {
      const def = ROOMS[r.type];
      const d = document.createElement("div");
      d.className = "room room-" + r.type;
      d.dataset.room = r.id;
      d.innerHTML = `<div class="room-head"><span class="room-ico">${def.icon}</span><span class="room-name">${def.name}</span><span class="room-staff"></span></div>
        <div class="room-slot" data-icon="${def.icon}"></div><div class="room-bar"><i></i></div>`;
      r.el = d;
      r.staffEl = $(".room-staff", d);
      r.barEl = $(".room-bar i", d);
      f.appendChild(d);
    }
  }

  const staffMini = {};
  function staffAvatar(k) {
    if (!staffMini[k]) staffMini[k] = Avatar.svg(Object.assign(Avatar.randomLook({ coat: STAFF[k].coat, hat: true }), { still: true, mood: "happy" }));
    return staffMini[k];
  }

  function render() {
    const day = D.day;
    for (const r of D.rooms) {
      const p = r.occ && D.patients.find((x) => x.id === r.occ);
      r.el.classList.toggle("busy", !!p);
      const holding = p && p.holds;
      if (r.staffEl.dataset.k !== (holding || "")) {
        r.staffEl.dataset.k = holding || "";
        r.staffEl.innerHTML = holding ? staffAvatar(holding) : "";
      }
      let prog = 0;
      if (p) {
        if (p.kind === "naissance" && (p.phase === "labor" || p.phase === "ready")) prog = p.dil / 10;
        else if (p.phase === "rest") prog = p.feeds / p.feedsNeeded;
        else if (p.phase === "finish") prog = 1;
        else if (p.phase === "born") prog = 1;
      }
      r.barEl.style.width = prog * 100 + "%";
      if (selected) {
        const sp = D.patients.find((x) => x.id === selected);
        const res = sp && canEnter(sp, r);
        r.el.classList.toggle("can-drop", res === true);
        r.el.classList.toggle("no-staff", typeof res === "string" && !r.occ);
      } else r.el.classList.remove("can-drop", "no-staff");
    }

    for (const p of D.patients) {
      p.patEl.style.width = clamp(p.patience, 0, 1) * 100 + "%";
      p.patEl.parentNode.className = "pt-pat " + (p.patience < 0.3 ? "low" : p.patience < 0.6 ? "mid" : "");
      let mood = p.patience > 0.6 ? "happy" : p.patience > 0.3 ? "neutral" : "sad";
      if (p.kind === "naissance" && (p.phase === "labor" || p.phase === "wait") && p.dil > 4 && !p.epiDone && Math.sin(D.t * 1.6 + p.id) > 0.55) mood = "pain";
      if (p.phase === "ready") mood = "pain";
      Avatar.setMood(p.av, mood);
      let tag = "";
      if (p.kind === "naissance" && (p.phase === "wait" || p.phase === "labor")) tag = Math.floor(p.dil) + " cm" + (p.epiDone ? " 💉" : "");
      else if (p.phase === "ready") tag = "Prête !";
      else if (p.phase === "born") tag = p.loc === "queue" || D.rooms.find((r) => r.id === p.loc).type !== "chambre" ? "→ chambre" : "";
      else if (p.phase === "rest") tag = "🍼 " + p.feeds + "/" + p.feedsNeeded;
      else if (p.phase === "finish") tag = "Merci !";
      else if (p.loc === "queue") tag = KINDS[p.kind].name;
      if (p.tagEl.textContent !== tag) p.tagEl.textContent = tag;
      const icons = { visite: "🩺", echo: "🖥️", peridurale: "💉", accouchement: "💪", biberon: "🍼" };
      const want = p.req ? icons[p.req] : "";
      if (p.reqEl.dataset.r !== (p.req || "")) {
        p.reqEl.dataset.r = p.req || "";
        p.reqEl.textContent = want;
        p.reqEl.classList.toggle("hidden", !p.req);
      }
      p.el.classList.toggle("has-req", !!p.req);
      p.el.classList.toggle("selected", selected === p.id);
      p.el.classList.toggle("movable", selectable(p));
      p.el.classList.toggle("ready", p.phase === "ready");
    }
    $("#queue-empty").hidden = D.patients.some((p) => p.loc === "queue");

    // horloge
    const hours = day.start + (day.end - day.start) * Math.min(D.t, day.len * 1.35) / day.len;
    const hh = Math.floor(hours) % 24, mm = Math.floor((hours % 1) * 60);
    $("#hud-clock").textContent = String(hh).padStart(2, "0") + ":" + String(mm).padStart(2, "0");
    $("#hud-clock").classList.toggle("overtime", D.t > day.len);
    $("#hud-dayprog i").style.width = clamp(D.t / day.len, 0, 1) * 100 + "%";
    updateHud();
  }

  let hudCache = "";
  function updateHud(force) {
    const key = [S.money, S.rep, D && Object.keys(STAFF).map(staffFree).join(), S.supplies.lait, S.supplies.kit, paused, speed, Sfx.muted].join("|");
    if (!force && key === hudCache) return;
    hudCache = key;
    $("#hud-day").textContent = D ? D.day.short : "";
    $("#hud-staff").innerHTML =
      `<span class="chip money ${S.money < 0 ? "neg" : ""}" title="Caisse">${fmt(S.money)}</span>` +
      `<span class="chip rep stars" title="Réputation">${stars(S.rep)}</span>` +
      Object.keys(STAFF).map((k) => {
      const f = D ? staffFree(k) : S.staff[k];
      return `<span class="chip ${f <= 0 ? "out" : ""}" title="${STAFF[k].plural} disponibles">${STAFF[k].icon}<b>${Math.max(0, f)}/${S.staff[k]}</b></span>`;
    }).join("") +
      Object.keys(SUPPLIES).map((k) => `<span class="chip supply ${S.supplies[k] <= 0 ? "out" : ""}" title="${SUPPLIES[k].name}">${SUPPLIES[k].icon}<b>${S.supplies[k]}</b></span>`).join("");
    $("#btn-pause").textContent = paused ? "▶" : "❚❚";
    $("#btn-speed").textContent = "×" + speed;
    $("#btn-sound").textContent = Sfx.muted ? "🔇" : "🔊";
  }

  function floatText(el, txt) {
    const r = el.getBoundingClientRect();
    const f = document.createElement("div");
    f.className = "float";
    f.textContent = txt;
    f.style.left = r.left + r.width / 2 + "px";
    f.style.top = r.top + "px";
    document.body.appendChild(f);
    setTimeout(() => f.remove(), 1200);
  }

  /* --------------------------- Interaction --------------------------- */
  function select(id) {
    selected = id;
    if (D) render();
  }

  function onFloorClick(e) {
    if (!D || D.ended || inMini) return;
    const reqBtn = e.target.closest(".pt-req");
    if (reqBtn) {
      const p = D.patients.find((x) => x.id === +reqBtn.closest(".pt").dataset.id);
      if (p && p.req) return launch(p);
    }
    const ptEl = e.target.closest(".pt");
    if (ptEl) {
      const p = D.patients.find((x) => x.id === +ptEl.dataset.id);
      if (p && p.req && !selectable(p)) return launch(p);
      if (p && selectable(p)) {
        if (selected === p.id) return select(null);
        Sfx.tap();
        select(p.id);
        const anyRoom = D.rooms.some((r) => canEnter(p, r) === true);
        if (!anyRoom) {
          const want = p.phase === "born" ? "chambre" : p.phase === "ready" ? "bloc" : { visite: "consult", echo: "echo", naissance: "travail" }[p.kind];
          toast(`${ROOMS[want].icon} Aucune ${ROOMS[want].name.toLowerCase()} disponible pour l'instant.`);
        }
        return;
      }
      if (p && !p.req) toast(`${p.name} est entre de bonnes mains.`);
      return;
    }
    const roomEl = e.target.closest(".room");
    if (roomEl && selected) {
      const p = D.patients.find((x) => x.id === selected);
      const room = D.rooms.find((r) => r.id === roomEl.dataset.room);
      if (!p || !room) return;
      const res = canEnter(p, room);
      if (res === true) { moveTo(p, room); select(null); }
      else { Sfx.fail(); toast(res || `${ROOMS[room.type].icon} Ce n'est pas la bonne salle pour ${p.name}.`, "bad"); }
      return;
    }
    if (selected && !e.target.closest(".hud")) select(null);
  }

  async function launch(p) {
    const level = S.day;
    let res;
    if (p.req === "peridurale") {
      if (S.supplies.kit <= 0) return toast("📦 Plus de kits de péridurale ! (en racheter au planning)", "bad");
      if (staffFree("anesth") <= 0) return toast("💉 L'anesthésiste est occupé·e, patience…", "bad");
    }
    if (p.req === "biberon") {
      if (S.supplies.lait <= 0) return toast("📦 Plus de lait ! Bébé devra attendre la maman…", "bad");
      if (staffFree("aux") <= 0) return toast("🍼 Aucun·e auxiliaire disponible.", "bad");
    }
    inMini = true;
    select(null);
    const kind = p.req;
    try {
      res = await MiniGames[kind](p, level);
    } finally {
      inMini = false;
    }
    if (!res || res.cancel || !D.patients.includes(p)) return;
    applyResult(p, kind, res);
  }

  function applyResult(p, kind, res) {
    const rep = (n) => { S.rep = clamp(S.rep + n, 0, 100); };
    switch (kind) {
      case "visite":
        p.done = true; p.req = null;
        p.bonus += res.score * 10; rep((res.score - 1) * 1.5);
        p.patience = Math.min(1, p.patience + 0.3);
        break;
      case "echo":
        p.done = true; p.req = null;
        if (res.timeout) rep(-3);
        else if (res.guess !== "?") {
          D.stats.sexTotal++;
          if (res.success) { p.bonus += 30; rep(3); D.stats.sexOk++; S.totals.sexOk++; } else rep(-2);
        }
        break;
      case "peridurale":
        S.supplies.kit--; p.req = null;
        D.cooldowns.push({ k: "anesth", left: 14 });
        if (res.success) { p.epiDone = true; p.bonus += 50; p.patience = 1; rep(3); }
        else { p.patience -= 0.2; rep(-4); }
        break;
      case "accouchement":
        if (res.success) { p.bonus += 100; rep(4); } else rep(-2);
        makeBaby(p, res.success ? 1 : 0.5);
        break;
      case "biberon":
        S.supplies.lait--; p.req = null; p.feeds++;
        p.nextFeed = rnd(9, 14);
        D.cooldowns.push({ k: "aux", left: 6 });
        if (res.success) { p.bonus += 15; rep(2); } else rep(-2);
        if (S.supplies.lait === 0) toast("📦 Attention : plus de lait en réserve !", "bad");
        break;
    }
    save();
  }

  /* ------------------------- Fin de journée -------------------------- */
  function endDay() {
    if (D.ended) return;
    D.ended = true;
    const salaries = Object.keys(STAFF).reduce((a, k) => a + S.staff[k] * STAFF[k].salary, 0);
    S.money -= salaries;
    S.totals.patients += D.stats.served;
    S.totals.earned += D.stats.earned;
    const repDelta = S.rep - D.repStart;
    const isLast = S.day >= DAYS.length - 1;
    const st = D.stats;
    const el = $("#screen-report");
    const todays = S.babies.filter((b) => b.day === S.day);
    el.innerHTML = `
      <div class="panel-scroll">
      <div class="card report">
        <div class="eyebrow">Fin de journée</div>
        <h2>${D.day.long}</h2>
        <div class="report-grid">
          <div class="kpi"><span>Patientes soignées</span><b>${st.served}</b></div>
          <div class="kpi"><span>Naissances</span><b>${st.babies} 👶</b></div>
          <div class="kpi"><span>Départs mécontents</span><b>${st.angry}</b></div>
          <div class="kpi"><span>Sexe deviné</span><b>${st.sexOk}/${st.sexTotal}</b></div>
        </div>
        <div class="ledger">
          <div><span>Recettes</span><b class="pos">+${fmt(st.earned)}</b></div>
          <div><span>Salaires</span><b class="neg">−${fmt(salaries)}</b></div>
          <div class="total"><span>Caisse</span><b class="${S.money < 0 ? "neg" : ""}">${fmt(S.money)}</b></div>
          <div><span>Réputation</span><b>${stars(S.rep)} <small>(${repDelta >= 0 ? "+" : ""}${Math.round(repDelta)})</small></b></div>
        </div>
        ${todays.length ? `<h3>Les bébés du jour</h3><div class="babies">${todays.map((b) => `
          <div class="baby-card ${b.sex}">${Avatar.svg({ kind: "baby", skin: b.skin || "#f8d1ae", hairColor: "#4a2f1d", sex: b.sex, still: true, mood: "sleep", halo: b.name === "Jésus" })}
          <b>${b.name}</b><small>${b.weight} kg · maman ${b.mom}</small></div>`).join("")}</div>` : ""}
        ${S.money < 0 ? `<p class="warn">⚠️ La caisse est dans le rouge : pas d'achats possibles tant qu'elle n'est pas renflouée.</p>` : ""}
      </div>
      </div>
      <div class="plan-foot"><button class="btn primary big" id="btn-next">${isLast ? "Voir la fin ✨" : "Préparer la journée suivante ▶"}</button></div>`;
    $("#btn-next").onclick = () => {
      Sfx.tap();
      if (isLast) return endScreen();
      S.day++;
      save();
      planScreen();
    };
    show("screen-report");
    Sfx.jingle();
  }

  function gameOver() {
    D.ended = true;
    const el = $("#screen-report");
    el.innerHTML = `<div class="panel-scroll"><div class="card report center">
      <div class="big-emoji">🏚️</div>
      <h2>La maternité doit fermer…</h2>
      <p>Trop de patientes mécontentes : la réputation est tombée à zéro.</p>
      </div></div>
      <div class="plan-foot"><button class="btn primary big" id="btn-retry">↺ Recommencer la journée</button></div>`;
    $("#btn-retry").onclick = () => {
      const sv = load();
      S = sv; S.rep = Math.max(S.rep, 40);
      planScreen();
    };
    show("screen-report");
    Sfx.fail();
  }

  /* ----------------------------- Finale ------------------------------ */
  function finaleBirth(p) {
    D.finale = "bloc";
    Sfx.born();
    toast("⭐ Une étoile brille au-dessus de la maternité… C'est un garçon : il s'appellera Jésus !", "gold");
    document.body.classList.add("star-shine");
    D.finaleAt = D.t + 6;
  }

  function stableEnding(p) {
    D.finale = "etable";
    toast("🫏 Faute de place, Joseph emmène Marie dans l'étable d'à côté…", "gold");
    D.patients = D.patients.filter((x) => x !== p);
    const r = D.rooms.find((x) => x.id === p.loc); if (r) r.occ = null;
    p.el.classList.add("leaving");
    setTimeout(() => p.el.remove(), 450);
    S.babies.push({ name: "Jésus", sex: "M", weight: 3.4, mom: "Marie", day: S.day, skin: "#eebb94" });
    S.totals.babies++; D.stats.babies++;
    D.finaleAt = D.t + 4;
  }

  function finishNight() {
    // les autres patientes sont confiées à l'équipe du matin
    D.patients.forEach((p) => p.el.remove());
    D.patients = [];
    document.body.classList.remove("star-shine");
    endDay();
  }

  function endScreen() {
    const el = $("#screen-end");
    const stable = D && D.finale === "etable";
    const joseph = { skin: "#d19a6e", hair: "short", hairColor: "#3a2a1e", shirt: "#a0784e", eyes: "oval", browTilt: 1, still: true, mood: "happy" };
    const marie = { skin: "#eebb94", hair: "veil", hairColor: "#3b6fd8", shirt: "#f5f0e6", eyes: "oval", browTilt: 0, still: true, mood: "happy" };
    el.innerHTML = `
      <div class="end-sky"><div class="end-star">✦</div></div>
      <div class="end-scene">
        <div class="end-people">
          <div class="end-av">${Avatar.svg(joseph)}</div>
          <div class="end-av baby">${Avatar.svg({ kind: "baby", skin: "#eebb94", hairColor: "#4a2f1d", sex: "M", halo: true, still: true, mood: "sleep", blanket: "#fff8e7" })}</div>
          <div class="end-av">${Avatar.svg(marie)}</div>
        </div>
        <div class="end-animals">🐂 🫏 🐑</div>
      </div>
      <div class="end-text card">
        <h2>Joyeux Noël !</h2>
        <p>${stable
          ? "Faute de place à la maternité, l'enfant est né dans l'étable d'à côté, entre le bœuf et l'âne… Comme il était écrit, finalement !"
          : "Dans la salle de naissance, sous une étoile étonnamment brillante, un petit garçon est né. Marie et Joseph vous remercient chaleureusement."}</p>
        <div class="report-grid">
          <div class="kpi"><span>Bébés nés en ${DAYS.length} jours</span><b>${S.totals.babies} 👶</b></div>
          <div class="kpi"><span>Patientes soignées</span><b>${S.totals.patients}</b></div>
          <div class="kpi"><span>Caisse finale</span><b>${fmt(S.money)}</b></div>
          <div class="kpi"><span>Réputation</span><b class="stars">${stars(S.rep)}</b></div>
        </div>
        <div class="end-buttons">
          <button class="btn primary" id="btn-replay">↺ Rejouer</button>
          <a class="btn" href="https://lekstonjm.github.io/avent/">🎄 Retour au calendrier</a>
        </div>
      </div>`;
    $("#btn-replay").onclick = () => { localStorage.removeItem(SAVE_KEY); document.body.classList.remove("night"); titleScreen(); };
    show("screen-end");
    Sfx.born();
    localStorage.setItem(SAVE_KEY, JSON.stringify(Object.assign({}, S, { day: DAYS.length })));
  }

  /* ------------------------------ Aide ------------------------------- */
  function help() {
    const wasPaused = paused;
    paused = true;
    const m = $("#modal");
    m.innerHTML = `<div class="modal-card help">
      <h2>Bienvenue à la maternité !</h2>
      <ol class="steps">
        <li><span>👆</span><div><b>Touchez une patiente</b> dans la salle d'attente, puis <b>une salle en surbrillance</b> pour l'y installer.</div></li>
        <li><span>🩺</span><div><b>Visites</b> → Consultation. <b>Échos</b> → Échographie : trouvez bébé et devinez fille ou garçon !</div></li>
        <li><span>🤰</span><div><b>Accouchements</b> → Salle de travail. Quand elle est <b>prête (10 cm)</b>, emmenez-la en Salle de naissance, puis maman et bébé en Chambre.</div></li>
        <li><span>💬</span><div>Une <b>bulle</b> au-dessus d'une patiente = un soin à faire (péridurale, biberon…). Touchez-la !</div></li>
        <li><span>⏳</span><div>La <b>barre</b> sous chaque patiente, c'est sa patience. À zéro, elle s'en va et votre réputation ⭐ baisse.</div></li>
        <li><span>👩‍⚕️</span><div>Chaque salle mobilise du personnel : surveillez les compteurs en haut, et embauchez entre deux journées.</div></li>
      </ol>
      <p class="muted small">Le 24 au soir, gardez une place libre… on attend des visiteurs très spéciaux. ⭐</p>
      <div class="mg-actions"><button class="btn primary" id="help-ok">C'est parti !</button></div>
    </div>`;
    m.classList.remove("hidden");
    $("#help-ok").onclick = () => { Sfx.tap(); m.classList.add("hidden"); m.innerHTML = ""; paused = wasPaused; updateHud(true); };
  }

  /* ----------------------------- Démarrage --------------------------- */
  let last = performance.now();
  function frame(t) {
    const dt = Math.min(0.1, (t - last) / 1000);
    last = t;
    if (D && !D.ended && document.body.classList.contains("in-game")) {
      if (!paused && !inMini) update(dt * speed);
      if (D && !D.ended) render();
    }
    requestAnimationFrame(frame);
  }

  function init() {
    $("#btn-new").onclick = () => {
      Sfx.unlock(); Sfx.tap();
      S = newSave(); save();
      planScreen();
    };
    $("#btn-continue").onclick = () => { Sfx.unlock(); Sfx.tap(); S = load(); planScreen(); };
    $("#btn-help").onclick = () => help();
    $("#btn-pause").onclick = () => { paused = !paused; Sfx.tap(); updateHud(true); };
    $("#btn-speed").onclick = () => { speed = speed === 1 ? 2 : 1; Sfx.tap(); updateHud(true); };
    $("#btn-sound").onclick = () => { Sfx.toggle(); updateHud(true); };
    $("#screen-game").addEventListener("click", onFloorClick);
    document.addEventListener("visibilitychange", () => { if (document.hidden && D && !D.ended && !inMini) { paused = true; updateHud(true); } });
    titleScreen();
    requestAnimationFrame(frame);

    // Paramètres de test (voir README) :
    //   ?day=24        démarre directement à cette date (22, 23 ou 24 ; ou l'index 0, 1, 2)
    //   ?marie         Marie et Joseph arrivent dès le début de la nuit de Noël
    //   ?speed=4       accélère le temps
    //   ?debug         expose l'état du jeu dans window.__nat
    const q = new URLSearchParams(location.search);
    if (q.has("debug")) window.__nat = { get D() { return D; }, get S() { return S; }, set speed(v) { speed = v; }, update, applyResult, makeBaby };
    DEBUG.marieNow = q.has("marie");
    if (q.has("speed")) DEBUG.speed = clamp(+q.get("speed") || 1, 1, 10);
    if (q.has("day")) {
      const v = +q.get("day") || 0;
      const byDate = DAYS.findIndex((d) => d.date === v);
      S = newSave(); S.tutorial = false;
      S.day = byDate >= 0 ? byDate : clamp(v, 0, DAYS.length - 1);
      planScreen();
    }
  }

  window.addEventListener("DOMContentLoaded", init);
})();
