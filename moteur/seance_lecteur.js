// Kihapp 2, moteur/seance_lecteur.js : le temps qui passe dans la séance. Module PUR : ni window, ni document, ni son, ni
// horloge. L'appelant donne toujours l'heure : `maintenant` en secondes (performance.now, comme la dictée) et, pour la pause,
// `date` en millisecondes (Date.now, qui avance même téléphone endormi). Chaque fonction rend un état NEUF.
//
// Le plan (moteur/seance_plan.js) compte en secondes depuis le début de la séance ; `zero` est l'instant du téléphone où la
// seconde 0 du plan a eu lieu. Reprendre ou passer, c'est seulement déplacer ce zéro.
//
// L'état : etat ('joue', 'pause', 'fini') ; plan[i], l'étape en cours ; depart, avant lequel rien ne bouge (« Mets-toi en
// place ») ; ajout, la marche d'après une longue pause, ou null ; rang, en pause, la répétition d'où repart une série (« On reprend
// au 7. »).

import { MARCHE } from '../contenu/seance.js';
import { HORIZON } from './dictee_lecteur.js';
import { figeDepuisTropLongtemps } from './dictee_seance.js';

const DECOMPTE_DE_REPRISE = 5;
const LONGUE_PAUSE_MS = 5 * 60 * 1000;
const MARCHE_DE_REPRISE = 60;
const GARDE_PASSER = 0.4; // un « Passer » tombé juste après un changement d'étape sauterait la mauvaise
const EPS = 1e-6; // les heures sont des nombres à virgule

const refuse = (action, etat) => new Error(`séance : impossible de ${action} depuis « ${etat} »`);

// Tous les bruits du plan, dans l'ordre, avec leur seconde `o` depuis le début.
const bruits = (plan) => plan.flatMap((e) => e.bruits.map((b) => ({ ...b, o: e.debut + b.t, etape: e.id })));
// L'index du premier bruit à la seconde `o` ou après.
const rangDepuis = (plan, o) => bruits(plan).filter((b) => b.o < o - EPS).length;
const position = (lecteur, maintenant) => Math.max(maintenant, lecteur.depart) - lecteur.zero;

// Fait passer les étapes jusqu'à `maintenant`, sans rien programmer : l'étape en cours et ce qui a été tenu.
function suivre(lecteur, maintenant) {
  const r = { ...lecteur };
  if (r.ajout && maintenant >= r.ajout.fin - EPS) r.ajout = null;
  if (r.ajout || maintenant < r.depart - EPS) return r;
  r.tenu = { ...r.tenu };
  const pos = position(r, maintenant);
  while (r.i < r.plan.length && pos >= r.plan[r.i].debut + r.plan[r.i].duree - EPS) {
    r.tenu[r.plan[r.i].id] = r.plan[r.i].duree;
    r.i += 1;
    r.apparue = maintenant;
  }
  const etape = r.plan[r.i];
  if (!etape) return { ...r, etat: 'fini' };
  r.tenu[etape.id] = Math.max(r.tenu[etape.id] ?? 0, pos - etape.debut);
  return r;
}

/** La séance part : la seconde 0 du plan a lieu à `depart`. */
export function commencer(plan, depart) {
  return suivre({
    etat: 'joue', plan, i: 0, zero: depart, depart, apparue: depart, prochain: 0, dernierTic: depart,
    ajout: null, marcheDue: false, datePause: 0, reprise: 0, rang: null, passees: [], tenu: {},
  }, depart);
}

/**
 * Un tic : { lecteur, aProgrammer }, les bruits qui tombent dans la demi-seconde à venir, une fois chacun, sous la forme
 * { quand, son, etape, rang }. Après plus d'une seconde sans tic, rien n'avance et `fige` vaut true : à
 * l'appelant de mettre en pause, sinon les bruits en retard partiraient tous d'un coup.
 */
export function avancer(lecteur, maintenant) {
  if (lecteur.etat !== 'joue') return { lecteur, aProgrammer: [] };
  if (figeDepuisTropLongtemps(lecteur.dernierTic, maintenant)) return { lecteur, aProgrammer: [], fige: true };
  const r = { ...suivre(lecteur, maintenant), dernierTic: maintenant };
  const aProgrammer = [];
  if (r.ajout && !r.ajout.dit && r.ajout.debut < maintenant + HORIZON) {
    aProgrammer.push({ quand: r.ajout.debut, son: 'commandement', etape: 'marche-reprise' });
    r.ajout = { ...r.ajout, dit: true };
  }
  const tous = bruits(r.plan);
  for (; r.prochain < tous.length && r.zero + tous[r.prochain].o < maintenant + HORIZON; r.prochain++) {
    const { o, son, etape, rang } = tous[r.prochain];
    aProgrammer.push({ quand: r.zero + o, son, etape, rang });
  }
  return { lecteur: r, aProgrammer };
}

/**
 * Met en pause et retient d'où repartir : dans une série, la première répétition dont le bruit n'a pas sonné (après la
 * dernière, l'étape suivante) ; ailleurs, le début de l'étape.
 */
export function pause(lecteur, maintenant, date) {
  if (lecteur.etat !== 'joue') throw refuse('mettre en pause', lecteur.etat);
  // Téléphone figé : la pause date du dernier tic.
  const t = figeDepuisTropLongtemps(lecteur.dernierTic, maintenant) ? lecteur.dernierTic : maintenant;
  const r = suivre(lecteur, t);
  if (r.etat === 'fini') return r;
  const etape = r.plan[r.i];
  const fin = etape.debut + etape.duree;
  let reprise = etape.debut; // la seconde du plan d'où le temps repart
  let rang = null;
  if (etape.serie) {
    // A sonné : ce qui précède la reprise d'avant, et ce qui a été programmé et dont l'instant est passé.
    const sonnes = bruits(r.plan).filter((b, n) =>
      b.etape === etape.id && (b.o < r.depart - r.zero - EPS || (n < r.prochain && r.zero + b.o <= t + EPS))
    ).length;
    if (sonnes === etape.bruits.length) reprise = fin;
    else [reprise, rang] = [etape.debut + etape.bruits[sonnes].t, sonnes + 1];
  }
  const suite = reprise >= fin;
  return { ...r, etat: 'pause', i: suite ? r.i + 1 : r.i, reprise, rang, ajout: null, marcheDue: r.ajout !== null, datePause: date };
}

/** Repart après 5 s ; après plus de 5 minutes de pause, 60 s de marche sur place d'abord. */
export function reprendre(lecteur, maintenant, date) {
  if (lecteur.etat !== 'pause') throw refuse('reprendre', lecteur.etat);
  const marche = lecteur.marcheDue || date - lecteur.datePause > LONGUE_PAUSE_MS;
  const debut = maintenant + DECOMPTE_DE_REPRISE;
  const depart = marche ? debut + MARCHE_DE_REPRISE : debut;
  return {
    ...lecteur, etat: 'joue', zero: depart - lecteur.reprise, depart, apparue: depart, dernierTic: maintenant,
    prochain: rangDepuis(lecteur.plan, lecteur.reprise),
    ajout: marche ? { debut, fin: depart, dit: false } : null,
  };
}

/**
 * « Passer » : marche sur place jusqu'à la fin de l'étape, ou saut à l'étape visée. Sans effet si le bouton est absent de
 * l'étape, ou juste après un changement d'étape.
 */
export function passer(lecteur, maintenant) {
  if (lecteur.etat !== 'joue') return lecteur;
  const r = suivre(lecteur, maintenant);
  const etape = r.plan[r.i];
  if (!etape?.passer || maintenant < r.apparue + GARDE_PASSER - EPS) return r;
  const passees = [...r.passees, etape.partie];
  const { marcheJusqua, vers } = etape.passer;
  if (marcheJusqua) {
    const j = r.plan.findIndex((e) => e.id === marcheJusqua);
    const pos = position(r, maintenant);
    const marche = {
      id: `${etape.id}-passee`, partie: etape.partie, ...MARCHE, debut: pos,
      duree: r.plan[j].debut + r.plan[j].duree - pos, bruits: [{ t: 0, son: 'commandement' }], passer: null,
    };
    const plan = [...r.plan.slice(0, r.i), { ...etape, duree: pos - etape.debut }, marche, ...r.plan.slice(j + 1)];
    return { ...r, plan, i: r.i + 1, apparue: maintenant, prochain: rangDepuis(plan, pos), passees };
  }
  const i = r.plan.findIndex((e) => e.id === vers);
  const { debut } = r.plan[i];
  return { ...r, i, zero: maintenant - debut, depart: maintenant, apparue: maintenant, prochain: rangDepuis(r.plan, debut), passees };
}

/** La séance s'arrête là (« J'ai mal », « Arrêter ») : plus rien ne sonnera. */
export function finir(lecteur, maintenant) {
  return { ...(lecteur.etat === 'joue' ? suivre(lecteur, maintenant) : lecteur), etat: 'fini' };
}

/**
 * { passees, duree } : les parties où « Passer » a servi, et les secondes réellement tenues, chaque étape comptée une fois,
 * sans les pauses ni la marche ajoutée.
 */
export function bilan(lecteur) {
  return { passees: lecteur.passees, duree: Math.round(Object.values(lecteur.tenu).reduce((s, x) => s + x, 0)) };
}
