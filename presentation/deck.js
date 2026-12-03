// Moteur : navigation et diapos de code. Chargé après la page (qui définit BLOCS, COURS, ANIMS).
if (typeof ACCENT !== "undefined") C.accent = ACCENT;

document.querySelectorAll(".code-diapo").forEach(s => {
  const b = BLOCS[s.dataset.code];
  const lignes = b.code.split("\n").map((l, i) => `<div class="ligne" data-n="${i + (b.debut || 1)}"><span class="num">${i + (b.debut || 1)}</span><span class="txt">${colorer(l) || " "}</span></div>`).join("");
  s.insertAdjacentHTML("beforeend", `
    <div class="code-slide">
      <div class="gauche"><div class="code${b.petit ? " petit" : ""}" data-a style="--i:1"><div class="fichier"><i></i><i></i><i></i>&nbsp;${b.fichier}</div>${lignes}</div>
        <div class="cours"><span>Vu en cours</span><p></p></div></div>
      <div class="droite">
        <div class="illu" data-a style="--i:2"><svg viewBox="0 0 640 440"><g class="fond"></g><g class="vivant"></g></svg><img alt=""></div>
        <div class="explic" data-a style="--i:3"><div class="pas"></div><h3></h3><p></p><div class="ex"></div></div>
        <div class="points">${b.etapes.map(() => "<span></span>").join("")}</div>
      </div>
    </div>`);
  s.etape = 0;
});

function afficherEtape(s) {
  const b = BLOCS[s.dataset.code], k = s.etape, e = b.etapes[k];
  const code = s.querySelector(".code");
  code.classList.toggle("focus", e.l.length > 0);
  code.querySelectorAll(".ligne").forEach(l => l.classList.toggle("on", e.l.includes(+l.dataset.n)));
  const ex = s.querySelector(".explic");
  ex.classList.add("change");
  setTimeout(() => {
    ex.querySelector(".pas").textContent = k === 0 ? "VUE D'ENSEMBLE" : `ÉTAPE ${k} / ${b.etapes.length - 1}`;
    ex.querySelector("h3").textContent = e.titre;
    ex.querySelector("p").textContent = e.texte;
    ex.querySelector(".ex").innerHTML = e.ex || "";
    ex.classList.remove("change");
  }, 180);
  s.querySelectorAll(".points span").forEach((p, i) => p.classList.toggle("fait", i <= k));
  const cours = (typeof COURS !== "undefined" && COURS[s.dataset.code] || {})[k], boite = s.querySelector(".cours");
  boite.classList.toggle("visible", !!cours);
  if (cours) boite.querySelector("p").textContent = cours;
  // illustration : une image (étape.img) ou un dessin SVG (bloc.dessin)
  const img = s.querySelector(".illu img"), svg = s.querySelector(".illu svg");
  const src = e.img;
  if (src) {
    if (img.getAttribute("src") !== src) { img.classList.remove("visible"); img.src = src; img.onload = () => img.classList.add("visible"); }
    else img.classList.add("visible");
    svg.style.display = "none";
  } else {
    img.classList.remove("visible");
    svg.style.display = "";
    const fond = s.querySelector(".fond");
    fond.innerHTML = "";
    s.querySelector(".vivant").innerHTML = "";
    if (b.dessin) b.dessin(outils(fond), k);
  }
}

const slides = [...document.querySelectorAll(".slide")];
const scene = document.getElementById("scene"), notes = document.getElementById("notes");
let courant = 0;
slides.forEach((s, i) => s.insertAdjacentHTML("beforeend", `<div class="pied"><span>${typeof TITRE_PIED !== "undefined" ? TITRE_PIED : ""}</span><span>${i + 1} / ${slides.length}</span></div>`));

function ajuster() {
  const k = Math.min(innerWidth / 1600, innerHeight / 900);
  scene.style.transform = `scale(${k}) translate(-50%, -50%)`;
}
addEventListener("resize", ajuster); ajuster();

function aller(n, etape = 0) {
  n = Math.max(0, Math.min(slides.length - 1, n));
  slides.forEach((s, i) => { s.classList.toggle("active", i === n); s.classList.toggle("passee", i < n); });
  courant = n;
  const s = slides[n];
  if (s.dataset.code) { s.etape = etape < 0 ? BLOCS[s.dataset.code].etapes.length - 1 : etape; afficherEtape(s); }
  majEtat();
}
function majEtat() {
  const s = slides[courant];
  history.replaceState(null, "", "#" + (courant + 1) + (s.dataset.code ? "." + s.etape : ""));
  document.getElementById("progres").style.width = ((courant + 1) / slides.length * 100) + "%";
  const a = s.querySelector("aside.notes");
  notes.textContent = (courant + 1) + " / " + slides.length + "   " + (a ? a.textContent : s.dataset.code ? "Dérouler les étapes avec la flèche droite." : "");
}
function suivant() {
  const s = slides[courant];
  if (s.dataset.code && s.etape < BLOCS[s.dataset.code].etapes.length - 1) { s.etape++; afficherEtape(s); majEtat(); }
  else aller(courant + 1);
}
function precedent() {
  const s = slides[courant];
  if (s.dataset.code && s.etape > 0) { s.etape--; afficherEtape(s); majEtat(); }
  else aller(courant - 1, -1);
}
addEventListener("keydown", e => {
  if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) suivant();
  else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) precedent();
  else if (e.key === "Home") aller(0);
  else if (e.key === "End") aller(slides.length - 1);
  else if (e.key.toLowerCase() === "n") notes.classList.toggle("visible");
  else if (e.key.toLowerCase() === "f") document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
});
addEventListener("click", e => { if (!notes.contains(e.target)) (e.clientX > innerWidth / 3 ? suivant : precedent)(); });

// animations continues : étape avec anim:true, et animations libres des autres diapos (ANIMS[id] = f(t))
const debut = performance.now();
function boucle(now) {
  const t = (now - debut) / 1000, s = slides[courant];
  if (s.dataset.code) {
    const b = BLOCS[s.dataset.code], e = b.etapes[s.etape];
    if (e.anim && b.anim && !e.img) { const v = s.querySelector(".vivant"); v.innerHTML = ""; b.anim(outils(v), t, s.etape); }
  }
  if (typeof ANIMS !== "undefined") for (const id in ANIMS) { const el = document.getElementById(id); if (el && s.contains(el)) ANIMS[id](el, t); }
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);

const h = location.hash.slice(1).split(".");
aller((parseInt(h[0]) || 1) - 1, parseInt(h[1]) || 0);
