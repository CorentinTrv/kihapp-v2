// Kihapp 2, ecrans/etapes.js : ce qui se voit des étapes à débloquer. La règle est dans moteur/etapes.js ; ici les textes,
// la barre d'onglets, la carte « Prochaine étape », la feuille « Pas encore ouvert », la fenêtre « Tu as débloqué » et la
// première ouverture (« Tu débutes ? »).
//
// La feuille et la fenêtre sont le même <dialog id="etape-feuille">, que les badges prennent aussi (ecrans/badges.js).
// Un changement d'écran le ferme. Tout ce qui fait
// apparaître quelque chose sous le doigt avale le second appui d'un double appui pendant 400 ms.

import { ELEMENTS } from '../contenu/elements.js';
import { UNITES } from '../contenu/parcours.js';
import { VOCABULAIRE } from '../contenu/vocabulaire.js';
import { lireLien } from '../moteur/defi_lien.js';
import {
  aAnnoncer, ETAPES, etapeDeLEcran, inscrire, inscrireLePassage, ouvertes, preparer, prochaine, progresDe, repondreALaQuestion,
} from '../moteur/etapes.js';
import { caseNouveaux } from '../moteur/mission.js';
import { afficherBandeaux, contexteDesEtapes, creer, demarrerLecon, enregistrer, etatCourant } from './session.js';

const GARDE_MS = 400;

const trait = (d, epais = 3, cote = 24) =>
  `<svg viewBox="0 0 32 32" width="${cote}" height="${cote}" aria-hidden="true" focusable="false"><path d="${d}" fill="none" stroke="currentColor" stroke-width="${epais}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICONES = {
  regarder: '<svg viewBox="0 0 32 32" width="24" height="24" aria-hidden="true" focusable="false"><path d="M9 6 V26 L26 16 Z" fill="currentColor" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>',
  repeter: trait('M6 14 A10 10 0 0 1 24 9 M25 4 V10 H19 M26 18 A10 10 0 0 1 8 23 M7 28 V22 H13'),
  son: trait('M5 12 H10 L16 6 V26 L10 20 H5 Z M21 12 A6 6 0 0 1 21 20 M25 8 A11 11 0 0 1 25 24', 2.8),
  examen: trait('M8 5 H24 V27 H8 Z M12 12 L14 14 L18 9.5 M12 21 H20', 2.8),
  choisir: trait('M5 7 L8 10 L13 4 M18 7 H28 M5 20 L8 23 L13 17 M18 20 H28'),
  chrono: trait('M16 29 A11 11 0 1 0 16 7 A11 11 0 1 0 16 29 M16 12 V18 L20 21 M13 3 H19', 2.8),
  voir: trait('M3 16 C8 8 24 8 29 16 C24 24 8 24 3 16 Z M16 13 A3 3 0 1 0 16 19 A3 3 0 1 0 16 13', 2.8),
  dire: trait('M5 6 H27 V21 H15 L9 27 V21 H5 Z'),
};
const CADENAS = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M7 10V8a5 5 0 0 1 10 0v2h1a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h1zm2 0h6V8a3 3 0 0 0-6 0v2z"/></svg>';
export const CROIX = trait('M9 9 L23 23 M23 9 L9 23', 3.5, 20);
const CHEVRON = trait('M12 7 L21 16 L12 25', 3.5, 18);

// `titre` : le nom après « Tu as débloqué », s'il prend un article. `image` : fichier, largeur, gauche et haut dans le rond
// de 184 px ; `vignette` : pareil dans le carré de 84 px de la carte ; `cadenas` : là où il ne cache rien. `fond` : une autre
// couleur derrière l'élève ; `pastille` : un haut-parleur dans la fenêtre, à la place du cadenas.
export const TEXTES = {
  poomsae: {
    nom: 'Poomsae', trouves: "Taegeuk Il Jang, l'enchaînement à savoir pour la ceinture jaune.",
    peux: [['regarder', 'le regarder au ralenti'], ['repeter', 'répéter un mouvement']],
    image: ['images/lecon/t1-18.webp', 236, -24, -34], vignette: [104, -10, -13], cadenas: [146, 98],
  },
  reviser: {
    nom: 'Réviser', trouves: 'Les mots de ta feuille, à lire et à écouter, et des gestes en images.',
    peux: [['son', 'écouter un mot'], ['examen', 'passer un examen blanc']],
    image: ['images/carres/lexique.webp', 178, 2, -9], vignette: [77, 3, 2], cadenas: [140, 112], planche: true,
  },
  defis: {
    nom: 'Défis', titre: 'les Défis', trouves: 'Trois jeux sur les mots\u00a0: réponds vite, sans te tromper.',
    peux: [['choisir', 'commencer par «\u00a0Compter\u00a0»'], ['chrono', 'battre ton record']],
    image: ['images/gestes/ap-tchagui.webp', 214, 4, -14], vignette: [90, 5, -1], cadenas: [140, 112],
  },
  seance: {
    nom: 'Séance de 15\u00a0minutes', titre: 'la séance', trouves: 'Un entraînement debout de 15 minutes, guidé du début à la fin.',
    peux: [['chrono', "t'échauffer"], ['repeter', 'répéter des gestes']],
    image: ['images/positions/kyorugui-jounbi-seugui.webp', 220, -18, -30], vignette: [94, -5, -9], cadenas: [140, 112], fond: 'soleil',
  },
  nom: {
    nom: 'Dis son nom', trouves: "L'élève fait un geste, tu dis son nom en coréen.",
    peux: [['dire', 'dire le nom à voix haute'], ['choisir', 'choisir parmi quatre noms']],
    image: ['images/nom/lancer-a.webp', 116, 34, -14], vignette: [44, 20, 2], cadenas: [146, 112],
  },
  dictee: {
    nom: 'Dictée debout', titre: 'la dictée debout', trouves: 'Tu fais Taegeuk Il Jang debout, guidé par le son.',
    peux: [['voir', 'voir le nom ou le numéro'], ['chrono', 'choisir ton rythme']],
    image: ['images/lecon/t1-06.webp', 236, -24, -40], vignette: [100, -6, -13], cadenas: [146, 98], pastille: true,
  },
};

// ---------------------------------------------------------------- les textes (purs)

const compte = (n, mot) => `${n}\u00a0${mot}${n > 1 ? 's' : ''}`;

/**
 * Ce qu'il reste à faire pour une étape fermée : `phrase` sur la carte, `detail` sur la feuille (les deux façons d'ouvrir
 * Réviser et les Défis), `avance` pour la barre des mots, ou null.
 */
export function resteDe(id, etat, contexte) {
  const etape = ETAPES.find((e) => e.id === id);
  if (etape.mots) {
    const { mots, jours } = progresDe(etat);
    const phrase = `Encore ${compte(etape.mots - mots, 'mot')} à découvrir`;
    return { phrase, detail: `${phrase}, ou ${compte(etape.jours - jours, 'jour')} de leçon.`, avance: { fait: mots, total: etape.mots } };
  }
  // Un exercice debout s'ouvre avec son unité, donc en réussissant celle d'avant ; Poomsae, avec la première leçon.
  const avant = etape.unite && contexte.unites[contexte.unites.findIndex((u) => u.id === etape.unite) - 1];
  const phrase = avant ? `Réussis la plupart des mots de «\u00a0${avant.titre.replace(/^Les /, 'Les\u00a0')}\u00a0»` : 'Finis ta première leçon';
  return { phrase, detail: phrase, avance: null };
}

export const titreDeLaFenetre = (ids) =>
  `Tu as débloqué ${ids.length > 2 ? `${ids.length} étapes` : ids.map((id) => TEXTES[id].titre ?? TEXTES[id].nom).join(' et ')}`;

export const boutonDeLaFenetre = (ids) => (ids.length > 2 ? `Voir ${TEXTES[ids[0]].nom}` : 'Aller voir');

/** Une étape : ce qu'on y trouve et ce qu'on peut y faire ; deux : une phrase chacune ; trois et plus : les noms. */
export function contenuDeLaFenetre(ids) {
  if (ids.length > 2) return { trouves: [], peux: [], noms: ids.map((id) => TEXTES[id].nom) };
  const trouves = ids.map((id) => ({ nom: ids.length > 1 ? TEXTES[id].nom : null, phrase: TEXTES[id].trouves }));
  return { trouves, peux: ids.length === 1 ? TEXTES[ids[0]].peux : [], noms: [] };
}

/** Vrai si cet écran peut s'ouvrir. Seul un lien de défi valide ouvre un écran fermé : les Défis. */
export function ecranPermis(ecran, ancre, etat, contexte) {
  const id = etapeDeLEcran(ecran);
  if (id === null || ouvertes(etat, contexte).includes(id)) return true;
  return ecran === 'defis' && lireLien(ancre, contexte.unites.map((u) => u.id), VOCABULAIRE) !== null;
}

// ---------------------------------------------------------------- l'état

export const estOuverte = (id) => ouvertes(etatCourant(), contexteDesEtapes()).includes(id);

/** Inscrit cette étape si elle ne l'est pas déjà. */
function inscrireEtape(id) {
  const { etat, ecrire } = inscrire(etatCourant(), [id]);
  if (ecrire) enregistrer(etat);
}

/**
 * Arriver sur un écran d'étape l'inscrit. La séance et « Dis son nom » n'écrivent rien, sauf sous « Tout ouvrir » : éteint,
 * ce qui a été visité ne doit pas se refermer.
 */
export function entrerSurLEcran(ecran) {
  const id = etapeDeLEcran(ecran);
  if (id !== null && (etatCourant().reglages?.toutOuvrir === true || (ecran !== 'seance' && ecran !== 'nom'))) inscrireEtape(id);
}

/** Inscrit l'étape, puis va sur cet écran : sans cela un écran encore fermé renverrait à l'accueil. */
export function ouvrirEtAller(ecran) {
  inscrireEtape(etapeDeLEcran(ecran));
  location.hash = `#${ecran}`;
}

export const questionEnAttente = () => preparer(etatCourant()).question;

// ---------------------------------------------------------------- la barre et la carte

/** Montre les seuls onglets des étapes ouvertes. Les cinq ouverts, la barre ne porte aucune classe : c'est celle d'avant. */
export function dessinerLaBarre(barre, ouvertesIds) {
  const liens = [...barre.querySelectorAll('a')];
  for (const lien of liens) {
    const id = etapeDeLEcran(lien.hash.slice(1));
    lien.hidden = id !== null && !ouvertesIds.includes(id);
  }
  const visibles = liens.filter((lien) => !lien.hidden).length;
  barre.classList.toggle('peu', visibles < liens.length);
  barre.style.setProperty('--onglets-n', String(visibles));
}

export function redessinerLaBarre() {
  const barre = globalThis.document?.querySelector('.onglets');
  if (barre) dessinerLaBarre(barre, ouvertes(etatCourant(), contexteDesEtapes()));
}

/** Au retour dans l'app un autre jour : ce que le passage ouvre s'inscrit, et la barre suit. */
export function suivreLeJour() {
  const { etat, ecrire } = inscrireLePassage(etatCourant(), contexteDesEtapes());
  if (ecrire) enregistrer(etat);
  redessinerLaBarre();
}

function photo(src, [largeur, gauche, haut]) {
  const image = Object.assign(creer('img'), { alt: '' });
  image.src = src;
  image.style.cssText = `width:${largeur}px;left:${gauche}px;top:${haut}px`;
  return image;
}

function dessin(balise, classe, html) {
  const e = creer(balise, classe);
  e.innerHTML = html;
  return e;
}

function barreDAvance({ fait, total }) {
  const barre = dessin('span', 'barre', '<span class="barre-rempli"></span>');
  barre.firstChild.style.transform = `scaleX(${fait / total})`;
  const ligne = creer('span', 'etape-avance');
  ligne.append(barre, creer('span', '', `${fait} sur ${total}`));
  return ligne;
}

/** La carte « Prochaine étape » d'Apprendre : la première étape fermée ; rien quand tout est ouvert. */
export function dessinerLaCarte(carte) {
  const etat = etatCourant();
  const contexte = contexteDesEtapes();
  const id = prochaine(etat, contexte);
  carte.hidden = id === null;
  if (id === null) return;
  const t = TEXTES[id];
  const reste = resteDe(id, etat, contexte);
  const vignette = creer('span', `etape-vignette ${t.fond ?? ''}`.trim());
  vignette.append(photo(t.image[0], t.vignette));
  if (t.planche) vignette.append(dessin('span', 'etape-vignette-son', ICONES.son));
  const texte = creer('span', 'etape-carte-texte');
  texte.append(creer('span', 'etape-carte-rang', 'Prochaine étape'), creer('span', 'etape-carte-titre', t.nom), creer('span', 'etape-carte-reste', reste.phrase));
  if (reste.avance) texte.append(barreDAvance(reste.avance));
  carte.replaceChildren(vignette, texte, dessin('span', 'etape-chevron', CHEVRON));
  carte.onclick = () => ouvrirLaFermee(id, carte);
}

// ---------------------------------------------------------------- la feuille et la fenêtre

/**
 * Avale pendant 400 ms les appuis du doigt ou de la souris : le second d'un double appui. Le clavier (detail 0) passe. C'est
 * l'heure de l'appui qui compte, pas celle où la page le traite : une page occupée (l'élève en 3D qui arrive) le traite
 * bien après. La garde s'en va donc au premier appui né après elle, jamais sur une minuterie.
 */
export function avalerLeDoubleAppui() {
  const depuis = performance.now();
  const avaler = (e) => {
    if (e.timeStamp - depuis >= GARDE_MS) globalThis.document.removeEventListener('click', avaler, true);
    else if (e.detail !== 0) {
      e.preventDefault();
      e.stopPropagation();
    }
  };
  globalThis.document?.addEventListener('click', avaler, true);
}

// Au clavier (detail 0), le focus suit sur le titre de l'écran d'arrivée, sinon il retombe en haut de page. À poser avant de
// changer d'adresse : l'écouteur de app.js, plus ancien, aura déjà dessiné l'écran.
export function focaliserALArrivee(evenement) {
  if (evenement.detail !== 0) return;
  addEventListener('hashchange', () => {
    const titre = [...document.querySelectorAll('main > section:not([hidden]) h2')].find((h) => h.offsetParent !== null);
    if (!titre) return;
    titre.tabIndex = -1;
    titre.focus({ preventScroll: true });
  }, { once: true });
}

// `aLaSortie` : ce qui suit une fermeture voulue (croix, « Plus tard », Échap) ; `retour` : où rendre le focus. Un changement
// d'écran ferme le dialogue sans l'un ni l'autre.
export function ouvrirLeDialogue(noeuds, { classe = '', aLaSortie = null, retour = null } = {}) {
  const dialogue = document.getElementById('etape-feuille');
  if (dialogue.open) return;
  const corps = creer('div', 'etape-corps');
  corps.append(...noeuds);
  dialogue.className = `etape-feuille ${classe}`.trim();
  dialogue.replaceChildren(corps);
  let [sortie, focus] = [aLaSortie, retour];
  const surChangement = () => {
    [sortie, focus] = [null, null];
    dialogue.close();
  };
  addEventListener('hashchange', surChangement);
  dialogue.addEventListener('close', () => {
    removeEventListener('hashchange', surChangement);
    sortie?.();
    focus?.focus();
  }, { once: true });
  avalerLeDoubleAppui();
  dialogue.showModal();
  dialogue.querySelector('#etape-titre').focus();
}

export const fermerLeDialogue = () => document.getElementById('etape-feuille').close();

export function bouton(classe, texte, action) {
  const b = creer('button', classe, texte);
  b.type = 'button';
  b.addEventListener('click', action);
  return b;
}

function illustration(id, fermee) {
  const t = TEXTES[id];
  const rond = creer('div', `etape-image ${t.fond ?? ''}`.trim());
  rond.append(photo(t.image[0], t.image.slice(1)));
  if (t.planche) rond.append(dessin('span', 'etape-planche', '<span lang="ko">막기</span><span>Maki</span>'));
  if (fermee || t.pastille) {
    const marque = fermee ? dessin('span', 'etape-cadenas', CADENAS) : dessin('span', 'etape-pastille', ICONES.son);
    marque.style.cssText = `left:${t.cadenas[0]}px;top:${t.cadenas[1]}px`;
    rond.append(marque);
  }
  return rond;
}

export const titre = (texte) => Object.assign(creer('h2', 'etape-titre', texte), { id: 'etape-titre', tabIndex: -1 });

function bloc(nom, ...contenu) {
  const b = creer('div', 'etape-bloc');
  b.append(creer('h3', '', nom), ...contenu);
  return b;
}

// Le corps défile sous l'image quand le texte ne tient pas (petit téléphone, texte agrandi).
export function defile(...noeuds) {
  const d = creer('div', 'etape-defile');
  d.append(...noeuds);
  return d;
}

/** « Faire une leçon » : l'unité accessible qui a des mots jamais vus, sinon une révision. */
function faireUneLecon() {
  const neufs = caseNouveaux(etatCourant(), ELEMENTS, UNITES);
  if (neufs) demarrerLecon('unite', neufs.unite);
  else demarrerLecon('revision');
  location.hash = '#lecon';
}

function ouvrirLaFermee(id, declencheur) {
  const t = TEXTES[id];
  const reste = resteDe(id, etatCourant(), contexteDesEtapes());
  const croix = bouton('guide-croix etape-croix', '', fermerLeDialogue);
  croix.setAttribute('aria-label', 'Fermer');
  croix.innerHTML = CROIX;
  const encore = creer('div', 'etape-reste');
  encore.append(creer('b', '', reste.detail));
  if (reste.avance) encore.append(barreDAvance(reste.avance));
  const boutons = creer('div', 'etape-boutons');
  const partir = (action) => () => {
    avalerLeDoubleAppui();
    action();
  };
  boutons.append(
    bouton('bouton principal', 'Faire une leçon', partir(faireUneLecon)),
    bouton('bouton', "L'ouvrir maintenant", (e) => {
      avalerLeDoubleAppui();
      focaliserALArrivee(e);
      ouvrirEtAller(id);
    }),
  );
  ouvrirLeDialogue([
    croix,
    illustration(id, true),
    defile(creer('p', 'etape-rang', 'Pas encore ouvert'), titre(t.nom), bloc('Tu y trouveras', creer('p', '', t.trouves)), encore, boutons),
  ], { retour: declencheur });
}

function blocsDeLaFenetre(ids) {
  const { trouves, peux, noms } = contenuDeLaFenetre(ids);
  const blocs = [];
  if (trouves.length) {
    blocs.push(bloc('Tu y trouves', ...trouves.map(({ nom, phrase }) => {
      const p = creer('p', '');
      if (nom) p.append(creer('b', '', `${nom}\u00a0: `));
      p.append(phrase);
      return p;
    })));
  }
  if (peux.length) {
    const liste = creer('ul', '');
    liste.append(...peux.map(([icone, texte]) => {
      const li = dessin('li', '', ICONES[icone]);
      li.append(creer('span', '', texte));
      return li;
    }));
    blocs.push(bloc('Tu peux', liste));
  }
  if (noms.length) {
    const liste = creer('ul', 'etape-noms');
    liste.append(...noms.map((nom) => creer('li', '', nom)));
    blocs.push(liste);
  }
  return blocs;
}

/**
 * À la fin d'une leçon : la fenêtre « Tu as débloqué » s'il y a du neuf. Ce qu'elle annonce est inscrit quand elle s'affiche,
 * elle ne revient donc pas. Rend faux s'il n'y a rien à annoncer.
 */
export function annoncerLesEtapes() {
  const ids = aAnnoncer(etatCourant(), contexteDesEtapes());
  if (ids.length === 0) return false;
  enregistrer(inscrire(etatCourant(), ids).etat);
  const versLAccueil = () => {
    avalerLeDoubleAppui();
    location.hash = '#accueil';
  };
  const boutons = creer('div', 'etape-boutons');
  boutons.append(
    bouton('bouton principal', boutonDeLaFenetre(ids), () => {
      avalerLeDoubleAppui();
      location.hash = `#${ids[0]}`;
    }),
    bouton('bouton', 'Plus tard', fermerLeDialogue),
  );
  ouvrirLeDialogue(
    [illustration(ids[0], false), defile(titre(titreDeLaFenetre(ids)), ...blocsDeLaFenetre(ids), boutons)],
    { classe: 'fete', aLaSortie: versLAccueil },
  );
  return true;
}

// ---------------------------------------------------------------- la première ouverture

/** « Tu débutes ? » : la réponse s'écrit tout de suite, puis `suite` mène à l'écran attendu. */
export function afficherPremiere(racine, suite) {
  afficherBandeaux(racine.querySelector('#premiere-bandeaux')); // une progression abîmée se dit avant la réponse
  const repondre = (tout) => (e) => {
    avalerLeDoubleAppui();
    focaliserALArrivee(e);
    enregistrer(repondreALaQuestion(etatCourant(), tout));
    suite();
  };
  // L'adresse de l'image se pose à l'affichage (la page d'essai retouche cette ligne).
  const image = racine.querySelector('img[data-adresse]');
  image.src = image.dataset.adresse;
  racine.querySelector('#premiere-pas').onclick = repondre(false);
  racine.querySelector('#premiere-tout').onclick = repondre(true);
}
