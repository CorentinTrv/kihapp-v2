// Kihapp, ecrans/reglages.js (lot K9) : l'écran #reglages.
// Copier mon code, le code pour l'ancienne app, coller un code (avec confirmation, et ce qu'il n'a pas), revenir à la
// progression d'avant, le rythme de dictée par défaut, la figure du poomsae (v19), « Tout ouvrir » (lot U1), le stockage protégé, la version servie.
//
// afficherReglages(racine) est appelé à chaque affichage : l'écran repart propre
// (zone de collage vidée, confirmation cachée). Les gestes sont branchés une
// seule fois.

import { rythmeRetenu } from '../moteur/dictee_seance.js';
import { PERSONNAGE_DISPONIBLE } from '../moteur/figure.js';
import { repondreALaQuestion } from '../moteur/etapes.js';
import { decoder, encoder, manque, mesure, nommerLeManque, PREFIXE_ANCIENNE } from '../moteur/sauvegarde_code.js';
import { estVide, MESSAGE_FUTUR, migrer, SCHEMA } from '../moteur/stockage.js';
import {
  aujourdhui, choisirLaFigure, copieDAvant, copieQuiSeraRemplacee, enLectureSeule, enregistrer, etatCourant, figurePreferee,
  remplacerLaProgression, revenirALaCopie,
} from './session.js';
import { avalerLeDoubleAppui, questionEnAttente, redessinerLaBarre } from './etapes.js';

// Ce que l'écran dit après une sortie de code, selon la façon dont il est sorti. La feuille de partage peut l'envoyer
// n'importe où : on ne dit pas « copié ». 'annule' : l'élève a fermé la feuille, rien à dire.
const MESSAGES = {
  partage: "Code partagé. Vérifie que tu le retrouves là où tu l'as mis.",
  copie: 'Code copié. Colle-le dans tes notes.',
  affiche: 'Copie ce code à la main, puis colle-le dans tes notes.',
  annule: '',
};
const MESSAGES_ANCIENNE = {
  partage: "Code pour l'ancienne app partagé. Vérifie que tu le retrouves là où tu l'as mis.",
  copie: "Code pour l'ancienne app copié. Colle-le dans l'ancienne Kihapp.",
  affiche: "Copie ce code à la main, puis colle-le dans l'ancienne Kihapp.",
  annule: '',
};
const RIEN_A_RENDRE = 'Rien à rendre : ta progression est vide ici.';
const PAS_DE_PLACE = "Pas assez de place. Rien n'a changé.";
const INCONNU = 'Inconnu sur ce navigateur';

let racineBranchee = null;
let importEnAttente = null; // le résultat de decoder() que « Remplacer » appliquera
let retourEnAttente = false; // « Revenir » n'agit qu'une fois : un double appui ne doit pas rééchanger
let protectionDemandee = false;

/**
 * Demande une fois au navigateur de protéger le stockage de l'effacement
 * automatique (accordé ou non selon ses règles). L'accueil l'appelle au retour
 * d'une leçon finie, quand la progression vaut la peine d'être gardée.
 */
export function demanderStockageProtege() {
  if (protectionDemandee || !navigator.storage?.persist) return;
  protectionDemandee = true;
  try {
    Promise.resolve(navigator.storage.persist()).catch(() => {});
  } catch {
    // sans effet : l'état « Non » s'affiche dans Réglages
  }
}

// ---- Sortir un code -----------------------------------------------------------------

// Partage natif s'il existe ('partage'), sinon presse-papiers ('copie'). 'annule' : feuille de partage fermée.
// 'affiche' : aucun des deux n'a marché.
async function transmettre(code) {
  if (navigator.share) {
    try {
      await navigator.share({ text: code });
      return 'partage';
    } catch (erreur) {
      if (erreur?.name === 'AbortError') return 'annule';
    }
  }
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(code);
      return 'copie';
    } catch {
      // refusé : le code est affiché plus bas
    }
  }
  return 'affiche';
}

/** Le message de sortie, qui remonte au-dessus de la barre avec le code affiché quand il y en a un. */
function direApresLaSortie(racine, texte) {
  const message = racine.querySelector('#reg-copie');
  message.textContent = texte;
  const zone = racine.querySelector('#reg-code-affiche');
  if (texte !== '') montrerAuDessusDeLaBarre(zone.hidden ? message : zone);
}

async function sortirLeCode(racine, code, messages) {
  const issue = await transmettre(code);
  const zone = racine.querySelector('#reg-code-affiche');
  zone.hidden = issue !== 'affiche';
  if (issue === 'affiche') {
    zone.value = code;
    zone.focus();
    zone.select();
  }
  direApresLaSortie(racine, messages[issue]);
}

const copierMonCode = (racine) => sortirLeCode(racine, encoder(etatCourant(), aujourdhui()), MESSAGES);

// Une progression vide viderait l'ancienne app : aucun code ne sort. Elle ignore les badges : seuls, ils ne comptent pas.
function copierPourLAncienne(racine) {
  if (estVide({ ...etatCourant(), badges: null })) {
    racine.querySelector('#reg-code-affiche').hidden = true;
    direApresLaSortie(racine, RIEN_A_RENDRE);
    return;
  }
  sortirLeCode(racine, encoder(etatCourant(), aujourdhui(), PREFIXE_ANCIENNE), MESSAGES_ANCIENNE);
}

// ---- Le départ vers l'accueil -------------------------------------------------------

// « Remplacer » et « Revenir » ramènent à l'accueil, et le second appui d'un double appui y tombe (la barre d'onglets est à
// la place du bouton) : on l'avale un instant. Un clic du clavier (detail 0) passe.
function partirVersLAccueil() {
  avalerLeDoubleAppui();
  location.hash = '#accueil';
}

// ---- Coller un code -----------------------------------------------------------------

// La barre des onglets (et le bandeau de mise à jour) est posée par-dessus le bas : ce qu'on vient d'ouvrir remonte
// au-dessus d'elle, comme à l'accueil. La page ne bouge que si elle le doit.
function montrerAuDessusDeLaBarre(bloc) {
  const couvrants = [...(globalThis.document?.querySelectorAll('.onglets, .maj-bandeau:not([hidden])') ?? [])];
  if (couvrants.length === 0) return;
  const depasse = bloc.getBoundingClientRect().bottom - Math.min(...couvrants.map((e) => e.getBoundingClientRect().top));
  if (depasse > 0) window.scrollBy(0, depasse + 8);
}

/** Écrit `texte` dans la ligne `selecteur`, cachée quand il est vide. */
function ligne(racine, selecteur, texte) {
  const element = racine.querySelector(selecteur);
  element.textContent = texte;
  element.hidden = texte === '';
}

const surCeTelephone = () => `Sur ce téléphone : ${mesure(etatCourant())}.`;

// La phrase qui dit ce que la progression `autre` n'a pas de ce téléphone, ou "" quand rien ne serait perdu. En lecture
// seule, rien ne sera remplacé : rien à dire.
function phraseDuManque(qui, autre) {
  const perdu = enLectureSeule() ? '' : nommerLeManque(manque(etatCourant(), autre));
  return perdu === '' ? '' : `${qui} n'a pas tout. Il lui manque ce que tu as fait ici\u00a0: ${perdu}.`;
}

function cacherConfirmation(racine) {
  importEnAttente = null;
  racine.querySelector('#reg-confirmation').hidden = true;
  ligne(racine, '#reg-ici', '');
  ligne(racine, '#reg-cote', '');
  ligne(racine, '#reg-manque', '');
  racine.querySelector('#reg-refus').textContent = '';
}

// En lecture seule (progression d'une version plus récente), le bouton est éteint et on dit pourquoi.
function eteindreSiLectureSeule(racine, bouton, refus) {
  racine.querySelector(bouton).disabled = enLectureSeule();
  racine.querySelector(refus).textContent = enLectureSeule() ? MESSAGE_FUTUR : '';
}

function verifierLeCode(racine) {
  const resultat = decoder(racine.querySelector('#reg-coller').value, SCHEMA);
  fermerLeRetour(racine);
  cacherConfirmation(racine);
  racine.querySelector('#reg-verdict').textContent = resultat.ok ? `Dans ce code : ${resultat.resume}` : resultat.message;
  if (!resultat.ok) return;
  importEnAttente = resultat;
  ligne(racine, '#reg-ici', surCeTelephone());
  const arrivante = migrer(resultat.etat);
  ligne(racine, '#reg-manque', phraseDuManque('Ce code', arrivante));
  const ecrasee = copieQuiSeraRemplacee(arrivante);
  if (ecrasee) {
    const n = Object.keys(ecrasee.elements).length;
    ligne(racine, '#reg-cote', `La progression gardée de côté (${n} élément${n > 1 ? 's' : ''}) sera remplacée.`);
  }
  eteindreSiLectureSeule(racine, '#reg-remplacer', '#reg-refus');
  racine.querySelector('#reg-confirmation').hidden = false;
  montrerAuDessusDeLaBarre(racine.querySelector('#reg-refus'));
  // La page remonte et « Remplacer » peut arriver sous le doigt : le second appui d'un double appui ne doit pas l'atteindre.
  avalerLeDoubleAppui();
}

function remplacerMaProgression(racine) {
  if (!importEnAttente) return;
  if (!remplacerLaProgression(migrer(importEnAttente.etat))) {
    racine.querySelector('#reg-refus').textContent = PAS_DE_PLACE;
    montrerAuDessusDeLaBarre(racine.querySelector('#reg-refus'));
    return;
  }
  importEnAttente = null;
  partirVersLAccueil();
}

// ---- Revenir à ma progression d'avant -----------------------------------------------

/** Le panneau fermé, et son bouton d'ouverture montré seulement s'il y a une copie utilisable. */
function fermerLeRetour(racine) {
  retourEnAttente = false;
  racine.querySelector('#reg-retour').hidden = true;
  racine.querySelector('#reg-revenir-ouvrir').hidden = copieDAvant() === null;
}

function ouvrirLeRetour(racine) {
  const copie = copieDAvant();
  if (copie === null) return;
  cacherConfirmation(racine);
  racine.querySelector('#reg-verdict').textContent = '';
  ligne(racine, '#reg-retour-ici', surCeTelephone());
  ligne(racine, '#reg-retour-copie', `Gardée de côté : ${mesure(copie)}.`); // la copie n'a pas de jour de sauvegarde
  ligne(racine, '#reg-retour-manque', phraseDuManque("Celle d'avant", copie));
  eteindreSiLectureSeule(racine, '#reg-revenir', '#reg-retour-refus');
  racine.querySelector('#reg-revenir-ouvrir').hidden = true;
  racine.querySelector('#reg-retour').hidden = false;
  montrerAuDessusDeLaBarre(racine.querySelector('#reg-retour'));
  retourEnAttente = true;
  avalerLeDoubleAppui(); // même raison qu'à la vérification d'un code
}

function revenir(racine) {
  if (!retourEnAttente) return;
  if (!revenirALaCopie()) {
    racine.querySelector('#reg-retour-refus').textContent = PAS_DE_PLACE;
    montrerAuDessusDeLaBarre(racine.querySelector('#reg-retour-refus'));
    return;
  }
  retourEnAttente = false;
  partirVersLAccueil();
}

// ---- Rythme, stockage, version ------------------------------------------------------

function marquerLeRythme(racine) {
  const rythme = rythmeRetenu(etatCourant().reglages?.rythme); // un ancien « Rapide 1,5 s » se lit « Moyen »
  for (const b of racine.querySelectorAll('[data-rythme]')) {
    b.setAttribute('aria-pressed', String(Number(b.dataset.rythme) === rythme));
  }
}

function choisirLeRythme(racine, rythme) {
  const etat = etatCourant();
  enregistrer({ ...etat, reglages: { ...etat.reglages, rythme } });
  marquerLeRythme(racine);
}

// La figure du poomsae : un choix de téléphone, rangé à part de la progression (session.js). L'écran #poomsae le relit
// à son ouverture.
function marquerLaFigure(racine) {
  for (const b of racine.querySelectorAll('[data-figure]')) {
    b.setAttribute('aria-pressed', String(b.dataset.figure === figurePreferee()));
  }
}

// « Tout ouvrir » (lot U1) : un interrupteur, éteint par défaut (absent vaut faux). Allumé, l'accueil rend toutes les unités
// accessibles ; le parcours conseillé ne bouge pas (moteur/parcours_logique.js).
function marquerToutOuvrir(racine) {
  racine.querySelector('#reg-tout-ouvrir').setAttribute('aria-checked', String(etatCourant().reglages?.toutOuvrir === true));
}

// Allumé avant d'avoir répondu à « Tu débutes ? », il répond « Non, ouvre-moi tout ». La barre suit aussitôt.
function basculerToutOuvrir(racine) {
  const etat = etatCourant();
  const toutOuvrir = etat.reglages?.toutOuvrir !== true;
  const reponse = toutOuvrir && questionEnAttente();
  if (reponse) enregistrer(repondreALaQuestion(etat, true));
  else enregistrer({ ...etat, reglages: { ...etat.reglages, toutOuvrir } });
  marquerToutOuvrir(racine);
  if (reponse) globalThis.document?.body.classList.remove('sans-onglets');
  redessinerLaBarre();
}

async function texteStockage() {
  if (!navigator.storage?.persisted) return INCONNU;
  try {
    return (await navigator.storage.persisted()) ? 'Oui' : "Non, le navigateur peut l'effacer s'il manque de place";
  } catch {
    return INCONNU;
  }
}

/** Le plus récent des caches « kihapp2-vN » parmi ces noms (les caches de Stovo n'en sont pas), ou null. */
function nomDeCache(noms) {
  const versions = noms.map((n) => /^kihapp2-v(\d+)$/.exec(n)).filter(Boolean).sort((a, b) => Number(b[1]) - Number(a[1]));
  return versions.length > 0 ? versions[0][0] : null;
}

async function texteVersion() {
  try {
    return `Version : ${nomDeCache(await caches.keys()) ?? 'développement'}`;
  } catch {
    return 'Version : développement';
  }
}

// ---- L'écran ------------------------------------------------------------------------

function brancher(racine) {
  racine.querySelector('#reg-copier').addEventListener('click', () => copierMonCode(racine));
  racine.querySelector('#reg-ancienne').addEventListener('click', () => copierPourLAncienne(racine));
  racine.querySelector('#reg-verifier').addEventListener('click', () => verifierLeCode(racine));
  racine.querySelector('#reg-annuler').addEventListener('click', () => afficherReglages(racine));
  racine.querySelector('#reg-remplacer').addEventListener('click', () => remplacerMaProgression(racine));
  racine.querySelector('#reg-revenir-ouvrir').addEventListener('click', () => ouvrirLeRetour(racine));
  racine.querySelector('#reg-revenir').addEventListener('click', () => revenir(racine));
  racine.querySelector('#reg-revenir-annuler').addEventListener('click', () => fermerLeRetour(racine));
  // Un code modifié après la vérification n'est plus celui qui a été vérifié.
  racine.querySelector('#reg-coller').addEventListener('input', () => {
    cacherConfirmation(racine);
    racine.querySelector('#reg-verdict').textContent = '';
  });
  for (const b of racine.querySelectorAll('[data-rythme]')) {
    b.addEventListener('click', () => choisirLeRythme(racine, Number(b.dataset.rythme)));
  }
  racine.querySelector('#reg-tout-ouvrir').addEventListener('click', () => basculerToutOuvrir(racine));
  for (const b of racine.querySelectorAll('[data-figure]')) {
    b.addEventListener('click', () => { choisirLaFigure(b.dataset.figure); marquerLaFigure(racine); });
  }
}

export function afficherReglages(racine) {
  if (racineBranchee !== racine) {
    racineBranchee = racine;
    brancher(racine);
  }
  cacherConfirmation(racine);
  fermerLeRetour(racine);
  racine.querySelector('#reg-coller').value = '';
  racine.querySelector('#reg-verdict').textContent = '';
  racine.querySelector('#reg-copie').textContent = '';
  racine.querySelector('#reg-code-affiche').hidden = true;
  marquerLeRythme(racine);
  racine.querySelector('#reg-figure').hidden = !PERSONNAGE_DISPONIBLE; // retour arrière : le réglage disparaît
  marquerLaFigure(racine);
  marquerToutOuvrir(racine);
  texteStockage().then((t) => { racine.querySelector('#reg-stockage').textContent = t; });
  texteVersion().then((t) => { racine.querySelector('#reg-version').textContent = t; });
  // Venu de « Tout ouvrir » (Moi) : la carte est tout en bas, on y va. Le second d'un double appui tomberait sur l'interrupteur.
  // `location` tout court : la page d'essai en donne une fausse à l'app, à la place de celle du navigateur.
  if (typeof location !== 'undefined' && location.hash === '#reglages?tout') {
    const interrupteur = racine.querySelector('#reg-tout-ouvrir');
    interrupteur.scrollIntoView({ block: 'center' });
    interrupteur.focus({ preventScroll: true });
    avalerLeDoubleAppui();
  }
}
