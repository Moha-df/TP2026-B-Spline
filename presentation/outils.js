// Outils de dessin SVG et coloration du code. Chargé avant le script de la page.
const NS = "http://www.w3.org/2000/svg";
const C = { encre: "#121a2f", gris: "#9aa3b8", clair: "#cfd5e4", accent: "#4f46e5", sarcelle: "#0d9488", magenta: "#db2777", ciel: "#0284c7" };
const fr = (x, d = 1) => Number(x).toFixed(d).replace(".", ",");
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

function outils(svg) {
  const g = {};
  g.el = (nom, a, cls) => {
    const e = document.createElementNS(NS, nom);
    for (const k in a) if (a[k] !== undefined && a[k] !== null) e.setAttribute(k, a[k]);
    if (cls) e.setAttribute("class", cls);
    svg.appendChild(e);
    if (cls === "dessine" && e.getTotalLength) e.style.setProperty("--l", Math.ceil(e.getTotalLength()) + 1);
    return e;
  };
  const anim = o => o.neuf ? (o.dash ? "fondu" : "dessine") : "";
  g.ligne = (x1, y1, x2, y2, c, o = {}) => g.el("line", { x1, y1, x2, y2, stroke: c, "stroke-width": o.w || 2.5, "stroke-linecap": "round", "stroke-dasharray": o.dash, opacity: o.op }, anim(o));
  g.courbe = (pts, c, o = {}) => g.el("path", { d: "M" + pts.map(p => p[0].toFixed(1) + "," + p[1].toFixed(1)).join(" L") + (o.ferme ? " Z" : ""), fill: o.fill || "none", stroke: c,
    "stroke-width": o.w || 3, "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-dasharray": o.dash, opacity: o.op }, o.fill ? (o.neuf ? "fondu" : "") : anim(o));
  g.point = (x, y, o = {}) => g.el("circle", { cx: x, cy: y, r: o.r || 6, fill: o.c || C.encre, stroke: o.bord, "stroke-width": o.bord ? 3 : null, opacity: o.op }, o.neuf ? "apparait" : "");
  g.texte = (x, y, s, o = {}) => {
    const t = g.el("text", { x, y, fill: o.c || C.encre, "font-size": o.t || 17, "text-anchor": o.ancre || "start", "font-weight": o.gras ? 700 : null,
      "font-family": o.mono ? "Fragment, monospace" : null, opacity: o.op }, o.neuf ? "fondu" : "");
    t.textContent = s;
    return t;
  };
  g.fleche = (x1, y1, x2, y2, c, o = {}) => {
    const a = Math.atan2(y2 - y1, x2 - x1), L = 12;
    const grp = g.el("g", {}, o.neuf ? "fondu" : "");
    const s = outils(grp);
    s.ligne(x1, y1, x2 - Math.cos(a) * 6, y2 - Math.sin(a) * 6, c, { w: o.w || 3, dash: o.dash });
    s.el("polygon", { points: [[x2, y2], [x2 - L * Math.cos(a - .45), y2 - L * Math.sin(a - .45)], [x2 - L * Math.cos(a + .45), y2 - L * Math.sin(a + .45)]].join(" "), fill: c });
    return grp;
  };
  g.rect = (x, y, w, h, c, o = {}) => g.el("rect", { x, y, width: w, height: h, rx: o.rx ?? 4, fill: c, stroke: o.bord, "stroke-width": o.bord ? (o.bw || 2) : null, opacity: o.op }, o.neuf ? "fondu" : "");
  return g;
}

// coloration syntaxique (Python ou GDScript)
function colorer(src) {
  const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const re = /(#.*$)|(f?"[^"]*"|'[^']*')|\b(def|return|if|else|elif|for|in|while|and|or|not|import|from|as|with|True|False|None|lambda|break|continue|pass|static|func|var|const)\b|\b(\d+\.?\d*)\b|\b([A-Za-z_]\w*)(?=\()/gm;
  let out = "", last = 0, m;
  while ((m = re.exec(src))) {
    out += esc(src.slice(last, m.index));
    out += `<span class="${m[1] ? "cm" : m[2] ? "s" : m[3] ? "k" : m[4] ? "n" : "f"}">${esc(m[0])}</span>`;
    last = re.lastIndex;
  }
  return out + esc(src.slice(last));
}

