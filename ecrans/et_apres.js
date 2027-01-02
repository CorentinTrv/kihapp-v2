// Kihapp, ecrans/et_apres.js : l'écran #et-apres, « Et après ? ». L'élève tient la pose, on choisit la suite parmi trois,
// le bandeau corrige, l'élève fait le mouvement, et ainsi jusqu'au 18 ; puis il fait Baro, et la fin dit le score. « Revoir
// ces passages » : pour chaque raté, il refait les deux mouvements d'avant (« Regarde bien »), puis la question revient.
// Seuls les badges s'écrivent, à chaque première réponse (`noterMouvement`, un point si elle est juste). La partie, elle, n'est pas gardée : quitter
// l'écran l'oublie, la rouvrir recommence à 1. Avant la réponse, rien dans la page ne désigne la bonne : ni classe, ni
// attribut, ni texte.
//
// Les textes et les boutons fixes sont dans index.html. La partie est dans moteur/et_apres.js, les mots dans
// contenu/et_apres.js, l'élève et les images des cartes dans ecrans/gestes.js. Le bandeau est celui de « Dis son nom ».

import { BARO, COTE, dire, geste, nomCoreen, position, positionDe, POURQUOI, TEXTES } from '../contenu/et_apres.js';
import { creerAlea } from '../moteur/aleatoire.js';
import { AUCUN_POINT, compterLIssue } from '../moteur/badges.js';
import { bilan, composerPartie, composerReprise, mouvementsAvant, premieresReponses, questionCourante, repondre, suivante } from '../moteur/et_apres.js';
import { annoncerLesBadges, noeudsDesPoints } from './badges.js';
import { corriger, reserverSousLeBandeau } from './dis_son_nom.js';
import { tropTotPourSuivant } from './examen_blanc.js';
import { chronoIlJang, eleveDeSuite, imageDeCarte, mouvementReduit, poserLImage } from './gestes.js';
import { creer, graineNeuve, noterMouvement } from './session.js';

let racineBranchee = null;
let partie = null, eleve = null;
let origine = null; // la partie des 18 : son score et ses ratés, que « Revoir ces passages » ne touche pas
let points = AUCUN_POINT; // les points de badge gagnés pendant la partie des 18
let depuis = null; // l'heure (performance.now) où s'est affiché ce qu'un double appui ne doit pas atteindre
let minuterie = null; // la tenue d'une pose dans « Regarde bien », quand rien ne bouge
const TENUE_REPRISE_MS = 1500;

// L'heure du doigt, pas celle du traitement (la même règle qu'en leçon, lecon.js).
const heureDe = ({ timeStamp }) => {
  const maintenant = performance.now();
  return timeStamp <= maintenant && maintenant - timeStamp < 5000 ? timeStamp : maintenant;
};
const tropTot = (evenement) => tropTotPourSuivant(depuis, heureDe(evenement));
// La fin de la tenue du mouvement n (0 : Joumbi), sur la chronologie.
const tenue = (n) => (n ? chronoIlJang.mouvements[n - 1].t1 - 0.01 : 0);

/** « un pas », « pieds fixes » et « Ap Tchagui » ne se coupent jamais en fin de ligne ; les deux-points ne la commencent pas. */
export const insecable = (t) => t.replace(/\b(un) (pas)\b/gi, '$1\u00a0$2').replace(/\b(pieds) (fixes)\b/gi, '$1\u00a0$2').replace(/\bAp Tchagui\b/g, 'Ap\u00a0Tchagui').replace(/ :/g, '\u00a0:');
// Le mouvement n tel qu'on l'écrit : Joumbi n'a pas de numéro.
const etiquette = (n) => (n ? String(n) : 'Joumbi');

// ---- Le petit plan --------------------------------------------------------------------------------------------------

const Y = { 1: 17, 2: 39, 3: 61 };
/**
 * Les trois lignes du poomsae, vues du même endroit que l'élève : le départ en haut, la ligne 3 près de nous. Il nous fait
 * face, sans miroir : « droite » (la sienne) est à notre gauche. La ligne dont
 * parle la phrase est pleine ; une flèche dit où il va, un rond « Pieds fixes ». Aux 6, 12 et 18, il est entre deux lignes :
 * aucune n'est pleine (`ligne` : celle d'où il vient). Que des valeurs écrites ici : la chaîne se pose telle quelle.
 */
export function plan({ ligne, va }) {
  const pleine = va !== 'fixe' && va !== 'arrive';
  const barre = (l) => {
    const on = pleine && l === ligne ? ' on' : '';
    return `<line class="eta-l${on}" x1="26" x2="104" y1="${Y[l]}" y2="${Y[l]}"/><text class="${on.trim()}" x="10" y="${Y[l] + 5}">${l}</text>`;
  };
  const y = Y[ligne];
  const trait = { droite: `M86 ${y} H44`, gauche: `M44 ${y} H86`, avant: `M65 ${y} V${y + 16}`, depart: 'M65 61 V46', arrive: 'M65 46 V26' }[va];
  const bout = { droite: [38, y, 180], gauche: [92, y, 0], avant: [65, y + 20, 90], depart: [65, 42, 270], arrive: [65, 22, 270] }[va];
  const chemin = trait === undefined
    ? `<circle class="eta-rond" cx="65" cy="${y + 11}" r="7"/>`
    : `<g class="eta-va"><path d="${trait}"/><path class="eta-pointe" d="M-9 -8 L3 0 L-9 8 Z" transform="translate(${bout[0]} ${bout[1]}) rotate(${bout[2]})"/></g>`;
  return `<svg class="eta-plan" viewBox="0 -4 110 88" aria-hidden="true" focusable="false"><line class="eta-axe" x1="65" x2="65" y1="17" y2="61"/>${[1, 2, 3].map(barre).join('')}<text class="eta-depart" x="65" y="6">départ</text><text class="eta-depart" x="65" y="81">avant</text>${chemin}</svg>`;
}

/** La tuile de Poomsae, à côté de « Dictée debout » : l'image du 2, ou son dessin en « Bâtons ». */
export const poserLaTuile = (racine) => imageDeCarte(racine.querySelector('#eta-tuile-image'), 2);

// ---- Une question ---------------------------------------------------------------------------------------------------

function avancee(racine, faits, numero) {
  racine.querySelector('#eta-compte').textContent = TEXTES.compte(numero);
  const barre = racine.querySelector('#eta-barre');
  barre.setAttribute('aria-valuenow', String(faits));
  barre.firstElementChild.style.transform = `scaleX(${faits / 18})`;
}

// Le titre : la question, ou la phrase de Baro. Il prend le focus : la voix le lit.
function titrer(racine, texte) {
  const titre = racine.querySelector('#eta-titre');
  titre.textContent = texte;
  titre.hidden = false;
  return titre;
}

// « Demi-tour, blocage haut » : le retour à la ligne se fait à la virgule, chaque morceau garde ses mots.
function motsDe(g, n, classe) {
  const [ou, quoi] = insecable(dire(g, n)).split(/(?<=,) /);
  const mots = creer('span', classe);
  mots.append(creer('b', '', ou), ' ', creer('span', '', quoi));
  return mots;
}

function carte(racine, g, n) {
  const b = creer('button', 'reponse eta-carte');
  b.type = 'button';
  const image = creer('span', 'eta-image');
  imageDeCarte(image, g, n);
  b.append(image, motsDe(g, n, 'eta-mots'));
  b.addEventListener('click', (evenement) => repondreALaCarte(racine, g, evenement));
  return b;
}

// Le numéro du mouvement tenu, sur l'élève, pendant la reprise seulement : lui seul sépare le 2 du 14, le 4 du 16.
function numeroter(racine, n) {
  const repere = racine.querySelector('#eta-repere');
  repere.hidden = n === null;
  repere.textContent = n === null ? '' : etiquette(n);
}

// La page revient à son état de question : rien du bandeau, de Baro, de la fin ni de la tenue en cours.
function vider(racine, classe) {
  clearTimeout(minuterie);
  numeroter(racine, null);
  racine.className = classe;
  racine.style.paddingBottom = '';
  racine.querySelector('#eta-correction').hidden = true;
  racine.querySelector('#eta-detail').replaceChildren();
  racine.querySelector('#eta-suite').hidden = true;
  racine.querySelector('#eta-fin').hidden = true;
  racine.querySelector('#eta-fin').replaceChildren();
}

function montrerQuestion(racine) {
  const q = questionCourante(partie);
  if (!q) return partie.reprise ? montrerFin(racine) : montrerBaro(racine);
  if (partie.reprise) regarder(racine);
  else montrerCartes(racine);
}

function montrerCartes(racine) {
  const q = questionCourante(partie);
  vider(racine, 'ecran');
  avancee(racine, q.n - 1, q.n);
  if (partie.reprise) numeroter(racine, q.n - 1);
  racine.querySelector('#eta-choix').replaceChildren(...q.choix.map((g) => carte(racine, g, q.n)));
  window.scrollTo(0, 0);
  racine.querySelector('#eta-scene').setAttribute('aria-label', position(q.n - 1));
  eleve.tenir(tenue(q.n - 1));
  depuis = performance.now();
  const titre = titrer(racine, TEXTES.titre);
  titre.blur(); // après « Regarde bien » il a déjà le focus : le reprendre le fait relire
  titre.focus({ preventScroll: true });
}

// ---- « Revoir ces passages » ----------------------------------------------------------------------------------------

function caseDe(k, n) {
  const c = creer('span', 'reponse eta-carte eta-case');
  const image = creer('span', 'eta-image');
  if (k === n) image.append(creer('i', '', '?'));
  else imageDeCarte(image, k);
  c.append(image, creer('b', '', etiquette(k)));
  return c;
}

/**
 * « Regarde bien » : à la place des cartes, trois cases numérotées, et l'élève refait les deux mouvements d'avant (au 2, le 1
 * depuis Joumbi ; au 1, il tient Joumbi). « Réduire les animations » : chaque pose reste une seconde et demie. Puis les cartes.
 */
function regarder(racine) {
  const { n } = questionCourante(partie), avant = mouvementsAvant(n);
  vider(racine, 'ecran revue');
  avancee(racine, n - 1, n);
  const choix = racine.querySelector('#eta-choix');
  choix.replaceChildren(...[n - 2, n - 1, n].filter((k) => k >= 0).map((k) => caseDe(k, n)));
  window.scrollTo(0, 0);
  const marquer = (k) => {
    numeroter(racine, k);
    for (const c of choix.children) c.classList.toggle('eta-joue', c.children[1].textContent === etiquette(k));
    racine.querySelector('#eta-scene').setAttribute('aria-label', position(k));
  };
  const passer = (i) => {
    const k = avant[i];
    if (k === undefined) return montrerCartes(racine);
    marquer(k);
    if (!mouvementReduit()) return eleve.jouer(chronoIlJang.mouvements[k - 1], () => passer(i + 1));
    eleve.tenir(tenue(k));
    minuterie = setTimeout(passer, TENUE_REPRISE_MS, i + 1);
  };
  titrer(racine, TEXTES.regarde).focus({ preventScroll: true });
  eleve.tenir(tenue(avant.length ? avant[0] - 1 : 0));
  if (avant.length) return passer(0);
  marquer(0);
  minuterie = setTimeout(montrerCartes, TENUE_REPRISE_MS, racine);
}

// Le numéro, le côté exact, le geste et son nom ; après une faute à un carrefour, le plan et la phrase.
function detail(n, juste) {
  const suite = creer('span', 'eta-suite');
  const nom = creer('span', 'eta-nom');
  const { nom: fftda, hangeul } = nomCoreen(n);
  const coreen = creer('span', '', hangeul);
  coreen.lang = 'ko';
  nom.append(creer('strong', '', geste(n)), `, ${insecable(fftda)} `, coreen, creer('span', 'eta-position', positionDe(n)));
  suite.append(creer('span', 'eta-numero', String(n)), creer('b', '', insecable(COTE[n])), nom);
  if (juste || !POURQUOI[n]) return [suite];
  const [phrase, quoi] = POURQUOI[n];
  const pourquoi = creer('span', 'eta-pourquoi');
  pourquoi.innerHTML = plan(quoi);
  pourquoi.append(creer('span', '', insecable(phrase)));
  return [suite, pourquoi];
}

function repondreALaCarte(racine, choisi, evenement) {
  const q = questionCourante(partie);
  if (!q || q.choisi !== null || tropTot(evenement)) return;
  partie = repondre(partie, choisi);
  // Écrit à chaque réponse, pas à la fin : quitter effacerait les fautes du jour, et l'iPhone peut tuer l'app.
  const premiere = premieresReponses(partie).at(-1); // une reprise n'en a pas
  if (premiere) points = compterLIssue(points, noterMouvement(premiere.id, premiere.juste));
  // Avant le bandeau : les deux cartes prennent la place du titre, et la réserve se calcule sur elles.
  racine.className = 'ecran vu';
  racine.querySelector('#eta-titre').hidden = true;
  numeroter(racine, null);
  depuis = performance.now();
  corriger(racine, q.choix, q.n, choisi, detail(q.n, choisi === q.n));
  racine.querySelector('#eta-correction').focus({ preventScroll: true });
  avancee(racine, q.n, q.n);
  racine.querySelector('#eta-scene').setAttribute('aria-label', position(q.n));
  eleve.jouer(chronoIlJang.mouvements[q.n - 1]);
}

function continuer(racine, evenement) {
  const q = partie && questionCourante(partie);
  if (!q || q.choisi === null || tropTot(evenement)) return;
  partie = suivante(partie);
  montrerQuestion(racine);
}

// ---- Baro, puis la fin ----------------------------------------------------------------------------------------------

// Après le 18 : même écran, sans carte, sa phrase à la place du titre. La fin ne s'ouvre qu'au toucher.
function montrerBaro(racine) {
  vider(racine, 'ecran baro');
  racine.querySelector('#eta-choix').replaceChildren();
  racine.querySelector('#eta-suite').hidden = false;
  window.scrollTo(0, 0);
  racine.querySelector('#eta-scene').setAttribute('aria-label', 'Baro');
  eleve.tenir(tenue(18));
  eleve.jouer(chronoIlJang.arrivee);
  depuis = performance.now();
  titrer(racine, BARO).focus({ preventScroll: true });
}

const FLECHE = '<svg class="eta-fleche" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false"><path d="M3 12 H19 M13 6 L19 12 L13 18" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function vignette(n) {
  const v = creer('span', 'eta-vignette');
  const image = creer('span', 'eta-vue');
  imageDeCarte(image, n);
  v.append(image, creer('b', '', etiquette(n)));
  return v;
}

// Jusqu'à trois ratés, chaque passage en deux images et ses mots ; au-delà, une grille d'images numérotées.
function passages(rates) {
  const bloc = creer('div', 'eta-revoir');
  const enGrille = rates.length > 3;
  const liste = creer('ul', enGrille ? 'eta-grille' : 'eta-liste');
  liste.append(...rates.map((n) => {
    const ligne = creer('li');
    if (enGrille) ligne.append(vignette(n));
    else {
      ligne.innerHTML = FLECHE;
      ligne.prepend(vignette(n - 1));
      ligne.append(vignette(n), motsDe(n, n, 'eta-passage'));
    }
    return ligne;
  }));
  bloc.append(creer('h3', 'eta-cale', TEXTES.cale(rates)), liste);
  return bloc;
}

function boutonDeFin(classe, texte, auClic) {
  const b = creer('button', classe, texte);
  b.type = 'button';
  b.addEventListener('click', auClic);
  return b;
}

// Le visage, le score de la première fois, les passages où l'on a calé, et les boutons.
function montrerFin(racine) {
  if (!partie.reprise) origine = partie;
  const { bons, rates } = bilan(origine);
  vider(racine, 'ecran finie');
  eleve.rendre();
  const haut = creer('div', 'eta-haut');
  const buste = creer('span', 'eta-buste');
  poserLImage(buste, 'bustes/buste-sourire.webp', () => '', true);
  const score = creer('h2', 'eta-score', TEXTES.compte(bons));
  score.tabIndex = -1;
  haut.append(buste, score, creer('p', '', TEXTES.premier));
  if (!rates.length) haut.append(creer('p', 'eta-bravo', TEXTES.sansFaute));
  haut.append(...noeudsDesPoints(points)); // ceux de la première passe : « Revoir ces passages » n'en donne pas
  const pied = creer('div', 'fin-pied');
  const recommencer = boutonDeFin(rates.length ? 'bouton' : 'bouton principal', TEXTES.recommencer, () => commencer(racine));
  const retour = creer('a', 'bouton', TEXTES.retour);
  retour.href = '#poomsae';
  // Un badge gagné s'annonce en repartant, jamais sur la croix, « Recommencer » ni « Revoir ces passages ».
  retour.addEventListener('click', (evenement) => { if (annoncerLesBadges('#poomsae')) evenement.preventDefault(); });
  if (rates.length) {
    pied.append(boutonDeFin('bouton principal', TEXTES.revoir, () => {
      partie = composerReprise(origine, creerAlea(graineNeuve()));
      montrerQuestion(racine);
    }));
  }
  pied.append(recommencer, retour);
  const page = racine.querySelector('#eta-fin');
  page.append(haut, ...(rates.length ? [passages(rates)] : []), pied);
  page.hidden = false;
  depuis = performance.now();
  window.scrollTo(0, 0);
  score.focus({ preventScroll: true });
}

// ---- L'écran --------------------------------------------------------------------------------------------------------

function commencer(racine) {
  partie = composerPartie(creerAlea(graineNeuve()));
  origine = null;
  points = AUCUN_POINT;
  montrerQuestion(racine);
}

function brancher(racine) {
  const scene = racine.querySelector('#eta-scene');
  eleve = eleveDeSuite(scene);
  new ResizeObserver(() => eleve.redessiner()).observe(scene);
  // Le bandeau grandit après coup (la police qui arrive, le texte agrandi) : la place se reprend.
  new ResizeObserver(() => reserverSousLeBandeau(racine)).observe(racine.querySelector('#eta-correction'), { box: 'border-box' });
  // App masquée puis revenue : même question, le mouvement à sa tenue. Dans « Regarde bien », la tenue s'arrête, et la
  // suite de cette question reprend à son début au retour.
  document.addEventListener('visibilitychange', () => {
    const enRevue = partie !== null && racine.classList.contains('revue');
    if (document.visibilityState !== 'hidden') {
      if (enRevue) regarder(racine);
      return;
    }
    if (!enRevue) return eleve.finir();
    clearTimeout(minuterie);
    eleve.tenir(tenue(questionCourante(partie).n - 1));
  });
  racine.querySelector('#eta-continuer').addEventListener('click', (evenement) => continuer(racine, evenement));
  racine.querySelector('#eta-suite').addEventListener('click', (evenement) => { if (partie && !tropTot(evenement)) montrerFin(racine); });
  // Le « Continuer » de Baro mène à la fin : son double ne touche rien de la fin, « Recommencer » et le retour compris.
  racine.querySelector('#eta-fin').addEventListener('click', (evenement) => {
    if (!tropTot(evenement)) return;
    evenement.preventDefault();
    evenement.stopPropagation();
  }, true);
}

/** À chaque affichage de #et-apres : une partie neuve. */
export function afficherEtApres(racine) {
  if (racineBranchee !== racine) {
    racineBranchee = racine;
    brancher(racine);
  }
  commencer(racine);
}

/** En quittant l'écran : la boucle s'arrête, la toile s'en va, la partie s'oublie. */
export function quitterEtApres(racine) {
  partie = origine = null;
  eleve?.rendre();
  racine.querySelector('#eta-choix').replaceChildren();
  vider(racine, 'ecran');
}
