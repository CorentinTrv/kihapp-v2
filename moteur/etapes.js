// Kihapp 2, moteur/etapes.js : les étapes à débloquer (onglets et exercices).
// ====================================================================
// Module PUR : ni window, ni document, ni horloge. Le jour et la date du passage viennent de l'appelant.
//
// Une étape est ouverte si « Tout ouvrir » est allumé, si elle est inscrite dans l'état, ou si la progression l'ouvre. Rien
// ne se referme jamais : ce que la progression ouvre ne recule pas (mots vus, jours, unités ouvertes), et ce qui dépend du
// calendrier (le passage) s'inscrit dès qu'il ouvre.
//
//   etat.etapes = { ouvertes: [ids], annoncees: [ids] }   champ de tête facultatif, schéma 3 inchangé
//
// `ouvertes` : ce qui reste ouvert quoi qu'il arrive. `annoncees` : ce dont la fenêtre « Tu as débloqué » n'a plus à parler.
// Le champ absent veut dire « la question de la première ouverture n'a pas de réponse ». Une forme inconnue se lit comme
// absente ; un id inconnu est ignoré, jamais effacé.
// `contexte` : { jour, datePassage, elements, unites }, comme pour la mission du jour.

import { ecartJours } from "./dates.js";
import { etatUnites } from "./parcours_logique.js";
import { estVide, SCHEMA } from "./stockage.js";

/**
 * Les étapes, dans l'ordre. `ecrans` : les écrans gardés. S'ouvre par la progression : `mots` vus ou `jours` de leçon, ou
 * l'`unite` ouverte sur le chemin. `dans` : l'étape qui la contient. Une étape ajoutée par un lot futur portera `ajoutee`.
 */
export const ETAPES = [
  { id: "poomsae", ecrans: ["poomsae"], jours: 1 },
  { id: "reviser", ecrans: ["reviser", "examen", "examen-blanc", "lexique", "images", "sources"], mots: 8, jours: 2 },
  { id: "defis", ecrans: ["defis", "defi", "defi-fin"], mots: 14, jours: 4 },
  { id: "seance", ecrans: ["seance"], unite: "positions" },
  { id: "nom", ecrans: ["nom"], unite: "techniques", dans: "reviser" },
  { id: "dictee", ecrans: ["dictee", "et-apres"], unite: "taegeuk-il-jang", dans: "poomsae" },
];

/** À partir de ce nombre de jours avant le passage (compris), les exercices debout s'ouvrent sans attendre les unités. */
export const JOURS_AVANT_LE_PASSAGE = 14;
const PAR_LE_PASSAGE = ["seance", "nom", "dictee"];

/** L'étape qui garde cet écran, ou null (Apprendre, Moi, Réglages...). */
export const etapeDeLEcran = (ecran) => ETAPES.find((e) => e.ecrans.includes(ecran))?.id ?? null;

/** Le champ `etapes` s'il a ses deux listes, sinon null. */
export function lireEtapes(etat) {
  const champ = etat.etapes;
  return Array.isArray(champ?.ouvertes) && Array.isArray(champ?.annoncees) ? champ : null;
}

const enLectureSeule = (etat) => etat.schema > SCHEMA;
const toutOuvrir = (etat) => etat.reglages?.toutOuvrir === true;

// Ces étapes et celles qui les contiennent, dans l'ordre de la liste. Les ids inconnus sortent.
function emboitees(ids, etapes = ETAPES) {
  const voulues = new Set(ids);
  for (const e of etapes) if (e.dans && voulues.has(e.id)) voulues.add(e.dans);
  return etapes.filter((e) => voulues.has(e.id)).map((e) => e.id);
}

// Ce que le passage ouvre ce jour-là : il faut au moins une leçon finie (un cours au club seul ne suffit pas).
function parLePassage(etat, { jour, datePassage }) {
  const reste = ecartJours(jour, datePassage);
  const uneLecon = progresDe(etat).jours > 0; // appelé au lancement : rien ne doit lever
  return uneLecon && reste >= 0 && reste <= JOURS_AVANT_LE_PASSAGE ? PAR_LE_PASSAGE : [];
}

/** Ce qui compte pour les seuils : les mots vus, et les jours d'une leçon finie (un cours au club seul ne compte pas). */
export function progresDe(etat) {
  return {
    mots: Object.values(etat.elements).filter((e) => e.v > 0).length,
    jours: Object.values(etat.jours ?? {}).filter((marque) => marque.includes("l")).length,
  };
}

function parLaProgression(etat, contexte) {
  const { mots, jours } = progresDe(etat);
  const unites = etatUnites(etat, contexte.elements, contexte.unites);
  return ETAPES.filter((e) => mots >= e.mots || jours >= e.jours || unites.some((u) => u.id === e.unite && u.ouverte))
    .map((e) => e.id);
}

/** Les étapes ouvertes, dans l'ordre. Un état d'une version plus récente montre tout. */
export function ouvertes(etat, contexte) {
  if (enLectureSeule(etat) || toutOuvrir(etat)) return ETAPES.map((e) => e.id);
  return emboitees([...(lireEtapes(etat)?.ouvertes ?? []), ...parLaProgression(etat, contexte), ...parLePassage(etat, contexte)]);
}

/** « Pas à pas » : « Tout ouvrir » éteint et au moins une étape pas encore inscrite. */
export function pasAPas(etat) {
  const champ = lireEtapes(etat);
  return champ !== null && !enLectureSeule(etat) && !toutOuvrir(etat) && ETAPES.some((e) => !champ.ouvertes.includes(e.id));
}

/** La première étape fermée dans l'ordre, ou null quand tout est ouvert. */
export function prochaine(etat, contexte) {
  const o = ouvertes(etat, contexte);
  return ETAPES.find((e) => !o.includes(e.id))?.id ?? null;
}

/**
 * Inscrit ces étapes (et celles qui les contiennent) dans `ouvertes`, et dans `annoncees` sauf `annoncer: false`.
 * Rend { etat, ecrire } : l'état reçu tel quel quand il n'y manque rien.
 */
export function inscrire(etat, ids, { annoncer = true, etapes = ETAPES } = {}) {
  const champ = lireEtapes(etat);
  const voulues = emboitees(ids, etapes);
  const avec = (liste) => [...liste, ...voulues.filter((id) => !liste.includes(id))];
  const ouvertes = avec(champ?.ouvertes ?? []);
  const annoncees = annoncer ? avec(champ?.annoncees ?? []) : champ?.annoncees ?? [];
  const rien = champ !== null && ouvertes.length === champ.ouvertes.length && annoncees.length === champ.annoncees.length;
  return rien ? { etat, ecrire: false } : { etat: { ...etat, etapes: { ...champ, ouvertes, annoncees } }, ecrire: true };
}

/**
 * Le passage ouvre par le calendrier : ce qu'il ouvre s'inscrit aussitôt, sans être annoncé (la fenêtre le fera), sinon il
 * se refermerait le lendemain. Rien avant la réponse à la question. Rend { etat, ecrire }.
 */
export function inscrireLePassage(etat, contexte) {
  const ids = enLectureSeule(etat) || lireEtapes(etat) === null ? [] : parLePassage(etat, contexte);
  return ids.length ? inscrire(etat, ids, { annoncer: false }) : { etat, ecrire: false };
}

/**
 * Au lancement, et avant d'écrire une progression qui en remplace une autre. Rend { etat, ecrire, question } :
 * - champ absent et déjà commencé (le contraire d'estVide, la même règle que les protections) : tout ouvert et annoncé ;
 * - champ absent et rien de fait : `question`, rien n'est écrit ;
 * - champ sain : une étape ajoutée depuis s'inscrit chez qui a toutes les autres.
 * Un état d'une version plus récente n'est jamais écrit.
 */
export function preparer(etat, etapes = ETAPES) {
  const rien = { etat, ecrire: false, question: false };
  if (enLectureSeule(etat)) return rien;
  const champ = lireEtapes(etat);
  if (champ === null && estVide(etat)) return { ...rien, question: true };
  const aTout = champ === null || etapes.every((e) => e.ajoutee || champ.ouvertes.includes(e.id));
  if (!aTout) return rien;
  const ids = etapes.filter((e) => champ === null || e.ajoutee).map((e) => e.id);
  return ids.length ? { ...inscrire(etat, ids, { etapes }), question: false } : rien;
}

/** La réponse à « Tu débutes ? » : « Oui, pas à pas » (faux) ou « Non, ouvre-moi tout » (vrai), écrite tout de suite. */
export function repondreALaQuestion(etat, tout) {
  if (!tout) return { ...etat, etapes: { ouvertes: [], annoncees: [] } };
  return inscrire({ ...etat, reglages: { ...etat.reglages, toutOuvrir: true } }, ETAPES.map((e) => e.id)).etat;
}

/**
 * Les étapes que la fenêtre « Tu as débloqué » doit annoncer : ouvertes par la progression ou par le passage, jamais
 * annoncées. Ce qui est dans `ouvertes` sans être dans `annoncees` vient forcément du passage, même fini. Aucune sous
 * « Tout ouvrir ».
 */
export function aAnnoncer(etat, contexte) {
  const champ = lireEtapes(etat);
  if (champ === null || enLectureSeule(etat) || toutOuvrir(etat)) return [];
  return ouvertes(etat, contexte).filter((id) => !champ.annoncees.includes(id));
}
