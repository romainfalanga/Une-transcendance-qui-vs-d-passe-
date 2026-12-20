// L'enveloppe du diaporama : une seule page, servie à l'adresse https://diapo.whitecadae.fr.
//
// Pourquoi elle existe. Le jeu (https://whitecadae.fr) ne garde un membre connecté que si la page affichée dans
// l'onglet porte le même nom de domaine que lui. Le diaporama, lui, est hébergé ailleurs (Netlify).
// Cette page porte donc le nom de domaine du jeu et affiche deux cadres : le diaporama, et par-dessus, à la demande,
// le jeu. Chacun s'y connecte avec son propre compte, sans quitter le diaporama.
//
// Elle ne contient rien d'autre : ni diapos, ni donnée. Il n'y a pas de code d'accès : le lien décide du mode.
//   https://diapo.whitecadae.fr/        en direct, la page suit la régie
//   https://diapo.whitecadae.fr/libre   chacun avance à son rythme

const DIAPORAMA = "https://une-transcendance-qui-vous-depasse.netlify.app";
const JEU = "https://whitecadae.fr";

const SCRIPT = `
const DIAPORAMA = ${JSON.stringify(DIAPORAMA)}, JEU = ${JSON.stringify(JEU)};
const diaporama = document.getElementById("diaporama"), volet = document.getElementById("jeu"), cadre = document.getElementById("cadre-jeu"), retour = document.getElementById("retour");

// Le mode est transmis au diaporama. Un ancien lien porte encore un code (#code=…) : il est transmis tel quel.
diaporama.src = DIAPORAMA + "/" + (location.pathname === "/libre" ? "#libre" : location.hash);
// Le clavier (flèches, espace) doit arriver au diaporama sans qu'on ait à cliquer dedans.
diaporama.addEventListener("load", () => { if (volet.hidden) diaporama.focus(); });

async function ouvre() {
  if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  if (cadre.dataset.charge !== "oui") { cadre.src = JEU + "/"; cadre.dataset.charge = "oui"; }
  volet.hidden = false;
  retour.focus();
}
// En revenant au diaporama, le jeu est déchargé : une musique lancée dans le jeu s'arrête. Le compte reste connecté.
function ferme() {
  volet.hidden = true;
  cadre.src = "about:blank"; cadre.dataset.charge = "non";
  diaporama.focus();
}
retour.addEventListener("click", ferme);
addEventListener("keydown", e => { if (e.key === "Escape" && !volet.hidden) ferme(); });

// Seul le diaporama, dans son cadre, peut demander l'ouverture du jeu, ou sa fermeture quand la régie le décide.
addEventListener("message", e => {
  if (e.origin !== DIAPORAMA || e.source !== diaporama.contentWindow) return;
  if (e.data && e.data.type === "diaporama") e.source.postMessage({ type: "enveloppe" }, DIAPORAMA);
  if (e.data && e.data.type === "jeu") ouvre();
  if (e.data && e.data.type === "ferme" && !volet.hidden) ferme();
});
`;

const PAGE = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>Une transcendance qui vous dépasse</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%230c0f1d'/%3E%3Cg stroke='%23d9b56a' stroke-width='1.4' fill='none'%3E%3Crect x='7' y='7' width='18' height='18'/%3E%3Crect x='7' y='7' width='18' height='18' transform='rotate(45 16 16)'/%3E%3C/g%3E%3C/svg%3E">
<style>
  html, body { height: 100%; margin: 0; background: #0c0f1d; overflow: hidden; }
  iframe { border: 0; display: block; }
  #diaporama { position: fixed; inset: 0; width: 100%; height: 100%; }
  #jeu { position: fixed; inset: 0; z-index: 2; display: flex; flex-direction: column; gap: 10px; box-sizing: border-box;
    padding: max(14px, env(safe-area-inset-top)) max(4vw, env(safe-area-inset-right)) max(14px, env(safe-area-inset-bottom)) max(4vw, env(safe-area-inset-left));
    background: rgba(7, 9, 19, .78); -webkit-backdrop-filter: blur(6px); backdrop-filter: blur(6px); }
  #jeu[hidden] { display: none; }
  #barre { display: flex; align-items: center; gap: 14px; flex: none; font: 500 15px/1.2 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; color: #b3b6c9; }
  #retour { font: inherit; font-weight: 600; color: #0c0f1d; background: #d9b56a; border: 0; border-radius: 999px; padding: 11px 20px; cursor: pointer; }
  #retour:hover, #retour:focus-visible { background: #f0d08a; outline: none; }
  #barre span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #barre a { color: #d9b56a; white-space: nowrap; }
  #cadre-jeu { flex: 1; min-height: 0; width: 100%; border-radius: 14px; background: #0d0d10; box-shadow: 0 0 0 1px rgba(217, 181, 106, .45), 0 20px 60px rgba(0, 0, 0, .6); }
  @media (max-width: 700px) {
    #jeu { padding: max(8px, env(safe-area-inset-top)) 0 0; gap: 8px; }
    #barre { padding: 0 10px; font-size: 14px; }
    #barre span { display: none; }
    #barre a { margin-left: auto; }
    #cadre-jeu { border-radius: 0; box-shadow: none; }
  }
</style>
</head>
<body>
<iframe id="diaporama" title="Le diaporama" allow="autoplay; fullscreen" allowfullscreen></iframe>
<div id="jeu" hidden role="dialog" aria-label="White Cadae, l'escape game">
  <div id="barre">
    <button type="button" id="retour">← Retour au diaporama</button>
    <span>White Cadae · Escape Game Orange</span>
    <a href="${JEU}" target="_blank" rel="noopener">Ouvrir à part ↗</a>
  </div>
  <iframe id="cadre-jeu" title="White Cadae" allow="autoplay; fullscreen; encrypted-media; picture-in-picture; clipboard-write; web-share; screen-wake-lock" allowfullscreen></iframe>
</div>
<script>${SCRIPT}</script>
</body>
</html>
`;

// La politique de sécurité n'autorise que ce script-là (par son empreinte) et que ces deux cadres-là.
let entetes;
async function prepareEntetes() {
  const empreinte = btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(SCRIPT)))));
  return {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-cache",
    "content-security-policy": `default-src 'none'; script-src 'sha256-${empreinte}'; style-src 'unsafe-inline'; img-src data:; frame-src ${DIAPORAMA} ${JEU}; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`,
    "x-content-type-options": "nosniff",
    "referrer-policy": "strict-origin-when-cross-origin",
    "x-robots-tag": "noindex, nofollow",
  };
}

export default {
  async fetch(requete) {
    const url = new URL(requete.url);
    if (requete.method !== "GET" && requete.method !== "HEAD") return new Response("Méthode non prise en charge", { status: 405 });
    if (url.pathname !== "/" && url.pathname !== "/libre") return new Response("Page introuvable", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": "noindex" } });
    entetes ??= await prepareEntetes();
    return new Response(requete.method === "HEAD" ? null : PAGE, { headers: entetes });
  },
};
