import { cleValide, json } from "../lib/cle.mts";
import { codesEnregistres, nouveauxCodes } from "../lib/acces.mts";

// Les deux codes d'accès, pour la régie uniquement. Ils sont créés à la première ouverture de la régie.
// Un envoi (POST) les remplace : les anciens codes ne fonctionnent plus pour les nouveaux arrivants.
export default async (req: Request) => {
  if (!cleValide(req)) return json({ erreur: "Code de régie incorrect" }, 401);
  if (req.method === "GET") return json((await codesEnregistres()) ?? (await nouveauxCodes()));
  if (req.method === "POST") return json(await nouveauxCodes());
  return json({ erreur: "Méthode non prise en charge" }, 405);
};

export const config = { path: "/api/codes" };
