// Quand le spectateur du direct a-t-il la main ? Deux moments seulement.
// – Sur une diapo qui ouvre sur une autre par un de ses mots (data-dans : « Comprendre son trouble » ouvre sur « Galaxie Vivante »),
//   il choisit : entrer dans cette diapo, ou la sauter et passer à celle d'après. Ensuite, la régie reprend la main.
// – À la dernière diapo, il peut aller où il veut, et il garde la main tant que la régie ne la reprend pas
//   (la régie la reprend dès qu'elle change de diapo). Le moteur des diapos applique la même règle pour afficher les boutons.

// Les diapos, dans l'ordre, lues dans le contenu : leur nom (data-id) et la diapo sur laquelle elles ouvrent (data-dans).
export function lisDiapos(html) {
  return [...html.matchAll(/<section\b[^>]*>/g)].map(([balise]) => ({
    id: balise.match(/\bdata-id="([^"]+)"/)?.[1] ?? "",
    dans: balise.match(/\bdata-dans="([^"]+)"/)?.[1] ?? "",
  })).filter(d => d.id);
}

// Où le spectateur peut aller depuis l'état donné. null : nulle part, la régie a la main.
export function permis(etat, diapos) {
  const ids = diapos.map(d => d.id);
  if (!ids.length) return null;
  if (etat?.main === "spectateur" || etat?.slide === ids[ids.length - 1]) return { libre: true, vers: ids };
  const invitee = diapos.find(d => d.dans && d.dans === etat?.slide);
  if (!invitee) return null;
  const n = ids.indexOf(invitee.id);
  return { libre: false, vers: [invitee.id, ids[n + 1]].filter(Boolean) };
}

// Le nouvel état si la demande du spectateur est permise, sinon null.
export function demandeSpectateur(etat, diapos, recu, maintenant) {
  const p = permis(etat, diapos);
  const slide = String(recu?.slide ?? ""), step = Number(recu?.step ?? 0);
  if (!p || !p.vers.includes(slide) || !Number.isInteger(step) || step < 0 || step > 50) return null;
  return {
    slide,
    step: p.libre ? step : 0,
    // La vidéo et la musique ne se lancent pas toutes seules : chacun peut les lire chez soi, ou la régie les lancer.
    video: { lecture: false, depuis: Number.isInteger(etat?.video?.depuis) ? etat.video.depuis : 0 },
    jeu: false,
    rev: maintenant,
    main: p.libre ? "spectateur" : "regie",
  };
}
