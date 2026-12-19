import { getStore } from "@netlify/blobs";

// Les images privées de la présentation (la photo d'un document personnel, par exemple) ne sont pas dans ce dépôt,
// qui est lisible par tout le monde. Elles sont gardées dans le stockage du site, déposées avec le code de régie
// (voir netlify/functions/image.mts), et glissées dans les diapos au moment où le serveur les envoie.
// Dans contenu/diapos.html, une image privée s'écrit : <img data-image="nom" alt="…">
const magasin = () => getStore({ name: "presentation", consistency: "strong" });
const cle = (nom: string) => `image/${nom}`;

export const NOM_IMAGE = /^[a-z0-9-]{1,40}$/;
export const TYPES_IMAGE = ["image/jpeg", "image/png", "image/webp"];
export const POIDS_MAX = 1_500_000; // octets

export const deposeImage = (nom: string, type: string, octets: ArrayBuffer) =>
  magasin().set(cle(nom), `data:${type};base64,${Buffer.from(octets).toString("base64")}`);
export const retireImage = (nom: string) => magasin().delete(cle(nom));
export async function listeImages(): Promise<string[]> {
  const { blobs } = await magasin().list({ prefix: "image/" });
  return blobs.map(b => b.key.slice("image/".length));
}

// Les images changent rarement : on les garde une minute en mémoire pour ne pas relire le stockage à chaque visiteur.
const memoire = new Map<string, { jusque: number; donnees: string | null }>();
async function image(nom: string): Promise<string | null> {
  const connue = memoire.get(nom);
  if (connue && connue.jusque > Date.now()) return connue.donnees;
  let donnees: string | null = null;
  try { donnees = await magasin().get(cle(nom)); } catch { /* stockage indisponible : la diapo s'affiche sans l'image */ }
  if (donnees && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(donnees)) donnees = null;
  memoire.set(nom, { jusque: Date.now() + 60_000, donnees });
  return donnees;
}
export const oublieImage = (nom: string) => memoire.delete(nom);

// Remplace chaque data-image="nom" par l'image elle-même. Une image absente laisse la balise sans src : la diapo la cache.
export async function avecImages(diapos: string): Promise<string> {
  const noms = [...new Set([...diapos.matchAll(/data-image="([a-z0-9-]{1,40})"/g)].map(m => m[1]))];
  const trouvees = new Map(await Promise.all(noms.map(async nom => [nom, await image(nom)] as const)));
  return diapos.replace(/data-image="([a-z0-9-]{1,40})"/g, (tout, nom) => {
    const donnees = trouvees.get(nom);
    return donnees ? `src="${donnees}" ${tout}` : tout;
  });
}
