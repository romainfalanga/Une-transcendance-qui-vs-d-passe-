import { getStore } from "@netlify/blobs";

// La présentation s'ouvrait autrefois avec un code d'accès. Il n'y en a plus : le lien suffit.
// Les anciens liens (…/#code=XXXXXX) continuent de fonctionner. Celui du mode libre ouvre encore le mode libre :
// c'est le seul usage qui reste de l'ancien code, gardé dans le stockage du site et écrit nulle part dans ce dépôt.
export async function ancienCodeLibre(code: unknown): Promise<boolean> {
  const saisi = String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  if (!saisi) return false;
  try {
    const anciens = (await getStore({ name: "presentation", consistency: "strong" }).get("acces", { type: "json" })) as { libre?: string } | null;
    return !!anciens?.libre && saisi === anciens.libre;
  } catch { return false; }
}
