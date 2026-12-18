import { getStore } from "@netlify/blobs";
import { cleValide, json } from "../lib/cle.mts";
import { NOTES } from "../lib/contenu.mjs";

// Les notes de la régie (ce qu'il y a à dire sur chaque diapo) : le texte d'origine, et les notes modifiées
// depuis la régie. Elles ne sont lisibles et modifiables qu'avec le code de régie.
export default async (req: Request) => {
  if (!cleValide(req)) return json({ erreur: "Code de régie incorrect" }, 401);
  const magasin = getStore({ name: "presentation", consistency: "strong" });
  const notes: Record<string, string> = (await magasin.get("notes", { type: "json" })) ?? {};

  if (req.method === "GET") return json({ notes, origine: NOTES });

  if (req.method === "POST") {
    let recu: any;
    try { recu = await req.json(); } catch { return json({ erreur: "Requête illisible" }, 400); }
    const id = String(recu?.id ?? "");
    const texte = String(recu?.texte ?? "");
    if (!/^[a-z0-9-]{1,40}$/.test(id) || texte.length > 6000) return json({ erreur: "Note invalide" }, 400);
    if (texte.trim()) notes[id] = texte; else delete notes[id]; // une note vide rétablit le texte d'origine
    await magasin.setJSON("notes", notes);
    return json({ notes });
  }

  return json({ erreur: "Méthode non prise en charge" }, 405);
};

export const config = { path: "/api/notes" };
