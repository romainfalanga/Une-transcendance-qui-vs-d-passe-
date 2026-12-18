// Rassemble le contenu de la présentation (diapos, moteur, notes) dans un module que les fonctions du serveur importent.
// Ce contenu n'est pas dans le dossier public : le serveur ne l'envoie qu'en échange d'un code valide.
// Netlify lance ce script à chaque mise en ligne (voir netlify.toml). À lancer aussi à la main pour tester en local.
import { readFile, writeFile } from "node:fs/promises";

const racine = new URL("../", import.meta.url);
const lis = chemin => readFile(new URL(chemin, racine), "utf8");

const [diapos, moteur] = await Promise.all([lis("contenu/diapos.html"), lis("contenu/deck.js")]);
const { default: notes } = await import(new URL("contenu/notes.mjs", racine));

const nombre = (diapos.match(/<section /g) || []).length;
await writeFile(new URL("netlify/lib/contenu.mjs", racine),
  "// Fichier produit par outils/assemble.mjs. Ne pas le modifier à la main.\n" +
  `export const DIAPOS = ${JSON.stringify(diapos)};\n` +
  `export const MOTEUR = ${JSON.stringify(moteur)};\n` +
  `export const NOTES = ${JSON.stringify(notes)};\n`);
console.log(`Contenu assemblé : ${nombre} diapos, ${Object.keys(notes).length} fiches de notes.`);
