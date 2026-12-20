import { getStore } from "@netlify/blobs";
import { json } from "../lib/cle.mts";
import { DIAPOS } from "../lib/contenu.mjs";
import { lisDiapos, demandeSpectateur } from "../lib/main.mjs";

// Le spectateur du direct prend la main, sans code, mais seulement aux deux moments que permet la règle (voir lib/main.mjs) :
// le choix d'entrer dans « Galaxie Vivante » ou de la sauter, puis la navigation libre à partir de la dernière diapo.
const DIAPOS_LUES = lisDiapos(DIAPOS);

export default async (req: Request) => {
  if (req.method !== "POST") return json({ erreur: "Méthode non prise en charge" }, 405);
  let recu: any;
  try { recu = await req.json(); } catch { return json({ erreur: "Requête illisible" }, 400); }
  const magasin = getStore({ name: "presentation", consistency: "strong" });
  const etat = await magasin.get("etat", { type: "json" });
  const nouveau = demandeSpectateur(etat, DIAPOS_LUES, recu, Date.now());
  if (!nouveau) return json({ erreur: "La régie a la main", etat }, 403);
  await magasin.setJSON("etat", nouveau);
  return json(nouveau);
};

export const config = { path: "/api/main" };
