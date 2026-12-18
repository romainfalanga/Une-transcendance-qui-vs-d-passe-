import { getStore } from "@netlify/blobs";
import { randomInt } from "node:crypto";

// Les deux codes d'accès à la présentation. Ils sont tirés au hasard par le serveur, gardés dans le
// stockage du site et montrés uniquement dans la régie. Ils ne sont écrits nulle part dans ce dépôt.
//   direct : la page suit la régie.   libre : chacun avance à son rythme.
export type Codes = { direct: string; libre: string };

// Ni O ni 0, ni I ni L ni 1 : aucun caractère ne se confond avec un autre quand on dicte le code.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const LONGUEUR = 6;

const magasin = () => getStore({ name: "presentation", consistency: "strong" });
const tire = () => Array.from({ length: LONGUEUR }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

// On accepte le code tapé en minuscules, avec des espaces ou des tirets.
export const normalise = (code: unknown) => String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 2 * LONGUEUR);

export async function codesEnregistres(): Promise<Codes | null> {
  const codes = (await magasin().get("acces", { type: "json" })) as Codes | null;
  return codes?.direct && codes?.libre ? codes : null;
}

export async function nouveauxCodes(): Promise<Codes> {
  const direct = tire();
  let libre = tire();
  while (libre === direct) libre = tire();
  const codes = { direct, libre };
  await magasin().setJSON("acces", codes);
  return codes;
}
