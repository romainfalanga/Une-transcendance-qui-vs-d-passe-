import { cleValide, json } from "../lib/cle.mts";
import { ancienCodeLibre } from "../lib/acces.mts";
import { DIAPOS, MOTEUR } from "../lib/contenu.mjs";
import { avecImages } from "../lib/images.mts";

// La porte d'entrée de la présentation : le serveur envoie les diapos et le moteur, sans code d'accès.
// Le lien décide du mode. « direct » : la page suit la régie. « libre » : chacun avance à son rythme.
// La régie, avec son code, reçoit le contenu pour ses aperçus.
export default async (req: Request) => {
  // La régie vérifie ainsi son code à l'ouverture.
  if (req.method === "GET") return cleValide(req) ? json({ regie: true }) : json({ erreur: "Code de régie incorrect" }, 401);
  if (req.method !== "POST") return json({ erreur: "Méthode non prise en charge" }, 405);

  let recu: any = null;
  try { recu = await req.json(); } catch {}
  const mode = cleValide(req) ? "apercu" : recu?.mode === "libre" || (await ancienCodeLibre(recu?.code)) ? "libre" : "direct";
  return json({ mode, diapos: await avecImages(DIAPOS), moteur: MOTEUR });
};

export const config = { path: "/api/acces" };
