// Rassemble le contenu de la présentation (diapos, moteur) dans un module que les fonctions du serveur importent.
// Netlify lance ce script à chaque mise en ligne (voir netlify.toml). À lancer aussi à la main pour tester en local.
import { readFile, writeFile } from "node:fs/promises";

const racine = new URL("../", import.meta.url);
const lis = chemin => readFile(new URL(chemin, racine), "utf8");

const [diapos, moteur] = await Promise.all([lis("contenu/diapos.html"), lis("contenu/deck.js")]);

const nombre = (diapos.match(/<section /g) || []).length;
await writeFile(new URL("netlify/lib/contenu.mjs", racine),
  "// Fichier produit par outils/assemble.mjs. Ne pas le modifier à la main.\n" +
  `export const DIAPOS = ${JSON.stringify(diapos)};\n` +
  `export const MOTEUR = ${JSON.stringify(moteur)};\n`);
console.log(`Contenu assemblé : ${nombre} diapos.`);
