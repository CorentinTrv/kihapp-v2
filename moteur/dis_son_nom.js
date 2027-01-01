// Kihapp, moteur/dis_son_nom.js : la série de « Dis son nom ». Module pur, le hasard est reçu (creerAlea). Rien n'est gardé :
// ni progression, ni record. Chaque geste une fois, dans un ordre mélangé, avec ses quatre noms mélangés ; un geste raté
// revient une fois, après les dix, dans l'ordre des erreurs ; le score compte la première réponse.

import { melanger } from './aleatoire.js';

const question = ({ id, faux }, alea, rattrapage = false) => ({ id, faux, choix: melanger([id, ...faux], alea), rattrapage, choisi: null });

export const composerSerie = (gestes, alea) => ({ questions: melanger(gestes, alea).map((g) => question(g, alea)), rang: 0 });

/** La question à montrer, ou null à la fin. */
export const questionCourante = (serie) => serie.questions[serie.rang] ?? null;

/** La réponse à la question courante (une seule compte). Un geste raté la première fois revient à la fin. */
export function repondre(serie, choisi, alea) {
  const q = questionCourante(serie);
  if (!q || q.choisi !== null) return serie;
  const questions = [...serie.questions];
  questions[serie.rang] = { ...q, choisi };
  if (choisi !== q.id && !q.rattrapage) questions.push(question(q, alea, true));
  return { ...serie, questions };
}

export const suivante = (serie) => ({ ...serie, rang: serie.rang + 1 });

/** Le geste courant ne peut pas se montrer : il quitte la série (compteur et score se lisent sur le nouveau total). */
export function retirer(serie) {
  const { id } = questionCourante(serie);
  const autre = (q) => q.id !== id;
  return { questions: serie.questions.filter(autre), rang: serie.questions.slice(0, serie.rang).filter(autre).length };
}

/** { bons, total, aRevoir } : sur les premières réponses seulement ; aRevoir dans l'ordre des erreurs. */
export function bilan(serie) {
  const premieres = serie.questions.filter((q) => !q.rattrapage);
  const aRevoir = premieres.filter((q) => q.choisi !== q.id).map((q) => q.id);
  return { bons: premieres.length - aRevoir.length, total: premieres.length, aRevoir };
}
