import { cleValide, json } from "../lib/cle.mts";
import { codesEnregistres, normalise } from "../lib/acces.mts";
import { DIAPOS, MOTEUR } from "../lib/contenu.mjs";

// La porte d'entrée de la présentation : en échange d'un code valide, le serveur envoie les diapos et le moteur.
// Le code décide du mode. La régie, avec son propre code, reçoit le contenu pour ses aperçus.
export default async (req: Request) => {
  if (req.method !== "POST") return json({ erreur: "Méthode non prise en charge" }, 405);
  const contenu = { diapos: DIAPOS, moteur: MOTEUR };
  if (cleValide(req)) return json({ mode: "apercu", ...contenu });

  let recu: any;
  try { recu = await req.json(); } catch { return json({ erreur: "Requête illisible" }, 400); }
  const code = normalise(recu?.code);
  const codes = code ? await codesEnregistres() : null;
  if (codes && code === codes.direct) return json({ mode: "direct", ...contenu });
  if (codes && code === codes.libre) return json({ mode: "libre", ...contenu });
  return json({ erreur: "Code incorrect" }, 401);
};

export const config = { path: "/api/acces" };
