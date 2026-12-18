/* Une transcendance qui vous dépasse
   Moteur de la présentation : un espace en 3D fait de grilles de lecture superposées.
   Chaque chapitre a sa grille, chaque diapo est posée devant une grille,
   et la caméra voyage de l'une à l'autre. */
(() => {
"use strict";

const APERCU = new URLSearchParams(location.search).has("apercu"); // affichage dans la régie
const SANS_MOUVEMENT = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (APERCU) document.body.classList.add("apercu");

/* ---------- Courbes ---------- */
const W = 1000, BASE = 300, X0 = 40, X1 = 960;
const GRIS = "#a8abbf", BLEU = "#7fa6ff", ROSE = "#ff8f8f", OR = "#d9b56a", ENCRE = "#ecebe4";
const px = v => X0 + (X1 - X0) * v / 100;
const gauss = (x, mu, s, h) => h * Math.exp(-((x - mu) ** 2) / (2 * s * s));
const attr = (etape, fin) => (etape ? ` data-step="${etape}"` : "") + (fin !== undefined ? ` data-fin="${fin}"` : "");

function axe(dy = 0) {
  let s = `<line x1="${X0}" y1="${BASE + dy}" x2="${X1}" y2="${BASE + dy}" stroke="${ENCRE}" stroke-opacity=".5" stroke-width="2"/>`;
  for (let v = 0; v <= 100; v += 10) {
    s += `<line x1="${px(v)}" y1="${BASE + dy - 5}" x2="${px(v)}" y2="${BASE + dy + 5}" stroke="${ENCRE}" stroke-opacity=".5"/>`;
    if (v % 50 === 0) s += `<text x="${px(v)}" y="${BASE + dy + 32}" text-anchor="middle" font-size="22" fill-opacity=".8">${v}</text>`;
  }
  return s;
}
function texte(t, x, y, taille, couleur, ancre = "middle", maxi = 22, etape = 0) {
  const lignes = [""];
  for (const mot of t.split(" ")) {
    const essai = (lignes[lignes.length - 1] + " " + mot).trim();
    if (essai.length > maxi) lignes.push(mot); else lignes[lignes.length - 1] = essai;
  }
  return `<text x="${x}" y="${y}" text-anchor="${ancre}" font-size="${taille}" style="fill:${couleur}"${attr(etape)}>` +
    lignes.map((l, i) => `<tspan x="${x}" dy="${i ? taille * 1.2 : 0}">${l}</tspan>`).join("") + `</text>`;
}
const cloche = x => gauss(x, 50, 17, 200);
const gauche = h => x => gauss(x, 7, 3.6, h);
const droite = h => x => gauss(x, 93, 3.6, h);
function aire(bas, haut) {
  let dessus = "", dessous = [];
  for (let x = 0; x <= 100; x += 0.5) {
    dessus += `${dessus ? " L" : "M"}${px(x).toFixed(1)},${(BASE - haut(x)).toFixed(1)}`;
    dessous.push(`${px(x).toFixed(1)},${(BASE - bas(x)).toFixed(1)}`);
  }
  return dessus + " L" + dessous.reverse().join(" L") + " Z";
}
function ligne(f) {
  let d = "";
  for (let x = 0; x <= 100; x += 0.5) d += `${d ? " L" : "M"}${px(x).toFixed(1)},${(BASE - f(x)).toFixed(1)}`;
  return d;
}
// Une grille est une seule vague faite de couches empilées. couches : [fonction, couleur, opacité, étape].
function pile(couches) {
  let dessous = () => 0, out = "";
  for (const [f, couleur, op, etape] of couches) {
    const bas = dessous, haut = x => bas(x) + f(x);
    out += `<path d="${aire(bas, haut)}" fill="${couleur}" fill-opacity="${op}"${attr(etape)}/>`;
    dessous = haut;
  }
  // Le contour suit la vague telle qu'elle est à chaque étape.
  const etapes = [...new Set(couches.map(c => c[3]))].sort((a, b) => a - b);
  etapes.forEach((etape, i) => {
    const fs = couches.filter(c => c[3] <= etape).map(c => c[0]);
    const total = x => fs.reduce((somme, f) => somme + f(x), 0);
    const fin = i + 1 < etapes.length ? etapes[i + 1] - 1 : undefined;
    out += `<path d="${ligne(total)}" fill="none" stroke="${ENCRE}" stroke-width="2.5" data-step="${etape}"${fin !== undefined ? ` data-fin="${fin}"` : ""}/>`;
  });
  return out;
}
const courbes = {
  axis: () => `<svg viewBox="0 170 ${W} 210">
    ${axe(-80)}
    <defs><linearGradient id="degrade" x1="0" x2="1"><stop offset="0" stop-color="${ROSE}"/><stop offset="1" stop-color="${OR}"/></linearGradient></defs>
    <rect x="${X0}" y="${BASE - 86}" width="${X1 - X0}" height="12" rx="6" fill="url(#degrade)" opacity=".85"/>
    ${texte("Le plus déconnecté de la réalité", X0, 300, 24, ROSE, "start", 20, 1)}
    ${texte("Voit le mieux la réalité telle qu'elle est", X1, 300, 24, OR, "end", 20, 2)}
  </svg>`,
  complot: () => `<svg viewBox="0 40 ${W} 430">
    ${pile([[cloche, GRIS, .22, 0], [gauche(38), BLEU, .7, 1], [droite(38), BLEU, .7, 2]])}${axe()}
    ${texte("Non complotistes", px(50), 215, 26, ENCRE)}
    ${texte("Complotistes qui croient tout sans vérifier", px(3), 380, 20, BLEU, "start", 20, 1)}
    ${texte("Complotistes qui remettent en question et approfondissent", px(97), 380, 20, BLEU, "end", 20, 2)}
  </svg>`,
  troubles: () => `<svg viewBox="0 40 ${W} 430">
    ${pile([[cloche, GRIS, .22, 0], [gauche(85), ROSE, .6, 1], [droite(20), ROSE, .75, 2], [droite(74), OR, .6, 3]])}${axe()}
    ${texte("Personnes sans ces troubles", px(50), 215, 26, ENCRE, "middle", 30)}
    ${texte("Schizophrènes, bipolaires, schizo-affectifs déconnectés de la réalité", px(3), 380, 20, ROSE, "start", 22, 1)}
    ${texte("Personnes avec ces troubles qui savent remettre en cause leur délire", px(97), 380, 20, ROSE, "end", 22, 2)}
    ${texte("Francs-maçons", px(100), 172, 22, OR, "end", 22, 3)}
  </svg>`
};
document.querySelectorAll("[data-chart]").forEach(el => { el.innerHTML = courbes[el.dataset.chart](); });

/* ---------- Un peu de géométrie ---------- */
// Quaternions [x, y, z, w] et matrices 3×3 rangées par lignes.
const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qaxe = (x, y, z, deg) => { const h = deg * Math.PI / 360, s = Math.sin(h); return [x * s, y * s, z * s, Math.cos(h)]; };
const qeuler = ([rx, ry, rz]) => qmul(qmul(qaxe(1, 0, 0, rx), qaxe(0, 1, 0, ry)), qaxe(0, 0, 1, rz));
function qslerp(a, b, t) {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  if (d < 0) { b = b.map(v => -v); d = -d; }
  if (d > 0.9995) {
    const q = a.map((v, i) => v + (b[i] - v) * t), n = Math.hypot(...q);
    return q.map(v => v / n);
  }
  const th = Math.acos(d), s = Math.sin(th), wa = Math.sin((1 - t) * th) / s, wb = Math.sin(t * th) / s;
  return a.map((v, i) => v * wa + b[i] * wb);
}
const qmat = ([x, y, z, w]) => [
  1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w),
  2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w),
  2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)];
const mvec = (m, v) => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
const f6 = v => (Math.abs(v) < 5e-7 ? 0 : +v.toFixed(6));
const css = m => `matrix3d(${f6(m[0])},${f6(m[3])},${f6(m[6])},0,${f6(m[1])},${f6(m[4])},${f6(m[7])},0,${f6(m[2])},${f6(m[5])},${f6(m[8])},0,0,0,0,1)`;
const cssInverse = m => `matrix3d(${f6(m[0])},${f6(m[1])},${f6(m[2])},0,${f6(m[3])},${f6(m[4])},${f6(m[5])},0,${f6(m[6])},${f6(m[7])},${f6(m[8])},0,0,0,0,1)`;
const adoucir = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ---------- Les grilles de lecture ---------- */
// o : centre de la grille dans l'espace, r : son orientation en degrés, c : sa couleur.
const PLANS = {
  A: { o: [0, 0, 0],            r: [0, 0, 0],      c: "217,181,106" }, // le point de départ
  B: { o: [3000, 200, -1600],   r: [0, -40, 0],    c: "127,166,255" }, // ma pensée
  C: { o: [-3000, -300, -2000], r: [12, 42, -8],   c: "255,143,143" }, // mon trouble
  D: { o: [0, 2300, -2600],     r: [-48, 0, 6],    c: "143,220,180" }, // la ligne de 0 à 100
  E: { o: [0, -2300, -3000],    r: [44, -14, -10], c: "184,156,255" }, // la théorie
  // Les superpositions de superpositions, qui apparaissent pendant « Le procédé ».
  S1: { o: [900, 300, -900],    r: [20, 62, 14],   c: "236,235,228", leger: 1 },
  S2: { o: [-900, -200, -1100], r: [-24, -58, -18], c: "236,235,228", leger: 1 },
  S3: { o: [300, -700, -1500],  r: [66, 10, 30],   c: "217,181,106", leger: 1 },
  S4: { o: [-400, 800, -1700],  r: [-62, 20, -34], c: "217,181,106", leger: 1 },
  S5: { o: [1500, -900, -2300], r: [35, -72, 48],  c: "127,166,255", leger: 1 },
  S6: { o: [-1600, 1000, -2500], r: [-40, 75, 52], c: "255,143,143", leger: 1 },
  S7: { o: [0, 0, -3400],       r: [0, 0, 45],     c: "143,220,180", leger: 1 },
  S8: { o: [200, 100, -2000],   r: [80, 30, 12],   c: "184,156,255", leger: 1 }
};
const SUPERPOSITIONS = { 2: ["S1", "S2"], 3: ["S3", "S4"], 4: ["S5", "S6", "S7", "S8"] };
for (const [nom, P] of Object.entries(PLANS)) {
  P.nom = nom; P.q = qeuler(P.r); P.m = qmat(P.q); P.alpha = 0; P.cible = 0;
  // Les points de la grille, calculés une fois pour toutes.
  const pas = P.leger ? 400 : 200, N = P.leger ? 7 : 15, SEG = 16, L = N * pas;
  P.lignes = 2 * (2 * N + 1); P.seg = SEG;
  P.pts = new Float32Array(P.lignes * (SEG + 1) * 3);
  P.fondu = new Float32Array(P.lignes * (SEG + 1));
  P.paire = [];
  let k = 0;
  for (let sens = 0; sens < 2; sens++) for (let i = -N; i <= N; i++) { P.paire.push(i % 2 === 0); for (let j = 0; j <= SEG; j++) {
    const t = -L + 2 * L * j / SEG, u = sens ? i * pas : t, v = sens ? t : i * pas;
    const w = mvec(P.m, [u, v, 0]);
    P.pts[k * 3] = P.o[0] + w[0]; P.pts[k * 3 + 1] = P.o[1] + w[1]; P.pts[k * 3 + 2] = P.o[2] + w[2];
    const r = Math.hypot(u, v) / L;
    P.fondu[k++] = Math.max(0, 1 - r * r); // la grille s'estompe vers ses bords
  } }
}

/* ---------- Les diapos ---------- */
const racine = document.documentElement, scene = document.getElementById("scene"), monde = document.getElementById("monde");
const toile = document.getElementById("grilles"), ctx = toile.getContext("2d");
const video = document.getElementById("video");
const DEVANT = 250;   // distance entre une grille et les diapos posées devant elle
const FOCALE = 1500;  // perspective, en unités de scène

const diapos = [...document.querySelectorAll(".slide")].map((el, index) => {
  const etapes = [...el.querySelectorAll("[data-step]")].map(e => +e.dataset.step)
    .concat([...el.querySelectorAll("[data-efface]")].map(e => +e.dataset.efface));
  const max = Math.max(0, ...etapes);
  // Ce que chaque étape fait apparaître, pour l'afficher dans la régie.
  const propre = t => t.replace(/\s+/g, " ").trim();
  const libelle = e => {
    const fort = e.querySelector("h3, strong");
    if (fort) return propre(fort.textContent);
    if (e.matches("g")) return propre(e.querySelector("text")?.textContent || "");
    if (e.querySelector("tspan")) return [...e.querySelectorAll("tspan")].map(t => propre(t.textContent)).join(" ");
    return [...e.childNodes].map(n => propre(n.textContent)).filter(Boolean).join(", ");
  };
  const textes = [];
  for (let n = 1; n <= max; n++) {
    const libelles = [...el.querySelectorAll(`[data-step="${n}"]`)].map(libelle).sort((x, y) => y.length - x.length);
    textes.push(libelles[0] || (el.querySelector(`[data-efface="${n}"]`) ? "Les côtés négatifs s'effacent" : "Suite du schéma"));
  }
  return { el, index, id: el.dataset.id, titre: el.dataset.titre, plan: el.dataset.plan, u: +el.dataset.u || 0, v: +el.dataset.v || 0,
    vue: +el.dataset.vue || 0, max, textes };
});
diapos.forEach(d => { if (d.plan) PLANS[d.plan].debut = Math.min(PLANS[d.plan].debut ?? 1e9, d.index); });
const iProcede = diapos.findIndex(d => d.vue);

let SW = 1280, SH = 720, ech = 1, cx = 0, cy = 0, dpr = 1;
let courant = 0, etape = 0;
let cam = { p: [0, 0, 0], q: [0, 0, 0, 1], k: 1 }, vol = null, enBoucle = false, dernier = 0;

function pose(d) {
  if (d.vue) return { p: [0, 0, 1500], q: [0, 0, 0, 1], k: d.vue };
  const P = PLANS[d.plan], w = mvec(P.m, [d.u * SW * 1.35, d.v * SH * 1.45, DEVANT]);
  return { p: [P.o[0] + w[0], P.o[1] + w[1], P.o[2] + w[2]], q: P.q, k: 1 };
}

function mesure() {
  const vw = innerWidth, vh = innerHeight, portrait = vw / vh < 0.9;
  SW = portrait ? 760 : 1280; SH = portrait ? 1180 : 720;
  ech = Math.min(vw / SW, vh / SH);
  const pair = v => 2 * Math.round(v / 2);
  racine.style.setProperty("--w", pair(SW * ech) + "px");
  racine.style.setProperty("--h", pair(SH * ech) + "px");
  racine.style.setProperty("--fs", (16 * ech).toFixed(3) + "px");
  racine.style.setProperty("--persp", (FOCALE * ech).toFixed(2) + "px");
  document.body.classList.toggle("portrait", portrait);
  cx = Math.round(vw / 2); cy = Math.round(vh / 2);
  monde.style.left = cx + "px"; monde.style.top = cy + "px";
  dpr = Math.min(devicePixelRatio || 1, 2);
  toile.width = Math.round(vw * dpr); toile.height = Math.round(vh * dpr);
  for (const d of diapos) {
    d.pose = pose(d); d.m = qmat(d.pose.q);
    const [x, y, z] = d.pose.p.map(v => (v * ech).toFixed(2));
    d.el.style.transform = `translate3d(${x}px,${y}px,${z}px) ${css(d.m)}${d.pose.k !== 1 ? ` scale(${d.pose.k})` : ""}`;
  }
  if (vol) vol.a = diapos[courant].pose; else cam = { ...diapos[courant].pose };
  boucle();
}

/* ---------- Caméra et rendu ---------- */
function placeCamera() {
  const m = qmat(cam.q), [x, y, z] = cam.p.map(v => (-v * ech).toFixed(2));
  monde.style.transform = `${cam.k !== 1 ? `scale(${(1 / cam.k).toFixed(6)}) ` : ""}${cssInverse(m)} translate3d(${x}px,${y}px,${z}px)`;
}

function dessine() {
  const m = qmat(cam.q), [px0, py0, pz0] = cam.p, ik = 1 / cam.k;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, toile.width, toile.height);
  ctx.lineWidth = 1.2;
  const deLoin = cam.k > 2.5; // vue d'ensemble : une ligne sur deux, pour que les grilles restent lisibles
  const NIVEAUX = 6, proche = FOCALE * 0.85;
  // Passe un point de l'espace à l'écran. Renvoie false s'il est derrière la caméra.
  let X = 0, Y = 0, Z = 0;
  const projette = (wx, wy, wz) => {
    const dx = wx - px0, dy = wy - py0, dz = wz - pz0;
    Z = (m[2] * dx + m[5] * dy + m[8] * dz) * ik;        // transposée de m : repère de la caméra
    if (Z > proche) return false;
    const f = FOCALE / (FOCALE - Z) * ech;
    X = cx + (m[0] * dx + m[3] * dy + m[6] * dz) * ik * f;
    Y = cy + (m[1] * dx + m[4] * dy + m[7] * dz) * ik * f;
    return true;
  };
  const brume = z => (z > 0 ? Math.max(0, 1 - z / proche) : Math.exp(z / 5200));

  for (const P of Object.values(PLANS)) {
    if (P.alpha < 0.01) continue;
    const lots = Array.from({ length: NIVEAUX }, () => []);
    const parLigne = P.seg + 1;
    for (let l = 0; l < P.lignes; l++) {
      if (deLoin && !P.leger && !P.paire[l]) continue;
      let ok0 = false, x0 = 0, y0 = 0, a0 = 0;
      for (let j = 0; j < parLigne; j++) {
        const k = l * parLigne + j;
        const ok = projette(P.pts[k * 3], P.pts[k * 3 + 1], P.pts[k * 3 + 2]);
        const a = ok ? P.fondu[k] * brume(Z) : 0;
        if (ok && ok0) {
          const niveau = Math.min(NIVEAUX - 1, Math.floor((a + a0) / 2 * NIVEAUX));
          if ((a + a0) > 0.06) lots[niveau].push(x0, y0, X, Y);
        }
        ok0 = ok; x0 = X; y0 = Y; a0 = a;
      }
    }
    const force = (P.leger ? .45 : (P.actif || deLoin ? .85 : .6)) * P.alpha;
    lots.forEach((lot, n) => {
      if (!lot.length) return;
      ctx.strokeStyle = `rgba(${P.c},${((n + .5) / NIVEAUX * force).toFixed(3)})`;
      ctx.beginPath();
      for (let i = 0; i < lot.length; i += 4) { ctx.moveTo(lot[i], lot[i + 1]); ctx.lineTo(lot[i + 2], lot[i + 3]); }
      ctx.stroke();
    });
  }

  // Le cadre des autres diapos, pour sentir qu'elles sont là, posées dans l'espace.
  for (const d of diapos) {
    if (d.index === courant || d.vue || PLANS[d.plan].alpha < 0.01) continue;
    const coins = [[-1, -1], [1, -1], [1, 1], [-1, 1]], pts = [];
    let zMoyen = 0;
    for (const [a, b] of coins) {
      const w = mvec(d.m, [a * SW / 2, b * SH / 2, 0]);
      if (!projette(d.pose.p[0] + w[0], d.pose.p[1] + w[1], d.pose.p[2] + w[2])) break;
      pts.push(X, Y); zMoyen += Z / 4;
    }
    if (pts.length < 8) continue;
    const a = .3 * brume(zMoyen) * PLANS[d.plan].alpha;
    if (a < 0.02) continue;
    ctx.strokeStyle = `rgba(${PLANS[d.plan].c},${a.toFixed(3)})`;
    ctx.fillStyle = `rgba(${PLANS[d.plan].c},${(a * .12).toFixed(3)})`;
    ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
    for (let i = 2; i < 8; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
}

function image(maintenant) {
  const dt = Math.min(64, maintenant - dernier || 16); dernier = maintenant;
  if (vol) {
    const t = Math.min(1, (maintenant - vol.t0) / vol.duree), e = adoucir(t);
    if (t >= 1) { cam = { ...vol.a }; vol = null; }
    else {
      const q = qslerp(vol.de.q, vol.a.q, e), k = Math.exp(Math.log(vol.de.k) + (Math.log(vol.a.k) - Math.log(vol.de.k)) * e);
      // La caméra recule un peu au milieu du trajet, pour voir les grilles défiler.
      const recul = mvec(qmat(q), [0, 0, vol.recul * Math.sin(Math.PI * e) * k]);
      cam = { p: vol.de.p.map((v, i) => v + (vol.a.p[i] - v) * e + recul[i]), q, k };
    }
  }
  let bouge = !!vol;
  for (const P of Object.values(PLANS)) {
    if (P.alpha !== P.cible) {
      const pas = dt / 1100;
      P.alpha = P.alpha < P.cible ? Math.min(P.cible, P.alpha + pas) : Math.max(P.cible, P.alpha - pas);
      bouge = true;
    }
  }
  placeCamera(); dessine();
  if (bouge) requestAnimationFrame(image); else enBoucle = false;
}
function boucle() { if (!enBoucle) { enBoucle = true; dernier = 0; requestAnimationFrame(image); } }

/* ---------- Navigation ---------- */
function montreEtapes(d, n, sansTransition) {
  if (sansTransition) d.el.classList.add("fixe");
  d.el.querySelectorAll("[data-step]").forEach(e => {
    const fin = e.dataset.fin;
    e.classList.toggle("on", n >= +e.dataset.step && (fin === undefined || n <= +fin));
  });
  d.el.querySelectorAll("[data-efface]").forEach(e => e.classList.toggle("efface", n >= +e.dataset.efface));
  if (sansTransition) { void d.el.offsetWidth; d.el.classList.remove("fixe"); }
}

function va(index, n = 0, anime = true) {
  index = Math.max(0, Math.min(diapos.length - 1, index));
  const d = diapos[index];
  n = Math.max(0, Math.min(d.max, n));
  const change = index !== courant || !d.el.classList.contains("active");
  if (change) {
    diapos[courant].el.classList.remove("active");
    d.el.classList.add("active");
    if (video && d.id !== "video") video.pause();
  }
  courant = index; etape = n;
  document.body.classList.toggle("ensemble", !!d.vue);
  // Les diapos déjà passées restent complètes, celles à venir attendent leur première étape.
  for (const x of diapos) montreEtapes(x, x.index < index ? x.max : x.index > index ? 0 : n, x.index !== index || change);

  // Les grilles se superposent au fil de la présentation.
  for (const P of Object.values(PLANS)) {
    P.actif = P.nom === d.plan;
    if (P.debut !== undefined) P.cible = index >= P.debut ? 1 : 0;
  }
  for (const [e, noms] of Object.entries(SUPERPOSITIONS))
    for (const nom of noms) PLANS[nom].cible = index > iProcede || (index === iProcede && n >= +e) ? 1 : 0;

  if (change) {
    const a = d.pose;
    if (!anime || SANS_MOUVEMENT) {
      cam = { ...a }; vol = null;
      for (const P of Object.values(PLANS)) P.alpha = P.cible;
    } else {
      const de = { p: [...cam.p], q: [...cam.q], k: cam.k };
      const dist = Math.hypot(a.p[0] - de.p[0], a.p[1] - de.p[1], a.p[2] - de.p[2]);
      const zoom = Math.abs(Math.log(a.k / de.k));
      vol = { de, a, t0: performance.now(), duree: Math.min(2600, 1150 + dist * 0.22 + zoom * 500), recul: zoom ? 0 : Math.min(750, dist * 0.2) };
    }
  }
  boucle();
}
const suivant = () => (etape < diapos[courant].max ? va(courant, etape + 1) : courant < diapos.length - 1 && va(courant + 1, 0));
const precedent = () => (etape > 0 ? va(courant, etape - 1) : courant > 0 && va(courant - 1, diapos[courant - 1].max));

/* ---------- Vidéo ---------- */
let videoVoulue = { lecture: false, depuis: 0 }, entre = APERCU;
function commandeVideo(v) {
  if (!video || !v) return;
  if (v.depuis !== videoVoulue.depuis) { try { video.currentTime = 0; } catch {} }
  videoVoulue = { lecture: !!v.lecture, depuis: v.depuis | 0 };
  if (videoVoulue.lecture && diapos[courant].id === "video") {
    if (video.ended) video.currentTime = 0;
    if (entre) video.play().catch(() => {});
  } else video.pause();
}
if (video) {
  if (APERCU) video.muted = true; else video.controls = true;
}

/* ---------- Entrée ---------- */
const entree = document.getElementById("entree"), boutonEntrer = document.getElementById("entrer");
function entrer() {
  if (entre) return;
  entre = true;
  entree.classList.add("parti");
  if (!video) return;
  if (videoVoulue.lecture && diapos[courant].id === "video") video.play().catch(() => {});
  else {
    // Un premier départ silencieux, pour que le navigateur accepte ensuite de lancer la vidéo avec le son.
    video.muted = true;
    video.play().then(() => { video.pause(); video.currentTime = 0; video.muted = false; }).catch(() => { video.muted = false; });
  }
}
boutonEntrer?.addEventListener("click", entrer);

/* ---------- Commandes locales ---------- */
if (!APERCU) {
  document.addEventListener("keydown", e => {
    if (e.target.closest?.("input, textarea")) return;
    if (!entre) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); entrer(); } return; }
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); suivant(); }
    else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); precedent(); }
    else if (e.key === "Home") va(0, 0);
    else if (e.key === "End") va(diapos.length - 1, 0);
    else if (e.key.toLowerCase() === "f") document.fullscreenElement ? document.exitFullscreen() : racine.requestFullscreen?.();
  });
  let tx = null, ty = 0;
  addEventListener("touchstart", e => { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchend", e => {
    if (tx === null || !entre) return;
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) dx < 0 ? suivant() : precedent();
    tx = null;
  });
}

/* ---------- Synchronisation ---------- */
function applique(e, anime = true) {
  const index = diapos.findIndex(d => d.id === e.slide);
  if (index < 0) return;
  va(index, e.step | 0, anime);
  commandeVideo(e.video);
}

if (APERCU) {
  // Dans la régie, l'aperçu reçoit l'état directement, sans passer par le serveur.
  addEventListener("message", e => {
    if (e.origin !== location.origin || !e.data || e.data.type !== "etat") return;
    applique(e.data, e.data.anime !== false);
  });
} else {
  // La page publique demande régulièrement au serveur où en est la présentation.
  let rev = 0, premier = true, enCours = false;
  const sonde = async () => {
    if (enCours || document.hidden) return;
    enCours = true;
    try {
      const r = await fetch("/api/etat", { cache: "no-store" });
      if (r.ok) {
        const e = await r.json();
        if (e && e.rev > rev) {
          // À l'ouverture, on ne rejoint la présentation que si elle est en cours.
          if (!premier || Date.now() - e.rev < 6 * 3600e3) applique(e, !premier);
          rev = e.rev;
        }
        premier = false;
      }
    } catch {}
    enCours = false;
  };
  setInterval(sonde, 700);
  document.addEventListener("visibilitychange", sonde);
  sonde();
}

/* ---------- Départ ---------- */
addEventListener("resize", mesure);
mesure();
va(0, 0, false);
boutonEntrer?.focus();

window.DECK = { diapos, va, suivant, precedent, get etat() { return { slide: diapos[courant].id, index: courant, step: etape }; } };
if (APERCU && parent !== window) {
  parent.postMessage({ type: "deck", diapos: diapos.map(d => ({ id: d.id, titre: d.titre, max: d.max, textes: d.textes })) }, location.origin);
}
})();
