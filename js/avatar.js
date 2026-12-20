/*
 * Avatars ronds et doux, générés en SVG (style « petits personnages » :
 * grosse tête, yeux ovales, corps en goutte).
 * L'humeur se change sans régénérer le SVG : classe mood-happy / mood-neutral /
 * mood-sad / mood-pain / mood-sleep sur l'élément conteneur.
 */
(function () {
  const SKINS = ["#ffe3cc", "#f8d1ae", "#ecb98f", "#d19a6e", "#a8714d", "#7b4c33"];
  const HAIR_COLORS = ["#2b1d16", "#4a2f1d", "#7b4a24", "#b5752f", "#e3b65e", "#a0a0a0", "#c4462a", "#20202e"];
  const SHIRTS = ["#ff9bb8", "#8fd0ff", "#ffd27a", "#bfa9ff", "#8fe3b0", "#ffa585", "#9ee7e4", "#f3a6ff"];
  const HAIRS = ["short", "bob", "long", "bun", "pony", "curly"];

  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const t = f < 0 ? 0 : 255, p = Math.abs(f);
    r = Math.round((t - r) * p + r); g = Math.round((t - g) * p + g); b = Math.round((t - b) * p + b);
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function randomLook(extra) {
    return Object.assign({
      skin: pick(SKINS),
      hair: pick(HAIRS),
      hairColor: pick(HAIR_COLORS),
      shirt: pick(SHIRTS),
      eyes: pick(["oval", "dot", "round"]),
      browTilt: Math.random() * 4 - 2,
    }, extra || {});
  }

  /* --- morceaux --- */
  function hairBack(l) {
    const c = l.hairColor;
    switch (l.hair) {
      case "bob": return `<path d="M21 50 C18 14 82 14 79 50 L81 70 Q74 75 70 66 L30 66 Q26 75 19 70 Z" fill="${c}"/>`;
      case "long": return `<path d="M20 50 C17 12 83 12 80 50 L85 104 Q71 111 66 95 L34 95 Q29 111 15 104 Z" fill="${c}"/>`;
      case "bun": return `<circle cx="50" cy="15" r="12" fill="${c}"/>`;
      case "pony": return `<ellipse cx="80" cy="56" rx="8" ry="18" transform="rotate(-18 80 56)" fill="${c}"/><circle cx="74" cy="36" r="5" fill="${shade(c, .25)}"/>`;
      case "curly": {
        let s = "";
        for (let i = 0; i < 11; i++) {
          const a = Math.PI * (0.95 + i * 0.11);
          s += `<circle cx="${50 + Math.cos(a) * 30}" cy="${47 + Math.sin(a) * 30}" r="9" fill="${c}"/>`;
        }
        return s;
      }
      case "veil": return `<path d="M16 52 C14 8 86 8 84 52 L90 116 L10 116 Z" fill="${c}"/>`;
      default: return "";
    }
  }

  function hairFront(l) {
    const c = l.hairColor;
    switch (l.hair) {
      case "bald": return "";
      case "veil": return `<path d="M22 52 C22 18 78 18 78 52 C74 34 62 28 50 28 C38 28 26 34 22 52 Z" fill="${c}"/>` +
        `<path d="M22 52 C22 18 78 18 78 52" fill="none" stroke="${shade(c, .45)}" stroke-width="2.5"/>`;
      case "curly": return `<path d="M25 44 C24 23 76 23 75 44 C68 33 58 30 50 33 C42 30 32 33 25 44 Z" fill="${c}"/>`;
      case "short": return `<path d="M24 47 C21 20 40 15 52 17 C69 17 81 27 76 47 C72 36 62 30 50 31 C39 31 30 37 24 47 Z" fill="${c}"/>`;
      default: return `<path d="M24 46 C23 22 38 17 51 18 C66 18 78 26 76 46 C70 33 60 28 54 30 C48 34 36 36 24 46 Z" fill="${c}"/>`;
    }
  }

  function eyes(l, cx, cy, gap, scale) {
    const s = scale || 1;
    const out = [];
    for (const dx of [-gap, gap]) {
      const x = cx + dx;
      if (l.eyes === "dot") {
        out.push(`<circle cx="${x}" cy="${cy}" r="${2.6 * s}" fill="#2a2a33"/>`);
      } else if (l.eyes === "round") {
        out.push(`<circle cx="${x}" cy="${cy}" r="${4 * s}" fill="#2a2a33"/><circle cx="${x + 1.3 * s}" cy="${cy - 1.4 * s}" r="${1.3 * s}" fill="#fff"/>`);
      } else {
        out.push(`<ellipse cx="${x}" cy="${cy}" rx="${2.8 * s}" ry="${4.1 * s}" fill="#2a2a33"/><circle cx="${x + 1 * s}" cy="${cy - 1.6 * s}" r="${1.1 * s}" fill="#fff"/>`);
      }
    }
    return `<g class="eyes-open">${out.join("")}</g>` +
      `<g class="eyes-shut" fill="none" stroke="#2a2a33" stroke-width="${2 * s}" stroke-linecap="round">` +
      `<path d="M${cx - gap - 4 * s} ${cy} q${4 * s} ${3 * s} ${8 * s} 0"/><path d="M${cx + gap - 4 * s} ${cy} q${4 * s} ${3 * s} ${8 * s} 0"/></g>`;
  }

  function mouths(cx, cy, s) {
    s = s || 1;
    const st = `fill="none" stroke="#9b3b3b" stroke-width="${2.2 * s}" stroke-linecap="round"`;
    return `<path class="m m-happy" d="M${cx - 6 * s} ${cy} q${6 * s} ${6 * s} ${12 * s} 0" ${st}/>` +
      `<path class="m m-neutral" d="M${cx - 4.5 * s} ${cy + 1.5 * s} h${9 * s}" ${st}/>` +
      `<path class="m m-sad" d="M${cx - 5.5 * s} ${cy + 3.5 * s} q${5.5 * s} ${-5 * s} ${11 * s} 0" ${st}/>` +
      `<ellipse class="m m-pain" cx="${cx}" cy="${cy + 2 * s}" rx="${3.6 * s}" ry="${4.4 * s}" fill="#9b3b3b"/>` +
      `<path class="m m-sleep" d="M${cx - 3 * s} ${cy + 1.5 * s} q${3 * s} ${2 * s} ${6 * s} 0" ${st}/>`;
  }

  function santaHat() {
    return `<g class="hat"><path d="M27 30 C32 6 58 -2 78 8 C86 12 88 22 86 30 Z" fill="#e2453c"/>` +
      `<path d="M78 8 C90 10 94 22 92 30" fill="none" stroke="#e2453c" stroke-width="7" stroke-linecap="round"/>` +
      `<circle cx="92" cy="33" r="6" fill="#fff"/>` +
      `<rect x="22" y="26" width="58" height="10" rx="5" fill="#fff"/></g>`;
  }

  function adult(l) {
    const skinD = shade(l.skin, -0.12);
    let body;
    if (l.coat) {
      body = `<path d="M18 132 C18 100 30 86 50 86 C70 86 82 100 82 132 Z" fill="#fdfdfd" stroke="#d9e2ea" stroke-width="1.5"/>` +
        `<path d="M40 87 L50 102 L60 87 Z" fill="${l.coat}"/>` +
        `<circle cx="66" cy="110" r="3" fill="${l.coat}"/>`;
    } else {
      body = `<path d="M20 132 C20 100 32 86 50 86 C68 86 80 100 80 132 Z" fill="${l.shirt}"/>`;
    }
    const belly = l.pregnant
      ? `<ellipse cx="52" cy="114" rx="25" ry="18" fill="${shade(l.shirt, .12)}"/><ellipse cx="44" cy="107" rx="9" ry="5" fill="#fff" opacity=".35"/>`
      : "";
    return `<svg viewBox="0 0 100 132" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
      hairBack(l) +
      body + belly +
      `<rect x="43" y="70" width="14" height="18" rx="6" fill="${skinD}"/>` +
      `<circle cx="24" cy="52" r="6" fill="${l.skin}"/><circle cx="76" cy="52" r="6" fill="${l.skin}"/>` +
      `<ellipse cx="50" cy="49" rx="26" ry="28" fill="${l.skin}"/>` +
      hairFront(l) +
      `<g fill="none" stroke="${l.hair === "veil" ? "#5b4636" : l.hairColor}" stroke-width="2.2" stroke-linecap="round">` +
      `<path d="M35 ${40 + l.browTilt} q5 -3 10 0"/><path d="M55 40 q5 -3 10 ${l.browTilt}"/></g>` +
      eyes(l, 50, 50, 10) +
      `<path d="M49 56 q2.5 2.5 0 4.5" fill="none" stroke="${skinD}" stroke-width="2" stroke-linecap="round"/>` +
      `<circle cx="34" cy="60" r="4.5" fill="#ff8a8a" opacity=".28"/><circle cx="66" cy="60" r="4.5" fill="#ff8a8a" opacity=".28"/>` +
      mouths(50, 64) +
      (l.hat ? santaHat() : "") +
      `</svg>`;
  }

  function baby(l) {
    const blanket = l.blanket || (l.sex === "F" ? "#ffc4d6" : l.sex === "M" ? "#bfe3ff" : "#fff1b8");
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">` +
      `<path d="M16 96 C10 60 24 34 50 34 C76 34 90 60 84 96 Z" fill="${blanket}"/>` +
      `<path d="M22 70 Q50 84 78 70" fill="none" stroke="${shade(blanket, -.12)}" stroke-width="3"/>` +
      `<circle cx="29" cy="44" r="5" fill="${l.skin}"/><circle cx="71" cy="44" r="5" fill="${l.skin}"/>` +
      `<circle cx="50" cy="42" r="23" fill="${l.skin}"/>` +
      `<path d="M47 20 q3 -6 7 -2 q-4 0 -3 5" fill="none" stroke="${l.hairColor}" stroke-width="2.5" stroke-linecap="round"/>` +
      eyes({ eyes: "dot" }, 50, 43, 8, .9) +
      `<circle cx="37" cy="51" r="4" fill="#ff8a8a" opacity=".35"/><circle cx="63" cy="51" r="4" fill="#ff8a8a" opacity=".35"/>` +
      mouths(50, 53, .8) +
      (l.halo ? `<ellipse cx="50" cy="14" rx="18" ry="5" fill="none" stroke="#f4c542" stroke-width="3"/>` : "") +
      `</svg>`;
  }

  function svg(look) {
    let s = look.kind === "baby" ? baby(look) : adult(look);
    if (look.still) {
      // version figée (pour <img> ou canvas) : une seule bouche, yeux ouverts
      const st = `<style>.m{display:none}.eyes-shut{display:none}${look.mood ? ".m-" + look.mood + "{display:inline}" : ""}</style>`;
      s = s.replace("aria-hidden=\"true\">", "aria-hidden=\"true\">" + st);
    }
    return s;
  }

  /** Crée un élément <div class="av mood-happy"> contenant l'avatar. */
  function el(look, mood) {
    const d = document.createElement("div");
    d.className = "av mood-" + (mood || "happy");
    d.innerHTML = svg(look);
    return d;
  }

  function setMood(node, mood) {
    const c = "mood-" + mood;
    if (node.classList.contains(c)) return;
    node.classList.remove("mood-happy", "mood-neutral", "mood-sad", "mood-pain", "mood-sleep");
    node.classList.add(c);
  }

  window.Avatar = { randomLook, svg, el, setMood, shade, pick, SKINS, HAIR_COLORS };
})();
