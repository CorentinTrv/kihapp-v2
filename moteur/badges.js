// Kihapp 2, moteur/badges.js : le compte des badges « La peinture » (lot 1). Module PUR : l'état et le jour sont reçus,
// rien n'est écrit (ecrans/session.js s'en charge).
//
//   etat.badges = { 't1-02': { n, d, a, j: { le, p } } }   champ de tête facultatif, schéma 3 inchangé
//
// Par mouvement : `n` les points gagnés (ne baisse jamais ; un « jour » de la v2 vaut un point), `a` le dernier palier
// annoncé (absent : 0), `j` les points du jour : `p` points gagnés le jour `le`. Une faute n'écrit rien.
// `d` est écrit comme aujourd'hui pour la v2 seule (retour en arrière) : la v3 ne le lit pas.

import { ELEMENTS } from "../contenu/elements.js";

const MOUVEMENTS = new Set(ELEMENTS.filter((e) => e.categorie === "mouvement").map((e) => e.id));

/** L'entrée d'un mouvement. Absente ou abîmée, elle vaut 0 point. */
export function lireBadge(etat, id) {
  const badge = etat.badges?.[id];
  return Number.isInteger(badge?.n) && badge.n >= 0 ? badge : { n: 0 };
}

/** Les points gagnés, tous mouvements confondus. */
export const pointsGagnes = (etat) => Object.keys(etat.badges ?? {}).reduce((somme, id) => somme + lireBadge(etat, id).n, 0);

export const POINTS_PAR_JOUR = 3;

/** Les points de ce jour-là sur ce mouvement. Absents, abîmés ou d'un autre jour (dans les deux sens) : 0. */
export function pointsDuJour(etat, id, jour) {
  const j = lireBadge(etat, id).j;
  return j?.le === jour && Number.isInteger(j.p) && j.p >= 0 && j.p <= POINTS_PAR_JOUR ? j.p : 0;
}

/**
 * La première réponse d'un exercice sur ce mouvement, ce jour-là. Rend { etat, issue } : 'point' (gagné, à écrire),
 * 'plein' (déjà trois aujourd'hui) ou null (faute, ou pas un mouvement). Hors « point », l'état reçu est rendu tel quel.
 */
export function noterUnPoint(etat, id, juste, jour) {
  if (!juste || !MOUVEMENTS.has(id)) return { etat, issue: null };
  const p = pointsDuJour(etat, id, jour);
  if (p === POINTS_PAR_JOUR) return { etat, issue: 'plein' };
  const badge = lireBadge(etat, id);
  const note = { ...badge, n: badge.n + 1, d: jour, j: { le: jour, p: p + 1 } };
  return { etat: { ...etat, badges: { ...etat.badges, [id]: note } }, issue: 'point' };
}

/** Le bilan d'une partie de « Et après ? » ou d'une leçon, pour la pastille de fin : l'écran ne recompte pas. */
export const AUCUN_POINT = { gagnes: 0, pleins: 0 };
export const compterLIssue = (total, issue) => ({
  gagnes: total.gagnes + (issue === 'point'), pleins: total.pleins + (issue === 'plein'),
});

// ---- Les paliers, et la fenêtre qui les annonce (lot 3) -------------------------------------------------------------

export const PALIERS = [30, 65, 100];

/** Le dernier palier atteint avec n points : 0, 30, 65 ou 100. */
export const palierDe = (n) => PALIERS.findLast((p) => n >= p) ?? 0;

/** Le palier à atteindre après n points, ou null à l'or. */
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
