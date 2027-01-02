// Kihapp, moteur/mission.js (lots M1, v14, et J1, v15)
// ====================================================================
// Module PUR : ni window, ni document, ni localStorage, ni horloge, ni Math.random.
// Le jour et la date du passage viennent de l'appelant.
//
// La mission du jour : 0 à 3 cases, composées UNE fois par jour depuis l'état et gardées dans
// etat.mission (un champ de tête, sans schéma neuf). La composition est figée pour la journée ;
// la coche de chaque case est, elle, RECALCULÉE depuis l'état à chaque affichage (suivreMission),
// jamais stockée : elle dit ce que l'état prouve.
//
//   etat.mission = { le: 'AAAA-MM-JJ', cases: [ { type, ... }, ... ] }
//
// Les cinq sortes de cases, dans l'ordre de priorité :
//   reviser   { type, mots }          les éléments (mots et gestes) que prend la leçon de révision (dusDeLaLecon, 15 au
//                                     plus) et qui n'ont pas encore été touchés ce jour, dans son ordre
//   nouveaux  { type, unite, mots }   la première unité de la grille accessible qui a des nouveautés, et les
//                                     NOUVEAUX_MAX premiers jamais vus que la leçon d'unité présentera
//   examen    { type }                un examen blanc (au moins 5 mots de la grille vus, pas d'examen récent)
//   voix      { type, mots }          3 mots de la grille en boîte 3 ou plus, jamais dits (pas de `o`), pas dus
//   redire    { type, mots }          5 mots de la grille en boîte 3 ou plus, déjà dits, pas dus, pas touchés ce jour : les
//                                     hésités et les ratés d'abord, puis les dits le plus anciennement ; 10 quand c'est la seule case
// On garde les 3 premières. L'examen blanc n'entre que par son intervalle (examenAttendu) : une mission peut n'avoir qu'une case,
// ou aucune quand il n'y a rien à faire ce jour-là.
// Une case « mots » porte des ids de ELEMENTS ; ce sont exactement ceux que la leçon lancée traitera
// (dusDeLaLecon et premiersNouveaux viennent du compositeur de leçons, qui s'en sert aussi).

import { ecartJours } from "./dates.js";
import { motsDe } from "./defi.js";
import { NOMBRE_DE_TERMES, motsVus } from "./examen_blanc.js";
import { dusDeLaLecon, premiersNouveaux } from "./lecon_composer.js";
import { estDu } from "./leitner.js";
import { etatUnites } from "./parcours_logique.js";
import { auProgramme } from "../contenu/parcours.js";

export const MAX_CASES = 3;
/** Combien de mots la case « À voix haute » fait dire. */
export const VOIX_PAR_JOUR = 3;
/** Combien de mots la case « Redire » fait redire, seule ou avec d'autres cases. */
export const REDIRE_PAR_JOUR = 5;
export const REDIRE_SEULE = 10;
/** Jours entre deux examens blancs proposés. */
export const EXAMEN_TOUS_LES = 3;
/** À partir de ce nombre de jours avant le passage (inclus), un examen blanc est proposé chaque jour. */
export const EXAMEN_CHAQUE_JOUR_DES = 7;
/** Les types de cases, dans l'ordre de priorité (et d'affichage). */
export const TYPES_DE_CASE = ["reviser", "nouveaux", "examen", "voix", "redire"];

// Depuis la boîte 3, un mot reçoit un exercice oral (typePour) : la case « À voix haute » ne vise qu'eux.
const BOITE_ORALE = 3;
const FORME_JOUR = /^\d{4}-\d{2}-\d{2}$/;

// ---------------------------------------------------------------- composition

function caseReviser(etat, jour, elements) {
  const mots = dusDeLaLecon(elements, etat, jour)
    .filter((e) => etat.elements[e.id].d < jour)
    .map((e) => e.id);
  return mots.length > 0 ? { type: "reviser", mots } : null;
}

/** La première unité de la grille accessible avec des mots jamais vus, et ces mots ; null s'il n'y en a plus. */
export function caseNouveaux(etat, elements, unites) {
  for (const ligne of etatUnites(etat, elements, unites)) {
    if (ligne.horsGrille || !ligne.accessible) continue;
    const mots = premiersNouveaux(elements, etat, ligne.id).map((e) => e.id);
    if (mots.length > 0) return { type: "nouveaux", unite: ligne.id, mots };
  }
  return null;
}

function caseVoix(etat, jour, vocabulaire) {
  const mots = motsDe("tout", vocabulaire)
    .map((m) => m.id)
    .filter((id) => {
      const el = etat.elements[id];
      return el !== undefined && el.b >= BOITE_ORALE && el.o === undefined && !estDu(el, jour);
    })
    .slice(0, VOIX_PAR_JOUR);
  return mots.length > 0 ? { type: "voix", mots } : null;
}

// Les mots déjà dits, de boîte 3 ou plus, ni dus ni touchés ce jour. D'abord les hésités et les ratés (o 1 ou 0), puis les
// autres (o 2), chaque fois le d le plus ancien d'abord, puis l'ordre de la grille (le tri de JavaScript est stable).
function caseRedire(etat, jour, vocabulaire, combien) {
  const mots = motsDe("tout", vocabulaire)
    .map((m) => m.id)
    .filter((id) => {
      const el = etat.elements[id];
      return el !== undefined && el.b >= BOITE_ORALE && el.o !== undefined && !estDu(el, jour) && el.d < jour;
    })
    .sort((a, b) => {
      const [ea, eb] = [etat.elements[a], etat.elements[b]];
      return (ea.o === 2 ? 1 : 0) - (eb.o === 2 ? 1 : 0) || (ea.d < eb.d ? -1 : ea.d > eb.d ? 1 : 0);
    })
    .slice(0, combien);
  return mots.length > 0 ? { type: "redire", mots } : null;
}

/** Le jour du dernier examen blanc de l'historique, ou null. */
function dernierExamen(etat) {
  return (etat.examens ?? []).reduce((plus, x) => (typeof x?.le === "string" && (plus === null || x.le > plus) ? x.le : plus), null);
}

/** Vrai si l'intervalle depuis le dernier examen est écoulé (chaque jour dans les derniers jours avant le passage). */
function examenAttendu(etat, jour, datePassage) {
  const dernier = dernierExamen(etat);
  if (dernier === null) return true;
  const avantPassage = ecartJours(jour, datePassage);
  const delai = avantPassage >= 0 && avantPassage <= EXAMEN_CHAQUE_JOUR_DES ? 1 : EXAMEN_TOUS_LES;
  return ecartJours(dernier, jour) >= delai;
}

/**
 * Compose la mission du jour : { le, cases }, 0 à 3 cases. `elements` :
 * ELEMENTS (mots et gestes), `vocabulaire` : le VOCABULAIRE (la grille), `unites` : UNITES, `datePassage` : 'AAAA-MM-JJ'.
 * Lecture seule : l'état reçu n'est jamais modifié. `ouvertes` : les étapes ouvertes au moment de composer (absent : toutes) ;
 * l'examen blanc est sur Réviser, il ne se propose pas tant que Réviser est fermé.
 */
export function composerMission({ etat, jour, elements, vocabulaire, unites, datePassage, ouvertes }) {
  const reviserFerme = ouvertes !== undefined && !ouvertes.includes("reviser");
  const peutExaminer = !reviserFerme && motsVus(etat, vocabulaire).length >= NOMBRE_DE_TERMES;
  const autres = [
    caseReviser(etat, jour, elements),
    caseNouveaux(etat, elements, unites),
    peutExaminer && examenAttendu(etat, jour, datePassage) ? { type: "examen" } : null,
    caseVoix(etat, jour, vocabulaire),
  ].filter((c) => c !== null);
  // « Redire » passe de 5 à 10 mots quand elle serait la seule case du jour.
  const redire = caseRedire(etat, jour, vocabulaire, autres.length === 0 ? REDIRE_SEULE : REDIRE_PAR_JOUR);
  return { le: jour, cases: (redire === null ? autres : [...autres, redire]).slice(0, MAX_CASES) };
}

// ---------------------------------------------------------------- garde de la journée

const estUneListeDIds = (mots, connus) => Array.isArray(mots) && mots.length > 0 && mots.every((id) => connus.has(id));

function caseValide(c, connus, unites) {
  if (c === null || typeof c !== "object" || !TYPES_DE_CASE.includes(c.type)) return false;
  if (c.type === "examen") return true;
  if (c.type === "nouveaux" && !unites.some((u) => u.id === c.unite)) return false;
  return estUneListeDIds(c.mots, connus);
}

/** Vrai si la mission stockée a la forme que composerMission rend (un jour, 0 à 3 cases connues, un type une seule fois). */
function missionValide(m, elements, unites) {
  if (m === null || typeof m !== "object" || typeof m.le !== "string" || !FORME_JOUR.test(m.le)) return false;
  if (!Array.isArray(m.cases) || m.cases.length > MAX_CASES) return false;
  const connus = new Set(elements.map((e) => e.id));
  const typesVus = new Set(m.cases.map((c) => c?.type));
  return typesVus.size === m.cases.length && m.cases.every((c) => caseValide(c, connus, unites));
}

// Une mission gardée avant que des mots sortent du programme : ils quittent leurs cases, une case vidée s'en va. Sans cela
// elle demanderait de revoir un mot que plus aucune leçon ne pose, et la journée ne se terminerait jamais. Rend la mission
// reçue quand il n'y a rien à retirer.
function sansLesMotsCaches(mission, elements) {
  const caches = new Set(elements.filter((e) => !auProgramme(e)).map((e) => e.id));
  if (!mission.cases.some((c) => c.mots?.some((id) => caches.has(id)))) return mission;
  const cases = mission.cases
    .map((c) => (c.mots ? { ...c, mots: c.mots.filter((id) => !caches.has(id)) } : c))
    .filter((c) => c.mots === undefined || c.mots.length > 0);
  return { ...mission, cases };
}

/**
 * Garde la mission stable dans la journée. Rend { etat, ecrire } : l'état tel quel et `ecrire: false` si etat.mission est celle
 * de `jour` et de forme valide (même si l'état a bougé depuis : la composition est figée, seuls les mots sortis du programme la
 * quittent) ; sinon un NOUVEL état, avec la mission composée à la place (celle de la veille n'est pas reportée) et
 * `ecrire: true`. Seul `mission` change.
 * `contexte` : { elements, vocabulaire, unites, datePassage, ouvertes }.
 */
export function avecMissionDuJour(etat, jour, contexte) {
  if (etat.mission?.le === jour && missionValide(etat.mission, contexte.elements, contexte.unites)) {
    const gardee = sansLesMotsCaches(etat.mission, contexte.elements);
    return gardee === etat.mission ? { etat, ecrire: false } : { etat: { ...etat, mission: gardee }, ecrire: true };
  }
  return { etat: { ...etat, mission: composerMission({ etat, jour, ...contexte }) }, ecrire: true };
}

// ---------------------------------------------------------------- la coche

/** Combien d'éléments de la case sont faits, sur combien. */
function avancement(c, etat, le) {
  switch (c.type) {
    case "reviser": // touché ce jour ou plus tard : un échec compte, le mot a été revu
    case "redire": // pareil : toute note écrit d, un mot redit est touché ce jour
      return { faits: c.mots.filter((id) => etat.elements[id]?.d >= le).length, total: c.mots.length };
    case "nouveaux": // le mot existe désormais dans l'état
      return { faits: c.mots.filter((id) => etat.elements[id] !== undefined).length, total: c.mots.length };
    case "voix": // seul un oral écrit `o` (il était absent à la composition)
      return { faits: c.mots.filter((id) => etat.elements[id]?.o !== undefined).length, total: c.mots.length };
    case "examen":
      return { faits: (etat.examens ?? []).some((x) => x?.le === le) ? 1 : 0, total: 1 };
    default:
      throw new Error(`Type de case inconnu : ${c.type}`);
  }
}

/**
 * Ce que l'état prouve de la mission : { cases: [{ ...case, faite, faits, total }], remplie }. Recalculé à chaque appel,
 * jamais stocké. Une mission sans case n'est pas « remplie ». Lecture seule.
 */
export function suivreMission(etat, mission) {
  const cases = mission.cases.map((c) => {
    const { faits, total } = avancement(c, etat, mission.le);
    return { ...c, faite: faits === total, faits, total };
  });
  return { cases, remplie: cases.length > 0 && cases.every((c) => c.faite) };
}

/**
 * Les ids d'une case « À voix haute » pas encore dits (sans `o`), ou d'une case « Redire » pas encore touchés ce jour `le` :
 * ce que la leçon ciblée doit encore faire dire quand la case est à moitié faite. Pour les autres types : liste vide (leur
 * lancement ne dépend pas d'une liste d'ids). `le` : le jour de la mission, ignoré pour « voix ».
 */
export function idsRestants(c, etat, le) {
  if (c.type === "voix") return c.mots.filter((id) => etat.elements[id]?.o === undefined);
  if (c.type === "redire") return c.mots.filter((id) => !(etat.elements[id]?.d >= le));
  return [];
}

// ---------------------------------------------------------------- les textes

const compte = (n, nom) => `${n} ${nom}${n > 1 ? "s" : ""}`;

// « Revoir 2 mots », « Revoir 1 geste » (un mouvement des poomsae) ou « Revoir 3 mots et gestes ».
function aRevoir(mots, elements) {
  const gestes = mots.filter((id) => elements.find((e) => e.id === id)?.categorie === "mouvement").length;
  if (gestes === 0) return compte(mots.length, "mot");
  return gestes === mots.length ? compte(gestes, "geste") : `${mots.length} mots et gestes`;
}

/**
 * Les deux lignes d'une case : { fort, petit }, quoi faire puis pourquoi. `elements` : ELEMENTS (pour dire « gestes ») ;
 * `titreUnite` : le titre de l'unité d'une case « Découvrir » (UNITES) ; `passe` : la date du passage est derrière, la petite
 * ligne qui parle du jury ou d'être prêt s'efface (chaîne vide).
 */
export function texteCase(c, { titreUnite, elements = [], passe = false } = {}) {
  const avant = (petit) => (passe ? "" : petit);
  switch (c.type) {
    case "reviser":
      return { fort: `Revoir ${aRevoir(c.mots, elements)}`, petit: "Avant de les oublier" };
    case "nouveaux":
      return { fort: `Découvrir : ${titreUnite ?? "de nouveaux mots"}`, petit: "La suite de ton parcours" };
    case "examen":
      return { fort: "Un examen blanc", petit: avant("Pour voir si tu es prêt") };
    case "redire":
      return { fort: `Redire ${compte(c.mots.length, "mot")} à voix haute`, petit: avant("Comme devant le jury") };
    case "voix":
      return { fort: `Dire ${compte(c.mots.length, "mot")} à voix haute`, petit: avant("Comme devant le jury") };
    default:
      throw new Error(`Type de case inconnu : ${c.type}`);
  }
}
