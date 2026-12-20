import { cleValide, json } from "../lib/cle.mts";
import { NOM_IMAGE, POIDS_MAX, TYPES_IMAGE, deposeImage, listeImages, oublieImage, retireImage } from "../lib/images.mts";

// Dépôt des images gardées hors du dépôt, avec le code de régie uniquement.
//   GET    /api/image             la liste des images déposées
//   PUT    /api/image?nom=lettre  dépose ou remplace une image (le corps de la requête est le fichier)
//   DELETE /api/image?nom=lettre  la retire
// Ces images n'ont pas d'adresse à elles : elles ne partent qu'à l'intérieur des diapos (voir netlify/functions/acces.mts).
// La présentation s'ouvrant sans code d'accès, une image placée dans une diapo est visible par toute personne qui a le lien.
export default async (req: Request) => {
  if (!cleValide(req)) return json({ erreur: "Code de régie incorrect" }, 401);
  if (req.method === "GET") return json({ images: await listeImages() });

  const nom = new URL(req.url).searchParams.get("nom") ?? "";
  if (!NOM_IMAGE.test(nom)) return json({ erreur: "Nom d'image invalide" }, 400);

  if (req.method === "PUT") {
    const type = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!TYPES_IMAGE.includes(type)) return json({ erreur: "Type d'image non pris en charge" }, 415);
    const octets = await req.arrayBuffer();
    if (!octets.byteLength || octets.byteLength > POIDS_MAX) return json({ erreur: "Image vide ou trop lourde" }, 413);
    await deposeImage(nom, type, octets);
    oublieImage(nom);
    return json({ nom, octets: octets.byteLength });
  }

  if (req.method === "DELETE") {
    await retireImage(nom);
    oublieImage(nom);
    return json({ nom, retiree: true });
  }

  return json({ erreur: "Méthode non prise en charge" }, 405);
};

export const config = { path: "/api/image" };
