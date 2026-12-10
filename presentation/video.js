// Moteur des présentations vidéo. La page définit BLOCS (code commenté), ANIMS, et oral.js définit ORAL (texte à dire).
// ?vue=presentateur : aperçu + texte à lire, envoie la position au serveur
// ?vue=propre       : ce que filme OBS, suit la position lue sur le serveur
const MODE = new URLSearchParams(location.search).get("vue") || "normal";
document.body.classList.add("mode-" + MODE);
if (location.search.includes("instantane")) document.body.classList.add("instantane");   // pour les captures d'écran
if (typeof ACCENT !== "undefined") C.accent = ACCENT;
const TEXTE_ORAL = typeof ORAL !== "undefined" ? ORAL : {};

const slides = [...document.querySelectorAll(".slide")];
const scene = document.getElementById("scene");
let courant = 0;

async function chargerSources() {
  const noms = [...new Set(Object.values(BLOCS).map(b => b.fichier))], src = {};
  await Promise.all(noms.map(async n => { src[n] = (await (await fetch("../" + n)).text()).replace(/\r/g, "").split("\n"); }));
  return src;
}

function construireCode(s, src) {
  const b = BLOCS[s.dataset.code];
  const lignes = src[b.fichier].slice(b.de - 1, b.a).map((l, i) => `<div class="ligne" data-n="${b.de + i}"><span class="num">${b.de + i}</span><span class="txt">${colorer(l) || " "}</span></div>`).join("");
  s.insertAdjacentHTML("beforeend", `
    <div class="code-slide">
      <div class="code${b.petit ? " petit" : ""}" data-a style="--i:1"><div class="fichier"><span><i></i> <i></i> <i></i>&nbsp; ${b.fichier}</span><b>lignes ${b.de} à ${b.a}</b></div>
        <div class="defile"><div class="lignes">${lignes}</div></div></div>
      <div class="droite">
        <div class="illu" data-a style="--i:2"><svg viewBox="0 0 640 380"><g class="fond"></g><g class="vivant"></g></svg><img alt=""><pre class="sortie"></pre></div>
        <div class="explic" data-a style="--i:3"><div class="pas"></div><h3></h3><p></p><div class="ex"></div></div>
        <div class="bas" data-a style="--i:4"><div class="points">${b.etapes.map(() => "<span></span>").join("")}</div><div class="infos"></div></div>
      </div>
    </div>`);
  s.etape = 0;
}

function afficherEtape(s) {
  const b = BLOCS[s.dataset.code], k = s.etape, e = b.etapes[k];
  const code = s.querySelector(".code");
  code.classList.toggle("focus", e.l.length > 0);
  code.querySelectorAll(".ligne").forEach(l => l.classList.toggle("on", e.l.includes(+l.dataset.n)));
  // le code défile pour garder les lignes surlignées au milieu
  const zone = s.querySelector(".defile"), bloc = s.querySelector(".lignes"), on = [...code.querySelectorAll(".ligne.on")];
  let dy = 0;
  if (bloc.offsetHeight > zone.clientHeight && on.length) {
    const milieu = (on[0].offsetTop + on.at(-1).offsetTop + on.at(-1).offsetHeight) / 2;
    dy = Math.max(0, Math.min(bloc.offsetHeight - zone.clientHeight, milieu - zone.clientHeight / 2));
  }
  bloc.style.transform = `translateY(${-dy}px)`;

  const ex = s.querySelector(".explic");
  ex.classList.add("change");
  setTimeout(() => {
    ex.querySelector(".pas").textContent = (k === 0 ? "VUE D'ENSEMBLE" : `ÉTAPE ${k} / ${b.etapes.length - 1}`) + (e.aff ? " · AFFICHAGE, NON DÉTAILLÉ" : "");
    ex.classList.toggle("affichage", !!e.aff);
    ex.querySelector("h3").textContent = e.titre;
    ex.querySelector("p").textContent = e.texte;
    ex.querySelector(".ex").innerHTML = e.ex || "";
    ex.classList.remove("change");
  }, 180);
  s.querySelectorAll(".points span").forEach((p, i) => p.classList.toggle("fait", i <= k));
  s.querySelector(".infos").textContent = e.l.length ? (e.l.length === 1 ? `ligne ${e.l[0]}` : `lignes ${Math.min(...e.l)} à ${Math.max(...e.l)}`) : `${b.a - b.de + 1} lignes`;

  // illustration : image, sortie du terminal, ou dessin SVG du bloc
  const img = s.querySelector(".illu img"), svg = s.querySelector(".illu svg"), pre = s.querySelector(".illu .sortie");
  const src = e.img || (!e.sortie && !b.dessin && b.img), txt = e.sortie || (!e.img && !b.dessin && !b.img && b.sortie);
  pre.classList.toggle("visible", !!txt);
  if (txt) pre.textContent = txt;
  if (src) {
    if (img.getAttribute("src") !== src) { img.classList.remove("visible"); img.onload = () => img.classList.add("visible"); img.src = src; }
    else img.classList.add("visible");
  } else img.classList.remove("visible");
  svg.style.display = src || txt ? "none" : "";
  s.querySelector(".fond").innerHTML = "";
  s.querySelector(".vivant").innerHTML = "";
  if (!src && !txt && b.dessin) b.dessin(outils(s.querySelector(".fond")), k);
}

function ajuster() {
  const pres = MODE === "presentateur";
  const w = pres ? innerWidth * 0.62 - 24 : innerWidth, h = pres ? innerHeight - 90 : innerHeight;
  const k = Math.min(w / 1600, h / 900);
  const x = pres ? 12 : (w - 1600 * k) / 2, y = pres ? 12 : (h - 900 * k) / 2;
  scene.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
}

function aller(n, etape = 0, envoyer = true) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  slides.forEach((s, i) => { s.classList.toggle("active", i === n); s.classList.toggle("passee", i < n); });
  courant = n;
  const s = slides[n];
  if (s.dataset.code) { s.etape = etape < 0 ? BLOCS[s.dataset.code].etapes.length - 1 : Math.min(etape, BLOCS[s.dataset.code].etapes.length - 1); afficherEtape(s); }
  majEtat(envoyer);
}

function suivant() {
  const s = slides[courant];
  if (s.dataset.code && s.etape < BLOCS[s.dataset.code].etapes.length - 1) { s.etape++; afficherEtape(s); majEtat(true); }
  else aller(courant + 1);
}
function precedent() {
  const s = slides[courant];
  if (s.dataset.code && s.etape > 0) { s.etape--; afficherEtape(s); majEtat(true); }
  else aller(courant - 1, -1);
}

function texteOral(s) {
  const t = s.dataset.code ? (TEXTE_ORAL[s.dataset.code] || [])[s.etape] : TEXTE_ORAL[s.dataset.id];
  return t || "";
}

function majEtat(envoyer) {
  const s = slides[courant];
  history.replaceState(null, "", location.search + "#" + (courant + 1) + (s.dataset.code ? "." + s.etape : ""));
  document.getElementById("progres").style.width = ((courant + 1) / slides.length * 100) + "%";
  if (MODE === "presentateur") {
    if (envoyer) fetch("/etat", { method: "POST", body: JSON.stringify({ deck: location.pathname, slide: courant, etape: s.etape || 0 }) }).catch(() => {});
    const p = document.getElementById("pupitre");
    p.querySelector(".ou").textContent = `DIAPO ${courant + 1} / ${slides.length}` + (s.dataset.code ? `  ·  ÉTAPE ${s.etape} / ${BLOCS[s.dataset.code].etapes.length - 1}` : "");
    const t = texteOral(s);
    p.querySelector(".dire").innerHTML = t ? t.split("\n").map(l => `<p>${l}</p>`).join("") : `<p class="vide">(rien à dire : passer à la suite)</p>`;
    p.querySelector(".dire").scrollTop = 0;
    let suite = "fin de la présentation";
    if (s.dataset.code && s.etape < BLOCS[s.dataset.code].etapes.length - 1) suite = BLOCS[s.dataset.code].etapes[s.etape + 1].titre;
    else if (slides[courant + 1]) { const n = slides[courant + 1]; suite = (n.querySelector("h2, h1") || {}).textContent || ""; }
    p.querySelector(".suite").textContent = "Ensuite : " + suite;
  }
}

// vue présentateur : panneau de droite et bouton d'enregistrement OBS
function pupitre() {
  document.body.insertAdjacentHTML("beforeend", `<div id="pupitre">
    <div class="haut"><button class="rec">● Enregistrer</button><button class="recharger">Recharger la vue OBS</button><span class="statut">OBS : …</span></div>
    <div class="ou"></div><div class="dire"></div><div class="suite"></div>
    <div class="aide">→ espace : suivant · ← : précédent · R : enregistrer / arrêter · Début / Fin</div></div>`);
  const p = document.getElementById("pupitre"), bouton = p.querySelector(".rec"), statut = p.querySelector(".statut");
  let enCours = false;
  const basculer = () => fetch("/obs/rec", { method: "POST", body: JSON.stringify({ action: enCours ? "arreter" : "demarrer" }) }).then(lire);
  bouton.onclick = e => { e.stopPropagation(); basculer(); bouton.blur(); };
  p.querySelector(".recharger").onclick = e => { e.stopPropagation(); fetch("/obs/rec", { method: "POST", body: JSON.stringify({ action: "recharger" }) }); };
  p.addEventListener("click", e => e.stopPropagation());
  addEventListener("keydown", e => { if (e.key.toLowerCase() === "r") basculer(); });
  function lire() {
    return fetch("/obs/statut").then(r => r.json()).then(d => {
      enCours = !!d.rec;
      bouton.classList.toggle("actif", enCours);
      bouton.textContent = enCours ? "■ Arrêter" : "● Enregistrer";
      const m = Math.floor((d.duree || 0) / 60000), sec = Math.floor((d.duree || 0) / 1000) % 60;
      statut.textContent = !d.connecte ? "OBS non connecté (lancer OBS)" : enCours ? `REC ${m}:${String(sec).padStart(2, "0")}` : "OBS prêt";
      statut.classList.toggle("rouge", enCours || !d.connecte);
    }).catch(() => { statut.textContent = "serveur arrêté"; });
  }
  lire(); setInterval(lire, 1000);
}

// pointeur rouge : la souris du présentateur, en coordonnées de la diapo (1600 × 900)
const point = document.createElement("div");
point.id = "pointeur";
scene.appendChild(point);
function placerPointeur(p) {
  point.classList.toggle("visible", !!p.visible);
  if (p.visible) point.style.transform = `translate(${p.x}px, ${p.y}px)`;
}
function envoyerPointeur() {
  let dernier = 0, attente = null;
  const envoyer = p => fetch("/pointeur", { method: "POST", body: JSON.stringify(p) }).catch(() => {});
  scene.addEventListener("mousemove", e => {
    const r = scene.getBoundingClientRect();
    const p = { x: (e.clientX - r.left) / r.width * 1600, y: (e.clientY - r.top) / r.height * 900, visible: true };
    placerPointeur(p);
    clearTimeout(attente);
    if (performance.now() - dernier > 30) { dernier = performance.now(); envoyer(p); }
    else attente = setTimeout(() => envoyer(p), 35);   // la dernière position part toujours
  });
  scene.addEventListener("mouseleave", () => { clearTimeout(attente); placerPointeur({ visible: false }); envoyer({ visible: false }); });
}
function suivrePointeur() {
  let enCours = false;
  setInterval(() => {
    if (enCours) return;
    enCours = true;
    fetch("/pointeur").then(r => r.json()).then(placerPointeur).catch(() => {}).finally(() => { enCours = false; });
  }, 30);
}

// vue propre : suit le présentateur
function suivre() {
  let v = -1;
  setInterval(() => fetch("/etat").then(r => r.json()).then(e => {
    if (e.v === v) return;
    v = e.v;
    if (e.deck && e.deck !== location.pathname) location.replace(e.deck + "?vue=propre");
    else if (e.deck) aller(e.slide, e.etape, false);
  }).catch(() => {}), 120);
}

const debut = performance.now();
function boucle(now) {
  const t = (now - debut) / 1000, s = slides[courant];
  if (s.dataset.code) {
    const b = BLOCS[s.dataset.code], e = b.etapes[s.etape];
    if (e.anim && b.anim && !e.img && !e.sortie) { const v = s.querySelector(".vivant"); v.innerHTML = ""; b.anim(outils(v), t, s.etape); }
  }
  if (typeof ANIMS !== "undefined") for (const id in ANIMS) { const el = document.getElementById(id); if (el && s.contains(el)) ANIMS[id](el, t); }
  requestAnimationFrame(boucle);
}

chargerSources().then(src => {
  document.querySelectorAll(".code-diapo").forEach(s => construireCode(s, src));
  slides.forEach((s, i) => s.insertAdjacentHTML("beforeend", `<div class="pied"><span>${typeof TITRE_PIED !== "undefined" ? TITRE_PIED : ""}</span><span>${i + 1} / ${slides.length}</span></div><div class="cam-zone"></div>`));
  addEventListener("resize", ajuster); ajuster();
  if (MODE === "presentateur") { pupitre(); envoyerPointeur(); }
  if (MODE === "propre") { suivre(); suivrePointeur(); }
  else {
    addEventListener("keydown", e => {
      if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); suivant(); }
      else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) precedent();
      else if (e.key === "Home") aller(0);
      else if (e.key === "End") aller(slides.length - 1);
      else if (e.key.toLowerCase() === "f" && MODE === "normal") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    });
    // en vue présentateur, la souris sert à pointer : on n'avance qu'au clavier
    if (MODE === "normal") scene.addEventListener("click", e => (e.clientX > scene.getBoundingClientRect().left + scene.getBoundingClientRect().width / 3 ? suivant : precedent)());
  }
  requestAnimationFrame(boucle);
  const h = location.hash.slice(1).split(".");
  aller((parseInt(h[0]) || 1) - 1, parseInt(h[1]) || 0, MODE !== "propre");
  // les polices changent la hauteur des lignes : on recale le défilement une fois chargées
  document.fonts.ready.then(() => { const s = slides[courant]; if (s.dataset.code) afficherEtape(s); });
});
