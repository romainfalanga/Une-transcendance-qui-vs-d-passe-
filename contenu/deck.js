/* Une transcendance qui vous dépasse
   Moteur de la présentation : un espace en 3D fait de grilles de lecture superposées.
   Chaque chapitre a sa grille, chaque diapo est posée devant une grille,
   et la caméra voyage de l'une à l'autre. À l'arrivée, la diapo se met en scène toute seule. */
(() => {
"use strict";

// Trois façons de regarder la présentation :
// direct, elle suit la régie · libre, chacun avance à son rythme · apercu, elle est affichée dans la régie.
const MODE = window.MODE || "direct";
const APERCU = MODE === "apercu", LIBRE = MODE === "libre";
// L'aperçu « Ensuite » de la régie montre la diapo suivante déjà installée, en image fixe.
const FIGE = APERCU && new URLSearchParams(location.search).has("fige");
const SANS_MOUVEMENT = FIGE || matchMedia("(prefers-reduced-motion: reduce)").matches;
if (APERCU) document.body.classList.add("apercu");

const NS = "http://www.w3.org/2000/svg";
const GRIS = "#a8abbf", BLEU = "#7fa6ff", ROSE = "#ff8f8f", OR = "#d9b56a", VERT = "#8fdcb4", VIOLET = "#b89cff", ENCRE = "#ecebe4";
const borne = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const adoucir = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const sortie = t => 1 - Math.pow(1 - t, 3);
const rebond = t => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
// Hasard reproductible : le décor est le même pour tout le monde.
const graine = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

/* ---------- Briques de dessin ---------- */
// Une petite grille carrée centrée en (x, y), dont les lignes se tracent une à une à partir du moment t.
// enveloppes : attributs de groupes emboîtés autour de la grille, pour l'animer (rotation, éventail…).
function grille(x, y, cote, n, couleur, t = 0, enveloppes = [], epaisseur = 1.6) {
  const pas = cote / n, h = cote / 2;
  let s = "";
  for (let i = 0; i <= n; i++) {
    const p = (-h + i * pas).toFixed(1), t1 = (t + i * .04).toFixed(2), t2 = (t + .15 + i * .04).toFixed(2);
    s += `<line x1="${p}" y1="${-h}" x2="${p}" y2="${h}" pathLength="1" data-a="trace" style="--t:${t1}"/>` +
         `<line x1="${-h}" y1="${p}" x2="${h}" y2="${p}" pathLength="1" data-a="trace" style="--t:${t2}"/>`;
  }
  s = `<g stroke="${couleur}" stroke-width="${epaisseur}" fill="none">${s}</g>`;
  for (const e of [...enveloppes].reverse()) s = `<g ${e}>${s}</g>`;
  return `<g transform="translate(${x} ${y})">${s}</g>`;
}
const mot = (x, y, t, taille, txt, classe = "", ancre = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${ancre}" font-size="${taille}" class="t-mc ${classe}" data-a="monte" style="--t:${t}">${txt}</text>`;
const sous = (x, y, t, txt, ancre = "middle", taille = 22, classe = "") =>
  `<text x="${x}" y="${y}" text-anchor="${ancre}" font-size="${taille}" class="t-sous ${classe}" data-a="monte" style="--t:${t}">${txt}</text>`;

/* ---------- Courbes ---------- */
const W = 1000, BASE = 300, X0 = 40, X1 = 960;
const px = v => X0 + (X1 - X0) * v / 100;
const gauss = (x, mu, s, h) => h * Math.exp(-((x - mu) ** 2) / (2 * s * s));
const cloche = x => gauss(x, 50, 17, 200);
const gauche = h => x => gauss(x, 7, 3.6, h);
const droite = h => x => gauss(x, 93, 3.6, h);
const XS = []; for (let x = 0; x <= 100; x += 0.5) XS.push(x);
const trait = (ys, jusqua = XS.length) => { let d = ""; for (let i = 0; i < jusqua; i++) d += `${i ? "L" : "M"}${px(XS[i]).toFixed(1)},${(BASE - ys[i]).toFixed(1)}`; return d; };
const surface = (bas, haut) => { let d = trait(haut); for (let i = XS.length - 1; i >= 0; i--) d += `L${px(XS[i]).toFixed(1)},${(BASE - bas[i]).toFixed(1)}`; return d + "Z"; };
function axe() {
  let s = `<g data-a="fondu" style="--t:.1"><line x1="${X0}" y1="${BASE}" x2="${X1}" y2="${BASE}" stroke="${ENCRE}" stroke-opacity=".55" stroke-width="2"/>`;
  for (let v = 0; v <= 100; v += 10) {
    s += `<line x1="${px(v)}" y1="${BASE - 5}" x2="${px(v)}" y2="${BASE + 5}" stroke="${ENCRE}" stroke-opacity=".55"/>`;
    if (v % 50 === 0) s += `<text x="${px(v)}" y="${BASE + 34}" text-anchor="middle" font-size="24" fill-opacity=".8">${v}</text>`;
  }
  return s + `</g>`;
}
// Les couches d'une grille : [fonction, couleur, opacité, départ en secondes, durée, rebond].
const COUCHES = {
  complot: [[cloche, GRIS, .22, .35, 1.4, 0], [gauche(38), BLEU, .72, 1.6, 1, 1], [droite(38), BLEU, .72, 2, 1, 1]],
  troubles: [[cloche, GRIS, .22, .35, 1.4, 0], [gauche(8), ROSE, .8, 1.6, 1, 1], [droite(20), ROSE, .78, 2, 1, 1], [droite(74), OR, .62, 2.5, 1.1, 1]]
};
const corpsCourbe = nom => COUCHES[nom].map((c, k) => `<path data-couche="${k}" fill="${c[1]}" fill-opacity="${c[2]}"/>`).join("") +
  `<path class="contour" fill="none" stroke="${ENCRE}" stroke-width="3" stroke-linejoin="round"/>`;
// La vague gonfle depuis la ligne, couche après couche. La scène renvoie true tant qu'elle bouge.
function sceneCourbe(el, nom, superposee) {
  const couches = COUCHES[nom], aires = couches.map((c, k) => el.querySelector(`[data-couche="${k}"]`)), contour = el.querySelector(".contour");
  const sur = superposee && { ligne: el.querySelector(".sur-ligne"), g: el.querySelector(".sur-g"), d: el.querySelector(".sur-d") };
  const base = XS.map(cloche), bosseG = XS.map(gauche(38)), bosseD = XS.map(droite(38));
  let derniere = "";
  return (t, n, tn) => {
    const f = couches.map(c => { const u = borne((t - c[3]) / c[4]); return c[5] ? rebond(u) : sortie(u); });
    // Au clic suivant, la grille du complotisme vient se poser par-dessus.
    const avance = sur && n >= 1 ? adoucir(borne((tn - .2) / 1.7)) : 0, pousse = sur && n >= 1 ? rebond(borne((tn - .9) / 1.1)) : 0;
    const cle = f.join() + "|" + avance + "|" + pousse;
    if (cle === derniere) return false;
    derniere = cle;
    let bas = XS.map(() => 0);
    couches.forEach((c, k) => {
      const haut = XS.map((x, i) => bas[i] + c[0](x) * f[k]);
      aires[k].setAttribute("d", surface(bas, haut));
      bas = haut;
    });
    contour.setAttribute("d", trait(bas));
    if (sur) {
      sur.g.setAttribute("d", surface(base, XS.map((x, i) => base[i] + bosseG[i] * pousse)));
      sur.d.setAttribute("d", surface(base, XS.map((x, i) => base[i] + bosseD[i] * pousse)));
      sur.ligne.setAttribute("d", avance > 0 ? trait(XS.map((x, i) => base[i] + (bosseG[i] + bosseD[i]) * pousse), Math.max(2, Math.round(XS.length * avance))) : "");
      sur.ligne.style.opacity = sur.g.style.opacity = sur.d.style.opacity = avance > 0 ? 1 : 0;
    }
    return true;
  };
}

/* ---------- Les schémas de chaque diapo ---------- */
// Ma pensée : cinq grilles reliées entre elles, une source à gauche, le motif superposé à droite.
const PENSEE = (() => {
  const C = [BLEU, ROSE, VERT, VIOLET, OR];
  const N = C.map((c, k) => { const a = (-90 + k * 72) * Math.PI / 180; return [500 + 106 * Math.cos(a), 148 + 106 * Math.sin(a)]; });
  return { C, N, source: [234, 150], motif: [742, 150] };
})();

const VISUELS = {
  // Le biais de l'anti-contrôle : un besoin de contrôle, une découverte, et l'on fait l'inverse.
  anticontrole() {
    const X = [175, 500, 825], y = 88, R = 60;
    const anneau = (x, t, or, dedans) => `<g transform="translate(${x} ${y})"><g data-a="zoom" style="--t:${t}"><circle r="${R}" fill="#141936" stroke="${or ? OR : ENCRE}" stroke-opacity="${or ? 1 : .6}" stroke-width="2.5"/>` +
      `<g fill="none" stroke="${or ? OR : ENCRE}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round">${dedans}</g></g></g>`;
    const fleche = (x1, x2, t) => `<path d="M${x1},${y} H${x2}" stroke="${ENCRE}" stroke-opacity=".5" stroke-width="2.5" fill="none" pathLength="1" data-a="trace" style="--t:${t};--duree:.6s"/>` +
      `<path d="M${x2 - 14},${y - 11} L${x2},${y} L${x2 - 14},${y + 11}" stroke="${ENCRE}" stroke-opacity=".7" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round" pathLength="1" data-a="trace" style="--t:${t + .5};--duree:.25s"/>`;
    let s = `<svg viewBox="0 0 1000 290">` + fleche(X[0] + R + 16, X[1] - R - 16, .9) + fleche(X[1] + R + 16, X[2] - R - 16, 2.6);
    // Des curseurs que l'on règle, une loupe, un demi-tour.
    s += anneau(X[0], .35, false, `<path d="M-28,-20 H28 M-28,0 H28 M-28,20 H28"/><circle cx="-10" cy="-20" r="6.5" fill="#141936"/><circle cx="14" cy="0" r="6.5" fill="#141936"/><circle cx="-2" cy="20" r="6.5" fill="#141936"/>`) +
         anneau(X[1], 1.4, false, `<circle cx="-6" cy="-6" r="21"/><path d="M10,10 L28,28"/>`) +
         anneau(X[2], 3.1, true, `<path d="M-24,20 H8 a19,19 0 0 0 0,-38 H-22"/><path d="M-10,-31 L-24,-18 L-10,-5"/>`);
    s += mot(X[0], 205, .5, 40, "Besoin de contrôle") + sous(X[0], 240, .65, "le point de départ") +
         mot(X[1], 205, 1.55, 40, "Découverte") + sous(X[1], 240, 1.7, "d'une partie") + sous(X[1], 268, 1.75, "de son fonctionnement") +
         mot(X[2], 205, 3.25, 40, "L'inverse", "or") + sous(X[2], 240, 3.4, "automatiquement,") + sous(X[2], 268, 3.45, "pour reprendre le contrôle");
    return s + `</svg>`;
  },
  // L'exemple : un prix en réduction fait son effet, jusqu'à ce qu'une couche se superpose et crée un lien automatique.
  portenez() {
    const A = "M238,165 C400,165 520,78 712,78", B = "M238,165 C330,165 400,165 470,165 C560,165 600,262 712,262";
    let s = `<svg viewBox="0 0 1000 350">`;
    s += `<g data-a="eteint" style="--t:3.1"><path class="chemin-a" d="${A}" fill="none" stroke="${ROSE}" stroke-opacity=".85" stroke-width="3" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:.9;--duree:.8s"/>` +
         mot(735, 90, 1.5, 42, "Impacté", "rose", "start") + sous(735, 122, 1.65, "par le biais", "start") + `</g>` +
         `<path d="M729,77 H900" fill="none" stroke="${ROSE}" stroke-width="3" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:3.1;--duree:.4s"/>` +
         `<path class="chemin-b" d="${B}" fill="none" stroke="${OR}" stroke-width="3.5" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:3.3;--duree:.9s"/>`;
    // L'étiquette de prix.
    s += `<g transform="translate(150 165)"><g data-a="zoom" style="--t:.3"><path d="M-84,-52 H40 L88,0 L40,52 H-84 a10,10 0 0 1 -10,-10 V-42 a10,10 0 0 1 10,-10 Z" fill="#141936" stroke="${ENCRE}" stroke-opacity=".7" stroke-width="2.5"/>` +
         `<circle cx="52" cy="0" r="7" fill="none" stroke="${ENCRE}" stroke-opacity=".7" stroke-width="2.5"/>` +
         `<text x="-30" y="-10" text-anchor="middle" font-size="26" class="t-sous">100 €</text><path d="M-68,-19 H8" stroke="${ROSE}" stroke-width="3" stroke-linecap="round"/>` +
         `<text x="-30" y="34" text-anchor="middle" font-size="44" class="t-mc">60 €</text></g></g>`;
    // La couche qui vient se superposer.
    let trame = "";
    for (let i = 1; i < 3; i++) trame += `<path d="M${-48 + i * 32},-108 V108"/>`;
    for (let i = 1; i < 7; i++) trame += `<path d="M-48,${(-108 + i * 30.86).toFixed(1)} H48"/>`;
    s += `<g transform="translate(470 165)"><g data-a="tombe" style="--t:2.4;--h:-260px"><g class="couche" transform="skewY(-14)">` +
         `<rect x="-48" y="-108" width="96" height="216" rx="4" fill="${OR}" fill-opacity=".14" stroke="${OR}" stroke-width="2.5"/><g stroke="${OR}" stroke-opacity=".45" stroke-width="1.2" fill="none">${trame}</g></g></g></g>`;
    s += `<g class="points"></g>` +
         mot(150, 268, .5, 34, "Prix en réduction") +
         mot(470, 30, 2.7, 34, "Une couche se superpose", "or") +
         mot(470, 336, 3.7, 34, "Lien automatique") +
         mot(735, 274, 4.1, 46, "L'inverse", "or", "start") + sous(735, 306, 4.25, "contrôle repris", "start");
    return s + `</svg>`;
  },
  // Ma pensée : l'info passe d'une grille à l'autre, de plus en plus vite, puis par toutes en même temps.
  flux() {
    const { C, N, source, motif } = PENSEE, f = v => v.toFixed(1), alea = graine(5);
    let s = `<svg viewBox="0 0 1000 430"><g class="liens" fill="none" stroke-linecap="round">`;
    N.forEach((p, j) => { s += `<line class="lien" data-l="e${j}" x1="${source[0]}" y1="${source[1]}" x2="${f(p[0])}" y2="${f(p[1])}"/>`; });
    for (let a = 0; a < 5; a++) for (let b = a + 1; b < 5; b++) s += `<line class="lien" data-l="${a}-${b}" x1="${f(N[a][0])}" y1="${f(N[a][1])}" x2="${f(N[b][0])}" y2="${f(N[b][1])}"/>`;
    N.forEach((p, j) => { s += `<line class="lien" data-l="s${j}" x1="${f(p[0])}" y1="${f(p[1])}" x2="${motif[0]}" y2="${motif[1]}"/>`; });
    // À gauche, les infos qui arrivent.
    s += `</g><g transform="translate(160 150)"><circle r="72" fill="none" stroke="${ENCRE}" stroke-opacity=".35" stroke-dasharray="3 8" data-a="zoom" style="--t:.25"/>`;
    [[-30, -30], [6, -42], [36, -14], [-10, -6], [24, 24], [-38, 16], [-4, 40], [44, -40], [-44, -4]].forEach(([x, y], k) => {
      s += `<g data-a="zoom" style="--t:${(.3 + k * .05).toFixed(2)}"><circle cx="${x}" cy="${y}" r="${f(3.2 + alea() * 2.4)}" fill="${ENCRE}" fill-opacity="${f(.55 + alea() * .45)}"/></g>`;
    });
    s += `</g>`;
    // Au centre, mes grilles. Un fond sombre sous chacune, pour que les liens passent derrière.
    N.forEach((p, j) => {
      s += `<rect x="${f(p[0] - 31)}" y="${f(p[1] - 31)}" width="62" height="62" fill="#0c0f1d" data-a="fondu" style="--t:${.3 + j * .12}"/>` + grille(f(p[0]), f(p[1]), 60, 4, C[j], .35 + j * .12, [`class="g-flux"`], 1.5);
    });
    // À droite, toutes les grilles superposées.
    s += `<g class="motif" style="transform-box:view-box;transform-origin:826px 150px">`;
    C.forEach((c, j) => { s += grille(826, 150, 124, 4, c, 1 + j * .12, [`class="tourne" style="--r0:${j * 18}deg;--v:${46 + j * 12}s"`], 1.7); });
    const fleche = (x1, x2, t) => `<path d="M${x1},340 H${x2}" stroke="${ENCRE}" stroke-opacity=".55" stroke-width="2.5" fill="none" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:${t};--duree:.4s"/>` +
      `<path d="M${x2 - 12},330 L${x2},340 L${x2 - 12},350" stroke="${ENCRE}" stroke-opacity=".7" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round" pathLength="1" data-a="trace" style="--t:${t + .3};--duree:.2s"/>`;
    s += `</g><g class="points"></g>` +
      sous(160, 256, .45, "chaque info", "middle", 24) + sous(500, 294, .9, "mes grilles", "middle", 24) +
      // Les trois temps : la connexion se fait de plus en plus vite, elle devient automatique, puis tout est simultané.
      mot(160, 355, 2.3, 44, "Plus vite") + sous(160, 389, 2.45, "temps de connexion") + sous(160, 416, 2.5, "de plus en plus court") +
      fleche(272, 352, 3.6) +
      mot(500, 355, 4, 44, "Automatique") + sous(500, 389, 4.15, "presque instinctif") +
      fleche(646, 700, 4.7) +
      mot(826, 355, 5, 44, "Quantique", "or") + sous(826, 389, 5.15, "simultané") + sous(826, 416, 5.2, "tous les champs des possibles");
    return s + `</svg>`;
  },
  // Mes musiques : des ondes qui se superposent, puis des superpositions de superpositions.
  ondes() {
    const alea = graine(11), C = [OR, BLEU, ROSE, VERT, VIOLET, ENCRE];
    const onde = (amp, f1, f2, ph) => { let d = ""; for (let x = 0; x <= 2000; x += 8) d += `${x ? "L" : "M"}${x},${(110 + amp * Math.sin(2 * Math.PI * f1 * x / 1000 + ph) + amp * .4 * Math.sin(2 * Math.PI * f2 * x / 1000 + ph * 2)).toFixed(1)}`; return d; };
    let s = `<svg viewBox="0 0 1000 220">`;
    const lot = (nombre, t, epaisseur, opacite, ampMin, ampMax) => {
      for (let k = 0; k < nombre; k++) {
        const c = C[Math.floor(alea() * C.length)], amp = ampMin + alea() * (ampMax - ampMin), f1 = 1 + Math.floor(alea() * 3), f2 = 3 + Math.floor(alea() * 4);
        s += `<g class="defile" style="--v:${(26 + alea() * 34).toFixed(0)}s"><path d="${onde(amp, f1, f2, alea() * 6.28)}" fill="none" stroke="${c}" stroke-width="${epaisseur}" stroke-opacity="${opacite}" pathLength="1" data-a="trace" style="--t:${(t + k * .09).toFixed(2)};--duree:2.2s"/></g>`;
      }
    };
    lot(2, .4, 3.2, 1, 46, 62); lot(4, 1.2, 2.2, .85, 30, 74); lot(9, 2, 1.3, .6, 20, 88);
    return s + `</svg>`;
  },
  // Contrôler son trouble : quatre étapes reliées par une ligne.
  etapes() {
    const E = [["Comprendre", "le fonctionnement"], ["Repérer", "ce qui déclenche"], ["Limiter", "le négatif"], ["Garder", "le positif"]];
    let s = `<svg viewBox="0 0 1000 300"><path d="M125,84 H875" stroke="${ENCRE}" stroke-opacity=".35" stroke-width="2.5" fill="none" pathLength="1" data-a="trace" style="--t:.45;--duree:2s"/>`;
    E.forEach(([m, d], i) => {
      const x = 125 + i * 250, t = .5 + i * .6, fin = i === 3;
      s += `<g transform="translate(${x} 84)"><g data-a="zoom" style="--t:${t}"><circle r="50" fill="${fin ? OR : "#141936"}" stroke="${fin ? OR : ENCRE}" stroke-opacity="${fin ? 1 : .6}" stroke-width="2.5"/>` +
           `<text y="18" text-anchor="middle" font-size="52" class="t-mc" style="fill:${fin ? "#1a1405" : OR}">${i + 1}</text></g></g>` +
           mot(x, 210, t + .15, 46, m, fin ? "or" : "") + sous(x, 246, t + .3, d);
    });
    return s + `</svg>`;
  },
  // La ligne de 0 à 100, et chaque être humain qui vient s'y placer.
  ligne() {
    const y = 262, alea = graine(3);
    let s = `<svg viewBox="0 96 1000 284"><defs><linearGradient id="degrade" x1="0" x2="1"><stop offset="0" stop-color="${ROSE}"/><stop offset="1" stop-color="${OR}"/></linearGradient>` +
      `<clipPath id="ligne-clip"><rect class="ligne-masque" x="${X0 - 8}" y="${y - 12}" width="0" height="24"/></clipPath></defs>` +
      `<rect x="${X0}" y="${y - 6}" width="${X1 - X0}" height="12" rx="6" fill="${ENCRE}" opacity=".12" data-a="fondu" style="--t:.1"/>` +
      `<rect x="${X0}" y="${y - 6}" width="${X1 - X0}" height="12" rx="6" fill="url(#degrade)" clip-path="url(#ligne-clip)"/>`;
    for (let x = X0 + 8; x <= X1 - 8; x += 11.3) {
      const v = (x - X0) / (X1 - X0) * 100, nombre = Math.max(1, Math.round(gauss(v, 50, 17, 11.5)));
      const k = v / 100, couleur = `rgb(${Math.round(255 + (217 - 255) * k)},${Math.round(143 + (181 - 143) * k)},${Math.round(143 + (106 - 143) * k)})`;
      for (let i = 0; i < nombre; i++)
        s += `<circle cx="${x.toFixed(1)}" cy="${y - 20 - i * 11.3}" r="4.3" fill="${couleur}" data-a="tombe" style="--t:${(1.9 + alea() * 1.3 + i * .06).toFixed(2)};--h:${-(150 + alea() * 120).toFixed(0)}px"/>`;
    }
    s += `<circle class="ligne-curseur" cx="${X0}" cy="${y}" r="11" fill="${ENCRE}"/><text class="ligne-compteur t-mc" x="${X0}" y="${y - 24}" text-anchor="middle" font-size="38">0</text>` +
      mot(X0, 356, .3, 84, "0", "rose", "start") + mot(X0 + 62, 330, .55, 34, "Déconnecté", "rose", "start") + sous(X0 + 62, 360, .7, "de la réalité", "start") +
      `<g data-a="zoom" style="--t:1.85">` + `<text x="${X1}" y="356" text-anchor="end" font-size="84" class="t-mc or">100</text></g>` +
      mot(X1 - 168, 330, 2.1, 34, "Voit la réalité", "or", "end") + sous(X1 - 168, 360, 2.25, "telle qu'elle est", "end");
    return s + `</svg>`;
  },
  complot() {
    return `<svg viewBox="0 36 ${W} 392">${corpsCourbe("complot")}${axe()}` +
      mot(px(50), 226, 1.1, 36, "Non-complotistes") +
      mot(px(0), 380, 1.9, 34, "Croient tout", "bleu", "start") + sous(px(0), 410, 2.05, "sans vérifier", "start") +
      mot(px(100), 380, 2.3, 34, "Remettent en question", "bleu", "end") + sous(px(100), 410, 2.45, "et approfondissent", "end") + `</svg>`;
  },
  troubles() {
    return `<svg viewBox="0 36 ${W} 392">${corpsCourbe("troubles")}` +
      `<path class="sur-g" fill="${BLEU}" fill-opacity=".5"/><path class="sur-d" fill="${BLEU}" fill-opacity=".42"/>` +
      `<path class="sur-ligne" fill="none" stroke="${BLEU}" stroke-width="3.5" stroke-dasharray="10 7" stroke-linejoin="round"/>` + axe() +
      mot(px(50), 232, 1.1, 36, "Sans ces troubles") +
      mot(px(0), 380, 1.9, 34, "Déconnectés", "rose", "start") + sous(px(0), 410, 2.05, "de la réalité", "start") +
      mot(px(100), 380, 2.3, 34, "Remettent en cause", "rose", "end") + sous(px(100), 410, 2.45, "leur délire", "end") +
      mot(px(100), 170, 2.9, 36, "Francs-maçons", "or halo", "end") +
      // Ce qui s'ajoute quand les deux grilles sont superposées.
      `<g data-step="1"><text x="${px(50)}" y="194" text-anchor="middle" font-size="27" class="t-mc bleu">Non-complotistes</text>` +
      `<text x="${px(0)}" y="222" font-size="27" class="t-mc bleu halo">Croient tout</text>` +
      `<text x="${px(100)}" y="130" text-anchor="end" font-size="27" class="t-mc bleu halo">Remettent en question</text>` +
      `<g font-size="21"><line x1="${X0}" y1="62" x2="${X0 + 44}" y2="62" stroke="${BLEU}" stroke-width="3.5" stroke-dasharray="10 7"/><text x="${X0 + 56}" y="69" class="bleu">Complotisme</text>` +
      `<line x1="${X0}" y1="94" x2="${X0 + 44}" y2="94" stroke="${ENCRE}" stroke-width="3"/><text x="${X0 + 56}" y="101">Troubles</text></g></g></svg>`;
  },
  // Le même motif des deux côtés : des grilles superposées, tournées l'une sur l'autre.
  motifs() {
    const C = [OR, BLEU, ROSE, VERT, VIOLET, ENCRE];
    let s = `<svg viewBox="0 0 1000 410">`;
    for (const cx of [230, 770]) {
      s += `<g transform="translate(${cx} 150)"><g class="tourne" style="--v:70s">`;
      C.forEach((c, i) => { s += `<g transform="rotate(${i * 15}) scale(${(1 - i * .05).toFixed(2)})">${grille(0, 0, 200, 3, c, .35 + i * .2, [], 1.8)}</g>`; });
      s += `</g></g>`;
    }
    s += `<g data-a="zoom" style="--t:1.7"><text x="500" y="186" text-anchor="middle" font-size="120" class="t-mc or">=</text></g>` +
      mot(230, 352, 1.2, 44, "Francs-maçons") +
      mot(770, 308, 1.4, 36, "Schizo-affectifs") + mot(770, 352, 1.5, 36, "Bipolaires") + mot(770, 396, 1.6, 36, "Schizophrènes");
    return s + `</svg>`;
  },
  // Des signes partout, que l'on relie entre eux.
  constellation() {
    const alea = graine(29), P = [];
    while (P.length < 34) { const x = 40 + alea() * 1200, y = 30 + alea() * 660; if (x > 70 && x < 1210 && y > 225 && y < 495) continue; if (P.every(p => Math.hypot(p[0] - x, p[1] - y) > 85)) P.push([x, y]); }
    let liens = "", points = "";
    const faits = new Set();
    P.forEach((p, i) => {
      const proches = P.map((q, j) => [Math.hypot(p[0] - q[0], p[1] - q[1]), j]).filter(v => v[1] !== i).sort((a, b) => a[0] - b[0]).slice(0, 2);
      const t = 1 + Math.hypot(p[0] - 640, p[1] - 360) / 420;
      for (const [, j] of proches) {
        const cle = Math.min(i, j) + "-" + Math.max(i, j);
        if (faits.has(cle)) continue;
        faits.add(cle);
        liens += `<line x1="${p[0].toFixed(0)}" y1="${p[1].toFixed(0)}" x2="${P[j][0].toFixed(0)}" y2="${P[j][1].toFixed(0)}" stroke="${OR}" stroke-opacity=".3" stroke-width="1.2" pathLength="1" data-a="trace" style="--t:${(t + .5).toFixed(2)};--duree:1.3s"/>`;
      }
      points += `<g data-a="zoom" class="centre" style="--t:${(t - .7).toFixed(2)}"><circle class="etoile" cx="${p[0].toFixed(0)}" cy="${p[1].toFixed(0)}" r="${(2.2 + alea() * 2.6).toFixed(1)}" fill="${alea() < .35 ? OR : ENCRE}" style="--v:${(1.6 + alea() * 2.6).toFixed(1)}s"/></g>`;
    });
    return liens + points;
  },
  // Pour finir : toutes les grilles réunies en une seule figure.
  embleme() {
    const C = [OR, BLEU, ROSE, VERT, VIOLET, ENCRE];
    return `<g class="tourne" style="--v:90s">` + C.map((c, i) => `<g transform="rotate(${i * 15})">${grille(0, 0, 250, 4, c, .3 + i * .25, [], 1.2)}</g>`).join("") + `</g>`;
  }
};
document.querySelectorAll("[data-visuel]").forEach(el => { el.innerHTML = VISUELS[el.dataset.visuel](); });

// Les titres qui arrivent lettre par lettre.
document.querySelectorAll("[data-lettres]").forEach(el => {
  const texte = el.textContent.trim();
  el.setAttribute("aria-label", texte); el.textContent = "";
  let i = 0;
  texte.split(" ").forEach((m, n, tous) => {
    const boite = document.createElement("span"); boite.className = "m"; boite.setAttribute("aria-hidden", "true");
    for (const c of m) { const l = document.createElement("span"); l.className = "l"; l.style.setProperty("--i", i++); l.textContent = c; boite.append(l); }
    el.append(boite); if (n < tous.length - 1) el.append(" ");
  });
});

/* ---------- Scènes animées image par image ----------
   Chaque scène reçoit le temps écoulé depuis l'arrivée sur la diapo (t), l'étape (n)
   et le temps écoulé depuis le dernier clic (tn). Elle renvoie true tant qu'elle bouge. */
const SCENES = {
  // Le lien automatique : le prix fait son effet à chaque fois, puis c'est la couche qui répond à sa place.
  portenez(el) {
    const a = el.querySelector(".chemin-a"), b = el.querySelector(".chemin-b"), couche = el.querySelector(".couche rect"), calque = el.querySelector(".points");
    const la = a.getTotalLength(), lb = b.getTotalLength();
    const rond = document.createElementNS(NS, "circle"); rond.setAttribute("r", 6.5); rond.style.display = "none"; calque.append(rond);
    let avant = -1, eclat = 0;
    return t => {
      if (t > 1e5) { rond.style.display = "none"; couche.style.fillOpacity = ""; avant = t; return false; }
      const dt = avant < 0 || t < avant ? 0 : t - avant; avant = t;
      eclat *= Math.exp(-dt * 5);
      let p = null, couleur = ROSE;
      if (t > 1.7 && t < 3.05) { const u = ((t - 1.7) % .68) / .68; p = a.getPointAtLength(la * adoucir(u)); }
      else if (t > 4.3) {
        const u = ((t - 4.3) % 1.05) / .6;
        if (u < 1) { const v = adoucir(u); p = b.getPointAtLength(lb * v); couleur = OR; if (Math.abs(v - .47) < .07) eclat = 1; }
      }
      if (p) { rond.style.display = ""; rond.setAttribute("cx", p.x.toFixed(1)); rond.setAttribute("cy", p.y.toFixed(1)); rond.setAttribute("fill", couleur); }
      else rond.style.display = "none";
      couche.style.fillOpacity = (.14 + .34 * eclat).toFixed(3);
      return true;
    };
  },
  // Une info passe d'une grille à l'autre. À chaque nouvelle info, la connexion est plus rapide :
  // elle devient automatique, puis l'info traverse toutes les grilles en même temps.
  pensee(el) {
    const { C, N, source, motif } = PENSEE;
    const calque = el.querySelector(".points"), grilles = [...el.querySelectorAll(".g-flux > g")], figure = el.querySelector(".motif");
    const L = {}; el.querySelectorAll(".lien").forEach(l => { L[l.dataset.l] = { el: l, vu: 0, lum: 0 }; });
    const liens = Object.values(L), entre2 = (a, b) => (a < b ? a + "-" + b : b + "-" + a);
    const ronds = Array.from({ length: 12 }, () => { const c = document.createElementNS(NS, "circle"); c.style.display = "none"; calque.append(c); return c; });
    // Chaque info : [son départ, la durée d'une connexion, les grilles qu'elle traverse dans l'ordre].
    const INFOS = [[.8, .42, [0, 2, 4, 1, 3]], [2.3, .26, [3, 0, 1, 2, 4]], [3.3, .15, [2, 3, 4, 0, 1]], [4, .08, [1, 0, 4, 2, 3]], [4.5, .04, [4, 3, 1, 2, 0]]];
    const SIMULTANE = 5, PERIODE = 1.25;
    let avant = -1, eclat, eclatFigure, fait, arrivees, tour, tourFigure;
    const zero = () => { eclat = [0, 0, 0, 0, 0]; eclatFigure = 0; fait = INFOS.map(() => -1); arrivees = 0; tour = tourFigure = -1; liens.forEach(l => { l.vu = l.lum = 0; }); };
    zero();
    const entreDeux = (a, b, v) => [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
    return t => {
      if (t > 1e5) { // image fixe : tout est relié
        ronds.forEach(r => { r.style.display = "none"; });
        liens.forEach(l => { l.el.style.stroke = OR; l.el.style.strokeOpacity = .3; l.el.style.strokeWidth = 1.3; });
        grilles.forEach(g => { g.style.strokeWidth = ""; }); figure.style.opacity = ""; figure.style.transform = "";
        avant = t; return false;
      }
      if (t < avant) zero(); // la scène recommence
      const dt = avant < 0 || t < avant ? 0 : t - avant; avant = t;
      liens.forEach(l => { l.lum *= Math.exp(-dt * 6); });
      eclat = eclat.map(e => e * Math.exp(-dt * 5)); eclatFigure *= Math.exp(-dt * 4);
      const points = [];
      // 1. Une connexion après l'autre, de plus en plus vite.
      INFOS.forEach(([depart, saut, route], k) => {
        let u = t - depart;
        if (u < 0) return;
        const etapes = [["e" + route[0], source, N[route[0]], Math.max(.12, saut)]];
        for (let i = 0; i < 4; i++) etapes.push([entre2(route[i], route[i + 1]), N[route[i]], N[route[i + 1]], saut]);
        etapes.push(["s" + route[4], N[route[4]], motif, Math.max(.12, saut * .85)]);
        for (let i = 0; i < etapes.length; i++) {
          const [cle, a, b, duree] = etapes[i];
          if (u < duree) {
            const q = entreDeux(a, b, adoucir(u / duree));
            points.push([q[0], q[1], i === 0 ? ENCRE : C[route[i - 1]], 5.5]);
            L[cle].vu = 1; L[cle].lum = 1;
            break;
          }
          if (fait[k] < i) { // l'info vient d'arriver au bout de cette connexion
            fait[k] = i; L[cle].vu = 1; L[cle].lum = 1;
            if (i < 5) eclat[route[i]] = 1; else { eclatFigure = 1; arrivees++; }
          }
          u -= duree;
        }
      });
      // 2. Tout en même temps : l'info passe par toutes les grilles à la fois.
      if (t >= SIMULTANE) {
        const n = Math.floor((t - SIMULTANE) / PERIODE), u = t - SIMULTANE - n * PERIODE;
        liens.forEach(l => { l.vu = 1; });
        if (u < .32) { const v = adoucir(u / .32); N.forEach((q, j) => { const r = entreDeux(source, q, v); points.push([r[0], r[1], ENCRE, 5]); L["e" + j].lum = 1; }); }
        else if (u < .52) { if (tour !== n) { tour = n; eclat = [1, 1, 1, 1, 1]; } liens.forEach(l => { if (/^\d/.test(l.el.dataset.l)) l.lum = 1; }); }
        else if (u < .86) { const v = adoucir((u - .52) / .34); N.forEach((q, j) => { const r = entreDeux(q, motif, v); points.push([r[0], r[1], C[j], 4.5]); L["s" + j].lum = 1; }); }
        else if (tourFigure !== n) { tourFigure = n; eclatFigure = 1; arrivees = 5; }
      }
      ronds.forEach((r, i) => {
        const q = points[i];
        if (!q) { r.style.display = "none"; return; }
        r.style.display = ""; r.setAttribute("cx", q[0].toFixed(1)); r.setAttribute("cy", q[1].toFixed(1)); r.setAttribute("r", q[3]); r.setAttribute("fill", q[2]);
      });
      const couleur = t >= SIMULTANE ? OR : ENCRE;
      liens.forEach(l => { l.el.style.stroke = couleur; l.el.style.strokeOpacity = (l.vu * .17 + l.lum * .78).toFixed(3); l.el.style.strokeWidth = (1.2 + 2.3 * l.lum).toFixed(2); });
      grilles.forEach((g, j) => { g.style.strokeWidth = (1.5 + 2.8 * eclat[j]).toFixed(2); });
      figure.style.opacity = Math.min(1, .4 + .12 * arrivees + .3 * eclatFigure).toFixed(3);
      figure.style.transform = `scale(${(1 + .07 * eclatFigure).toFixed(4)})`;
      return true;
    };
  },
  ligne(el) {
    const masque = el.querySelector(".ligne-masque"), curseur = el.querySelector(".ligne-curseur"), compteur = el.querySelector(".ligne-compteur");
    let fini = false;
    return t => {
      const p = adoucir(borne((t - .4) / 1.45)), x = X0 + (X1 - X0) * p, visible = t < .3 ? 0 : borne(1 - (t - 1.85) / .35);
      if (fini && p === 1 && visible === 0) return false;
      masque.setAttribute("width", ((X1 - X0) * p + 16).toFixed(1));
      curseur.setAttribute("cx", x.toFixed(1)); compteur.setAttribute("x", x.toFixed(1));
      compteur.textContent = Math.round(p * 100);
      curseur.style.opacity = compteur.style.opacity = visible.toFixed(2);
      fini = p === 1 && visible === 0;
      return true;
    };
  },
  complot: el => sceneCourbe(el, "complot", false),
  troubles: el => sceneCourbe(el, "troubles", true),
  // Pendant « Le procédé », de nouvelles grilles viennent se superposer dans l'espace, au rythme des mots.
  procede() {
    return t => {
      const niveau = t > 3.5 ? 4 : t > 2.7 ? 3 : t > 2 ? 2 : 1;
      if (niveau !== niveauProcede) { niveauProcede = niveau; regleSuperpositions(); }
      return t < 4;
    };
  }
};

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
  P.lignes = 2 * (2 * N + 1); P.seg = SEG; P.paire = [];
  P.pts = new Float32Array(P.lignes * (SEG + 1) * 3);
  P.uv = new Float32Array(P.lignes * (SEG + 1) * 2);
  P.fondu = new Float32Array(P.lignes * (SEG + 1));
  let k = 0;
  for (let sens = 0; sens < 2; sens++) for (let i = -N; i <= N; i++) {
    P.paire.push(i % 2 === 0);
    for (let j = 0; j <= SEG; j++) {
      const t = -L + 2 * L * j / SEG, u = sens ? i * pas : t, v = sens ? t : i * pas;
      const w = mvec(P.m, [u, v, 0]);
      P.pts[k * 3] = P.o[0] + w[0]; P.pts[k * 3 + 1] = P.o[1] + w[1]; P.pts[k * 3 + 2] = P.o[2] + w[2];
      P.uv[k * 2] = u; P.uv[k * 2 + 1] = v;
      const r = Math.hypot(u, v) / L;
      P.fondu[k++] = Math.max(0, 1 - r * r); // la grille s'estompe vers ses bords
    }
  }
}
// De la poussière en suspension : elle donne la profondeur quand la caméra se déplace.
const POUSSIERE = (() => {
  const alea = graine(42), n = 460, p = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { p[i * 4] = (alea() - .5) * 11000; p[i * 4 + 1] = (alea() - .5) * 8600; p[i * 4 + 2] = 2200 - alea() * 7400; p[i * 4 + 3] = .35 + alea() * .65; }
  return p;
})();

/* ---------- Les diapos ---------- */
const racine = document.documentElement, monde = document.getElementById("monde");
const toile = document.getElementById("grilles"), ctx = toile.getContext("2d");
const video = document.getElementById("video");
const DEVANT = 250;   // distance entre une grille et les diapos posées devant elle
const FOCALE = 1500;  // perspective, en unités de scène

const diapos = [...document.querySelectorAll(".slide")].map((el, index) => {
  const etapes = [...el.querySelectorAll("[data-step]")].map(e => +e.dataset.step);
  const max = Math.max(0, ...etapes);
  // Ce que chaque clic supplémentaire fait apparaître, pour l'afficher dans la régie.
  const textes = (el.dataset.etapes || "").split("|").filter(Boolean);
  while (textes.length < max) textes.push("Suite de la diapo");
  return { el, index, id: el.dataset.id, titre: el.dataset.titre, plan: el.dataset.plan, u: +el.dataset.u || 0, v: +el.dataset.v || 0,
    vue: +el.dataset.vue || 0, max, textes };
});
diapos.forEach(d => {
  if (d.plan) PLANS[d.plan].debut = Math.min(PLANS[d.plan].debut ?? 1e9, d.index);
  d.scene = SCENES[d.id]?.(d.el);
});
const iProcede = diapos.findIndex(d => d.vue);
let niveauProcede = 1;

let SW = 1280, SH = 720, ech = 1, cx = 0, cy = 0, dpr = 1;
let courant = 0, etape = 0;
let cam = { p: [0, 0, 0], q: [0, 0, 0, 1], k: 1 }, vol = null, enBoucle = false, dernier = 0;
let arrivee = 0;        // moment où la caméra s'est posée devant la diapo en cours
let onde = null;        // l'onde de lumière qui parcourt la grille à l'arrivée
let scene = null;       // la scène animée de la diapo en cours
const BALANCE = !APERCU && !SANS_MOUVEMENT; // au repos, la caméra se balance doucement

function pose(d) {
  if (d.vue) return { p: [0, 0, 1500], q: [0, 0, 0, 1], k: d.vue };
  const P = PLANS[d.plan], w = mvec(P.m, [d.u * SW * 1.35, d.v * SH * 1.45, DEVANT]);
  return { p: [P.o[0] + w[0], P.o[1] + w[1], P.o[2] + w[2]], q: P.q, k: 1 };
}
// Place une diapo dans l'espace, à la pose donnée.
function installe(d, p) {
  const [x, y, z] = p.p.map(v => (v * ech).toFixed(2));
  d.el.style.transform = `translate3d(${x}px,${y}px,${z}px) ${css(qmat(p.q))}${p.k !== 1 ? ` scale(${p.k})` : ""}`;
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
  for (const d of diapos) { d.pose = pose(d); d.m = qmat(d.pose.q); installe(d, d.pose); }
  if (vol) vol.a = diapos[courant].pose; else cam = { ...diapos[courant].pose };
  boucle();
}

/* ---------- Caméra et rendu ---------- */
function placeCamera() {
  const m = qmat(cam.q), [x, y, z] = cam.p.map(v => (-v * ech).toFixed(2));
  monde.style.transform = `${cam.k !== 1 ? `scale(${(1 / cam.k).toFixed(6)}) ` : ""}${cssInverse(m)} translate3d(${x}px,${y}px,${z}px)`;
}

function dessine(maintenant, elan) {
  const m = qmat(cam.q), [px0, py0, pz0] = cam.p, ik = 1 / cam.k;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, toile.width, toile.height);
  ctx.lineWidth = 1.2;
  const NIVEAUX = 8, proche = FOCALE * 0.85;
  const deLoin = cam.k > 2.5; // vue d'ensemble : une ligne sur deux, pour que les grilles restent lisibles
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

  // La poussière.
  ctx.fillStyle = "rgb(236,235,228)";
  for (let i = 0; i < POUSSIERE.length; i += 4) {
    if (!projette(POUSSIERE[i], POUSSIERE[i + 1], POUSSIERE[i + 2])) continue;
    const a = brume(Z) * POUSSIERE[i + 3] * .5;
    if (a < .03) continue;
    const t = Math.max(.8, Math.min(3.2, 2 * FOCALE / (FOCALE - Z) * ech * ik * (deLoin ? 5 : 1)));
    ctx.globalAlpha = a; ctx.fillRect(X - t / 2, Y - t / 2, t, t);
  }
  ctx.globalAlpha = 1;

  // L'onde de lumière part de la diapo et parcourt sa grille.
  const tOnde = onde ? (maintenant - onde.t0) / 2400 : 1;
  if (tOnde >= 1) onde = null;
  const rOnde = onde ? 4300 * sortie(tOnde) : 0, fOnde = onde ? 1 - tOnde : 0;

  for (const P of Object.values(PLANS)) {
    if (P.alpha < 0.01) continue;
    const lots = Array.from({ length: NIVEAUX }, () => []);
    const parLigne = P.seg + 1, eclaire = onde && onde.plan === P.nom;
    for (let l = 0; l < P.lignes; l++) {
      if (deLoin && !P.leger && !P.paire[l]) continue;
      let ok0 = false, x0 = 0, y0 = 0, a0 = 0;
      for (let j = 0; j < parLigne; j++) {
        const k = l * parLigne + j;
        const ok = projette(P.pts[k * 3], P.pts[k * 3 + 1], P.pts[k * 3 + 2]);
        let a = ok ? P.fondu[k] * brume(Z) : 0;
        if (eclaire && a > 0) {
          const ecart = (Math.hypot(P.uv[k * 2] - onde.u, P.uv[k * 2 + 1] - onde.v) - rOnde) / 300;
          a *= 1 + 2.4 * fOnde * Math.exp(-ecart * ecart);
        }
        if (ok && ok0) {
          const moyenne = (a + a0) / 2;
          if (moyenne > 0.03) lots[Math.min(NIVEAUX - 1, Math.floor(moyenne / 1.6 * NIVEAUX))].push(x0, y0, X, Y);
        }
        ok0 = ok; x0 = X; y0 = Y; a0 = a;
      }
    }
    const force = (P.leger ? .45 : (P.actif || deLoin ? .85 : .6)) * P.alpha * (1 + .5 * elan);
    lots.forEach((lot, n) => {
      if (!lot.length) return;
      ctx.strokeStyle = `rgba(${P.c},${Math.min(1, (n + .5) / NIVEAUX * 1.6 * force).toFixed(3)})`;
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
  const d = diapos[courant];
  let elan = 0;
  if (vol) {
    const t = Math.min(1, (maintenant - vol.t0) / vol.duree), e = adoucir(t);
    if (t >= 1) { cam = { ...vol.a }; vol = null; arrive(maintenant); }
    else {
      const q = qslerp(vol.de.q, vol.a.q, e), k = Math.exp(Math.log(vol.de.k) + (Math.log(vol.a.k) - Math.log(vol.de.k)) * e);
      // La caméra recule un peu au milieu du trajet, pour voir les grilles défiler.
      const recul = mvec(qmat(q), [0, 0, vol.recul * Math.sin(Math.PI * e) * k]);
      cam = { p: vol.de.p.map((v, i) => v + (vol.a.p[i] - v) * e + recul[i]), q, k };
      elan = Math.sin(Math.PI * e);
    }
  }
  if (!vol && BALANCE) {
    // Au repos, la caméra tourne très lentement autour d'un point situé derrière la diapo.
    // La diapo suit la caméra : elle reste nette et immobile à l'écran, ce sont les grilles qui bougent derrière.
    const s = (maintenant - arrivee) / 1000, montee = Math.min(1, s / 4), ampli = d.vue ? 6.5 : 1.5, fond = (d.vue ? 3000 : 1500);
    const q = qmul(d.pose.q, qeuler([ampli * .6 * montee * Math.sin(s * 2 * Math.PI / 31), ampli * montee * Math.sin(s * 2 * Math.PI / 23), 0]));
    const pivot = mvec(d.m, [0, 0, -fond]), bras = mvec(qmat(q), [0, 0, fond]);
    cam = { p: d.pose.p.map((v, i) => v + pivot[i] + bras[i]), q, k: d.pose.k };
    installe(d, cam);
  }
  let bouge = !!vol || BALANCE || !!onde;
  for (const P of Object.values(PLANS)) {
    if (P.alpha !== P.cible) {
      const pas = dt / 1100;
      P.alpha = P.alpha < P.cible ? Math.min(P.cible, P.alpha + pas) : Math.max(P.cible, P.alpha - pas);
      bouge = true;
    }
  }
  if (scene && scene.d.scene((maintenant - scene.t0) / 1000, etape, (maintenant - scene.tn0) / 1000)) bouge = true;
  placeCamera(); dessine(maintenant, elan);
  if (bouge) requestAnimationFrame(image); else enBoucle = false;
}
function boucle() { if (!enBoucle) { enBoucle = true; dernier = 0; requestAnimationFrame(image); } }

// La caméra vient de se poser : une onde de lumière parcourt la grille de la diapo.
function arrive(maintenant) {
  arrivee = maintenant;
  const d = diapos[courant];
  onde = d.plan ? { plan: d.plan, u: d.u * SW * 1.35, v: d.v * SH * 1.45, t0: maintenant } : null;
}

/* ---------- Mise en scène des diapos ---------- */
function montreEtapes(d, n, sansTransition) {
  if (sansTransition) d.el.classList.add("fixe");
  d.el.querySelectorAll("[data-step]").forEach(e => {
    const fin = e.dataset.fin;
    e.classList.toggle("on", n >= +e.dataset.step && (fin === undefined || n <= +fin));
  });
  if (sansTransition) { void d.el.offsetWidth; d.el.classList.remove("fixe"); }
}
// Lance les apparitions de la diapo, après un retard qui laisse à la caméra le temps d'approcher.
function joue(d, retard) {
  clearTimeout(d.minuteur);
  d.el.classList.remove("joue", "pose");
  d.scene?.(0, etape, 0);
  scene = null;
  const depart = () => {
    if (diapos[courant] !== d) return;
    void d.el.offsetWidth;
    d.el.classList.add(SANS_MOUVEMENT ? "pose" : "joue");
    const t = performance.now();
    if (SANS_MOUVEMENT) d.scene?.(1e6, etape, 1e6);
    else if (d.scene) scene = { d, t0: t, tn0: t };
    boucle();
  };
  if (retard > 0) d.minuteur = setTimeout(depart, retard); else depart();
}
// Montre une diapo déjà installée, sans animation (vue d'ensemble).
function fige(d, n) {
  clearTimeout(d.minuteur);
  d.el.classList.remove("joue"); d.el.classList.add("pose");
  d.scene?.(1e6, n, 1e6);
}
function regleSuperpositions() {
  for (const [e, noms] of Object.entries(SUPERPOSITIONS))
    for (const nom of noms) PLANS[nom].cible = courant > iProcede || (courant === iProcede && niveauProcede >= +e) ? 1 : 0;
  boucle();
}

function va(index, n = 0, anime = true) {
  index = Math.max(0, Math.min(diapos.length - 1, index));
  const d = diapos[index], ancienne = diapos[courant];
  n = Math.max(0, Math.min(d.max, n));
  const change = index !== courant || !d.el.classList.contains("active");
  courant = index; etape = n;
  if (change) {
    ancienne.el.classList.remove("active");
    d.el.classList.add("active");
    installe(d, d.pose);
    if (video && d.id !== "video") video.pause();
  }
  document.body.classList.toggle("ensemble", !!d.vue);
  // Les diapos déjà passées restent complètes, celles à venir attendent.
  for (const x of diapos) montreEtapes(x, x.index < index ? x.max : x.index > index ? 0 : n, x.index !== index || change);

  // Les grilles se superposent au fil de la présentation.
  for (const P of Object.values(PLANS)) {
    P.actif = P.nom === d.plan;
    if (P.debut !== undefined) P.cible = index >= P.debut ? 1 : 0;
  }
  if (change) niveauProcede = 1;
  regleSuperpositions();

  if (change) {
    const a = d.pose;
    let retard = 0;
    if (!anime || SANS_MOUVEMENT) {
      cam = { ...a }; vol = null;
      for (const P of Object.values(PLANS)) P.alpha = P.cible;
      arrive(performance.now());
    } else {
      const de = { p: [...cam.p], q: [...cam.q], k: cam.k };
      const dist = Math.hypot(a.p[0] - de.p[0], a.p[1] - de.p[1], a.p[2] - de.p[2]);
      const zoom = Math.abs(Math.log(a.k / de.k));
      vol = { de, a, t0: performance.now(), duree: Math.min(2600, 1150 + dist * 0.22 + zoom * 500), recul: zoom ? 0 : Math.min(750, dist * 0.2) };
      retard = vol.duree * .62;
    }
    // Dans la vue d'ensemble, toutes les autres diapos sont montrées installées. Ailleurs, elles se rangent.
    for (const x of diapos) if (x !== d) {
      clearTimeout(x.minuteur);
      if (d.vue) fige(x, x.index < index ? x.max : 0);
      else x.minuteur = setTimeout(() => { x.el.classList.remove("joue", "pose"); installe(x, x.pose); }, 1300);
    }
    if (entre) joue(d, retard); else d.el.classList.remove("joue", "pose"); // avant « Entrer », la diapo attend
  } else if (scene && scene.d === d) scene.tn0 = performance.now();
  else if (SANS_MOUVEMENT) d.scene?.(1e6, n, 1e6);
  majNavigation();
  boucle();
}
const suivant = () => (etape < diapos[courant].max ? va(courant, etape + 1) : courant < diapos.length - 1 && va(courant + 1, 0));
const precedent = () => (etape > 0 ? va(courant, etape - 1) : courant > 0 && va(courant - 1, diapos[courant - 1].max));

/* ---------- Vidéo ---------- */
let videoVoulue = { lecture: false, depuis: 0 }, entre = APERCU;
let commandeVideo = function (v) {
  if (!video || !v) return;
  if (v.depuis !== videoVoulue.depuis) { try { video.currentTime = 0; } catch {} }
  videoVoulue = { lecture: !!v.lecture, depuis: v.depuis | 0 };
  if (videoVoulue.lecture && diapos[courant].id === "video") {
    if (video.ended) video.currentTime = 0;
    if (entre) video.play().catch(() => {});
  } else video.pause();
};
if (video) {
  if (APERCU) video.muted = true; else video.controls = true;
}
// Dans l'aperçu « Ensuite », la vidéo ne joue jamais.
if (FIGE) commandeVideo = () => {};

/* ---------- Entrée ---------- */
const entree = document.getElementById("entree"), boutonEntrer = document.getElementById("entrer");
function entrer() {
  if (entre) return;
  entre = true;
  entree.classList.add("parti");
  if (LIBRE && nav) nav.hidden = false;
  joue(diapos[courant], 250); // la diapo en cours se met en scène quand le rideau se lève
  if (!video) return;
  if (videoVoulue.lecture && diapos[courant].id === "video") video.play().catch(() => {});
  else {
    // Un premier départ silencieux, pour que le navigateur accepte ensuite de lancer la vidéo avec le son.
    video.muted = true;
    video.play().then(() => { video.pause(); video.currentTime = 0; video.muted = false; }).catch(() => { video.muted = false; });
  }
}
boutonEntrer?.addEventListener("click", entrer);

/* ---------- Commandes locales ----------
   En direct, c'est la régie qui décide : la page ne répond qu'à la touche F (plein écran).
   En mode libre, chacun avance avec le clavier, les boutons du bas ou en balayant l'écran. */
const nav = document.getElementById("nav");
function majNavigation() {
  if (!LIBRE || !nav) return;
  nav.querySelector("#nav-compte").textContent = `${courant + 1} / ${diapos.length}`;
  nav.querySelector("#nav-prec").disabled = courant === 0 && etape === 0;
  nav.querySelector("#nav-suiv").disabled = courant === diapos.length - 1 && etape === diapos[courant].max;
}
if (!APERCU) {
  document.addEventListener("keydown", e => {
    if (e.target.closest?.("input, textarea")) return;
    if (!entre) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); entrer(); } return; }
    if (e.key.toLowerCase() === "f") { document.fullscreenElement ? document.exitFullscreen() : racine.requestFullscreen?.(); return; }
    if (!LIBRE) return;
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); suivant(); }
    else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); precedent(); }
    else if (e.key === "Home") va(0, 0);
    else if (e.key === "End") va(diapos.length - 1, 0);
  });
}
if (LIBRE) {
  nav?.querySelector("#nav-prec").addEventListener("click", e => { precedent(); e.currentTarget.blur(); });
  nav?.querySelector("#nav-suiv").addEventListener("click", e => { suivant(); e.currentTarget.blur(); });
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
} else if (MODE === "direct") {
  // En direct, la page demande régulièrement au serveur où en est la présentation.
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
