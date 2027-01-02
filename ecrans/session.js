// Kihapp, ecrans/session.js (lot K6) : la glu partagée des écrans.
// Elle tient ce que les modules purs de moteur/ ne peuvent pas tenir : le magasin
// du téléphone, le jour d'aujourd'hui, l'état courant de l'élève et la leçon en
// cours. Aucun écran ne parle à localStorage ni à l'horloge sans passer ici.
//
// Pour les bancs : window.__kihappMaintenant (une date ISO) remplace l'horloge,
// window.__kihappGraine (un entier) remplace la graine tirée au hasard.

import { creerAlea } from '../moteur/aleatoire.js';
import { AUCUN_POINT, compterLIssue, noterUnPoint, pointsGagnes } from '../moteur/badges.js';
import { jourLocal } from '../moteur/dates.js';
import { cacher, compteurNeuf, montrer, tempsAuPremierPlan } from '../moteur/duree.js';
import { inscrireLePassage, preparer } from '../moteur/etapes.js';
import { preferenceLue, vitesseLue } from '../moteur/figure.js';
import { noterReponse } from '../moteur/exercices.js';
import { composerLecon } from '../moteur/lecon_composer.js';
import { pointsFaibles } from '../moteur/parcours_logique.js';
import { marquerJour } from '../moteur/serie.js';
import { estUneProgression, manque } from '../moteur/sauvegarde_code.js';
import { CLE, ecrire, estVide, lire, memeProgression, migrer, SCHEMA } from '../moteur/stockage.js';
import { ELEMENTS } from '../contenu/elements.js';
import { DATE_DU_PASSAGE, UNITES } from '../contenu/parcours.js';

/** Faux jusqu'au lot K8 (le son) : aucune leçon ne propose d'exercice d'écoute. */
const AUDIO_DISPONIBLE = false;

const MESSAGE_NON_ENREGISTRABLE = 'Ta progression ne peut pas être enregistrée sur ce téléphone.';

/** L'heure qu'il est, celle du banc s'il en pose une. */
export function maintenant() {
  const simule = window.__kihappMaintenant;
  return simule ? new Date(simule) : new Date();
}

/** Le jour local d'aujourd'hui, 'AAAA-MM-JJ'. Relu à chaque appel : l'app peut rester ouverte la nuit. */
export function aujourdhui() {
  return jourLocal(maintenant());
}

// Un localStorage inaccessible (accès refusé par le navigateur) donne un magasin en mémoire :
// l'app tourne, la progression ne survit pas à la fermeture.
function ouvrirMagasin() {
  try {
    return window.localStorage ?? magasinEnMemoire();
  } catch {
    return magasinEnMemoire();
  }
}

function magasinEnMemoire() {
  const valeurs = new Map();
  return {
    getItem: (cle) => (valeurs.has(cle) ? valeurs.get(cle) : null),
    setItem: (cle, valeur) => { valeurs.set(cle, String(valeur)); },
  };
}

const magasin = ouvrirMagasin();
const lu = lire(magasin, aujourdhui());
// Une progression abîmée : « elements: null » empêchait l'app de s'ouvrir, « jours: null » arrêtait une leçon.
let etat = lu.etat.elements === null || lu.etat.jours === null ? { ...lu.etat, elements: lu.etat.elements ?? {}, jours: lu.etat.jours ?? {} } : lu.etat;
let enregistrable = true;
let courante = null; // { lecon, avant, debut, pauses, points } : la leçon en cours, l'état d'avant la première réponse, l'heure de départ (Date.now()), les pauses de l'app cachée (moteur/duree.js), les points de badge gagnés
let derniere = null; // { lecon, avant, duree, jour, points } : la leçon qui vient de finir, pour l'écran de fin : son temps au premier plan (ms) et le jour qu'elle a fait compter ; le temps ne va jamais dans le stockage

// Une seule écoute pour toute la vie de la page (pas une par leçon), posée au premier départ de leçon : l'app cachée
// (écran verrouillé, autre app) n'est pas du temps passé sur la leçon. Sans leçon en cours, elle ne fait rien.
// Posée à ce moment et non à l'import : ce module se charge aussi dans les tests Deno, qui n'ont pas de document.
let ecouteVisibilite = false;
function ecouterLaVisibilite() {
  if (ecouteVisibilite) return;
  ecouteVisibilite = true;
  document.addEventListener('visibilitychange', () => {
    if (courante === null) return;
    const t = Date.now();
    courante.pauses = document.visibilityState === 'hidden' ? cacher(courante.pauses, t) : montrer(courante.pauses, t);
  });
}

// La progression d'avant un remplacement, gardée de côté au cas où l'élève regrette. Dans le même magasin que l'état.
const CLE_AVANT_IMPORT = 'kihapp2:etat:avant-import';

// Deux onglets (v24) : l'onglet resté ouvert ne réécrit pas par-dessus l'autre. `temoin` est le texte brut de kihapp2:etat
// tel que cet onglet l'a lu à l'ouverture, puis écrit en dernier. S'il n'est plus celui qui est rangé, un autre onglet a
// écrit : l'app repart de ce qui est rangé. undefined : magasin illisible, on ne sait pas.
// Une exception : la progression effacée ailleurs (plus rien, ou une vide à la place) n'efface pas celle qu'on tient, on la
// réécrit tout de suite. Attendre le prochain enregistrement ne suffirait pas : un onglet neuf range sa vide avant.
function texteRange(cle = CLE) {
  try {
    return magasin.getItem(cle);
  } catch {
    return undefined;
  }
}

// setItem peut lever (quota, navigation privée) : on le dit par un booléen.
function essayerDEcrire(cle, texte) {
  try {
    magasin.setItem(cle, texte);
    return true;
  } catch {
    return false;
  }
}

// La copie gardée de côté, mise en texte comprise : elle peut lever elle aussi.
function mettreDeCote(progression) {
  try {
    return essayerDEcrire(CLE_AVANT_IMPORT, JSON.stringify(progression));
  } catch {
    return false;
  }
}

let temoin = texteRange(); // lu après lire() : une mise au format faite à l'ouverture est déjà rangée

// Les deux textes sont connus et différents (null : rien de rangé).
const aChange = (connu, range) => connu !== undefined && range !== undefined && connu !== range;

// Ce que laisse un effacement : rien, ou la progression vide d'un onglet neuf. Une vide d'un schéma plus récent n'en est
// pas une : on ne l'écrase pas.
function effacee(range) {
  if (range === null) return true;
  try {
    const lue = JSON.parse(range);
    return lue.schema <= SCHEMA && estVide(lue);
  } catch {
    return false;
  }
}

/** Faut-il recharger ? Oui si ce qui est rangé a changé, sauf un effacement alors qu'on tient une progression non vide. */
export const fautRecharger = (connu, range, tenue) => aChange(connu, range) && !(effacee(range) && !estVide(tenue));

/** Vrai si un autre onglet a écrit : il ne faut alors rien écrire ni redessiner avant que l'onglet se remette à jour. */
export const unAutreOngletAEcrit = () => aChange(temoin, texteRange());

// Ce qu'une progression a amassé. Continuée ailleurs, elle n'en a jamais moins : un mot, un jour, un examen, un point de
// badge ne s'enlèvent pas.
const amas = ({ elements = {}, jours = {}, examens = [], badges }) =>
  [Object.keys(elements).length, Object.keys(jours).length, examens.length, pointsGagnes({ badges })];

// Vrai si ce qui est rangé est plus pauvre que ce qu'on tient : ce n'est pas sa suite. Illisible compte pour pauvre.
function plusPauvre(range, tenue) {
  try {
    const autre = amas(JSON.parse(range));
    return amas(tenue).some((n, i) => autre[i] < n);
  } catch {
    return true;
  }
}

const copiePlusRecente = () => {
  try {
    return JSON.parse(texteRange(CLE_AVANT_IMPORT)).schema > SCHEMA;
  } catch {
    return false;
  }
};

// Avant de recharger : un onglet resté gelé tient peut-être une progression que le téléphone n'a plus (effacée ailleurs,
// puis un onglet neuf a répondu un mot). Elle va de côté, et « Revenir à ma progression d'avant » la rend. Dans le doute,
// rien n'est écrasé : une copie valable déjà là, ou d'une version plus récente, reste.
function garderAvantDeRecharger(range) {
  if (lu.lectureSeule || estVide(etat) || !plusPauvre(range, etat)) return;
  if (copieDAvant() === null && !copiePlusRecente()) mettreDeCote(etat);
}

function suivreLesAutresOnglets() {
  const range = texteRange();
  if (!aChange(temoin, range)) return;
  if (!fautRecharger(temoin, range, etat)) {
    enregistrer(etat); // en lecture seule, rien n'est écrit
    return;
  }
  garderAvantDeRecharger(range);
  location.reload();
}
// Posées à l'import (un vieil onglet ne lance pas forcément de leçon) ; les tests Deno n'ont pas toujours de fenêtre complète.
window.addEventListener?.('storage', suivreLesAutresOnglets);
window.addEventListener?.('pageshow', suivreLesAutresOnglets);
globalThis.document?.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') suivreLesAutresOnglets();
});

/** Ce que moteur/etapes.js lit à côté de l'état. */
export const contexteDesEtapes = () => ({ jour: aujourdhui(), datePassage: DATE_DU_PASSAGE, elements: ELEMENTS, unites: UNITES });

/** L'état courant de l'élève. */
export const etatCourant = () => etat;

/**
 * Adopte cet état comme état courant et l'écrit tout de suite (un iPhone peut
 * tuer la PWA sans prévenir). En lecture seule (un schéma plus récent que le
 * code), l'état vit en mémoire et rien n'est écrit. Rend vrai s'il est rangé.
 * Ce que le passage ouvre ce jour-là s'inscrit dans la même écriture.
 */
export function enregistrer(nouvelEtat) {
  etat = inscrireLePassage(nouvelEtat, contexteDesEtapes()).etat;
  if (lu.lectureSeule) return false;
  enregistrable = ecrire(magasin, etat).enregistrable;
  if (enregistrable) temoin = texteRange(); // une écriture refusée ne change rien de rangé : le témoin reste
  return enregistrable;
}

// La leçon en cours et la leçon finie parlent de la progression d'avant : après un remplacement, elles n'existent plus.
function oublierLesLecons() {
  courante = null;
  derniere = null;
}

/** Vrai si la progression vient d'une version plus récente de l'app : rien ne s'écrit. */
export const enLectureSeule = () => lu.lectureSeule;

/** La copie gardée de côté, au schéma courant, si elle passe les contrôles d'un code collé. Sinon null. */
export function copieDAvant() {
  try {
    const copie = JSON.parse(magasin.getItem(CLE_AVANT_IMPORT));
    return estUneProgression(copie, SCHEMA) ? migrer(copie) : null;
  } catch {
    return null; // absente, illisible ou magasin refusé
  }
}

// Au lancement : qui a déjà commencé reçoit toutes les étapes, et le passage s'inscrit. Une seule écriture, aucune quand
// il n'y manque rien.
const auLancement = preparer(etat);
if (auLancement.ecrire || inscrireLePassage(auLancement.etat, contexteDesEtapes()).ecrire) enregistrer(auLancement.etat);

// La même progression, les étapes mises à part : l'app les inscrit toute seule, comme la mission du jour. Sans cela,
// recoller un ancien code (sans étapes) le verrait « différent » et écraserait la bonne copie.
const pareille = ({ etapes: _a, ...a }, { etapes: _b, ...b }) => memeProgression(a, b);

// Avant un remplacement, la progression en place va de côté, sauf si elle est vide ou la même que celle qui arrive :
// coller deux fois le même code n'écrase pas la bonne copie.
// Des badges que l'arrivante ou la copie portent déjà ne sont rien à garder de côté : sans cela, un code vide puis un autre
// code écrasaient la bonne copie par une progression où il ne restait qu'eux.
const badgesDejaDans = (autre) => autre !== null && manque({ badges: etat.badges }, { badges: autre.badges ?? {} }).badges === 0;
const aGarder = (arrivante) =>
  !(estVide({ ...etat, badges: null }) && (badgesDejaDans(arrivante) || badgesDejaDans(copieDAvant()))) && !pareille(etat, arrivante);

// Un code sans champ `badges` (app d'entraînement, ancien code) ne parle pas des badges : ceux en place restent.
const garderLesBadges = (arrivante) =>
  arrivante.badges == null && etat.badges != null ? { ...arrivante, badges: etat.badges } : arrivante;

/** La copie qu'un remplacement par `recue` écraserait avec une autre progression, ou null. */
export function copieQuiSeraRemplacee(recue) {
  const arrivante = garderLesBadges(recue);
  const copie = copieDAvant();
  return copie !== null && aGarder(arrivante) && !pareille(copie, etat) ? copie : null;
}

/**
 * Remplace la progression (un code collé, ou la copie gardée de côté). Rend vrai si c'est fait, et les leçons sont alors
 * oubliées. Lecture seule : faux. Tout ou rien : si une des deux écritures est refusée, les deux valeurs d'avant restent,
 * en mémoire comme sur le téléphone (une copie neuve, égale à la progression en place, reste : jamais de removeItem).
 * Les étapes de l'arrivante sont préparées avant d'écrire, comme au lancement. Sans champ `badges`, ceux en place restent.
 */
export function remplacerLaProgression(recue) {
  if (lu.lectureSeule) return false;
  const arrivante = garderLesBadges(recue);
  const avant = etat;
  const etaitEnregistrable = enregistrable;
  const ancienneCopie = texteRange(CLE_AVANT_IMPORT);
  const garder = aGarder(arrivante);
  // Des badges arrivent sur un téléphone qui n'en avait pas : la copie les note à zéro, « Revenir » ne les gardera pas.
  if (garder && !mettreDeCote((arrivante.badges || estVide(arrivante)) && !avant.badges ? { ...avant, badges: {} } : avant)) return false;
  if (!enregistrer(preparer(arrivante).etat)) {
    if (garder && typeof ancienneCopie === 'string') essayerDEcrire(CLE_AVANT_IMPORT, ancienneCopie);
    etat = avant;
    enregistrable = etaitEnregistrable;
    return false;
  }
  oublierLesLecons();
  return true;
}

/** Échange la progression et la copie gardée de côté (la copie reste si la progression en place est vide). */
export function revenirALaCopie() {
  const copie = copieDAvant();
  return copie !== null && remplacerLaProgression(copie);
}

// La figure du poomsae (personnage ou bâtons) : un choix de téléphone, rangé à part. Il n'entre ni dans l'état ni
// dans le code de sauvegarde, et s'écrit même si l'état est en lecture seule.
const CLE_FIGURE = 'kihapp2:figure';
let figure = null; // le choix fait pendant cette ouverture : il vaut même si le téléphone refuse l'écriture

/** 'auto', 'personnage' ou 'batons'. */
export function figurePreferee() {
  if (figure !== null) return figure;
  try {
    return preferenceLue(magasin.getItem(CLE_FIGURE));
  } catch {
    return 'auto';
  }
}

export function choisirLaFigure(choix) {
  figure = preferenceLue(choix);
  try {
    magasin.setItem(CLE_FIGURE, figure);
  } catch {
    // écriture refusée : le choix ne survivra pas à la fermeture
  }
}

// La vitesse de Poomsae : rangée comme la figure, sur ce téléphone et nulle part ailleurs.
const CLE_VITESSE = 'kihapp2:vitesse';
let vitesse = null; // la dernière vitesse touchée pendant cette ouverture

/** 0.25, 0.5 ou 1. */
export function vitessePreferee() {
  if (vitesse !== null) return vitesse;
  try {
    return vitesseLue(magasin.getItem(CLE_VITESSE));
  } catch {
    return vitesseLue(null);
  }
}

export function choisirLaVitesse(choix) {
  vitesse = vitesseLue(choix);
  try {
    magasin.setItem(CLE_VITESSE, String(vitesse));
  } catch {
    // écriture refusée : le choix ne survivra pas à la fermeture
  }
}

/** Les messages à montrer en bandeau : lecture, puis écriture refusée. */
function messagesSession() {
  return [lu.message, enregistrable ? null : MESSAGE_NON_ENREGISTRABLE].filter(Boolean);
}

/** Un élément DOM avec sa classe et son texte : le petit outil que les trois écrans se partagent. */
export function creer(balise, classe, texte = '') {
  const e = document.createElement(balise);
  if (classe) e.className = classe;
  e.textContent = texte;
  return e;
}

/**
 * Un menu déroulant fermé (Lexique et Lexique en images) : un <details> natif, donc clavier, VoiceOver et état ouvert ou fermé
 * viennent du navigateur. Le <summary> porte le titre (h3), le nombre d'éléments (« 10 mots », ou rien) et un sous-titre éventuel ;
 * le chevron est dessiné par le CSS. L'appelant ajoute le contenu au menu retourné. `classe` : le nom de la catégorie (lex-groupe...).
 */
export function creerMenu(classe, titre, nombre = '', sousTitre = '') {
  const texte = creer('span', 'menu-texte');
  texte.append(creer('h3', '', titre));
  if (nombre) texte.append(creer('span', 'menu-nombre', nombre));
  if (sousTitre) texte.append(creer('span', 'lex-sous-titre', sousTitre));
  const resume = creer('summary', 'menu-resume');
  resume.append(texte);
  const menu = creer('details', `menu ${classe}`);
  menu.append(resume);
  return menu;
}

/** Remplit le conteneur avec un bandeau par message de la session (et le vide s'il n'y en a pas). */
export function afficherBandeaux(conteneur) {
  conteneur.replaceChildren(...messagesSession().map((m) => {
    const bandeau = creer('p', 'bandeau', m);
    bandeau.setAttribute('role', 'status');
    return bandeau;
  }));
}

// Sans graine imposée, un entier tiré une fois par leçon.
const tirerGraine = () => Math.floor(Math.random() * 2 ** 32);

/** Une graine neuve pour un tirage au sort (une leçon, un examen blanc) : celle des bancs si elle est posée, sinon tirée. */
export const graineNeuve = () => window.__kihappGraine ?? tirerGraine();

/**
 * v24 : une question ou une réponse de plus de 40 caractères s'écrit plus petit (styles.css, .longue) : sans cela elle pousse
 * les boutons sous l'écran. La classe s'en va quand le texte suivant est court.
 */
export const marquerSiLongue = (element, texte) => element.classList.toggle('longue', texte.length > 40);

/**
 * Compose et range la leçon en cours. mode : 'unite' (avec `unite`), 'revision',
 * 'points-faibles' ou 'ciblee' (avec `ids` : les éléments à faire dire, ni plus ni moins).
 */
export function demarrerLecon(mode, unite = null, ids = null) {
  const elements = mode === 'points-faibles' ? pointsFaibles(etat, ELEMENTS) : mode === 'ciblee' ? ids : ELEMENTS;
  const lecon = composerLecon({
    elements,
    etat,
    aujourdhui: aujourdhui(),
    alea: creerAlea(graineNeuve()),
    mode,
    unite,
    audioDisponible: AUDIO_DISPONIBLE,
  });
  ecouterLaVisibilite();
  courante = { lecon, avant: etat, debut: Date.now(), pauses: compteurNeuf(), points: AUCUN_POINT };
}

/** La leçon en cours, ou null. */
export const leconCourante = () => courante?.lecon ?? null;

/**
 * Vrai si cet élément n'existait pas dans l'état d'avant la leçon en cours (c'est ce qui fait
 * « Nouveau » sur son premier exercice). Faux sans leçon en cours. Une lecture : rien n'est écrit.
 */
export const estNouveauDansLaLecon = (id) => courante !== null && !Object.hasOwn(courante.avant.elements, id);

/**
 * Note la réponse à l'exercice `index` de la leçon en cours et l'écrit aussitôt. La leçon repart de l'état courant : ce qui
 * a été écrit pendant qu'elle était laissée ouverte (examen blanc, record de Défi, réglage, jour) reste. Le mot porte le
 * jour de sa réponse, jamais plus tôt que celui du départ (une leçon reprise le lendemain ne le redemande pas aussitôt) ; le
 * jour compté pour la série, lui, reste celui du départ. La première réponse de la leçon sur un mouvement, si elle est
 * juste, donne son point de badge, au jour du mot. À la dernière réponse (aucun exercice sans réponse, rattrapages compris), le jour du départ est
 * marqué dans la même écriture : l'app fermée sur la correction ne perd pas le jour. « Continuer » le marque à nouveau,
 * sans rien changer.
 */
export function repondreALaLecon(index, choix) {
  const { lecon } = courante;
  lecon.etat = etat;
  const maintenant = aujourdhui();
  const jour = maintenant > lecon.aujourdhui ? maintenant : lecon.aujourdhui;
  const exercice = lecon.exercices[index];
  const premiere = !lecon.decides[exercice?.id]; // un index faux : noterReponse le refuse avec son message
  const { juste } = noterReponse(lecon, index, choix, jour);
  let issue = null;
  if (premiere) ({ etat: lecon.etat, issue } = noterUnPoint(lecon.etat, exercice.id, juste, jour));
  const fini = lecon.exercices.every((e) => e.repondu);
  // Le point n'est annoncé à la fin que s'il a été écrit.
  if (enregistrer(fini ? marquerJour(lecon.etat, lecon.aujourdhui, 'l') : lecon.etat)) {
    courante.points = compterLIssue(courante.points, issue);
  }
}

/**
 * « Et après ? » : la première réponse sur ce mouvement, son point écrit tout de suite. Rend 'point', 'plein' ou null
 * (faute, ou rien ne s'enregistre sur ce téléphone).
 */
export function noterMouvement(id, juste) {
  const { etat: note, issue } = noterUnPoint(etat, id, juste, aujourdhui());
  if (note !== etat) enregistrer(note);
  return lu.lectureSeule || !enregistrable ? null : issue;
}

/** Laisse la leçon : ce qui a été répondu est déjà enregistré. */
export function quitterLecon() {
  courante = null;
}

/**
 * Fin de la leçon : le jour compte, puis la leçon passe à l'écran de fin. Le jour qui compte est celui du DÉPART (v24),
 * le même que celui qui date les mots : une leçon commencée avant minuit et finie après garde la série. L'écran de fin,
 * rouvert plus tard, parle toujours de ce jour.
 * Le jour se pose sur l'état courant, qui porte déjà chaque mot de la leçon (écrit réponse par réponse, voir
 * repondreALaLecon) : relire `lecon.etat` ici effacerait ce qui a été écrit pendant que la leçon était laissée ouverte.
 */
export function terminerLecon() {
  const { lecon, avant, debut, pauses, points } = courante;
  const jour = lecon.aujourdhui;
  derniere = { lecon, avant, duree: tempsAuPremierPlan(debut, Date.now(), pauses), jour, points };
  courante = null;
  enregistrer(marquerJour(etat, jour, 'l'));
}

/** La leçon qui vient de finir : { lecon, avant, duree, jour, points }, ou null. */
export const leconTerminee = () => derniere;
