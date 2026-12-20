import { getStore } from "@netlify/blobs";
import { cleValide, json } from "../lib/cle.mts";

// Où en est la présentation : la diapo affichée, l'étape dans cette diapo, la vidéo, et le jeu (affiché ou non par-dessus la dernière diapo).
// Tout le monde peut lire cet état. La régie, avec son code, le change. « main » dit qui mène : la régie, ou le spectateur du direct,
// qui ne prend la main qu'aux moments prévus (voir main.mts et lib/main.mjs).
const DEPART = { slide: "video", step: 0, video: { lecture: false, depuis: 0 }, jeu: false, rev: 0, main: "regie" };

export default async (req: Request) => {
  const magasin = getStore({ name: "presentation", consistency: "strong" });

  if (req.method === "GET") {
    const etat = (await magasin.get("etat", { type: "json" })) ?? DEPART;
    // Le réseau de Netlify garde la réponse une seconde : même avec beaucoup de spectateurs,
    // la fonction n'est appelée qu'environ une fois par seconde.
    return json(etat, 200, {
      "cache-control": "public, max-age=0, must-revalidate",
      "netlify-cdn-cache-control": "public, s-maxage=1",
    });
  }

  if (req.method === "POST") {
    if (!cleValide(req)) return json({ erreur: "Code de régie incorrect" }, 401);
    let recu: any;
    try { recu = await req.json(); } catch { return json({ erreur: "Requête illisible" }, 400); }
    const slide = String(recu?.slide ?? "");
    const step = Number(recu?.step);
    if (!/^[a-z0-9-]{1,40}$/.test(slide) || !Number.isInteger(step) || step < 0 || step > 50)
      return json({ erreur: "État invalide" }, 400);
    const etat = {
      slide,
      step,
      video: { lecture: recu?.video?.lecture === true, depuis: Number.isInteger(recu?.video?.depuis) ? recu.video.depuis : 0 },
      jeu: recu?.jeu === true,
      rev: Date.now(),
      // La régie reprend la main dès qu'elle change de diapo. Pour lancer la musique ou à son ouverture, elle la laisse au spectateur.
      main: recu?.main === "spectateur" ? "spectateur" : "regie",
    };
    await magasin.setJSON("etat", etat);
    return json(etat);
  }

  return json({ erreur: "Méthode non prise en charge" }, 405);
};

export const config = { path: "/api/etat" };
