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
  troubles: [[cloche, GRIS, .22, .35, 1.4, 0], [gauche(58), ROSE, .8, 1.6, 1, 1], [droite(7), ROSE, .78, 2, 1, 1], [droite(19), OR, .75, 2.5, 1.1, 1]]
};
const corpsCourbe = nom => COUCHES[nom].map((c, k) => `<path data-couche="${k}" fill="${c[1]}" fill-opacity="${c[2]}"/>`).join("") +
  `<path class="contour" fill="none" stroke="${ENCRE}" stroke-width="3" stroke-linejoin="round"/>`;
// La vague gonfle depuis la ligne, couche après couche. La scène renvoie true tant qu'elle bouge.
function sceneCourbe(el, nom) {
  const couches = COUCHES[nom], aires = couches.map((c, k) => el.querySelector(`[data-couche="${k}"]`)), contour = el.querySelector(".contour");
  let derniere = "";
  return t => {
    const f = couches.map(c => { const u = borne((t - c[3]) / c[4]); return c[5] ? rebond(u) : sortie(u); });
    const cle = f.join();
    if (cle === derniere) return false;
    derniere = cle;
    let bas = XS.map(() => 0);
    couches.forEach((c, k) => {
      const haut = XS.map((x, i) => bas[i] + c[0](x) * f[k]);
      aires[k].setAttribute("d", surface(bas, haut));
      bas = haut;
    });
    contour.setAttribute("d", trait(bas));
    return true;
  };
}

/* ---------- Les schémas de chaque diapo ---------- */
// Le schéma commun au biais de l'anti-contrôle et à ma pensée : une chaîne de points reliés par une ligne.
// L'info part du premier point et passe d'un point au suivant. À force de répéter le trajet, il devient instinctif.
const CHAINES = {
  // Les deux exemples du biais de l'anti-contrôle, l'un sous l'autre : 1 l'information, 2 le mécanisme, 3 la prise de conscience.
  // En haut la porte-au-nez, en dessous le syndrome du sauveur.
  porteAuNez: { y: 248, X: [190, 500, 810], C: [ENCRE, ROSE, OR] },
  sauveur: { y: 352, X: [190, 500, 810], C: [ENCRE, ROSE, OR] },
  // Ma pensée : 1 l'information, puis mes grilles de lecture, l'une derrière l'autre.
  pensee: { y: 132, X: [84, 250, 416, 582, 748, 914], C: [ENCRE, BLEU, ROSE, VERT, VIOLET, OR] },
};
// Les deux exemples du biais de l'anti-contrôle, l'un après l'autre. depart : le point 1 apparaît ; trois : le point 3,
// à la prise de conscience. Ensuite le trajet 1 → 2 → 3 se répète de plus en plus vite, jusqu'à « acquis ».
const ACCELERE = [[0, .8], [.95, .58], [1.6, .4], [2.07, .26], [2.39, .17], [2.6, .11], [2.75, .07]];
const exemple = (chaine, depart, textes) => {
  const trois = depart + 2.7, s0 = trois + .6;
  return { chaine, depart, trois, textes, acquis: s0 + 2.9,
    passes: [[depart + 1.6, .7, 1], ...ACCELERE.map(([d, duree]) => [s0 + d, duree, 2])] };
};
const EXEMPLES = [
  exemple("porteAuNez", 4, [["un prix en réduction"], ["la porte-au-nez"], ["rejet de tout ce qui a", "un prix en réduction"]]),
];
EXEMPLES.push(exemple("sauveur", EXEMPLES[0].acquis + .1,
  [["quelqu'un a besoin d'aide"], ["le syndrome du sauveur"], ["plus envie d'aider qui que ce soit,", "ni de se faire utiliser"]]));
// Le lien entre le point k et le suivant : un trait qui se trace au moment t, et par-dessus un trait doré que la scène allume.
function lienChaine({ X, y }, k, t, marge, couleur = ENCRE, opacite = .4) {
  const x1 = X[k] + marge, x2 = X[k + 1] - marge;
  return `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${couleur}" stroke-opacity="${opacite}" stroke-width="2.5" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:${t};--duree:.5s"/>` +
         `<line class="feu" x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${OR}" stroke-width="4" stroke-linecap="round"/>`;
}
// Un point de la chaîne : une lueur que la scène allume au passage de l'info, puis sa forme.
const pointChaine = ({ X, y }, k, t, rayon, couleur, forme) =>
  `<g transform="translate(${X[k]} ${y})"><g data-a="zoom" style="--t:${t}"><circle class="lueur" r="${rayon}" fill="${couleur}"/>${forme}</g></g>`;

// L'être humain vu comme un univers, lu sur une échelle : quatre repères, du plus grand au plus petit.
// yA et yB : les deux façons de penser, posées l'une sous l'autre sur la même échelle.
// ecart : l'écart entre deux branches à leur arrivée sur « Le conscient » de la pensée quantique.
const ECHELLE = { X: [140, 366, 594, 820], y: 64, R: 54, yA: 242, yB: 356, ecart: 34, C: [BLEU, ROSE, VERT, VIOLET, OR] };

// Comprendre son trouble. Deux lignes : en haut, le curseur d'inconscient à conscient. En dessous, une ligne rouge à gauche
// (les inconvénients) et verte à droite (les avantages), avec deux curseurs : le plus négatif et le plus positif que la personne a.
// Sous cette ligne, la fenêtre de ce qu'elle vit, dont les bords suivent les deux curseurs.
// g et d : les curseurs tant qu'on n'a pas conscience de son trouble. plus : ce que le positif gagne ensuite.
const FENETRE = { c: 500, g: 120, d: 880, plus: 95, yCurseur: 34, curseur: [380, 620], yLigne: 128, haut: 154, bas: 412, xNeg: 310, xPos: 690, yMots: [232, 276, 320, 364],
  neg: ["Délire", "Interprétations", "Pensée désorganisée", "Phases basses"], pos: ["Hypomanie", "Patterns", "Cohérence interne profonde", "Superposition"] };
// Le mot du positif qui devient un bouton, et son centre dans le dessin une fois le positif amplifié (voir la scène « fenetre »).
FENETRE.porte = FENETRE.pos.indexOf("Cohérence interne profonde");
FENETRE.centrePorte = [FENETRE.xPos + 47, FENETRE.yMots[0] - 11 + (FENETRE.yMots[FENETRE.porte] - FENETRE.yMots[0]) * 1.16];

/* ---------- Les signes : des chiffres qui se déplacent tout seuls ----------
   Un jeton est un chiffre, un signe ou un mot posé dans le dessin. Il a une place de départ, puis une suite de pas :
     [début, fin, { x, y, e, o, or }, arc]   e : sa taille, o : son opacité, or : sa part de doré, arc : la hauteur de la courbe du trajet.
   Entre deux pas, il reste où il est. Une onde [moment, x, y] marque l'endroit où des jetons viennent de se réunir. */
const IVOIRE = [236, 235, 228], DORE = [217, 181, 106];
const melange = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(",")})`;
const jeton = (txt, x, y, pas = [], plus = {}) => ({ txt, x, y, e: .45, o: 0, or: 0, pas, ...plus });
const apparait = (t, d = .55) => [t, t + d, { o: 1, e: 1 }];
const chute = (t, y) => [t, t + .75, { y: y + 105, o: 0, e: .5 }];   // un zéro qu'on enlève
// Un zéro qu'on met de côté : il descend sous le code et y reste à l'écran, pour resservir ensuite.
const reserve = (t, y) => [t, t + .75, { y: y + 80, o: .55, e: .6 }];
// Le code de départ reste en filigrane à sa place, une fois que ses chiffres sont partis.
const filigrane = (nombres, y, t) => nombres.map(([txt, x]) => jeton(txt, x, y, [[t, t + .9, { o: .2 }]], { e: 1 }));
const CODE = [["30", 230], ["20", 410], ["10", 590], ["20", 770]];
const anneau = (x, y, r, t) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="rgba(217,181,106,.08)" stroke="${OR}" stroke-width="2.5" data-a="zoom" style="--t:${t}"/></g>`;

const SIGNES = {
  // 13h20. D'abord l'addition : 13 + 20 = 33 ans. Puis les mêmes chiffres descendent, les deux nombres échangent leur place,
  // le 1 et le 3 échangent la leur, et l'on lit 2031.
  heure: (() => {
    const y1 = 100, y2 = 292, bas = { e: 1 };
    return { h: 470, taille: 120, fin: 11, ondes: [[4.1, 700, y1], [9.1, 500, y2]],
      jetons: [
        jeton("1", 352, y1, [apparait(.3), [2, 2.7, { x: 156 }]]), jeton("3", 420, y1, [apparait(.4), [2, 2.7, { x: 224 }]]),
        jeton("h", 500, y1, [apparait(.5), [2, 2.5, { x: 310, o: 0, e: .3 }]]), jeton("+", 310, y1, [[2.3, 2.8, { o: 1, e: 1 }]]),
        jeton("2", 582, y1, [apparait(.6), [2, 2.7, { x: 396 }]]), jeton("0", 650, y1, [apparait(.7), [2, 2.7, { x: 464 }]]),
        jeton("=", 570, y1, [[3, 3.5, { o: 1, e: 1 }]]),
        jeton("3", 666, y1, [apparait(3.4, .6)], { or: 1 }), jeton("3", 734, y1, [apparait(3.5, .6)], { or: 1 }),
        jeton("ans", 782, y1 + 22, [apparait(3.8)], { or: 1, taille: 46, ancre: "start" }),
        // Les mêmes chiffres, une deuxième fois.
        jeton("1", 156, y1, [[4.8, 5.7, { x: 386, y: y2, o: 1 }], [6.2, 7.2, { x: 546 }, -55], [7.5, 8.3, { x: 614 }, 55], [8.6, 9.1, { x: 602, or: 1 }]], bas),
        jeton("3", 224, y1, [[4.9, 5.8, { x: 454, y: y2, o: 1 }], [6.2, 7.2, { x: 614 }, -55], [7.5, 8.3, { x: 546 }, -36], [8.6, 9.1, { x: 534, or: 1 }]], bas),
        jeton("2", 396, y1, [[5, 5.9, { x: 546, y: y2, o: 1 }], [6.2, 7.2, { x: 386 }, 55], [8.6, 9.1, { x: 398, or: 1 }]], bas),
        jeton("0", 464, y1, [[5.1, 6, { x: 614, y: y2, o: 1 }], [6.2, 7.2, { x: 454 }, 55], [8.6, 9.1, { x: 466, or: 1 }]], bas),
      ],
      fixe: sous(500, 398, 6.2, "en inversant les chiffres", "middle", 24) + mot(500, 456, 9.5, 54, "33 ans en 2031", "or") };
  })(),

  // « 30 vins divins » s'entend « trente, vingt, dix, vingt ». Sans leurs zéros, 10 et 20 donnent 12.
  // On lit alors deux dates : le 30 décembre et le 20 décembre. Le 12 sert deux fois.
  // Puis le même code, mais avec un 5 au début : 5, 20, 10, 20. 5 + 20 = 25, et 10 et 20 donnent encore 12 : le 25 décembre.
  // Pour finir, l'arbre : un trait part du 25 décembre et se divise en deux, une branche monte au 30, l'autre descend au 20.
  // Tout ce qu'on voit revient au 25 décembre, la naissance du Christ.
  trente: (() => {
    const y1 = 150, E = { e: 1.3, or: 1 }, G = { taille: 20, gris: 1 };
    // Les trois dates, chacune avec ses cinq places (deux chiffres, la barre, deux chiffres).
    const date = (cx, y) => ({ y, x: [cx - 88, cx - 41, cx, cx + 41, cx + 88] });
    const D30 = date(250, 300), D20 = date(250, 470), D25 = date(750, 385);
    const vers = (D, k) => ({ x: D.x[k], y: D.y, ...E });
    const legende = (txt, x, t, fin) => jeton(txt, x, y1 + 52, [apparait(t), [fin, fin + .5, { o: 0 }]], G);
    const barre = (D, t) => jeton("/", D.x[2], D.y, [[t, t + .4, { o: 1, e: 1.3 }]], { or: 1 });
    const P2 = 8.4, ARBRE = 15;
    return { h: 560, taille: 64, fin: ARBRE + 2.6,
      ondes: [[5.1, 350, y1], [7.2, 250, D30.y], [7.3, 250, D20.y], [11.6, 700, y1], [12.4, 850, y1], [14.1, 750, D25.y],
              [ARBRE + 1.1, 250, D30.y], [ARBRE + 1.15, 250, D20.y]],
      jetons: [
        jeton("« 30 vins divins »", 500, 48, [[.2, .9, { o: 1, e: 1 }], [3.6, 4.2, { o: .4 }]], { taille: 54 }),
        // Le premier code, à gauche : 30 20 10 20.
        jeton("3", 82, y1, [apparait(1.2), [5.6, 6.5, vers(D30, 0), 30]]), jeton("0", 118, y1, [apparait(1.2), [5.6, 6.5, vers(D30, 1), 30]]), legende("trente", 100, 1.3, 3.6),
        jeton("2", 182, y1, [apparait(1.5), [5.8, 6.7, vers(D20, 0), -20]]), jeton("0", 218, y1, [apparait(1.5), [5.8, 6.7, vers(D20, 1), -20]]), legende("vingt", 200, 1.6, 3.6),
        jeton("1", 282, y1, [apparait(1.8), [4.5, 5.1, { x: 332 }], [6.2, 7.1, vers(D30, 3), 30]]), jeton("0", 318, y1, [apparait(1.8), chute(3.9, y1)]), legende("dix", 300, 1.9, 3.6),
        jeton("2", 382, y1, [apparait(2.1), [4.5, 5.1, { x: 368 }], [6.2, 7.1, vers(D30, 4), 30]]), jeton("0", 418, y1, [apparait(2.1), chute(4, y1)]), legende("vingt", 400, 2.2, 3.6),
        // Le 12 sert deux fois : sa copie descend au 20 décembre.
        jeton("1", 332, y1, [[6.3, 7.2, { ...vers(D20, 3), o: 1 }, -20]], { e: 1 }), jeton("2", 368, y1, [[6.3, 7.2, { ...vers(D20, 4), o: 1 }, -20]], { e: 1 }),
        barre(D30, 7), barre(D20, 7.1),
        ...filigrane([["30", 100], ["20", 200], ["10", 300], ["20", 400]], y1, 7.1),
        // Le deuxième code, à droite : 5 20 10 20. Le 5 s'ajoute au 20 et prend la place de son zéro : 25.
        jeton("5", 600, y1, [apparait(P2), [P2 + 2.5, P2 + 3.2, { x: 718 }, 46], [P2 + 4.5, P2 + 5.4, vers(D25, 1), 30]]), legende("cinq", 600, P2 + .1, P2 + 2.2),
        jeton("2", 682, y1, [apparait(P2 + .3), [P2 + 4.5, P2 + 5.4, vers(D25, 0), 30]]), jeton("0", 718, y1, [apparait(P2 + .3), chute(P2 + 2.2, y1)]), legende("vingt", 700, P2 + .4, P2 + 2.2),
        jeton("+", 641, y1, [[P2 + 1.5, P2 + 1.9, { o: 1, e: .8 }], [P2 + 2.4, P2 + 2.8, { o: 0 }]]),
        jeton("1", 782, y1, [apparait(P2 + .6), [P2 + 3.4, P2 + 4, { x: 832 }], [P2 + 4.7, P2 + 5.6, vers(D25, 3), 30]]), jeton("0", 818, y1, [apparait(P2 + .6), chute(P2 + 2.8, y1)]), legende("dix", 800, P2 + .7, P2 + 2.2),
        jeton("2", 882, y1, [apparait(P2 + .9), [P2 + 3.4, P2 + 4, { x: 868 }], [P2 + 4.7, P2 + 5.6, vers(D25, 4), 30]]), jeton("0", 918, y1, [apparait(P2 + .9), chute(P2 + 2.9, y1)]), legende("vingt", 900, P2 + 1, P2 + 2.2),
        barre(D25, P2 + 5.5),
        ...filigrane([["5", 600], ["20", 700], ["10", 800], ["20", 900]], y1, P2 + 5.6),
      ],
      // L'arbre : le trait part du 25 décembre, puis se divise en deux branches, vers le 30 en haut et vers le 20 en bas.
      fixe: [D30.y, D20.y].map(y => `<path d="M626,${D25.y} H548 C486,${D25.y} 470,${y} 384,${y}" fill="none" stroke="${OR}" stroke-opacity=".85" stroke-width="3" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:${ARBRE};--duree:1.1s"/>`).join("") +
            sous(470, 318, ARBRE + .9, "+ 5", "middle", 24, "or") + sous(470, 470, ARBRE + 1, "− 5", "middle", 24, "or") +
            mot(250, D30.y + 74, 7.3, 28, "30 décembre", "or") + mot(250, D20.y + 74, 7.5, 28, "20 décembre", "or") +
            mot(750, D25.y + 74, P2 + 5.8, 32, "25 décembre", "or") + sous(750, D25.y + 104, P2 + 6, "la naissance du Christ") };
  })(),


  // Les zéros s'enlèvent ou s'ajoutent. Le code 30 20 10 20 se dédouble, et les deux lectures restent côte à côte.
  // À gauche : sans leurs zéros, 10 et 20 donnent 12 ; sans son zéro, le 20 du milieu donne 2. Il reste 30 et 12, le 30 décembre, et un 2 en plus.
  // À droite : sans aucun zéro, 3, 2, 1, 2. 3 + 2 + 1 = 6, et il reste 2. Dans l'ordre, avec leurs zéros : 02 / 06.
  // Les zéros enlevés ne disparaissent pas : ils attendent sous le code, et deux d'entre eux reviennent former 02 et 06.
  zeros: (() => {
    const y1 = 92, y2 = 268, G = { e: 1.4, or: 1 }, D = { e: 1 }; // D : les chiffres de la copie, qui naissent du premier code
    const centre = [348, 382, 438, 472, 528, 562, 618, 652], gauche = centre.map(x => x - 255), droite = centre.map(x => x + 255);
    const g = (k, txt, ...pas) => jeton(txt, centre[k], y1, [apparait(.3 + k * .04), [1.4, 2.2, { x: gauche[k] }], ...pas]);
    const d = (k, txt, ...pas) => jeton(txt, centre[k], y1, [[1.4, 2.2, { x: droite[k], o: 1 }], ...pas], D);
    return { h: 470, taille: 60, fin: 11.6, ondes: [[5, 235, y2], [5.1, 500, y2], [7.7, 720, y1], [9.5, 765, y2]],
      jetons: [
        // À gauche : la première lecture.
        g(0, "3", [4.2, 5, { x: 144, y: y2, ...G }, 30]), g(1, "0", [4.2, 5, { x: 191, y: y2, ...G }, 30]),
        g(2, "2", [4.3, 5.1, { x: 500, y: y2, e: 1.4 }, 45]), g(3, "0", reserve(3.6, y1)),
        g(4, "1", [3.1, 3.6, { x: 320 }], [4.2, 5, { x: 279, y: y2, ...G }, -25]), g(5, "0", reserve(2.6, y1)),
        g(6, "2", [3.1, 3.6, { x: 354 }], [4.2, 5, { x: 326, y: y2, ...G }, -25]), g(7, "0", reserve(2.7, y1)),
        jeton("/", 235, y2, [[4.9, 5.3, { o: 1, e: 1.4 }]], { or: 1 }),
        // À droite : la deuxième lecture.
        d(0, "3", [6.1, 6.7, { x: 660 }], [7.1, 7.7, { x: 720, o: 0, e: .5 }]), d(1, "0", reserve(5.4, y1), [9, 9.6, { x: 809, y: y2, o: 1, ...G }, 30]),
        d(2, "2", [6.1, 6.7, { x: 720 }], [7.1, 7.7, { o: 0, e: .5 }]), d(3, "0", reserve(5.5, y1)),
        d(4, "1", [6.1, 6.7, { x: 780 }], [7.1, 7.7, { x: 720, o: 0, e: .5 }]), d(5, "0", reserve(5.6, y1)),
        d(6, "2", [6.1, 6.7, { x: 880 }], [8.1, 9, { x: 721, y: y2, ...G }, 45]), d(7, "0", reserve(5.7, y1), [8.9, 9.5, { x: 674, y: y2, o: 1, ...G }, 30]),
        jeton("+", 690, y1, [apparait(6.6, .3), [7.1, 7.5, { x: 720, o: 0 }]], { taille: 40 }), jeton("+", 750, y1, [apparait(6.7, .3), [7.1, 7.5, { x: 720, o: 0 }]], { taille: 40 }),
        jeton("6", 720, y1, [apparait(7.4, .5), [8.1, 9, { x: 856, y: y2, ...G }, -45]]),
        jeton("reste", 880, y1 + 46, [apparait(7.6, .4), [8.1, 8.5, { o: 0 }]], { taille: 22, gris: 1 }),
        // Les zéros mis de côté reviennent : celui du dernier 20 passe devant son 2, celui du 30 se place devant le 6.
        jeton("/", 765, y2, [[9.4, 9.8, { o: 1, e: 1.4 }]], { or: 1 }),
        ...filigrane([["30", 110], ["20", 200], ["10", 290], ["20", 380]], y1, 4.6), ...filigrane([["30", 620], ["20", 710], ["10", 800], ["20", 890]], y1, 8.6),
      ],
      fixe: sous(245, 32, 2.2, "une première fois") + sous(755, 32, 2.4, "une deuxième fois") +
            anneau(500, y2, 46, 5.1) + sous(500, y2 + 84, 5.5, "il reste un 2") +
            mot(235, y2 + 86, 5.3, 32, "30 décembre", "or") + sous(235, y2 + 115, 5.4, "ma date de naissance") +
            mot(765, y2 + 86, 9.7, 32, "2 juin", "or") + sous(765, y2 + 115, 9.8, "la date de naissance de Lola") +
            mot(500, 452, 10.3, 36, "« À deux sur le trône de fer »", "or") };
  })(),

  // 1997 et 2003, de part et d'autre de l'an 2000 : moins 3 d'un côté, plus 3 de l'autre. Les deux 3, collés, font 33.
  millenaire: (() => {
    const yAn = 118, yL = 168, yE = 264, y33 = 368, X = [230, 500, 770];
    const arc = (x, t) => `<path d="M500,${yL + 16} Q${(500 + x) / 2},${yL + 80} ${x},${yL + 16}" fill="none" stroke="${OR}" stroke-opacity=".75" stroke-width="2.5" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:${t};--duree:.6s"/>`;
    const point = (x, couleur, t) => `<g transform="translate(${x} ${yL})"><circle r="11" fill="${couleur}" stroke="#0c0f1d" stroke-width="3" data-a="zoom" style="--t:${t}"/></g>`;
    return { h: 470, taille: 66, fin: 7.4, ondes: [[5.6, 500, y33]],
      jetons: [
        jeton("2000", X[1], yAn, [apparait(.3)], { or: 1 }), jeton("1997", X[0], yAn, [apparait(1.1)]), jeton("2003", X[2], yAn, [apparait(1.7)]),
        jeton("−", 338, yE, [apparait(2.7), [4.6, 5.2, { o: .3 }]]), jeton("3", 382, yE, [apparait(2.8), [4.7, 5.6, { x: 472, y: y33, e: 1.7, or: 1 }, 30]]),
        jeton("+", 618, yE, [apparait(3.5), [4.6, 5.2, { o: .3 }]]), jeton("3", 662, yE, [apparait(3.6), [4.7, 5.6, { x: 528, y: y33, e: 1.7, or: 1 }, 30]]),
      ],
      fixe: `<path d="M150,${yL} H850" stroke="${ENCRE}" stroke-opacity=".45" stroke-width="2.5" fill="none" pathLength="1" data-a="trace" style="--t:.5;--duree:.9s"/>` +
        point(X[1], OR, .4) + point(X[0], ENCRE, 1.2) + point(X[2], ENCRE, 1.8) +
        sous(X[1], 50, .5, "le nouveau millénaire") + sous(X[0], 50, 1.3, "ma naissance") + sous(X[2], 50, 1.9, "la naissance de Lola") +
        arc(X[0], 2.4) + arc(X[2], 3.2) + sous(500, 450, 6, "les deux 3, collés", "middle", 24) };
  })(),

  // Le miroir. À gauche, 30 20 10 20 donne 30/12 et il reste un 2. À droite, 5 20 10 20 : sans zéro, 5, 2, 1, 2.
  // 5 + 1 = 6, il reste deux 2 : l'un fait 02/06, l'autre reste. Deux dates de part et d'autre, deux 2 au milieu.
  miroir: (() => {
    const y1 = 88, y2 = 262, G = { e: 1.4, or: 1 };
    return { h: 460, taille: 60, fin: 11.2, ondes: [[4.3, 235, y2], [8.6, 765, y2], [9, 430, y2], [9.1, 570, y2]],
      jetons: [
        // À gauche.
        jeton("3", 93, y1, [apparait(.4), [3.2, 4.1, { x: 144, y: y2, ...G }, 30]]), jeton("0", 127, y1, [apparait(.4), [3.2, 4.1, { x: 191, y: y2, ...G }, 30]]),
        jeton("2", 183, y1, [apparait(.5), [3.3, 4.2, { x: 430, y: y2, e: 1.4 }, 40]]), jeton("0", 217, y1, [apparait(.5), reserve(2.5, y1)]),
        jeton("1", 273, y1, [apparait(.6), [1.9, 2.4, { x: 320 }], [3.2, 4.1, { x: 279, y: y2, ...G }, -25]]), jeton("0", 307, y1, [apparait(.6), reserve(1.3, y1)]),
        jeton("2", 363, y1, [apparait(.7), [1.9, 2.4, { x: 354 }], [3.2, 4.1, { x: 326, y: y2, ...G }, -25]]), jeton("0", 397, y1, [apparait(.7), reserve(1.4, y1)]),
        jeton("/", 235, y2, [[4, 4.4, { o: 1, e: 1.4 }]], { or: 1 }),
        // À droite.
        jeton("5", 630, y1, [apparait(.9), [5.5, 6.3, { x: 783, o: 0, e: .5 }, 45]]),
        jeton("2", 693, y1, [apparait(1), [7, 8, { x: 721, y: y2, ...G }, 30]]), jeton("0", 727, y1, [apparait(1), reserve(4.8, y1), [7.8, 8.4, { x: 674, y: y2, o: 1, ...G }, 30]]),
        jeton("1", 783, y1, [apparait(1.1), [5.8, 6.3, { o: 0, e: .5 }]]), jeton("0", 817, y1, [apparait(1.1), reserve(4.9, y1), [7.9, 8.5, { x: 809, y: y2, o: 1, ...G }, 30]]),
        jeton("2", 873, y1, [apparait(1.2), [7.2, 8.2, { x: 570, y: y2, e: 1.4 }, 70]]), jeton("0", 907, y1, [apparait(1.2), reserve(5, y1)]),
        jeton("6", 783, y1, [apparait(6.1, .5), [7, 8, { x: 856, y: y2, ...G }, 30]]),
        jeton("5 + 1 = 6", 783, y1 + 50, [apparait(6, .4), [6.9, 7.3, { o: 0 }]], { taille: 22, gris: 1 }),
        // Les zéros mis de côté reviennent : celui du premier 20 passe devant son 2, celui du 10 se place devant le 6.
        jeton("/", 765, y2, [[8.3, 8.7, { o: 1, e: 1.4 }]], { or: 1 }),
        ...filigrane([["30", 110], ["20", 200], ["10", 290], ["20", 380]], y1, 3.6), ...filigrane([["5", 630], ["20", 710], ["10", 800], ["20", 890]], y1, 7.6),
      ],
      fixe: sous(245, 30, .2, "30 vins divins") + sous(768, 30, .7, "5 vins divins") +
            `<path d="M500,${y2 - 85} V${y2 + 85}" stroke="${OR}" stroke-opacity=".55" stroke-width="2" fill="none" pathLength="1" data-a="trace" style="--t:8.6;--duree:.6s"/>` +
            anneau(430, y2, 44, 9) + anneau(570, y2, 44, 9.1) +
            mot(235, 345, 9.3, 32, "30 décembre", "or") + sous(235, 374, 9.4, "ma date de naissance") +
            mot(765, 345, 9.5, 32, "2 juin", "or") + sous(765, 374, 9.6, "la date de naissance de Lola") +
            mot(500, 440, 10.1, 54, "« À deux sur le trône de fer »", "or") };
  })(),
};
// Le dessin d'un signe : ce qui ne bouge pas, les ondes, puis les jetons à leur place de départ.
function dessineSigne(S) {
  return `<svg viewBox="0 0 1000 ${S.h}">` + S.fixe +
    S.ondes.map(([, x, y]) => `<circle class="s-onde" cx="${x}" cy="${y}" r="0" fill="none" stroke="${OR}" stroke-width="2.5" opacity="0"/>`).join("") +
    S.jetons.map(j => { const taille = j.taille || S.taille;
      return `<g class="jeton" opacity="0">` + (j.forme || `<text text-anchor="${j.ancre || "middle"}" y="${(taille * .35).toFixed(1)}" font-size="${taille}" class="t-mc">${j.txt}</text>`) + `</g>`; }).join("") + `</svg>`;
}
// La mise en scène d'un signe : à chaque instant, chaque jeton est placé d'après ses pas.
function joueSigne(el, S) {
  const G = [...el.querySelectorAll(".jeton")], O = [...el.querySelectorAll(".s-onde")];
  return t => {
    const fixe = t > 1e5;
    S.jetons.forEach((j, i) => {
      let s = { x: j.x, y: j.y, e: j.e, o: j.o, or: j.or }, leve = 0, gonfle = 1;
      for (const [t0, t1, vers, arc = 0] of j.pas) {
        if (fixe || t >= t1) { s = { ...s, ...vers }; continue; }
        if (t > t0) {
          const k = adoucir((t - t0) / (t1 - t0)), but = { ...s, ...vers };
          for (const c in but) s[c] += (but[c] - s[c]) * k;
          leve = -arc * Math.sin(Math.PI * k); gonfle = 1 + (arc ? .16 : 0) * Math.sin(Math.PI * k);
        }
        break;
      }
      G[i].setAttribute("transform", `translate(${s.x.toFixed(1)} ${(s.y + leve).toFixed(1)}) scale(${(s.e * gonfle).toFixed(3)})`);
      G[i].setAttribute("opacity", s.o.toFixed(3));
      G[i].style.fill = j.gris ? GRIS : melange(IVOIRE, DORE, s.or);
    });
    S.ondes.forEach(([t0], i) => {
      const k = fixe ? 2 : (t - t0) / 1.1, visible = k > 0 && k < 1;
      O[i].setAttribute("r", visible ? (20 + 110 * sortie(k)).toFixed(1) : 0);
      O[i].setAttribute("opacity", visible ? (.8 * (1 - k)).toFixed(3) : 0);
    });
    return !fixe && t < S.fin;
  };
}

const VISUELS = {
  // Deux années, les mêmes dates. La ligne de 2026 part de celle de 2025 et vient se poser dessous :
  // les deux jours tombent l'un sous l'autre, et deux traits dorés les relient.
  dates() {
    const X = [430, 770], yA = 170, yB = 320;
    const ligne = (y, couleur, t) => `<path d="M235,${y} H930" stroke="${couleur}" stroke-opacity=".5" stroke-width="2.5" fill="none" pathLength="1" data-a="trace" style="--t:${t};--duree:1s"/>`;
    const point = (x, y, couleur, t) => `<g transform="translate(${x} ${y})"><circle r="12" fill="${couleur}" stroke="#0c0f1d" stroke-width="3" data-a="zoom" style="--t:${t}"/></g>`;
    return `<svg viewBox="0 0 1000 470">` +
      mot(X[0], 62, .3, 50, "26 novembre", "or") + mot(X[1], 62, .5, 50, "27 novembre", "or") +
      X.map((x, i) => `<path d="M${x},84 V${yB}" stroke="${OR}" stroke-opacity=".8" stroke-width="2.5" fill="none" pathLength="1" data-a="trace" style="--t:${5.4 + i * .25};--duree:.8s"/>`).join("") +
      mot(150, yA + 15, .9, 46, "2025", "rose") + ligne(yA, ROSE, 1) + point(X[0], yA, ROSE, 1.5) + point(X[1], yA, ROSE, 2.1) +
      mot(X[0], yA + 54, 1.6, 30, "Entrée à l'hôpital", "halo") + mot(X[1], yA + 54, 2.2, 30, "Sortie de l'hôpital", "halo") +
      `<g data-a="tombe" style="--t:3.2;--h:-150px">` +
      mot(150, yB + 15, 3.2, 46, "2026", "bleu") + ligne(yB, BLEU, 3.4) + point(X[0], yB, BLEU, 3.9) + point(X[1], yB, BLEU, 4.5) +
      mot(X[0], yB + 54, 4, 30, "Retour de Lola") + sous(X[0], yB + 84, 4.1, "sur les réseaux") +
      mot(X[1], yB + 54, 4.6, 30, "Je repense à elle") + sous(X[1], yB + 84, 4.7, "par hasard") + `</g></svg>`;
  },
  heure: () => dessineSigne(SIGNES.heure), trente: () => dessineSigne(SIGNES.trente),
  zeros: () => dessineSigne(SIGNES.zeros), millenaire: () => dessineSigne(SIGNES.millenaire), miroir: () => dessineSigne(SIGNES.miroir),
  // Le biais de l'anti-contrôle, et ses deux exemples dessous, dans les mêmes colonnes.
  // En haut, le biais : un besoin de contrôle, une découverte, et l'on fait l'inverse.
  // Dessous, chaque exemple suit la même logique : l'information (1) déclenche le mécanisme (2). À la prise de conscience,
  // un troisième point apparaît, relié au deuxième. Le trajet 1 → 2 → 3 se répète, de plus en plus vite : il devient instinctif.
  // D'abord la porte-au-nez, puis le syndrome du sauveur. Les temps de chaque exemple sont dans EXEMPLES.
  anticontrole() {
    const X = [190, 500, 810], y = 38, R = 33, k = R / 60;
    const anneau = (x, t, or, dedans) => `<g transform="translate(${x} ${y})"><g data-a="zoom" style="--t:${t}"><g transform="scale(${k.toFixed(3)})"><circle r="60" fill="#141936" stroke="${or ? OR : ENCRE}" stroke-opacity="${or ? 1 : .6}" stroke-width="4"/>` +
      `<g fill="none" stroke="${or ? OR : ENCRE}" stroke-width="5.4" stroke-linecap="round" stroke-linejoin="round">${dedans}</g></g></g></g>`;
    const fleche = (x1, x2, t) => `<path d="M${x1},${y} H${x2}" stroke="${ENCRE}" stroke-opacity=".5" stroke-width="2.2" fill="none" pathLength="1" data-a="trace" style="--t:${t};--duree:.6s"/>` +
      `<path d="M${x2 - 11},${y - 9} L${x2},${y} L${x2 - 11},${y + 9}" stroke="${ENCRE}" stroke-opacity=".7" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round" pathLength="1" data-a="trace" style="--t:${t + .5};--duree:.25s"/>`;
    let s = `<svg viewBox="0 0 1000 470">` + fleche(X[0] + R + 22, X[1] - R - 22, .9) + fleche(X[1] + R + 22, X[2] - R - 22, 2.6);
    // Des curseurs que l'on règle, une loupe, un demi-tour.
    s += anneau(X[0], .35, false, `<path d="M-28,-20 H28 M-28,0 H28 M-28,20 H28"/><circle cx="-10" cy="-20" r="6.5" fill="#141936"/><circle cx="14" cy="0" r="6.5" fill="#141936"/><circle cx="-2" cy="20" r="6.5" fill="#141936"/>`) +
         anneau(X[1], 1.4, false, `<circle cx="-6" cy="-6" r="21"/><path d="M10,10 L28,28"/>`) +
         anneau(X[2], 3.1, true, `<path d="M-24,20 H8 a19,19 0 0 0 0,-38 H-22"/><path d="M-10,-31 L-24,-18 L-10,-5"/>`);
    s += mot(X[0], 108, .5, 30, "Besoin de contrôle") + sous(X[0], 134, .65, "le point de départ", "middle", 19) +
         mot(X[1], 108, 1.55, 30, "Découverte") + sous(X[1], 134, 1.7, "d'une partie", "middle", 19) + sous(X[1], 155, 1.75, "de son fonctionnement", "middle", 19) +
         mot(X[2], 108, 3.25, 30, "L'inverse", "or") + sous(X[2], 134, 3.4, "automatiquement,", "middle", 19) + sous(X[2], 155, 3.45, "pour reprendre le contrôle", "middle", 19);
    // Les exemples : un trait fin les sépare du biais, puis les trois temps, communs aux deux.
    const [e1, e2] = EXEMPLES;
    s += `<path d="M60,180 H940" stroke="${ENCRE}" stroke-opacity=".22" stroke-width="1.5" fill="none" pathLength="1" data-a="trace" style="--t:${e1.depart - .3};--duree:.8s"/>` +
         mot(X[0], 212, e1.depart + .15, 25, "L'information") + mot(X[1], 212, e1.depart + 1.05, 25, "Le mécanisme") + mot(X[2], 212, e1.trois + .1, 25, "Prise de conscience", "or");
    const rangee = ({ chaine, depart, trois, textes }) => {
      const ch = CHAINES[chaine], { C } = ch, r = 20, T = [depart, depart + .9, trois];
      const rond = k => pointChaine(ch, k, T[k], r + 13, C[k],
        `<circle class="forme" r="${r}" fill="#141936" stroke="${C[k]}" stroke-width="2.6"/><text y="9" text-anchor="middle" font-size="26" class="t-mc" style="fill:${C[k]}">${k + 1}</text>`);
      return `<g class="${chaine}">` + lienChaine(ch, 0, depart + .5, r + 9) + lienChaine(ch, 1, trois - .35, r + 9, OR, .75) +
        rond(0) + rond(1) + rond(2) + `<g class="points"></g>` +
        textes.map((lignes, k) => lignes.map((l, n) => sous(X[k], ch.y + 44 + n * 21, (T[k] + .15 + n * .05).toFixed(2), l, "middle", 20)).join("")).join("") + `</g>`;
    };
    s += rangee(e1) + rangee(e2);
    const fin = e2.acquis - .2;
    s += mot(528, 458, fin, 32, "Connexion instinctive", "or", "end") + sous(548, 457, fin + .15, "à force de répéter le schéma", "start", 20);
    return s + `</svg>`;
  },
  // Ma pensée : le même schéma, répété sur cinq ou six points. Chaque point après l'info est une de mes grilles de lecture.
  // Le trajet se répète de plus en plus vite, jusqu'à ce que tous les points s'allument en même temps.
  flux() {
    const ch = CHAINES.pensee, { X, y, C } = ch, D = 39; // demi-côté d'une grille
    let s = `<svg viewBox="0 0 1000 424">`;
    for (let k = 0; k < 5; k++) s += lienChaine(ch, k, (.5 + k * .5).toFixed(2), k ? D + 8 : 34, ENCRE, .4);
    // Le premier point : l'information.
    s += pointChaine(ch, 0, .3, 44, C[0], `<circle class="forme" r="26" fill="#141936" stroke="${C[0]}" stroke-width="3"/><circle r="9" fill="${C[0]}"/>`);
    // Les suivants : mes grilles de lecture.
    for (let k = 1; k < 6; k++) {
      let trame = "";
      for (let n = 1; n < 3; n++) trame += `<path d="M${-D + n * 26},${-D} V${D} M${-D},${-D + n * 26} H${D}"/>`;
      s += pointChaine(ch, k, (.3 + k * .5).toFixed(2), D + 24, C[k],
        `<rect class="forme" x="${-D}" y="${-D}" width="${2 * D}" height="${2 * D}" rx="4" fill="#0c0f1d" stroke="${C[k]}" stroke-width="2.6"/><g stroke="${C[k]}" stroke-width="1.7" stroke-opacity=".8" fill="none">${trame}</g>`);
    }
    for (let k = 0; k < 6; k++) s += sous(X[k], y - D - 20, (.35 + k * .5).toFixed(2), k + 1, "middle", 26);
    const fleche = (x1, x2, t) => `<path d="M${x1},330 H${x2}" stroke="${ENCRE}" stroke-opacity=".55" stroke-width="2.5" fill="none" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:${t};--duree:.4s"/>` +
      `<path d="M${x2 - 12},320 L${x2},330 L${x2 - 12},340" stroke="${ENCRE}" stroke-opacity=".7" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round" pathLength="1" data-a="trace" style="--t:${t + .3};--duree:.2s"/>`;
    s += `<g class="points"></g>` +
      sous(X[0], y + D + 46, .5, "l'info", "middle", 24) +
      `<path d="M${X[1] - D},${y + D + 14} v9 H${X[5] + D} v-9" fill="none" stroke="${ENCRE}" stroke-opacity=".4" stroke-width="1.5" pathLength="1" data-a="trace" style="--t:2.9;--duree:.6s"/>` +
      sous((X[1] + X[5]) / 2, y + D + 52, 3.05, "mes grilles de lecture", "middle", 24) +
      // Les trois temps.
      mot(160, 345, 4.85, 44, "Plus vite") + sous(160, 379, 5, "à force de répéter") + sous(160, 406, 5.05, "le même schéma") +
      fleche(272, 352, 5.7) +
      mot(500, 345, 6.2, 44, "Automatique") + sous(500, 379, 6.35, "connexion instinctive") +
      fleche(646, 700, 6.7) +
      mot(826, 345, 7.05, 44, "Quantique", "or") + sous(826, 379, 7.2, "tous les points en même temps") + sous(826, 406, 7.25, "chaque info, en instantané");
    return s + `</svg>`;
  },
  // Une autre image de la superposition. L'être humain est un univers, lu sur une échelle :
  // l'univers entier (l'inconscient), une galaxie (le subconscient), une étoile (le macroscopique), puis le quantique.
  // Les deux façons de penser sont posées sur cette même échelle. La pensée macroscopique, la pensée normale,
  // va de l'inconscient au conscient, et le conscient est dans le macroscopique. Dans la pensée quantique, le conscient est dans le quantique.
  univers() {
    const alea = graine(23), f = v => v.toFixed(1), { X, y, R, yA, yB, C } = ECHELLE, T = [.4, 1.2, 2, 2.8];
    const points = (liste, taille, couleur, opacite, extra = "") => `<path d="${liste.join("")}" fill="none" stroke="${couleur}" stroke-width="${taille}" stroke-linecap="round" stroke-opacity="${opacite}"${extra}/>`;
    const disque = (n, r) => Array.from({ length: n }, () => { const d = r * Math.sqrt(alea()), a = alea() * 6.283; return `M${f(d * Math.cos(a))},${f(d * Math.sin(a))}h.01`; });
    let s = `<svg viewBox="0 0 1000 424"><defs>` +
      `<radialGradient id="coeur-galaxie"><stop offset="0" stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="#ffe6bd" stop-opacity=".55"/><stop offset="1" stop-color="#ffe6bd" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="coeur-etoile"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#ffe2b0" stop-opacity=".8"/><stop offset="1" stop-color="#ffc870" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="trait-macro" gradientUnits="userSpaceOnUse" x1="${X[0]}" y1="0" x2="${X[2]}" y2="0"><stop offset="0" stop-color="${ENCRE}" stop-opacity=".14"/><stop offset="1" stop-color="${ENCRE}" stop-opacity=".95"/></linearGradient>` +
      `<linearGradient id="trait-quant" gradientUnits="userSpaceOnUse" x1="${X[0]}" y1="0" x2="${X[3]}" y2="0"><stop offset="0" stop-color="${OR}" stop-opacity=".14"/><stop offset="1" stop-color="${OR}"/></linearGradient>` +
      `<clipPath id="rond-echelle"><circle r="${R - 2}"/></clipPath></defs>`;
    // Un fond d'étoiles discret.
    s += points(Array.from({ length: 70 }, () => `M${f(-60 + alea() * 1120)},${f(-40 + alea() * 500)}h.01`), 1.6, ENCRE, .32, ` data-a="fondu" style="--t:.2"`) +
         points(Array.from({ length: 16 }, () => `M${f(-60 + alea() * 1120)},${f(-40 + alea() * 500)}h.01`), 2.8, "#fff", .5, ` data-a="fondu" style="--t:.5"`);
    // Les quatre repères de l'échelle : un médaillon par niveau, et un zoom qui mène de l'un au suivant.
    const medaillon = (k, or, dedans) => `<g transform="translate(${X[k]} ${y})"><g data-a="zoom" style="transform-box:view-box;transform-origin:0 0;--t:${T[k]}">` +
      `<circle r="${R}" fill="#0b0f22" stroke="${or ? OR : ENCRE}" stroke-opacity="${or ? 1 : .55}" stroke-width="${or ? 2.8 : 2}"/><g clip-path="url(#rond-echelle)">${dedans}</g></g></g>`;
    const zoomVers = k => {
      const sx = X[k] + 25, sy = y - 9, tx = X[k + 1] - R * .34, dy = R * .94, t = (T[k + 1] - .35).toFixed(2);
      const trait = yy => `<path d="M${sx},${sy} L${f(tx)},${f(yy)}" fill="none" stroke="${ENCRE}" stroke-opacity=".38" stroke-width="1.3" pathLength="1" data-a="trace" style="--t:${t};--duree:.5s"/>`;
      return `<path d="M${sx},${sy} L${f(tx)},${f(y - dy)} L${f(tx)},${f(y + dy)} Z" fill="${ENCRE}" fill-opacity=".06" data-a="fondu" style="--t:${t}"/>` + trait(y - dy) + trait(y + dy) +
        `<g transform="translate(${sx} ${sy})"><g data-a="zoom" style="--t:${t}"><circle r="5.5" fill="none" stroke="${OR}" stroke-width="1.8"/></g></g>`;
    };
    // 1. L'univers entier : des étoiles partout.
    const univers = points(disque(60, R), 1.7, ENCRE, .6) + points(disque(16, R), 2.8, "#fff", .9);
    // 2. Une galaxie, vue en biais, qui tourne très lentement.
    const bras = [[], []];
    for (let b = 0; b < 2; b++) for (let i = 0; i < 70; i++) {
      const u = i / 70, r = 6 + 40 * Math.pow(u, .85) + (alea() - .5) * 7 * (.4 + u), a = b * Math.PI + r / 12.5 + (alea() - .5) * .4;
      bras[i % 4 === 0 ? 1 : 0].push(`M${f(r * Math.cos(a))},${f(r * Math.sin(a))}h.01`);
    }
    const galaxie = `<g transform="rotate(-18) scale(1 .58)"><g class="tourne" style="--v:160s"><circle r="22" fill="url(#coeur-galaxie)"/>` + points(bras[0], 1.9, "#cfe0ff", .75) + points(bras[1], 3, "#fff", .95) + `</g></g>`;
    // 3. Une étoile et son système : deux orbites, deux planètes.
    const orbite = (r, v, r0, couleur) => `<circle r="${r}" fill="none" stroke="${ENCRE}" stroke-opacity=".45" stroke-width="1.2" vector-effect="non-scaling-stroke"/>` +
      `<g class="tourne" style="--v:${v}s;--r0:${r0}deg"><ellipse cx="${r}" rx="3.6" ry="6" fill="${couleur}"/></g>`;
    const etoile = `<circle r="30" fill="url(#coeur-etoile)"/><circle r="6" fill="#fff"/><g transform="rotate(-14) scale(1 .5)">${orbite(26, 16, 40, "#cfe0ff")}${orbite(43, 30, 200, "#ffd9a0")}</g>`;
    // 4. Le quantique : plusieurs grilles de lecture superposées, qui tournent chacune à son rythme.
    let grilles = "";
    C.forEach((c, k) => { grilles += grille(0, 0, 68, 3, c, T[3] + .15, [`class="tourne" style="--r0:${k * 18}deg;--v:${46 + k * 16}s"`], 1.6); });
    grilles += `<circle r="3.6" fill="#fff"/>`;
    s += medaillon(0, false, univers) + zoomVers(0) + medaillon(1, false, galaxie) + zoomVers(1) + medaillon(2, false, etoile) + zoomVers(2) + medaillon(3, true, grilles);
    [["L'inconscient", "l'univers entier", ""], ["Le subconscient", "une galaxie", ""], ["Macroscopique", "une étoile, un système", ""], ["Quantique", "la superposition", "or"]]
      .forEach(([nom, detail, classe], k) => { s += mot(X[k], 153, T[k] + .1, 27, nom, classe) + sous(X[k], 177, T[k] + .25, detail, "middle", 19); });
    // Une façon de penser : un trait qui part de l'inconscient et s'arrête là où se trouve le conscient.
    // arbre : pour la pensée quantique, le trait se sépare après le dernier repère en cinq branches, une par grille de lecture.
    // Elles arrivent toutes en même temps sur « Le conscient », écrit de bas en haut et dressé pour les recevoir : c'est la superposition.
    const piste = (yy, k, t, duree, titre, classe, degrade, couleur, plein, legende, arbre) => {
      const x0 = X[0], x1 = X[k], xTronc = arbre ? X[k - 1] : x1, fin = t + .2 + duree;
      const dTronc = duree * (xTronc - x0) / (x1 - x0), tBranches = (t + .2 + dTronc).toFixed(2), xBord = x1 - 22;
      let p = mot(x0 - R, yy - 30, t, 28, titre, classe, "start") +
        `<path d="M${x1},${y + 124} V${arbre ? yy - 96 : yy - 27}" fill="none" stroke="${couleur}" stroke-opacity=".4" stroke-width="1.5" stroke-dasharray="3 6" data-a="fondu" style="--t:${(fin - .3).toFixed(2)}"/>` +
        `<path d="M${x0},${yy} H${xTronc}" fill="none" stroke="url(#${degrade})" stroke-width="5" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:${(t + .2).toFixed(2)};--duree:${dTronc.toFixed(2)}s"/>`;
      if (arbre) C.forEach((c, i) => {
        const ya = yy + (i - 2) * ECHELLE.ecart, m = (xTronc + xBord) / 2;
        p += `<path class="branche" d="M${xTronc},${yy} C${m},${yy} ${m},${ya} ${xBord},${ya}" fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round" pathLength="1" data-a="trace" style="--t:${tBranches};--duree:${(duree - dTronc + .25).toFixed(2)}s"/>`;
      });
      for (let j = 0; j < k; j++) {
        const tj = (t + .2 + duree * (X[j] - x0) / (x1 - x0)).toFixed(2);
        p += `<g transform="translate(${X[j]} ${yy})"><g data-a="zoom" style="--t:${tj}"><circle r="${j ? 6 : 7}" fill="#0b0f22" stroke="${couleur}" stroke-opacity="${(.35 + .2 * j).toFixed(2)}" stroke-width="2.2"/></g></g>`;
      }
      // Le curseur : « Le conscient », posé sur le repère où il se trouve.
      p += `<g class="${plein ? "eclat" : ""}" style="--t:${(fin + .9).toFixed(2)}"><g transform="translate(${x1} ${yy})"><g data-a="zoom" style="transform-box:view-box;transform-origin:0 0;--t:${fin.toFixed(2)}"><g${arbre ? ` transform="rotate(-90)"` : ""}>` +
        `<rect x="-90" y="-22" width="180" height="44" rx="22" fill="${plein ? OR : "#141936"}" stroke="${plein ? OR : ENCRE}" stroke-width="2.4"/>` +
        `<text y="9" text-anchor="middle" font-size="26" class="t-mc" style="fill:${plein ? "#141936" : ENCRE}">Le conscient</text></g></g></g></g>`;
      // Chaque branche se termine par un point de sa couleur, posé sur le bord du conscient.
      if (arbre) C.forEach((c, i) => {
        p += `<g transform="translate(${xBord} ${yy + (i - 2) * ECHELLE.ecart})"><g data-a="zoom" style="--t:${(fin + .15).toFixed(2)}"><circle r="5" fill="${c}" stroke="#141936" stroke-width="1.6"/></g></g>`;
      });
      return p + (arbre ? sous((x0 + xTronc) / 2, yy + 42, fin + .2, legende, "middle", 19) : sous(x1, yy + 44, fin + .2, legende, "middle", 19));
    };
    s += piste(yA, 2, 3.7, 1.1, `Pensée macroscopique<tspan class="t-sous" dx="14" font-size="19" style="font-family:var(--sans)">la pensée normale</tspan>`, "", "trait-macro", ENCRE, false, "une seule chose à la fois") +
         piste(yB, 3, 6, 1.4, "Pensée quantique", "or", "trait-quant", OR, true, "plusieurs grilles de lecture à la fois", true);
    // Ce qui circule : une seule impulsion pour la pensée macroscopique. Pour la pensée quantique, elle se sépare en cinq, une par branche.
    s += `<circle class="impulsion a" r="6" fill="#fff"/>` + C.map(c => `<circle class="impulsion b" r="4.6" fill="${c}"/>`).join("");
    return s + `</svg>`;
  },
  // Mes équassons : équation + chanson. Une feuille, c'est un texte ou des paroles, et la pile monte en trois temps.
  // 1. Je commençais par créer des paroles, en les superposant sur des textes religieux et sur des musiques d'autres artistes.
  // 2. L'équation : je reprenais ces paroles sur la même instrumentale et je réécrivais par-dessus.
  // 3. Je superposais les superpositions.
  // La ligne ondulée sous la pile, c'est l'instrumentale : elle ne change pas.
  equassons() {
    const alea = graine(17), f = v => v.toFixed(1);
    const cx = 240, yBase = 296, PAS = 24, A = 118, B = 72, PENTE = .45, PLAT = .55, bord = B * PLAT;
    const pt = (x, y) => `${f(x - PENTE * y)},${f(PLAT * y)}`;
    // Une feuille vue en biais. ecrit : le moment où ses lignes commencent à s'écrire, une à une.
    const feuille = (k, couleur, t, ecrit) => {
      let lignes = "";
      for (let i = 0; i < 4; i++) {
        const y = -42 + i * 28, fin = -15 + alea() * 105;
        lignes += `<path d="M${pt(-92, y)} L${pt(fin, y)}"` + (ecrit ? ` pathLength="1" data-a="trace" style="--t:${(ecrit + i * .18).toFixed(2)};--duree:.4s"` : "") + `/>`;
      }
      return `<g transform="translate(${cx} ${yBase - k * PAS})"><g data-a="tombe" style="--t:${t};--h:-120px">` +
        `<path d="M${pt(-A, -B)} L${pt(A, -B)} L${pt(A, B)} L${pt(-A, B)} Z" fill="#10142b" fill-opacity=".94" stroke="${couleur}" stroke-width="3" stroke-linejoin="round"/>` +
        `<g fill="none" stroke="${couleur}" stroke-width="4.5" stroke-linecap="round" stroke-opacity=".85">${lignes}</g></g></g>`;
    };
    // À gauche de la pile, le numéro du temps auquel appartiennent les feuilles k1 à k2.
    const repere = (k1, k2, haut, n, couleur, t) => {
      const y1 = yBase - k1 * PAS + bord, y2 = yBase - k2 * PAS + (haut ? -bord : bord - PAS), x = cx - A - PENTE * B - 16;
      return `<path d="M${f(x)},${f(y1 - 3)} h-9 V${f(y2 + 3)} h9" fill="none" stroke="${couleur}" stroke-opacity=".8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" pathLength="1" data-a="trace" style="--t:${t};--duree:.5s"/>` +
        `<text x="${f(x - 27)}" y="${f((y1 + y2) / 2 + 9)}" text-anchor="middle" font-size="26" class="t-mc" data-a="fondu" style="--t:${t};fill:${couleur}">${n}</text>`;
    };
    // À droite, le même numéro dans un rond, devant le mot-clé.
    const xRond = 500, xMot = 536;
    const rond = (y, n, couleur, t) => `<g transform="translate(${xRond} ${y - 14})"><g data-a="zoom" style="--t:${t}"><circle r="21" fill="#141936" stroke="${couleur}" stroke-width="2.5"/>` +
      `<text y="9.5" text-anchor="middle" font-size="27" class="t-mc" style="fill:${couleur}">${n}</text></g></g>`;
    const teinte = (couleur, txt) => `<tspan style="fill:${couleur}">${txt}</tspan>`;
    let s = `<svg viewBox="0 0 1000 420">`;
    // L'instrumentale.
    let onde = "";
    for (let x = -150; x <= 150; x += 5) onde += `${x === -150 ? "M" : "L"}${cx + x},${f(yBase + 70 + 10 * Math.sin(x / 150 * Math.PI * 5) * (.55 + .45 * Math.sin(x / 150 * Math.PI * 1.5 + 1)))}`;
    s += `<path d="${onde}" fill="none" stroke="${ENCRE}" stroke-opacity=".75" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" pathLength="1" data-a="trace" style="--t:.2;--duree:.9s"/>` +
      sous(cx, yBase + 106, .4, "l'instrumentale", "middle", 20);
    // La pile, qui se met à luire une fois complète.
    s += `<g class="eclat" style="--t:5.4">` +
      feuille(0, BLEU, 1) + feuille(1, VIOLET, 1.25) + feuille(2, OR, 1.5) +
      feuille(3, ROSE, 2.7, 3.1) +
      feuille(4, VERT, 4.2) + feuille(5, BLEU, 4.35) + feuille(6, VIOLET, 4.5) + feuille(7, OR, 4.65) + `</g>` +
      repere(0, 2, false, 1, ENCRE, 1.8) + repere(3, 3, false, 2, ROSE, 3.1) + repere(4, 7, true, 3, OR, 5);
    // Les trois temps.
    s += rond(56, 1, ENCRE, .4) + mot(xMot, 56, .5, 42, "Superposer", "", "start") +
      sous(xMot, 90, .65, "je commençais par " + teinte(OR, "créer des paroles"), "start", 23) +
      sous(xMot, 118, .75, "en les superposant sur des " + teinte(BLEU, "textes religieux"), "start", 23) +
      sous(xMot, 146, .85, "et sur des " + teinte(VIOLET, "musiques d'autres artistes"), "start", 23) +
      rond(210, 2, ROSE, 2.1) + mot(xMot, 210, 2.2, 42, "L'équation", "", "start") +
      sous(xMot, 244, 2.35, "je reprenais ces paroles", "start", 23) +
      sous(xMot, 272, 2.45, "sur la même instrumentale", "start", 23) +
      sous(xMot, 300, 2.55, "et je " + teinte(ROSE, "réécrivais par-dessus"), "start", 23) +
      rond(362, 3, OR, 3.9) + mot(xMot, 362, 4, 42, "Superposer", "or", "start") + mot(xMot, 406, 4.1, 42, "les superpositions", "or", "start");
    return s + `</svg>`;
  },
  // Comprendre son trouble. Tant qu'on n'en a pas conscience, on a tout le négatif et tout le positif.
  // Plus on comprend son fonctionnement, plus la barre rouge se réduit, jusqu'au milieu, et plus la barre verte s'étend.
  // La scène du même nom déplace les curseurs, les barres et les bords de la fenêtre.
  fenetre() {
    const F = FENETRE, { c, g, d, plus, haut, bas, xNeg, xPos, yMots, curseur: [k0, k1], yCurseur: yk, yLigne: yl } = F, h = bas - haut;
    const entete = (x, txt, couleur, t) => `<text x="${x}" y="${haut + 36}" text-anchor="middle" font-size="18" letter-spacing="4" ` +
      (t ? `data-a="fondu" style="--t:${t};fill:${couleur}"` : `style="fill:${couleur}" fill-opacity=".3"`) + `>${txt}</text>`;
    let s = `<svg viewBox="0 0 1000 476"><defs>` +
      `<clipPath id="fenetre-dedans"><rect class="f-decoupe" x="${c}" y="${haut}" width="0" height="${h}" rx="18"/></clipPath>` +
      `<linearGradient id="fenetre-trainee" x1="0" x2="1"><stop offset="0" stop-color="${ROSE}" stop-opacity="0"/><stop offset="1" stop-color="${ROSE}" stop-opacity=".38"/></linearGradient></defs>`;
    // Première ligne : le curseur d'inconscient à conscient.
    s += `<g data-a="fondu" style="--t:.1">` +
      `<text class="t-mc f-inconscient" x="${k0 - 28}" y="${yk + 12}" text-anchor="end" font-size="36">Inconscient</text>` +
      `<text class="t-mc f-conscient" x="${k1 + 28}" y="${yk + 12}" font-size="36">Conscient</text>` +
      `<path d="M${k0},${yk} H${k1}" stroke="${ENCRE}" stroke-opacity=".25" stroke-width="7" stroke-linecap="round" fill="none"/>` +
      `<path class="f-rempli" d="M${k0},${yk} H${k0}" stroke="${OR}" stroke-width="7" stroke-linecap="round" fill="none"/>` +
      `<circle class="f-bouton" cx="${k0}" cy="${yk}" r="14" fill="${ENCRE}" stroke="#0c0f1d" stroke-width="3"/></g>` +
      sous(c, yk + 43, .2, "du fonctionnement de son trouble", "middle", 19);
    // Deuxième ligne : le rouge à gauche, le vert à droite, et les deux curseurs de la personne.
    s += `<g data-a="fondu" style="--t:.25">` +
      `<path d="M${g},${yl} H${c}" stroke="${ROSE}" stroke-opacity=".2" stroke-width="12" stroke-linecap="round" fill="none"/>` +
      `<path d="M${c},${yl} H${d + plus}" stroke="${VERT}" stroke-opacity=".2" stroke-width="12" stroke-linecap="round" fill="none"/>` +
      `<path class="f-rouge" d="M${c},${yl} H${c}" stroke="${ROSE}" stroke-width="12" stroke-linecap="round" fill="none"/>` +
      `<path class="f-vert" d="M${c},${yl} H${c}" stroke="${VERT}" stroke-width="12" stroke-linecap="round" fill="none"/>` +
      `<path d="M${c},${yl - 13} V${yl + 13}" stroke="${ENCRE}" stroke-width="2.5" stroke-linecap="round" fill="none"/>` +
      `<circle class="f-main-neg" cx="${c}" cy="${yl}" r="11.5" fill="${ROSE}" stroke="#0c0f1d" stroke-width="3"/>` +
      `<circle class="f-main-pos" cx="${c}" cy="${yl}" r="11.5" fill="${VERT}" stroke="#0c0f1d" stroke-width="3"/>` +
      `<text class="f-nom-neg" x="${c}" y="${yl - 20}" font-size="19" style="fill:${ROSE}">le plus négatif</text>` +
      `<text class="f-nom-pos" x="${c}" y="${yl - 20}" text-anchor="end" font-size="19" style="fill:${VERT}">le plus positif</text></g>`;
    // L'intérieur de la fenêtre : une moitié teintée de chaque côté du milieu.
    s += `<g clip-path="url(#fenetre-dedans)"><rect x="${g - 10}" y="${haut}" width="${c - g + 10}" height="${h}" fill="${ROSE}" fill-opacity=".1"/>` +
      `<rect class="f-teinte-pos" x="${c}" y="${haut}" width="${d + plus - c + 10}" height="${h}" fill="${VERT}" fill-opacity=".09"/></g>` +
      `<path d="M${c},${haut} V${bas}" stroke="${ENCRE}" stroke-opacity=".4" stroke-width="1.5" stroke-dasharray="3 7" fill="none" data-a="fondu" style="--t:.5"/>`;
    // Le négatif. Une fois sorti de la fenêtre, il n'en reste que des mots éteints et barrés.
    s += `<g class="f-fantomes" opacity="0">` + entete(xNeg, "LE NÉGATIF", ROSE) +
      F.neg.map((m, i) => `<text x="${xNeg}" y="${yMots[i]}" text-anchor="middle" font-size="32" class="t-mc" text-decoration="line-through" style="fill:${ROSE}" fill-opacity=".3">${m}</text>`).join("") + `</g>` +
      `<g clip-path="url(#fenetre-dedans)">` + entete(xNeg, "LE NÉGATIF", ROSE, .5) +
      F.neg.map((m, i) => `<text x="${xNeg}" y="${yMots[i]}" text-anchor="middle" font-size="32" class="t-mc" data-a="monte" style="--t:${(.55 + i * .1).toFixed(2)};fill:${ROSE}">${m}</text>`).join("") + `</g>`;
    // Le positif : il reste, puis il prend de la place.
    s += `<g class="f-pos">` + entete(xPos, "LE POSITIF", VERT, .55) +
      F.pos.map((m, i) => {
        // « Cohérence interne profonde », plus long que les autres mots, est un peu plus petit pour tenir dans la fenêtre.
        const porte = i === F.porte, taille = porte ? 27 : 32;
        const texte = `<text x="${xPos}" y="${yMots[i]}" text-anchor="middle" font-size="${taille}" class="t-mc${porte ? " f-porte-mot" : ""}" data-a="monte" style="--t:${(.6 + i * .1).toFixed(2)};fill:${VERT}">${m}</text>`;
        // « Cohérence interne profonde » devient un bouton à la fin : c'est par lui qu'on entre dans la diapo suivante.
        return !porte ? texte : `<g class="f-porte"><g class="eclat" style="--t:6.8"><rect class="f-pastille" x="${xPos - 180}" y="${yMots[i] - 32}" width="360" height="46" rx="23" fill="${OR}" opacity="0"/></g>${texte}</g>`;
      }).join("") + `</g>`;
    // La traînée du bord qui se referme, la limite d'avant, puis la fenêtre elle-même.
    s += `<rect class="f-trainee" x="${g - 64}" y="${haut}" width="64" height="${h}" fill="url(#fenetre-trainee)" opacity="0"/>` +
      `<path class="f-avant" d="M${d},${bas + 5} V${bas + 27}" stroke="${ENCRE}" stroke-opacity=".7" stroke-width="2.5" stroke-linecap="round" fill="none" opacity="0"/>` +
      `<g class="eclat vert" style="--t:5.8"><rect class="f-cadre" x="${c}" y="${haut}" width="0" height="${h}" rx="18" fill="none" stroke="${ENCRE}" stroke-width="3"/></g>` +
      `<g class="f-plus" opacity="0" fill="none" stroke="${VERT}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M${d + 9},${bas + 16} H${d + plus - 3}"/><path d="M${d + plus - 14},${bas + 7} L${d + plus - 3},${bas + 16} L${d + plus - 14},${bas + 25}"/></g>`;
    // Ce que la fenêtre contient, avant puis après.
    s += `<text class="t-sous f-avant-neg" x="${xNeg}" y="452" text-anchor="middle" font-size="22" opacity="0">tout le négatif</text>` +
      `<text class="t-sous f-avant-pos" x="${xPos}" y="452" text-anchor="middle" font-size="22" opacity="0">tout le positif</text>` +
      `<text class="t-mc f-apres-neg" x="${xNeg}" y="458" text-anchor="middle" font-size="32" style="fill:${ROSE}" opacity="0">Plus de négatif</text>` +
      `<text class="t-mc vert f-apres-pos" x="${c + (d + plus - c) / 2}" y="458" text-anchor="middle" font-size="32" opacity="0">Le positif, amplifié</text>`;
    return s + `</svg>`;
  },
  complot() {
    return `<svg viewBox="0 36 ${W} 392">${corpsCourbe("complot")}${axe()}` +
      mot(px(50), 226, 1.1, 36, "Non-complotistes") +
      mot(px(0), 380, 1.9, 34, "Croient tout", "bleu", "start") + sous(px(0), 410, 2.05, "sans vérifier", "start") +
      mot(px(100), 380, 2.3, 34, "Remettent en question", "bleu", "end") + sous(px(100), 410, 2.45, "et approfondissent", "end") + `</svg>`;
  },
  // La grille des troubles : à gauche les déconnectés de la réalité, au milieu ceux qui n'ont pas ces troubles,
  // à droite ceux qui remettent en cause leur délire, et par-dessus la couche des francs-maçons.
  troubles() {
    return `<svg viewBox="0 36 ${W} 392">${corpsCourbe("troubles")}${axe()}` +
      mot(px(50), 232, 1.1, 36, "Sans ces troubles") +
      mot(px(0), 380, 1.9, 34, "Déconnectés", "rose", "start") + sous(px(0), 410, 2.05, "de la réalité", "start") +
      mot(px(100), 380, 2.3, 34, "Remettent en cause", "rose", "end") + sous(px(100), 410, 2.45, "leur délire", "end") +
      mot(px(100), 222, 2.9, 34, "Francs-maçons", "or halo", "end") +
      `<path d="M${px(93)},231 V259" fill="none" stroke="${OR}" stroke-opacity=".75" stroke-width="2" stroke-linecap="round" data-a="fondu" style="--t:3.1"/></svg>`;
  },
  // Le même motif des deux côtés : des grilles superposées, tournées l'une sur l'autre. Le dessin sert une fois par côté.
  motif() {
    const C = [OR, BLEU, ROSE, VERT, VIOLET, ENCRE];
    return `<svg viewBox="-150 -150 300 300"><g class="tourne" style="--v:70s">` +
      C.map((c, i) => `<g transform="rotate(${i * 15}) scale(${(1 - i * .05).toFixed(2)})">${grille(0, 0, 200, 3, c, .45 + i * .11, [], 3.6)}</g>`).join("") + `</g></svg>`;
  },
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
// Fait circuler l'info le long d'une chaîne de points.
// passes : [départ, durée, dernier point atteint]. À partir de « acquis », la ligne reste allumée : la connexion est instinctive.
// ensemble : chaque nouvelle info allume alors tous les points en même temps, au lieu de les parcourir.
function circule(el, { X, y }, { passes, acquis, periode, ensemble }) {
  const feux = [...el.querySelectorAll(".feu")], lueurs = [...el.querySelectorAll(".lueur")], formes = [...el.querySelectorAll(".forme")];
  const rond = document.createElementNS(NS, "circle");
  rond.setAttribute("r", 7.5); rond.setAttribute("fill", "#fff"); rond.setAttribute("stroke", OR); rond.setAttribute("stroke-width", 3); rond.style.display = "none";
  el.querySelector(".points").append(rond);
  const epaisseur = formes.map(f => +f.getAttribute("stroke-width"));
  let avant = -1, lum, ecl, vu, tour;
  const zero = () => { lum = feux.map(() => 0); ecl = lueurs.map(() => 0); vu = feux.map(() => 0); tour = -1; };
  zero();
  return t => {
    if (t > 1e5) { // image fixe : toute la chaîne est reliée
      rond.style.display = "none";
      feux.forEach(f => { f.style.opacity = .85; f.style.strokeWidth = ""; });
      lueurs.forEach(l => { l.style.opacity = 0; });
      formes.forEach(f => { f.style.strokeWidth = ""; });
      avant = t; return false;
    }
    if (t < avant) zero(); // la scène recommence
    const dt = avant < 0 || t < avant ? 0 : t - avant; avant = t;
    const baisse = Math.exp(-dt * 4.2);
    lum = lum.map(v => v * baisse); ecl = ecl.map(v => v * baisse);
    let px = null, py = y;
    // L'info avance d'un point au suivant.
    const avance = (u, bout) => {
      const h = Math.min(bout - 1, Math.floor(u * bout)), f = adoucir(u * bout - h);
      px = X[h] + (X[h + 1] - X[h]) * f;
      lum[h] = 1; vu[h] = Math.max(vu[h], 1);
      if (f < .25) ecl[h] = 1;
      if (f > .75) ecl[h + 1] = 1;
    };
    if (t < acquis) {
      for (const [depart, duree, bout] of passes) { const u = (t - depart) / duree; if (u >= 0 && u < 1) avance(u, bout); }
    } else {
      const n = Math.floor((t - acquis) / periode), u = t - acquis - n * periode;
      vu = vu.map(() => 1);
      if (ensemble) {
        // Une nouvelle info arrive sur le premier point, et tous les points s'allument au même instant.
        if (u < .26) { px = X[0]; py = y - 100 * (1 - adoucir(u / .26)); }
        else if (tour !== n) { tour = n; lum = lum.map(() => 1); ecl = ecl.map(() => 1); }
      } else if (u < .14) avance(u / .14, X.length - 1); // le trajet est devenu instantané
    }
    const fond = t >= acquis ? .8 : .3;
    feux.forEach((f, k) => { f.style.opacity = Math.min(1, vu[k] * fond + lum[k]).toFixed(3); f.style.strokeWidth = (4 + (ensemble && t >= acquis ? 5 : 3) * lum[k]).toFixed(2); });
    lueurs.forEach((l, k) => { l.style.opacity = ((ensemble && t >= acquis ? .7 : .42) * ecl[k]).toFixed(3); });
    formes.forEach((f, k) => { f.style.strokeWidth = (epaisseur[k] + 2.6 * ecl[k]).toFixed(2); });
    if (px === null) rond.style.display = "none";
    else { rond.style.display = ""; rond.setAttribute("cx", px.toFixed(1)); rond.setAttribute("cy", py.toFixed(1)); }
    return true;
  };
}

const SCENES = {
  // Galaxie Vivante : une vraie galaxie, vue un peu de biais, qui tourne sur elle-même. Le centre tourne plus vite que le bord,
  // comme dans une vraie galaxie. Les bras sont une onde que les étoiles traversent : ils gardent leur forme en tournant,
  // les jeunes étoiles bleues et les nuages roses s'y allument, la poussière les borde d'une traînée sombre.
  // Au milieu, le trou noir « expire » : à intervalles réguliers, il éjecte des étoiles, qui partent en spirale rejoindre les bras.
  // Comme dans la chanson : « Le trou noir des mortes aspire, celui de la vivante expire. »
  galaxie(el) {
    const toile = el.querySelector(".galaxie-vivante");
    if (!toile) return;
    const g = toile.getContext("2d"), alea = graine(2016), TAU = 2 * Math.PI;
    // Moins d'étoiles dans les aperçus de la régie et sur téléphone, pour que tout reste fluide.
    const leger = APERCU || matchMedia("(pointer: coarse)").matches;
    const N = leger ? 4200 : 7600, NUAGES = leger ? 360 : 560, POUSSIERE = leger ? 300 : 460;
    const INC = .6, PA = -.24, cPA = Math.cos(PA), sPA = Math.sin(PA); // l'inclinaison du disque et son orientation
    const SERRAGE = 3.2, MOTIF = .035, CONTRASTE = .8;                 // l'enroulement des bras, leur vitesse (rad/s), leur netteté
    const omega = r => .085 / Math.sqrt(r * r + .012);                 // vitesse angulaire : rapide au centre, lente au bord
    const gauss = () => (alea() + alea() + alea() + alea() - 2) * 1.73;
    // Les étoiles : rayon, angle de départ, hauteur au-dessus du disque, sorte, éclat.
    // Sorte 0 : les vieilles étoiles dorées du bulbe. 1 : les étoiles blanches du disque. 2 : les jeunes étoiles bleues, dans les bras.
    const R = new Float32Array(N), A = new Float32Array(N), H = new Float32Array(N), S = new Uint8Array(N), E = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const bulbe = i < N * .22, r = bulbe ? Math.min(.3, Math.abs(gauss()) * .08) : Math.min(1.03, .05 - Math.log(1 - alea() * .96) * .3);
      R[i] = r; A[i] = alea() * TAU; H[i] = gauss() * (bulbe ? .05 * (1 - r * 2) : .01);
      S[i] = bulbe || r < .13 ? 0 : alea() < .45 ? 2 : 1;
      E[i] = .3 + .7 * alea() ** 2;
    }
    // Les nuages roses (où naissent les étoiles) et la poussière : un rayon et un angle de départ chacun.
    const nuage = Array.from({ length: NUAGES }, () => [.16 + .8 * alea() ** .8, alea() * TAU, .5 + alea()]);
    const poussiere = Array.from({ length: POUSSIERE }, () => [.12 + .85 * alea() ** .9, alea() * TAU, .6 + .8 * alea()]);
    // Des lueurs toutes prêtes, une par couleur.
    const lueur = (c, dur = .2) => {
      const t = document.createElement("canvas"); t.width = t.height = 64;
      const k = t.getContext("2d"), d = k.createRadialGradient(32, 32, 0, 32, 32, 32);
      d.addColorStop(0, `rgba(${c},1)`); d.addColorStop(dur, `rgba(${c},.5)`); d.addColorStop(.6, `rgba(${c},.12)`); d.addColorStop(1, `rgba(${c},0)`);
      k.fillStyle = d; k.fillRect(0, 0, 64, 64); return t;
    };
    const L = { bleu: lueur("150,185,255"), rose: lueur("255,120,175"), or: lueur("255,214,150", .12), blanc: lueur("255,250,240", .1), ombre: lueur("6,5,12", .3) };
    const COULEURS = ["255,214,160", "255,246,235", "170,200,255"], NIVEAUX = 5;
    const pinceaux = COULEURS.map(c => Array.from({ length: NIVEAUX }, (_, n) => `rgba(${c},${((n + 1) / NIVEAUX).toFixed(2)})`));
    const X = new Float32Array(N), Y = new Float32Array(N), T = new Uint8Array(N), lot = new Uint8Array(N);
    let W = 0, Hh = 0, cx = 0, cy = 0, k = 1, px = 1;
    // Du plan de la galaxie (rayon, angle, hauteur) à la toile.
    let ex = 0, ey = 0;
    const projette = (r, a, z) => {
      const x = r * Math.cos(a), y = r * Math.sin(a) * INC + z;
      ex = cx + k * (x * cPA - y * sPA); ey = cy + k * (x * sPA + y * cPA);
    };
    // Le bras le plus proche : 1 sur sa crête, 0 entre deux bras.
    const crete = (r, a, t, decalage = 0) => .5 + .5 * Math.cos(2 * (a - (MOTIF * t - SERRAGE * Math.log(r)) + decalage));
    // Les étoiles se pressent dans les bras : leur angle glisse un peu vers la crête la plus proche.
    const tasse = (r, a, t) => a - CONTRASTE * .5 * Math.sin(2 * (a - (MOTIF * t - SERRAGE * Math.log(r))));
    const ellipse = (r, couleur, epaisseur, alpha) => {
      g.save(); g.translate(cx, cy); g.rotate(PA); g.scale(1, INC);
      g.beginPath(); g.arc(0, 0, r * k, 0, TAU); g.restore();
      g.globalAlpha = alpha; g.strokeStyle = couleur; g.lineWidth = epaisseur; g.stroke();
    };
    const PERIODE = 2.4, PAR = 6, VIE = 8.5;   // une éjection toutes les 2,4 secondes, six étoiles à chaque fois
    return t => {
      const fixe = t > 1e5, temps = (fixe ? 0 : t) + 40;  // la galaxie tourne déjà depuis un moment quand on arrive
      // La toile prend la taille de son cadre, en pixels de l'écran.
      const dp = Math.min(devicePixelRatio || 1, APERCU ? 1.5 : 2), lw = Math.round(toile.clientWidth * dp), lh = Math.round(toile.clientHeight * dp);
      if (!lw || !lh) return !fixe;
      if (lw !== W || lh !== Hh) { toile.width = W = lw; toile.height = Hh = lh; }
      cx = W / 2; cy = Hh / 2; k = Math.min(W / 2 / 1.04, Hh / 2 / .72); px = k / 260;
      // Dans un petit cadre (les aperçus de la régie), les étoiles se recouvrent : elles brillent moins, pour ne pas tout blanchir.
      const densite = Math.min(1, px ** 1.2), point = Math.max(1, px);
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, W, Hh);
      // La lumière diffuse du disque et du bulbe.
      g.save(); g.translate(cx, cy); g.rotate(PA); g.scale(1, INC);
      let d = g.createRadialGradient(0, 0, 0, 0, 0, k * 1.05);
      d.addColorStop(0, "rgba(255,228,185,.7)"); d.addColorStop(.1, "rgba(240,220,200,.32)"); d.addColorStop(.35, "rgba(170,185,235,.12)"); d.addColorStop(.75, "rgba(130,155,230,.05)"); d.addColorStop(1, "rgba(120,150,230,0)");
      g.fillStyle = d; g.beginPath(); g.arc(0, 0, k * 1.05, 0, TAU); g.fill(); g.restore();
      // Les étoiles, rangées par couleur et par éclat, pour les dessiner d'un coup.
      for (let i = 0; i < N; i++) {
        const r = R[i], a0 = A[i] + omega(r) * temps, a = S[i] ? tasse(r, a0, temps) : a0;
        projette(r, a, H[i]); X[i] = ex; Y[i] = ey;
        let e = E[i];
        if (S[i] === 2) e *= .1 + .9 * crete(r, a, temps) ** 4;        // les jeunes étoiles brillent dans les bras
        else if (S[i] === 1) e *= .5 + .5 * crete(r, a, temps);
        T[i] = S[i]; lot[i] = Math.min(NIVEAUX - 1, Math.floor(e * NIVEAUX));
      }
      g.globalCompositeOperation = "lighter"; // là où les étoiles se pressent, leur lumière s'additionne
      g.globalAlpha = densite;
      for (let c = 0; c < 3; c++) for (let n = 0; n < NIVEAUX; n++) {
        g.fillStyle = pinceaux[c][n]; g.beginPath();
        const taille = point * (n > 3 ? 2 : n > 1 ? 1.5 : 1.1);
        for (let i = 0; i < N; i++) if (T[i] === c && lot[i] === n) g.rect(X[i] - taille / 2, Y[i] - taille / 2, taille, taille);
        g.fill();
      }
      // La poussière borde l'intérieur des bras d'une traînée sombre.
      g.globalCompositeOperation = "source-over";
      for (const [r, a0, e] of poussiere) {
        const a = a0 + omega(r) * temps, f = crete(r, a, temps, -.42) ** 6 * borne((r - .2) / .1);
        if (f < .05) continue;
        projette(r, a, 0); const s = px * 20 * e;
        g.globalAlpha = .3 * f; g.drawImage(L.ombre, ex - s / 2, ey - s / 2, s, s);
      }
      // Les nuages roses et les lueurs bleues des bras.
      g.globalCompositeOperation = "lighter";
      for (const [r, a0, e] of nuage) {
        const a = a0 + omega(r) * temps, f = crete(r, a, temps) ** 8;
        if (f < .04) continue;
        projette(r, a, 0);
        let s = px * 30 * e; g.globalAlpha = .2 * f; g.drawImage(L.bleu, ex - s / 2, ey - s / 2, s, s);
        if (e > 1.15) { s = px * 8 * e; g.globalAlpha = .6 * f; g.drawImage(L.rose, ex - s / 2, ey - s / 2, s, s); }
      }
      // Le cœur, et le trou noir qui expire.
      const k0 = Math.floor(temps / PERIODE), depuis = temps - k0 * PERIODE, souffle = Math.exp(-depuis / .45);
      let s = k * (.4 + .08 * souffle); g.globalAlpha = .6 + .3 * souffle; g.drawImage(L.or, cx - s / 2, cy - s / 2 * .8, s, s * .8);
      // L'onde de chaque souffle, dans le plan du disque.
      ellipse(.04 + .55 * (1 - Math.exp(-depuis / .8)), "rgb(255,220,160)", px * 2, .5 * Math.exp(-depuis / .9));
      // Le disque de matière autour du trou noir, puis le trou noir et son anneau de lumière.
      const rb = .03;
      g.save(); g.translate(cx, cy); g.rotate(PA); g.scale(1, INC);
      d = g.createRadialGradient(0, 0, rb * k, 0, 0, rb * k * 4.2);
      d.addColorStop(0, `rgba(255,236,200,${(.85 + .15 * souffle).toFixed(2)})`); d.addColorStop(.3, "rgba(255,170,90,.5)"); d.addColorStop(1, "rgba(255,140,60,0)");
      g.globalAlpha = 1; g.fillStyle = d; g.beginPath(); g.arc(0, 0, rb * k * 4.2, 0, TAU); g.fill(); g.restore();
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
      g.fillStyle = "#020205"; g.beginPath(); g.arc(cx, cy, rb * k, 0, TAU); g.fill();
      g.globalCompositeOperation = "lighter";
      g.globalAlpha = .7 + .3 * souffle; g.strokeStyle = "rgb(255,232,190)"; g.lineWidth = px * (1.3 + souffle);
      g.beginPath(); g.arc(cx, cy, rb * k * 1.12, 0, TAU); g.stroke();
      // Les étoiles éjectées : elles partent du trou noir et s'éloignent en spirale, en tournant avec la galaxie.
      const r0 = rb * 1.2, a0 = omega(r0);
      for (let n = Math.max(0, Math.floor((temps - VIE) / PERIODE)); n <= k0; n++) {
        const hasard = graine(n * 7919 + 11);
        for (let j = 0; j < PAR; j++) {
          const dir = hasard() * TAU, rf = .28 + .64 * hasard(), duree = .9 + .6 * hasard(), age = temps - n * PERIODE - j * .07;
          if (age <= 0 || age > VIE) continue;
          const position = u => {
            const q = 1 - Math.exp(-u / duree), r = r0 + (rf - r0) * q, w = omega(rf);
            projette(r, dir + w * u + (a0 - w) * duree * q, 0);
          };
          const vie = Math.min(1, age / .15) * Math.min(1, (VIE - age) / 2.5), jeune = Math.exp(-age / 1.6);
          // La traînée : trois morceaux, de plus en plus clairs vers l'étoile.
          position(Math.max(0, age - .7)); let qx = ex, qy = ey;
          g.strokeStyle = "rgb(255,232,195)"; g.lineCap = "round";
          for (const [u, o, l] of [[.45, .2, 1.2], [.2, .45, 1.7], [0, .8, 2.2]]) {
            position(Math.max(0, age - u));
            g.globalAlpha = o * vie * (.4 + .6 * jeune); g.lineWidth = px * l;
            g.beginPath(); g.moveTo(qx, qy); g.lineTo(ex, ey); g.stroke(); qx = ex; qy = ey;
          }
          // L'étoile et sa lueur, plus grande à la sortie du trou noir.
          const t1 = px * (10 + 26 * jeune); g.globalAlpha = vie; g.drawImage(L.or, ex - t1 / 2, ey - t1 / 2, t1, t1);
          g.drawImage(L.blanc, ex - t1 / 4, ey - t1 / 4, t1 / 2, t1 / 2);
          g.fillStyle = "#fff"; g.fillRect(ex - px * 1.1, ey - px * 1.1, 2.2 * px, 2.2 * px);
        }
      }
      g.globalCompositeOperation = "source-over"; g.globalAlpha = 1;
      return !fixe;
    };
  },
  // Les signes : les chiffres se déplacent tout seuls (voir SIGNES).
  ...Object.fromEntries(Object.keys(SIGNES).map(nom => [nom, el => joueSigne(el, SIGNES[nom])])),
  // Le lien automatique : le prix fait son effet à chaque fois, puis c'est la couche qui répond à sa place.
  // Le biais de l'anti-contrôle et ses deux exemples. Dans chaque exemple, l'info va d'abord du point 1 au point 2.
  // Après la prise de conscience, elle enchaîne 1 → 2 → 3, de plus en plus vite, jusqu'à ce que la connexion soit instinctive.
  anticontrole(el) {
    const scenes = EXEMPLES.map(e => circule(el.querySelector(`.${e.chaine}`), CHAINES[e.chaine], { passes: e.passes, acquis: e.acquis, periode: 1.3, ensemble: false }));
    return t => scenes.map(s => s(t)).some(Boolean);
  },
  // Ma pensée : le même trajet sur six points. Une fois acquis, chaque nouvelle info allume tous les points en même temps.
  pensee(el) {
    return circule(el, CHAINES.pensee, {
      passes: [[3.4, 1.3, 5], [4.85, .85, 5], [5.8, .5, 5], [6.36, .28, 5], [6.68, .15, 5], [6.86, .08, 5]],
      acquis: 7.05, periode: 1.4, ensemble: true,
    });
  },
  // Comprendre son trouble. La fenêtre s'ouvre sur tout le négatif et tout le positif. Puis le curseur du haut glisse
  // d'inconscient à conscient, et tout le reste suit sa position : la barre rouge se réduit jusqu'au milieu,
  // la barre verte dépasse sa limite d'avant, et les bords de la fenêtre suivent les deux curseurs.
  fenetre(el) {
    const F = FENETRE, { c, g, d, plus, xPos, curseur: [k0, k1], yCurseur: yk, yLigne: yl } = F, q = n => el.querySelector(n);
    const decoupe = q(".f-decoupe"), cadre = q(".f-cadre"), teinte = q(".f-teinte-pos"), fantomes = q(".f-fantomes"), pos = q(".f-pos"), trainee = q(".f-trainee"),
      bouton = q(".f-bouton"), rempli = q(".f-rempli"), inconscient = q(".f-inconscient"), conscient = q(".f-conscient"), avant = q(".f-avant"), fleche = q(".f-plus"),
      rouge = q(".f-rouge"), vert = q(".f-vert"), mainNeg = q(".f-main-neg"), mainPos = q(".f-main-pos"), nomNeg = q(".f-nom-neg"), nomPos = q(".f-nom-pos"),
      avantNeg = q(".f-avant-neg"), avantPos = q(".f-avant-pos"), apresNeg = q(".f-apres-neg"), apresPos = q(".f-apres-pos"),
      pastille = q(".f-pastille"), motPorte = q(".f-porte-mot");
    const VERTE = [143, 220, 180];
    const yPivot = F.yMots[0] - 11;   // le point autour duquel le positif grossit, pour qu'il reste centré dans la fenêtre
    let largeurNom = 0;               // la largeur de « le plus négatif », mesurée une fois le texte à l'écran
    return t => {
      const fixe = t > 1e5;
      const ouvre = fixe ? 1 : sortie(borne((t - .2) / .7));              // les deux curseurs s'écartent depuis le milieu
      const kc = borne((t - .6) / 4.6), conscience = fixe ? 1 : kc * kc * (3 - 2 * kc); // le curseur du haut, d'inconscient à conscient : il part presque tout de suite
      const reduit = borne(conscience / .8);                              // plus on est conscient, moins il reste de rouge
      const amplifie = borne((conscience - .3) / .7);                     // et plus le vert s'étend
      const gauche = c - (c - g) * ouvre * (1 - reduit), droite = c + (d - c) * ouvre + plus * amplifie;
      for (const r of [decoupe, cadre]) { r.setAttribute("x", gauche.toFixed(1)); r.setAttribute("width", Math.max(0, droite - gauche).toFixed(1)); }
      cadre.setAttribute("stroke", melange(IVOIRE, VERTE, amplifie));
      teinte.setAttribute("fill-opacity", (.09 + .1 * amplifie).toFixed(3));
      // La ligne rouge et verte, et ses deux curseurs.
      rouge.setAttribute("d", `M${gauche.toFixed(1)},${yl} H${c}`); rouge.style.opacity = c - gauche < 1 ? 0 : 1;
      vert.setAttribute("d", `M${c},${yl} H${droite.toFixed(1)}`); vert.style.opacity = droite - c < 1 ? 0 : 1;
      mainNeg.setAttribute("cx", gauche.toFixed(1)); mainPos.setAttribute("cx", droite.toFixed(1));
      // Le nom du curseur rouge glisse de la droite vers la gauche du curseur, pour ne jamais finir au-dessus du vert.
      largeurNom = largeurNom || nomNeg.getComputedTextLength() || 0;
      nomNeg.setAttribute("x", (gauche - 14 - ((largeurNom || 132) - 28) * reduit).toFixed(1)); nomPos.setAttribute("x", (droite + 14).toFixed(1));
      mainNeg.style.opacity = mainPos.style.opacity = nomNeg.style.opacity = nomPos.style.opacity = borne(ouvre * 3).toFixed(2);
      // Le négatif s'éteint au passage du bord, le positif grossit.
      fantomes.style.opacity = reduit.toFixed(2);
      trainee.setAttribute("x", (gauche - 64).toFixed(1));
      trainee.style.opacity = Math.max(0, Math.min(1, reduit / .08, (1 - reduit) / .08)).toFixed(2);
      pos.setAttribute("transform", `translate(${(47 * amplifie).toFixed(1)} 0) translate(${xPos} ${yPivot}) scale(${(1 + .16 * amplifie).toFixed(3)}) translate(${-xPos} ${-yPivot})`);
      // Le curseur du haut.
      const kx = (k0 + (k1 - k0) * conscience).toFixed(1);
      bouton.setAttribute("cx", kx); bouton.setAttribute("fill", melange(IVOIRE, DORE, conscience)); rempli.setAttribute("d", `M${k0},${yk} H${kx}`);
      inconscient.style.opacity = (1 - .62 * conscience).toFixed(2); conscient.style.opacity = (.38 + .62 * conscience).toFixed(2); conscient.style.fill = melange(IVOIRE, DORE, conscience);
      // Ce que la fenêtre contient, avant puis après.
      avantNeg.style.opacity = avantPos.style.opacity = (fixe ? 0 : borne((t - .7) / .4) * (1 - borne((t - 1.8) / .6))).toFixed(2);
      apresNeg.style.opacity = borne((reduit - .9) / .1).toFixed(2);
      avant.style.opacity = borne(amplifie / .15).toFixed(2);
      apresPos.style.opacity = fleche.style.opacity = borne((amplifie - .88) / .12).toFixed(2);
      // À la fin, « Cohérence interne profonde » devient un bouton doré.
      const kb = fixe ? 1 : borne((t - 6) / .7);
      pastille.setAttribute("opacity", kb.toFixed(2)); motPorte.style.fill = melange(VERTE, [12, 15, 29], kb);
      return !fixe && t < 7;
    };
  },
  // L'être humain, un univers. Une fois les deux curseurs posés, les pensées circulent sur l'échelle :
  // une seule à la fois vers le conscient macroscopique, plusieurs en même temps vers le conscient quantique.
  univers(el) {
    const { X, yA, yB } = ECHELLE, a = el.querySelector(".impulsion.a"), b = [...el.querySelectorAll(".impulsion.b")];
    const branches = [...el.querySelectorAll(".branche")], longueurs = branches.map(p => p.getTotalLength());
    // La part du trajet faite sur le tronc, avant que le trait ne se sépare.
    const tronc = X[2] - X[0], part = tronc / (tronc + (longueurs[2] || 1));
    const DEBUT_A = 5.5, DEBUT_B = 8.1, PERIODE = 2.4, TRAJET = 1.5;
    const place = (c, x, yy, o) => { c.setAttribute("cx", x.toFixed(1)); c.setAttribute("cy", yy.toFixed(1)); c.style.opacity = o.toFixed(2); };
    const avance = (t, debut) => t < debut ? -1 : ((t - debut) % PERIODE) / TRAJET;
    const voile = u => u < 0 || u > 1 ? 0 : Math.min(1, u / .12, (1 - u) / .12);
    return t => {
      const fixe = t > 1e5, ua = fixe ? -1 : avance(t, DEBUT_A), ub = fixe ? -1 : avance(t, DEBUT_B);
      place(a, X[0] + (X[2] - 96 - X[0]) * adoucir(borne(ua)), yA, voile(ua));
      const u = adoucir(borne(ub));
      b.forEach((c, i) => {
        if (u < part || !branches[i]) return place(c, X[0] + tronc * Math.min(1, u / part), yB, voile(ub));
        const pt = branches[i].getPointAtLength(longueurs[i] * (u - part) / (1 - part));
        place(c, pt.x, pt.y, voile(ub));
      });
      return !fixe;
    };
  },
  complot: el => sceneCourbe(el, "complot"),
  troubles: el => sceneCourbe(el, "troubles"),
  // Pendant « Superposer », de nouvelles grilles viennent se superposer dans l'espace, coup sur coup.
  procede() {
    return t => {
      const niveau = t > 1.1 ? 4 : t > .7 ? 3 : t > .3 ? 2 : 1;
      if (niveau !== niveauProcede) { niveauProcede = niveau; regleSuperpositions(); }
      return t < 1.5;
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
  F: { o: [3400, -2100, -4300], r: [24, -56, 10],  c: "255,170,110" }, // les signes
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
const video = document.getElementById("video"), musique = document.getElementById("musique");
// Ce que la régie lance et arrête, selon la diapo : la vidéo de la première, la musique de « Galaxie Vivante ».
const MEDIAS = { video, galaxie: musique };
const DEVANT = 250;   // distance entre une grille et les diapos posées devant elle
const PROFONDEUR = 3200; // distance entre une diapo et celle où l'on entre par un de ses mots (data-dans)
const FOCALE = 1500;  // perspective, en unités de scène

const diapos = [...document.querySelectorAll(".slide")].map((el, index) => {
  const etapes = [...el.querySelectorAll("[data-step]")].map(e => +e.dataset.step);
  const max = Math.max(0, ...etapes);
  // Ce que chaque clic supplémentaire fait apparaître, pour l'afficher dans la régie.
  const textes = (el.dataset.etapes || "").split("|").filter(Boolean);
  while (textes.length < max) textes.push("Suite de la diapo");
  return { el, index, id: el.dataset.id, titre: el.dataset.titre, plan: el.dataset.plan, u: +el.dataset.u || 0, v: +el.dataset.v || 0,
    vue: +el.dataset.vue || 0, passe: +el.dataset.passe || 0, dans: el.dataset.dans || "", max, textes };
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

// Le point du dessin d'une diapo par lequel on entre dans la suivante, compté depuis le centre de la diapo, en unités de scène.
const PORTES = { fenetre: FENETRE.centrePorte };
function porte(d) {
  const vis = d.el.querySelector(".vis"), k = vis.offsetWidth / 1000, [x, y] = PORTES[d.id];
  return [(vis.offsetLeft + x * k - d.el.offsetWidth / 2) / ech, (vis.offsetTop + y * k - d.el.offsetHeight / 2) / ech];
}
function pose(d) {
  if (d.vue) return { p: [0, 0, 1500], q: [0, 0, 0, 1], k: d.vue };
  if (d.dans) {
    // Une diapo « dans » une autre est posée loin derrière elle, dans l'axe du regard qui passe par le mot : vue de la première, elle tient dans ce mot.
    const h = diapos.find(x => x.id === d.dans), [x, y] = porte(h), f = 1 + PROFONDEUR / FOCALE, w = mvec(h.m, [x * f, y * f, -PROFONDEUR]);
    return { p: h.pose.p.map((v, i) => v + w[i]), q: h.pose.q, k: 1 };
  }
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
    if (d.index === courant || d.vue || d.dans || PLANS[d.plan].alpha < 0.01) continue;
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
    if (t >= 1) { finTraversee(); cam = { ...vol.a }; vol = null; arrive(maintenant); }
    else {
      if (vol.hote) {
        // La diapo qu'on traverse reste visible tant qu'on fonce sur son mot, puis s'efface quand il remplit l'écran.
        const grossi = FOCALE / Math.max(1, FOCALE - PROFONDEUR * (vol.entre ? e : 1 - e));
        vol.hote.el.style.opacity = borne(1 - (grossi - 3.5) / 14).toFixed(3);
      }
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
// Fin de la traversée d'une diapo : elle reprend son affichage habituel.
function finTraversee() {
  if (!vol?.hote) return;
  vol.hote.el.classList.remove("traverse"); vol.hote.el.style.opacity = "";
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
    arriveeChoix(d);
    boucle();
  };
  if (retard > 0) d.minuteur = setTimeout(depart, retard); else depart();
}
function regleSuperpositions() {
  for (const [e, noms] of Object.entries(SUPERPOSITIONS))
    for (const nom of noms) PLANS[nom].cible = courant > iProcede || (courant === iProcede && niveauProcede >= +e) ? 1 : 0;
  boucle();
}

// Une diapo de passage (data-passe) ne reste qu'un instant : une fois la caméra posée, la suivante arrive toute seule.
// En mode libre, la page avance d'elle-même. Dans la régie, l'aperçu prévient la régie, qui fait avancer tout le monde.
let passage = 0, tenue = 0; // tenue : l'instant jusqu'auquel la diapo de passage doit rester visible
function va(index, n = 0, anime = true) {
  index = Math.max(0, Math.min(diapos.length - 1, index));
  const d = diapos[index], ancienne = diapos[courant];
  clearTimeout(passage);
  n = Math.max(0, Math.min(d.max, n));
  const change = index !== courant || !d.el.classList.contains("active");
  courant = index; etape = n;
  if (change) {
    ancienne.el.classList.remove("active");
    d.el.classList.add("active");
    installe(d, d.pose);
    for (const id in MEDIAS) if (id !== d.id) MEDIAS[id]?.pause();
  }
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
    finTraversee();
    if (!anime || SANS_MOUVEMENT) {
      cam = { ...a }; vol = null;
      for (const P of Object.values(PLANS)) P.alpha = P.cible;
      arrive(performance.now());
    } else {
      const de = { p: [...cam.p], q: [...cam.q], k: cam.k };
      const dist = Math.hypot(a.p[0] - de.p[0], a.p[1] - de.p[1], a.p[2] - de.p[2]);
      const zoom = Math.abs(Math.log(a.k / de.k));
      // Quand on entre dans une diapo par un mot de la précédente (ou qu'on en ressort), la caméra plonge tout droit, sans recul.
      const plonge = d.dans === ancienne.id || ancienne.dans === d.id;
      vol = { de, a, t0: performance.now(), duree: plonge ? 2700 : Math.min(2600, 1150 + dist * 0.22 + zoom * 500), recul: zoom || plonge ? 0 : Math.min(750, dist * 0.2) };
      if (plonge) { vol.entre = d.dans === ancienne.id; vol.hote = vol.entre ? ancienne : d; vol.hote.el.classList.add("traverse"); vol.hote.el.style.opacity = vol.entre ? 1 : 0; }
      retard = vol.duree * (plonge && vol.entre ? .33 : .62);
    }
    // Les autres diapos se rangent, une fois effacées.
    for (const x of diapos) if (x !== d) {
      clearTimeout(x.minuteur);
      x.minuteur = setTimeout(() => { x.el.classList.remove("joue", "pose"); installe(x, x.pose); }, 1300);
    }
    if (entre) joue(d, retard); else d.el.classList.remove("joue", "pose"); // avant « Entrer », la diapo attend
    // On ne passe tout seul qu'en avançant : en revenant en arrière, la diapo de passage reste à l'écran.
    tenue = d.passe && anime && vol ? performance.now() + vol.duree + d.passe : 0;
    if (d.passe && anime && index > ancienne.index && index < diapos.length - 1 && !FIGE)
      passage = setTimeout(() => {
        if (courant !== index) return;
        if (LIBRE) va(index + 1, 0);
        else if (APERCU) parent.postMessage({ type: "passe", slide: d.id }, location.origin);
        else if (DIRECT && main === "spectateur") mene(index + 1, 0); // le spectateur a la main : c'est lui qui avance
      }, (vol ? vol.duree : 0) + d.passe);
  } else if (scene && scene.d === d) scene.tn0 = performance.now();
  else if (SANS_MOUVEMENT) d.scene?.(1e6, n, 1e6);
  majMain();
  boucle();
}
const suivant = () => (etape < diapos[courant].max ? va(courant, etape + 1) : courant < diapos.length - 1 && va(courant + 1, 0));
const precedent = () => (etape > 0 ? va(courant, etape - 1) : courant > 0 && va(courant - 1, diapos[courant - 1].max));

/* ---------- Vidéo et musique ---------- */
let videoVoulue = { lecture: false, depuis: 0 }, entre = APERCU;
let commandeVideo = function (v) {
  if (!v) return;
  const m = MEDIAS[diapos[courant].id], retour = v.depuis !== videoVoulue.depuis;
  videoVoulue = { lecture: !!v.lecture, depuis: v.depuis | 0 };
  if (!m) return;
  if (retour) { try { m.currentTime = 0; } catch {} }
  if (videoVoulue.lecture) {
    if (m.ended) m.currentTime = 0;
    if (entre) m.play().catch(() => {});
  } else m.pause();
};
if (video) {
  if (APERCU) video.muted = true; else video.controls = true;
}
// Le lecteur de la musique : chacun peut l'écouter d'un clic, et la régie la lance pour tout le monde.
if (musique) {
  if (APERCU) musique.muted = true;
  const lecteur = musique.closest(".lecteur"), bouton = lecteur.querySelector(".lire"), piste = lecteur.querySelector(".piste"), temps = lecteur.querySelector(".temps");
  const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
  const maj = () => {
    const duree = musique.duration || 189, lit = !musique.paused && !musique.ended && (APERCU || !musique.muted);
    piste.style.setProperty("--k", borne(musique.currentTime / duree).toFixed(4));
    temps.textContent = `${mmss(musique.currentTime)} / ${mmss(duree)}`;
    lecteur.classList.toggle("lecture", lit);
    bouton.setAttribute("aria-label", lit ? "Mettre la musique en pause" : "Lire la musique");
  };
  for (const nom of ["play", "playing", "pause", "ended", "timeupdate", "loadedmetadata", "seeked", "volumechange"]) musique.addEventListener(nom, maj);
  bouton.addEventListener("click", () => {
    if (!musique.paused) return musique.pause();
    if (musique.ended) musique.currentTime = 0;
    musique.play().catch(() => {});
  });
  piste.addEventListener("click", e => {
    const r = piste.getBoundingClientRect();
    if (musique.duration && r.width) musique.currentTime = borne((e.clientX - r.left) / r.width) * musique.duration;
  });
}
// Dans l'aperçu « Ensuite », rien ne joue.
if (FIGE) commandeVideo = () => {};

/* ---------- Entrée ---------- */
const entree = document.getElementById("entree"), boutonEntrer = document.getElementById("entrer");
function entrer() {
  if (entre) return;
  entre = true;
  entree.classList.add("parti");
  accordeJeu(); // si la régie affiche déjà le jeu, il s'ouvre maintenant
  majMain(); // la barre du bas, si le spectateur peut avancer lui-même
  joue(diapos[courant], 250); // la diapo en cours se met en scène quand le rideau se lève
  for (const id in MEDIAS) {
    const m = MEDIAS[id];
    if (!m) continue;
    if (videoVoulue.lecture && diapos[courant].id === id) m.play().catch(() => {});
    else {
      // Un premier départ silencieux, pour que le navigateur accepte ensuite de lancer la vidéo ou la musique avec le son.
      m.muted = true;
      m.play().then(() => { m.pause(); m.currentTime = 0; m.muted = false; }).catch(() => { m.muted = false; });
    }
  }
}
boutonEntrer?.addEventListener("click", entrer);

/* ---------- Commandes locales ----------
   En direct, c'est la régie qui décide, sauf aux deux moments où le spectateur a la main (voir plus bas).
   En mode libre, chacun avance avec le clavier, les boutons du bas ou en balayant l'écran. La touche F met en plein écran. */
const nav = document.getElementById("nav"), choix = document.getElementById("choix"), sommaire = document.getElementById("sommaire");

/* ---------- La main au spectateur du direct ----------
   Le serveur applique la règle (netlify/lib/main.mjs), la page affiche les boutons qui vont avec.
   – Sur « Comprendre son trouble », le spectateur choisit : « Cohérence interne profonde » ouvre « Galaxie Vivante »,
     « Diapo suivante » la saute. Le bouton « Diapo suivante » apparaît quand le mot devient un bouton doré.
   – À la dernière diapo, la barre du bas et le menu de toutes les diapos apparaissent : il revoit la présentation à son rythme,
     et garde la main jusqu'à ce que la régie la reprenne.
   Ce qu'il fait est envoyé au serveur : la régie le voit, et le suit. */
const DIRECT = MODE === "direct";
// La diapo dans laquelle on entre par un mot de la diapo d, s'il y en a une (data-dans).
const invitee = d => diapos.find(x => x.dans && x.dans === d.id);
let main = "regie", revRecue = 0;          // qui mène, selon le dernier état connu, et la version de cet état
let calme = 0;                             // les relevés du serveur commencés avant cet instant sont ignorés (le spectateur envoie son choix)
let choixDes = Infinity, choixPour = null; // quand le bouton du choix apparaît, et sur quelle diapo
const aLaMain = () => DIRECT && (main === "spectateur" || courant === diapos.length - 1);
const choixIci = () => DIRECT && !aLaMain() && !!invitee(diapos[courant]);
// La diapo du choix vient de se mettre en scène : le bouton apparaît avec le bouton doré du dessin.
function arriveeChoix(d) {
  if (!DIRECT || !invitee(d)) return;
  const delai = SANS_MOUVEMENT ? 0 : 6300;
  choixPour = d; choixDes = performance.now() + delai;
  setTimeout(majMain, delai + 30);
}
function majMain() {
  if (APERCU) return;
  const fin = courant === diapos.length - 1 && etape === diapos[courant].max;
  if (nav) {
    nav.hidden = !(entre && (LIBRE || aLaMain()));
    nav.querySelector("#nav-menu").hidden = !(entre && aLaMain()); // le menu des diapos : pour le spectateur du direct
    nav.querySelector("#nav-compte").textContent = `${courant + 1} / ${diapos.length}`;
    nav.querySelector("#nav-prec").disabled = courant === 0 && etape === 0;
    nav.querySelector("#nav-suiv").disabled = fin;
  }
  if (choix) choix.hidden = !(entre && choixIci() && choixPour === diapos[courant] && performance.now() >= choixDes);
  document.body.classList.toggle("porte", LIBRE || aLaMain() || choixIci());
  if (sommaire) {
    if (!sommaire.hidden && !aLaMain()) fermeSommaire();
    sommaire.querySelectorAll("li button").forEach((b, n) => b.classList.toggle("ici", n === courant));
  }
}

// Envoie au serveur la diapo où le spectateur est allé. La réponse dit s'il a encore la main.
let envoiMain = 0;
function envoieMain(toutDeSuite = false) {
  clearTimeout(envoiMain);
  calme = Infinity;
  envoiMain = setTimeout(async function essaie(n = 0) {
    let fini = true;
    try {
      const r = await fetch("/api/main", { method: "POST", cache: "no-store", headers: { "content-type": "application/json" },
        body: JSON.stringify({ slide: diapos[courant].id, step: etape }) });
      if (r.status === 403) { main = "regie"; revRecue = 0; majMain(); } // la régie a repris la main : la page se recale sur elle au prochain relevé
      else if (!r.ok) throw 0;
      else { const e = await r.json(); revRecue = Math.max(revRecue, e.rev || 0); main = e.main === "spectateur" ? "spectateur" : "regie"; majMain(); }
    } catch { if (n < 3) { fini = false; setTimeout(() => essaie(n + 1), 1000); } }
    if (fini) calme = performance.now();
  }, toutDeSuite ? 0 : 200);
}
// Le spectateur va lui-même sur une diapo.
function mene(index, n) {
  if (!aLaMain()) return;
  main = "spectateur";
  va(index, n);
  envoieMain();
}
// Le choix sur « Comprendre son trouble » : entrer dans « Galaxie Vivante », ou la sauter.
function choisit(dedans) {
  const inv = invitee(diapos[courant]);
  if (!inv || !(choixIci() || aLaMain())) return;
  if (aLaMain()) main = "spectateur";
  va(dedans ? inv.index : Math.min(diapos.length - 1, inv.index + 1), 0);
  envoieMain(true);
}
const avance = () => {
  if (LIBRE) return suivant();
  const d = diapos[courant];
  if (etape < d.max) mene(courant, etape + 1); else if (courant < diapos.length - 1) mene(courant + 1, 0);
};
const recule = () => {
  if (LIBRE) return precedent();
  if (etape > 0) mene(courant, etape - 1); else if (courant > 0) mene(courant - 1, diapos[courant - 1].max);
};

// Le menu de toutes les diapos.
function ouvreSommaire() {
  if (!sommaire || !aLaMain()) return;
  sommaire.hidden = false; majMain();
  const ici = sommaire.querySelector(".ici");
  ici?.scrollIntoView({ block: "center" });
  (ici || sommaire.querySelector("#sommaire-fermer")).focus({ preventScroll: true });
}
function fermeSommaire() {
  if (!sommaire || sommaire.hidden) return;
  sommaire.hidden = true;
  if (!nav?.hidden) nav.querySelector("#nav-menu").focus({ preventScroll: true });
}
if (sommaire && !APERCU) {
  const liste = sommaire.querySelector("ol");
  diapos.forEach((d, n) => {
    const li = document.createElement("li"), b = document.createElement("button"), num = document.createElement("span");
    b.type = "button"; num.textContent = n + 1; b.append(num, d.titre || d.id);
    b.addEventListener("click", () => { fermeSommaire(); mene(n, 0); });
    li.append(b); liste.append(li);
  });
  sommaire.querySelector("#sommaire-fermer").addEventListener("click", fermeSommaire);
  sommaire.addEventListener("click", e => { if (e.target === sommaire) fermeSommaire(); });
}

if (!APERCU) {
  document.addEventListener("keydown", e => {
    if (e.target.closest?.("input, textarea")) return;
    // Entrée ou Espace sur un lien ou un bouton : on le laisse faire ce qu'il fait.
    if ((e.key === "Enter" || e.key === " ") && e.target.closest?.("a[href], button")) return;
    if (!entre) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); entrer(); } return; }
    if (sommaire && !sommaire.hidden) { if (e.key === "Escape") fermeSommaire(); return; }
    if (e.key.toLowerCase() === "f") { document.fullscreenElement ? document.exitFullscreen() : racine.requestFullscreen?.(); return; }
    if (!LIBRE && !aLaMain()) return;
    if (["ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); avance(); }
    else if (["ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); recule(); }
    else if (e.key === "Home") LIBRE ? va(0, 0) : mene(0, 0);
    else if (e.key === "End") LIBRE ? va(diapos.length - 1, 0) : mene(diapos.length - 1, 0);
  });
  nav?.querySelector("#nav-prec").addEventListener("click", e => { recule(); e.currentTarget.blur(); });
  nav?.querySelector("#nav-suiv").addEventListener("click", e => { avance(); e.currentTarget.blur(); });
  nav?.querySelector("#nav-menu").addEventListener("click", ouvreSommaire);
  choix?.querySelector("#choix-suite").addEventListener("click", e => { choisit(false); e.currentTarget.blur(); });
  let tx = null, ty = 0;
  addEventListener("touchstart", e => { tx = e.target.closest?.("#sommaire, #nav, #choix, .lecteur") ? null : e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  addEventListener("touchend", e => {
    if (tx === null || !entre || !(LIBRE || aLaMain()) || (sommaire && !sommaire.hidden)) { tx = null; return; }
    const dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) dx < 0 ? avance() : recule();
    tx = null;
  });
}

/* ---------- Le jeu, dans le diaporama ----------
   Le jeu ne garde un membre connecté que si la page affichée dans l'onglet porte le même nom de domaine que lui.
   Le diaporama est donc aussi servi par une « enveloppe » (ENVELOPPE, voir le dossier enveloppe/) : une page sous le nom
   de domaine du jeu, qui affiche le diaporama et, par-dessus, le jeu quand on clique sur « Jouer ».
   Sans enveloppe (adresse avec « ?seul », essai en local), le jeu s'ouvre à côté : dans une petite fenêtre posée par-dessus
   sur ordinateur, dans un nouvel onglet sur téléphone. Dans tous les cas, chacun joue avec son propre compte.
   En direct, la régie peut aussi afficher le jeu chez tous les spectateurs, puis le refermer (commandeJeu). */
const ENVELOPPE = "https://diapo.whitecadae.fr";
let dansEnveloppe = false, jeuVoulu = false, jeuCommande = false;
// Ne transmet que les changements voulus par la régie, et rien avant « Entrer ». Un spectateur qui ouvre ou ferme le jeu lui-même n'est pas contrarié.
function accordeJeu() {
  if (!dansEnveloppe || !entre || jeuCommande === jeuVoulu) return;
  jeuCommande = jeuVoulu;
  parent.postMessage({ type: jeuVoulu ? "jeu" : "ferme" }, ENVELOPPE);
}
function commandeJeu(ouvert) { jeuVoulu = ouvert === true; accordeJeu(); }
if (!APERCU && parent !== window) {
  addEventListener("message", e => { if (e.origin === ENVELOPPE && e.source === parent && e.data?.type === "enveloppe") { dansEnveloppe = true; accordeJeu(); } });
  parent.postMessage({ type: "diaporama" }, ENVELOPPE); // l'enveloppe répond « enveloppe ». Toute autre page ne reçoit rien.
}
// « Cohérence interne profonde » : en mode libre, on entre dans la diapo suivante. En direct, c'est le choix du spectateur (voir plus haut).
if (!APERCU) document.querySelectorAll(".f-porte").forEach(b => b.addEventListener("click", () => {
  if (!invitee(diapos[courant])) return;
  if (LIBRE) suivant(); else choisit(true);
}));
document.querySelectorAll("a.jouer").forEach(lien => lien.addEventListener("click", e => {
  if (dansEnveloppe) { e.preventDefault(); parent.postMessage({ type: "jeu" }, ENVELOPPE); return; }
  if (!matchMedia("(pointer: fine)").matches || screen.availWidth < 900) return;
  const l = Math.min(520, screen.availWidth - 80), h = Math.min(880, screen.availHeight - 80);
  const x = Math.round((screen.availLeft || 0) + screen.availWidth - l - 40), y = Math.round((screen.availTop || 0) + (screen.availHeight - h) / 2);
  if (window.open(lien.href, lien.target, `popup,width=${l},height=${h},left=${x},top=${y}`)) e.preventDefault();
}));

/* ---------- Synchronisation ---------- */
function applique(e, anime = true) {
  const index = diapos.findIndex(d => d.id === e.slide);
  if (index < 0) return;
  va(index, e.step | 0, anime);
  commandeVideo(e.video);
  commandeJeu(e.jeu);
}

if (APERCU) {
  // Dans la régie, l'aperçu reçoit l'état directement, sans passer par le serveur.
  addEventListener("message", e => {
    if (e.origin !== location.origin || !e.data || e.data.type !== "etat") return;
    applique(e.data, e.data.anime !== false);
  });
} else if (DIRECT) {
  // En direct, la page demande régulièrement au serveur où en est la présentation.
  let premier = true, enCours = false, attente = 0;
  // Le serveur n'est interrogé que de temps en temps. Si la suite arrive trop tôt, on laisse à la diapo de passage
  // le temps d'être vue avant de la quitter.
  const recoit = (e, anime) => {
    clearTimeout(attente);
    const reste = tenue - performance.now();
    if (anime && reste > 0 && diapos[courant + 1]?.id === e.slide) attente = setTimeout(() => applique(e, true), reste);
    else applique(e, anime);
  };
  const sonde = async () => {
    if (enCours || document.hidden) return;
    enCours = true;
    const debut = performance.now();
    try {
      const r = await fetch("/api/etat", { cache: "no-store" });
      if (r.ok) {
        const e = await r.json();
        // Un relevé commencé pendant que le spectateur envoie sa propre diapo est ignoré : il la ferait revenir en arrière.
        if (e && e.rev > revRecue && debut >= calme) {
          // À l'ouverture, on ne rejoint la présentation que si elle est en cours.
          if (!premier || Date.now() - e.rev < 6 * 3600e3) { main = e.main === "spectateur" ? "spectateur" : "regie"; recoit(e, !premier); }
          revRecue = e.rev;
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
  parent.postMessage({ type: "deck", diapos: diapos.map(d => ({ id: d.id, titre: d.titre, max: d.max, textes: d.textes, passe: d.passe, dans: d.dans })) }, location.origin);
}
})();
