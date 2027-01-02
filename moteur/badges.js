// Kihapp 2, moteur/badges.js : le compte des badges « La peinture » (lot 1). Module PUR : l'état et le jour sont reçus,
// rien n'est écrit (ecrans/session.js s'en charge).
//
//   etat.badges = { 't1-02': { n, d, a } }   champ de tête facultatif, schéma 3 inchangé
//
// Par mouvement : `n` les jours gagnés (ne baisse jamais), `d` le dernier jour d'une première réponse, juste OU fausse
// (sans lui, se tromper le matin puis réussir à midi donnerait le jour), `a` le dernier palier annoncé (absent : 0).

import { ELEMENTS } from "../contenu/elements.js";

const MOUVEMENTS = new Set(ELEMENTS.filter((e) => e.categorie === "mouvement").map((e) => e.id));

/** L'entrée d'un mouvement. Absente ou abîmée, elle vaut 0 jour. */
export function lireBadge(etat, id) {
  const badge = etat.badges?.[id];
  return Number.isInteger(badge?.n) && badge.n >= 0 ? badge : { n: 0 };
}

/** Les jours gagnés, tous mouvements confondus. */
export const joursGagnes = (etat) => Object.keys(etat.badges ?? {}).reduce((somme, id) => somme + lireBadge(etat, id).n, 0);

/**
 * La première réponse d'un exercice sur ce mouvement, ce jour-là. Rend l'état reçu, tel quel, si l'id n'est pas un
 * mouvement ou si le jour est déjà pris. `d` est comparé par « différent », pas « plus ancien » : un téléphone réglé un
 * jour en 2030 ne bloque pas tout jusqu'en 2030.
 */
export function noterLeJour(etat, id, juste, jour) {
  if (!MOUVEMENTS.has(id)) return etat;
  const badge = lireBadge(etat, id);
  if (badge.d === jour) return etat;
  return { ...etat, badges: { ...etat.badges, [id]: { ...badge, n: badge.n + (juste ? 1 : 0), d: jour } } };
}

// ---- Les paliers, et la fenêtre qui les annonce (lot 3) -------------------------------------------------------------

export const PALIERS = [50, 100, 200];

/** Le dernier palier atteint avec n jours : 0, 50, 100 ou 200. */
export const palierDe = (n) => PALIERS.findLast((p) => n >= p) ?? 0;

/** Le palier à atteindre après n jours, ou null à l'or. */
export const palierSuivant = (n) => PALIERS.find((p) => n < p) ?? null;

/** Les mouvements dont le palier atteint dépasse le dernier annoncé (`a`), dans l'ordre du poomsae. */
export const enAttente = (etat) => [...MOUVEMENTS].filter((id) => {
  const { n, a } = lireBadge(etat, id);
  return palierDe(n) > (Number.isInteger(a) ? a : 0);
});

/** Inscrit comme annoncé le palier atteint de chacun de ces mouvements. */
export function annoncer(etat, ids) {
  const annonces = ids.map((id) => [id, { ...lireBadge(etat, id), a: palierDe(lireBadge(etat, id).n) }]);
  return { ...etat, badges: { ...etat.badges, ...Object.fromEntries(annonces) } };
}
