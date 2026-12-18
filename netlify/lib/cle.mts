import { createHash, timingSafeEqual } from "node:crypto";

// Le code de régie est une variable d'environnement du site Netlify (CLE_REGIE).
// Il n'est écrit nulle part dans ce dépôt.
declare const Netlify: { env: { get(nom: string): string | undefined } };

const empreinte = (texte: string) => createHash("sha256").update(texte).digest();

export function cleValide(req: Request): boolean {
  const attendue = Netlify.env.get("CLE_REGIE");
  const recue = req.headers.get("x-cle");
  if (!attendue || !recue) return false;
  return timingSafeEqual(empreinte(attendue), empreinte(recue));
}

export const json = (donnees: unknown, statut = 200, entetes: Record<string, string> = {}) =>
  new Response(JSON.stringify(donnees), {
    status: statut,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...entetes },
  });
