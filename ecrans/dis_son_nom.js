// Kihapp, ecrans/dis_son_nom.js : l'écran #nom, « Dis son nom ». Dix gestes hors leçon : l'élève le fait, on dit son nom à
// voix haute, « Voir les noms », puis on choisit parmi quatre. Ni micro, ni auto-notation, et rien n'est écrit : de la
// session on ne prend que `creer` et `graineNeuve`, quitter l'écran oublie la série, la rouvrir en commence une neuve.
//
// Une question : « Quel est ce geste ? », l'élève en boucle (ecrans/gestes.js, cadreEnBoucle, coupé comme le dit
// contenu/dis_son_nom.js, l'image de la fiche tenant la place tant que la 3D n'est pas prête), puis les noms sous le même
// élève, qui ne bouge pas de place. Après la réponse, le bandeau comme en leçon. Un coup de pied que l'élève ne peut pas
// jouer (« Bâtons », WebGL2 refusé, personnage illisible, téléphone trop lent, même en pleine question) se montre en deux
// images côte à côte, à la même place. Avant la réponse, le nom du geste n'est nulle part dans la page.
//
// Les textes fixes et les boutons sont dans index.html. La série est dans moteur/dis_son_nom.js.

import { chronologieDeTechnique, techniqueEnPoomsae } from '../animation/techniques.js';
import { FICHES, GESTES, placeDeLImage } from '../contenu/dis_son_nom.js';
import { motDeLaFiche } from '../contenu/images.js';
import { TECHNIQUES } from '../contenu/techniques.js';
import { BOUCLES } from '../coups/boucles.js';
import { coupEnBoucle } from '../coups/coups.js';
import { creerAlea } from '../moteur/aleatoire.js';
import { bilan, composerSerie, questionCourante, repondre, retirer, suivante } from '../moteur/dis_son_nom.js';
import { CADRES } from '../personnage/camera.js';
import { arreterLeMot, boutonEcouter, SONS_DISPONIBLES } from './ecouter.js';
import { tropTotPourSuivant } from './examen_blanc.js';
import { cadreEnBoucle, preparerLEleve } from './gestes.js';
import { creer, graineNeuve } from './session.js';

const NOM_ACCESSIBLE = 'Le geste à reconnaître';
const GARDE_ECOUTE_MS = 400; // un double toucher sur une réponse ne doit pas faire parler
const MARGE_FAUTE = 8; // px entre les réponses et le bandeau
const FLECHE = '<svg viewBox="0 0 34 34" aria-hidden="true" focusable="false"><path class="dsn-fleche-fond" d="M4 17 H27 M18 8 L27 17 L18 26"/><path class="dsn-fleche-trait" d="M4 17 H27 M18 8 L27 17 L18 26"/></svg>';

let racineBranchee = null;
let serie = null, alea = null;
let depuis = null; // l'heure (performance.now) où s'est affiché ce qu'un double toucher ne doit pas atteindre
let finDepuis = null; // la même, pour tout l'écran de fin

// L'heure du doigt, pas celle du traitement (la même règle qu'en leçon, lecon.js).
const heureDe = ({ timeStamp }) => {
  const maintenant = performance.now();
  return timeStamp <= maintenant && maintenant - timeStamp < 5000 ? timeStamp : maintenant;
};
const tropTot = (evenement) => tropTotPourSuivant(depuis, heureDe(evenement));
const mouvementReduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const motDe = (id) => motDeLaFiche(FICHES.get(id));

// Toute image de l'écran passe par ici, écouteur avant l'adresse (la page d'essai ne retouche que cette ligne). Refusée,
// elle s'en va sans icône cassée.
function poserImage(parent, adresse, alt = '', siRefusee = () => {}) {
  const image = Object.assign(creer('img'), { alt, decoding: 'async' });
  image.addEventListener('error', () => { image.remove(); siRefusee(); });
  image.src = adresse;
  parent.prepend(image);
}

function bouton(classe, texte, auClic) {
  const b = creer('button', classe, texte);
  b.type = 'button';
  if (auClic) b.addEventListener('click', auClic);
  return b;
}

// Le haut-parleur d'un mot et ses lignes, avec sa garde : la capture passe avant le bouton.
function ecoute(conteneur, mot, depuisQuand) {
  if (!SONS_DISPONIBLES) return null;
  const { bouton: haut, ligne } = boutonEcouter(mot);
  conteneur.addEventListener('click', (evenement) => {
    if (haut.contains(evenement.target) && heureDe(evenement) - depuisQuand() < GARDE_ECOUTE_MS) evenement.stopPropagation();
  }, true);
  return { haut, ligne };
}

// ---- Le geste -------------------------------------------------------------------------------------------------------

/**
 * L'élève en boucle. Rend null si un coup de pied ne peut pas bouger (cadreEnBoucle retire alors son « Rejouer ») ; s'il
 * ne le peut plus en cours de question, `sansEleve` est appelée.
 */
function poserLEleve(zone, geste, sansEleve) {
  const fiche = FICHES.get(geste.id);
  let id = geste.id, options;
  if (BOUCLES[id]) options = { chrono: coupEnBoucle(id) };
  else {
    const t = TECHNIQUES.find((x) => x.id === fiche.geste);
    id = fiche.geste;
    options = { chrono: t && chronologieDeTechnique(t.id), source: t && techniqueEnPoomsae(t.id), vue: fiche.vue ?? t.vue, image: fiche.image };
  }
  const montre = cadreEnBoucle(id, NOM_ACCESSIBLE, { ...options, depart: geste.depart, fin: geste.fin, aLaDemande: true, cadre: { ...CADRES.nom, devant: geste.devant }, sansEleve });
  if (fiche.images && !montre.tapis.querySelector('.geste-rejouer')) return null;
  // L'image d'attente à l'échelle du cadre (styles.css lit ces trois nombres).
  // Comme l'élève : la vue de la fiche, sans miroir, pour les gestes (cadreEnBoucle), telle quelle pour les coups.
  const place = placeDeLImage(options.image ?? options.chrono.fichier, options.vue ? { ...options.vue, flip: false } : options.chrono.vue, geste.devant);
  for (const [nom, valeur] of Object.entries(place)) montre.tapis.style.setProperty(`--dsn-${nom}`, valeur);
  zone.replaceChildren(montre.tapis);
  return montre;
}

// Secours d'un coup de pied : « 1 », une flèche, « 2 ». Une image refusée s'en va ; les deux, `refusees` retire la question.
function poserLesDeuxTemps(zone, geste, refusees) {
  const duo = creer('div', `dsn-duo${geste.aDroite ? ' a-droite' : ''}`);
  for (const n of [1, 2]) {
    const temps = creer('div', 'dsn-temps');
    const numero = creer('span', 'dsn-numero', String(n));
    numero.setAttribute('aria-hidden', 'true');
    temps.append(numero);
    poserImage(temps, `images/nom/${geste.id}-${n}.webp`, `Image ${n}`, () => {
      temps.remove();
      if (duo.isConnected && !duo.querySelector('.dsn-temps')) refusees();
    });
    duo.append(temps);
  }
  const fleche = creer('span', 'dsn-fleche');
  fleche.setAttribute('aria-hidden', 'true');
  fleche.innerHTML = FLECHE;
  duo.append(fleche);
  zone.replaceChildren(duo);
}

// ---- La question, que la séance de 15 minutes reprend (ecrans/seance.js) --------------------------------------------

/** L'élève du geste dans `zone`, en boucle, ou ses deux images ; « Réduire les animations » : l'image reste, « Rejouer » la fait bouger. */
export function poserLeGeste(zone, geste, refusees) {
  const deuxTemps = () => poserLesDeuxTemps(zone, geste, refusees);
  const montre = poserLEleve(zone, geste, deuxTemps);
  if (!montre) deuxTemps();
  else if (!mouvementReduit()) montre.lancer();
}

/** La place du bandeau en bas de `question`, puis les réponses remontées au-dessus de lui (comme en leçon). */
export function reserverSousLeBandeau(question) {
  const bandeau = question.querySelector('.correction');
  if (bandeau.hidden) return;
  question.style.paddingBottom = `calc(${bandeau.offsetHeight}px + 16px)`;
  const vus = [...question.querySelectorAll('.choix :is(.juste, .faux)')].map((b) => b.getBoundingClientRect());
  if (!vus.length) return;
  const haut = Math.min(...vus.map((r) => r.top)), bas = Math.max(...vus.map((r) => r.bottom));
  const limite = window.innerHeight - bandeau.offsetHeight - MARGE_FAUTE;
  const entete = question.querySelector('.lecon-tete').offsetHeight; // collé en haut : les réponses restent sous lui
  if (bas > limite) window.scrollBy(0, Math.min(bas - limite, haut - entete)); // à 320, elles vont jusqu'à le toucher
}

/** La réponse : les boutons marqués (`ids`, dans leur ordre), le bandeau et son détail, « Continuer » sous le doigt. */
export function corriger(question, ids, bonne, choisi, detail) {
  const juste = choisi === bonne;
  [...question.querySelectorAll('.choix button')].forEach((b, i) => {
    b.disabled = true;
    if (ids[i] === bonne) b.classList.add('juste');
    else if (ids[i] === choisi) b.classList.add('faux');
  });
  const bandeau = question.querySelector('.correction');
  bandeau.className = `correction ${juste ? 'juste' : 'faux'}`;
  bandeau.querySelector('.correction-titre').textContent = juste ? 'Bien joué !' : 'Pas tout à fait';
  bandeau.querySelector('.correction-detail').replaceChildren(...detail); // avant la réserve : elle grandit le bandeau
  const suite = bandeau.querySelector(':scope > .principal');
  suite.textContent = juste ? 'Continuer' : 'Compris';
  bandeau.hidden = false;
  reserverSousLeBandeau(question);
  suite.focus({ preventScroll: true });
}

// ---- Une question ---------------------------------------------------------------------------------------------------

function avancee(racine) {
  const total = serie.questions.length, faits = serie.rang + (questionCourante(serie).choisi === null ? 0 : 1);
  racine.querySelector('#nom-compte').textContent = `${serie.rang + 1} sur ${total}`;
  const barre = racine.querySelector('#nom-barre');
  barre.setAttribute('aria-valuemax', String(total));
  barre.setAttribute('aria-valuenow', String(faits));
  barre.firstElementChild.style.transform = `scaleX(${faits / total})`;
}

function montrerQuestion(racine) {
  const q = questionCourante(serie);
  arreterLeMot();
  if (!q) return montrerFin(racine);
  const question = racine.querySelector('#nom-question'), zone = racine.querySelector('#nom-geste');
  racine.querySelector('#nom-fin').hidden = true;
  racine.querySelector('#nom-fin').replaceChildren();
  question.hidden = false;
  question.className = 'dsn temps1';
  question.style.paddingBottom = '';
  racine.querySelector('#nom-revoit').hidden = !q.rattrapage;
  racine.querySelector('#nom-invite').hidden = false;
  racine.querySelector('#nom-choisir').hidden = true;
  racine.querySelector('#nom-correction').hidden = true;
  racine.querySelector('#nom-detail').replaceChildren();
  racine.querySelector('#nom-retour').textContent = '';
  avancee(racine);
  zone.replaceChildren();
  poserLeGeste(zone, GESTES.find((g) => g.id === q.id), () => {
    if (questionCourante(serie).choisi !== null) return;
    serie = retirer(serie);
    montrerQuestion(racine);
  });
  const voir = bouton('bouton principal', 'Voir les noms', (evenement) => { if (!tropTot(evenement)) montrerLesNoms(racine); });
  const choix = racine.querySelector('#nom-choix');
  choix.replaceChildren(voir);
  depuis = performance.now();
  window.scrollTo(0, 0);
  voir.focus({ preventScroll: true });
}

function montrerLesNoms(racine) {
  const q = questionCourante(serie);
  racine.querySelector('#nom-question').className = 'dsn temps2';
  racine.querySelector('#nom-invite').hidden = true;
  const choisir = racine.querySelector('#nom-choisir');
  choisir.hidden = false;
  racine.querySelector('#nom-choix').replaceChildren(...q.choix.map((id) => bouton('reponse reponse-mot', motDe(id).fftda, (evenement) => repondreNom(racine, id, evenement))));
  depuis = performance.now();
  choisir.focus({ preventScroll: true });
}

// Le nom, son écriture, le haut-parleur et la définition du club ; Montong Maki : en plus, la phrase
// de la technique.
export function detailDuNom(mot, juste, depuisQuand) {
  const nom = creer('span', 'dsn-nom');
  if (!juste) nom.append(creer('span', 'dsn-bonne', 'Bonne réponse :'));
  const coreen = creer('span', 'dsn-ko', mot.hangeul);
  coreen.lang = 'ko';
  nom.append(creer('b', '', mot.fftda));
  const son = ecoute(nom, mot, depuisQuand);
  // L'ordre compte : la grille met le haut-parleur à droite du nom, puis le coréen et la mention dessous.
  if (son) nom.append(son.haut, coreen, creer('span', 'voix-courte', 'Voix fabriquée par ordinateur'), son.ligne);
  else nom.append(coreen);
  const morceaux = [nom, creer('span', 'dsn-def', mot.fr)];
  // Les autres mentions du Lexique ne s'affichent pas : les coupes les rendraient fausses.
  if (mot.id === 'montong-an-maki') morceaux.push(creer('span', 'dsn-plus', TECHNIQUES.find((t) => t.id === mot.id).phrase));
  return morceaux;
}

function repondreNom(racine, choisi, evenement) {
  const avant = questionCourante(serie);
  if (avant.choisi !== null || tropTot(evenement)) return;
  serie = repondre(serie, choisi, alea);
  const q = questionCourante(serie), question = racine.querySelector('#nom-question');
  question.className = 'dsn vu';
  racine.querySelector('#nom-choisir').hidden = true;
  depuis = performance.now();
  corriger(question, q.choix, q.id, choisi, detailDuNom(motDe(q.id), choisi === q.id, () => depuis));
  avancee(racine);
}

function continuer(racine, evenement) {
  const q = serie && questionCourante(serie);
  if (!q || q.choisi === null || tropTot(evenement)) return;
  serie = suivante(serie);
  montrerQuestion(racine);
}

// ---- La fin ---------------------------------------------------------------------------------------------------------

const vignetteDe = (geste) => {
  const fiche = FICHES.get(geste.id);
  return fiche.images ? `images/coups/${geste.id}-${geste.vignette ?? 2}.webp` : fiche.image;
};

function ligneARevoir(id) {
  const geste = GESTES.find((g) => g.id === id), mot = motDe(id);
  const li = creer('li');
  const vignette = creer('span', 'dsn-vignette');
  poserImage(vignette, vignetteDe(geste));
  const nom = creer('p', '', mot.fftda);
  const coreen = creer('span', '', mot.hangeul);
  coreen.lang = 'ko';
  nom.append(coreen);
  li.append(vignette, nom);
  const son = ecoute(li, mot, () => finDepuis);
  if (son) li.append(son.haut, son.ligne);
  return li;
}

function montrerFin(racine) {
  const { bons, total, aRevoir } = bilan(serie);
  const fin = racine.querySelector('#nom-fin');
  racine.querySelector('#nom-geste').replaceChildren(); // la boucle s'éteint
  racine.querySelector('#nom-question').hidden = true;
  const haut = creer('div', 'dsn-haut');
  const buste = creer('span', 'dsn-buste');
  poserImage(buste, 'bustes/buste-sourire.webp');
  const score = creer('h2', 'dsn-score', `${bons} sur ${total}`);
  score.tabIndex = -1;
  haut.append(buste, score, creer('p', 'dsn-premier', 'du premier coup'));
  const morceaux = [haut];
  if (aRevoir.length) {
    const revoir = creer('div', 'dsn-revoir');
    const liste = creer('ul', 'dsn-liste');
    liste.append(...aRevoir.map(ligneARevoir));
    revoir.append(creer('h3', '', 'À revoir'), liste);
    if (SONS_DISPONIBLES) revoir.append(creer('p', 'dsn-voix', 'Voix fabriquée par ordinateur'));
    morceaux.push(revoir);
  } else haut.append(creer('p', 'dsn-premier', 'Aucun geste à revoir.'));
  const pied = creer('div', 'fin-pied');
  const retour = creer('a', 'bouton', 'Retour à Réviser');
  retour.href = '#reviser';
  pied.append(bouton('bouton principal', 'Recommencer', () => commencer(racine)), retour);
  fin.replaceChildren(...morceaux, pied);
  fin.hidden = false;
  finDepuis = performance.now();
  window.scrollTo(0, 0);
  score.focus({ preventScroll: true });
}

// ---- L'écran --------------------------------------------------------------------------------------------------------

function commencer(racine) {
  alea = creerAlea(graineNeuve());
  serie = composerSerie(GESTES, alea);
  montrerQuestion(racine);
}

function brancher(racine) {
  // Le bandeau grandit après coup (la phrase d'erreur du son) : la place se reprend.
  new ResizeObserver(() => reserverSousLeBandeau(racine.querySelector('#nom-question'))).observe(racine.querySelector('#nom-correction'), { box: 'border-box' });
  racine.querySelector('#nom-continuer').addEventListener('click', (evenement) => continuer(racine, evenement));
  // Le dernier « Continuer » mène à la fin : son double ne touche rien de la fin, « Recommencer » et le retour compris.
  racine.querySelector('#nom-fin').addEventListener('click', (evenement) => {
    if (!tropTotPourSuivant(finDepuis, heureDe(evenement))) return;
    evenement.preventDefault();
    evenement.stopPropagation();
  }, true);
}

/** À chaque affichage de #nom : une série neuve. */
export function afficherNom(racine) {
  if (racineBranchee !== racine) {
    racineBranchee = racine;
    brancher(racine);
  }
  preparerLEleve();
  commencer(racine);
}

/** En quittant l'écran : la boucle s'éteint avec son cadre, la série s'oublie (app.js coupe déjà le mot). */
export function quitterNom(racine) {
  serie = null;
  racine.querySelector('#nom-geste').replaceChildren();
  racine.querySelector('#nom-detail').replaceChildren();
  racine.querySelector('#nom-fin').replaceChildren();
}
