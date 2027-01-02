// Kihapp, ecrans/gestes.js (lot K19b) : montrer un geste du poomsae dans une leçon.
// Un geste est un mouvement du Taegueug Il Jang (id « t1-05 »). Ce qui bouge est l'élève en dobok (v23), dessiné en 3D
// par la seule toile de l'app (ecrans/figure.js), ou le bonhomme en bâtons de l'écran du poomsae (animation/chronologie.js
// et animation/rendu.js) : même chronologie, jamais redessinée ici. Qui bouge : moteur/figure.js, choisirFigure, la même
// règle qu'au poomsae (réglage « La figure des gestes », « Réduire les animations », téléphone trop lent, panne).
//
// - une IMAGE FIXE (v22, P1) est l'élève en dobok (app/images/, contenu/images.js) :
//   la fin du mouvement, un coup de pied à l'impact. Les bâtons la remplacent, à la
//   même place et sous la même vue, avec le réglage « Bâtons » ou si l'image est
//   absente ou illisible ;
// - une BOUCLE ANIMÉE rejoue le mouvement de son début à sa pose finale, fait une
//   courte pause, et recommence, sous la vue de personnage/regle.js. Elle s'arrête
//   d'elle-même dès que son cadre quitte la page ou qu'un écran masqué le contient :
//   aucune boucle ne survit à l'exercice. Un bouton « Rejouer » la relance depuis le
//   début, sans jamais en lancer une seconde. Avec « Réduire les animations », il n'y
//   a pas de boucle : le cadre montre l'image fixe, et « Rejouer » joue le mouvement
//   une seule fois, puis y revient.
//   En leçon, les bâtons bougent tant que la 3D n'est pas prête, et l'élève prend la
//   place au début d'une boucle, jamais au milieu. Là où une image est à l'écran
//   (Lexique, « Réduire les animations »), elle reste jusqu'à ce que la 3D soit prête,
//   qui repart de la même pose, puis d'une pause ; rien au bout de 3 secondes : les
//   bâtons.
//
// Le Lexique en images (v22) s'en sert aussi : une autre chronologie, sa vue, son
// image, et une boucle « à la demande » (l'image attend le toucher de « Rejouer »).
//
// Les aides DOM de la fin (boutons, blocs de nom) sont assemblées par lecon.js.

import { construireSegments, frameAt, Q_FRAPPE } from '../animation/chronologie.js';
import { renderScene } from '../animation/rendu.js';
import { ELEMENTS, nomDuGeste, positionDuGeste } from '../contenu/elements.js';
import { capDuChoix, imagesDuChoix, imagesDuNumero } from '../contenu/et_apres.js';
import { disposerLesPoses, imageDeLecon, imagesDeLecon, posesDuMouvement } from '../contenu/images.js';
import { TAEGEUK_IL_JANG } from '../contenu/taegeuk_il_jang.js';
import { choisirFigure, PERSONNAGE_DISPONIBLE } from '../moteur/figure.js';
import { CADRES, cameraDeLImage } from '../personnage/camera.js';
import { chronologieDesPaumes } from '../personnage/paumes.js';
import { vueDesBatons, vueDuMouvement } from '../personnage/regle.js';
import { creer, figurePreferee } from './session.js';

export const chronoIlJang = construireSegments(TAEGEUK_IL_JANG.mouvements, TAEGEUK_IL_JANG.depart, TAEGEUK_IL_JANG.arrivee);

// Le cadrage des images fixes de l'écran du poomsae (index.html : viewBox des .still). Changer une pose change la place
// du bonhomme dans le cadre : ecrans/cadrage_test.js vérifie que rien n'en sort.
const CADRAGE = '116 24 368 356';
// Le bonhomme tient la pose tout le « Tiens » : un centième avant t1 est la pose finale.
const AVANT_T1 = 0.01;
// Mêmes vitesse et temps que l'écran du poomsae par défaut (×½), puis une pause d'une
// demi-seconde sur la pose finale avant de recommencer.
const VITESSE = 0.5;
const PAUSE = 0.5;
const FONDU = 0.2; // un coup de pied en boucle s'efface puis revient, dans la pause : ses pieds changeraient de place d'un coup
// Une tenue longue dans la chronologie (le 18 : 2,4 s, les autres gestes 0,85 s au plus) donnait un garçon figé 5,3 s
// dans la boucle. Elle y est coupée pour que la pose finale reste 2 s à l'écran, pause comprise. La chronologie ne change pas.
const TENUE_LONGUE = 1;
const TENUE_COUPEE = (2 - PAUSE) * VITESSE;
// L'image reste au plus ce temps à l'écran en attendant la 3D : au-delà, les bâtons bougent.
const ATTENTE_MAX_MS = 3000;

const elementDe = (id) => {
  const e = ELEMENTS.find((x) => x.id === id && x.categorie === 'mouvement');
  if (e === undefined) throw new Error(`gestes : « ${id} » n'est pas un mouvement`);
  return e;
};

const mouvementDe = (id, c = chronoIlJang) => {
  const m = c.mouvements.find((x) => x.id === id);
  if (m === undefined) throw new Error(`gestes : « ${id} » est absent de la chronologie`);
  return m;
};

/** { fftda, fr } du geste d'id `id`. */
export const nomDuMouvement = (id) => nomDuGeste(elementDe(id));

/** { courte, longue } : la position du geste d'id `id`. Elle ne fait pas partie de son nom. */
export const positionDuMouvement = (id) => positionDuGeste(elementDe(id));

/** Parmi ces gestes, les ids de ceux qu'un autre porte le même nom : seule la position les sépare à l'écrit (G3). */
export function nomsEnDouble(ids) {
  const noms = ids.map((id) => nomDuMouvement(id).fftda);
  return new Set(ids.filter((_, i) => noms.indexOf(noms[i]) !== noms.lastIndexOf(noms[i])));
}

/**
 * Les morceaux d'un nom FFTDA, à poser dans un élément : le mot de côté final (« gauche » ou « droite »,
 * toujours après la dernière virgule) est enveloppé dans un span coloré, le reste est du texte. Le texte
 * de l'élément reste exactement le nom : seule la couleur change.
 */
export function nomColore(fftda) {
  const m = /^(.*, )(gauche|droite)$/.exec(fftda);
  return m === null ? [fftda] : [m[1], creer('span', `cote-${m[2]}`, m[2])];
}

/** Le bonhomme à l'instant t, en SVG. Sans flèches, sans fantôme, sans libellés : on ne donne pas la réponse. */
function svgA(t, c, cam, retourner = (f) => f) {
  const scene = renderScene(retourner(frameAt(c, t)), cam, { trails: 'none', ghost: false, labels: false, chrono: c });
  return `<svg viewBox="${CADRAGE}" aria-hidden="true" focusable="false">${scene}</svg>`;
}

/** Le temps (secondes de la chronologie) où la boucle en est après `ecoule` secondes d'horloge. */
function instantDeLaBoucle(ecoule, debut, fin) {
  const duree = fin - debut;
  const cycle = duree / VITESSE + PAUSE;
  return debut + Math.min(duree, (ecoule % cycle) * VITESSE);
}

/** { t, opacite } d'un coup de pied en boucle : à la fin de la pause, la pose finale s'efface puis la première revient. */
function fonduDeLaBoucle(ecoule, debut, fin) {
  const reste = (fin - debut) / VITESSE + PAUSE - (ecoule % ((fin - debut) / VITESSE + PAUSE));
  if (reste < FONDU) return { t: debut, opacite: 1 - reste / FONDU };
  return { t: instantDeLaBoucle(ecoule, debut, fin), opacite: Math.min(1, reste / FONDU - 1) };
}

// La pose d'une image fixe en bâtons : la fin du mouvement ; un coup de pied à l'impact (sa pose finale est un coup de
// poing, au centimètre celle du 2 et du 4).
const instantFixe = (m) => m.fixe ?? (m.kick ? m.tm0 + Q_FRAPPE * (m.tB - m.tm0) : m.t1 - AVANT_T1);

/** La caméra des bâtons pour une vue { off, el, flip } (personnage/regle.js ; en miroir à la séance seulement) : elle suit le corps. */
export const cameraDesBatons = ({ off, el, flip = false }) => ({ camOff: off, elev: el, flip, follow: true });

/** La vue de l'élève qui bouge : celle de son image, ou ce que demande la séance (`voir`). */
export const vueDeLEleve = (vue, m, voir = null) => (voir ? voir.vue(vue ?? vueDuMouvement(m)) : { ...(vue ?? vueDuMouvement(m)), flip: false });

/** Le dessin en bâtons qui remplace l'image d'un mouvement en leçon, sous la vue des bâtons (les 7 et 9 de face). */
export function batonsDuGeste(id) {
  const m = mouvementDe(id);
  return svgA(instantFixe(m), chronoIlJang, cameraDesBatons(vueDesBatons(m)));
}

/** L'élève est-il montré ? Non avec le réglage « Bâtons » (ni si le personnage est retiré de l'app, moteur/figure.js). */
export const montreLEleve = () => PERSONNAGE_DISPONIBLE && figurePreferee() !== 'batons';

// WebGL2 présent ? Sondé une fois, sur une toile à part aussitôt libérée.
let webgl2 = null;
export function aWebgl2() {
  if (webgl2 === null) {
    const gl = document.createElement('canvas').getContext('webgl2');
    webgl2 = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  }
  return webgl2;
}

// La 3D (ecrans/figure.js), chargée à la demande : jamais avec « Bâtons ». null tant qu'elle n'est pas là.
let figure = null, chargement = null;
/** Rend la figure de l'app, ou null si son module ne se charge pas (on réessaiera). */
export function chargerLaFigure() {
  chargement ||= import('./figure.js').then((m) => (figure = m.laFigure()), () => { chargement = null; return null; });
  return chargement;
}

export const mouvementReduit = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
// Ce qui bouge en leçon et au Lexique : l'élève ou les bâtons.
const eleveBouge = (reduit) => choisirFigure({ preference: figurePreferee(), webgl2: aWebgl2(), mouvementReduit: reduit, enPanne: figure?.enPanne() ?? null }).figure === 'personnage';

/** Prépare la 3D d'avance (une leçon qui montrera un geste qui bouge), sans rien peindre ni figer. */
export function preparerLEleve() {
  if (eleveBouge(mouvementReduit())) chargerLaFigure().then((f) => f?.preparer());
}

// Deux images de l'élève (14 et 16) deviennent une seule : chacune rognée sur ses marges transparentes, mesurées dans le
// fichier, puis posées côte à côte sur la même ligne de sol. Aucun côté n'est écrit ici : une image retournée ou refaite
// se compose pareil. La toile garde la largeur d'une image quand les deux y tiennent, l'élève reste aussi grand.
const composees = new Map();

// Les fichiers sont demandés ici, et nulle part ailleurs (la page d'essai retouche cette ligne : ses images sont en elle).
const demander = (image, src) => { image.src = src; };

const lireImage = (src) => new Promise((ok, non) => {
  const image = document.createElement('img');
  image.addEventListener('load', () => ok(image));
  image.addEventListener('error', non);
  demander(image, src);
});

/** [bord gauche, largeur] de ce qui n'est pas transparent dans l'image. */
function bordsDe(image) {
  const toile = document.createElement('canvas');
  [toile.width, toile.height] = [image.naturalWidth, image.naturalHeight];
  const dessin = toile.getContext('2d', { willReadFrequently: true });
  dessin.drawImage(image, 0, 0);
  const { data } = dessin.getImageData(0, 0, toile.width, toile.height);
  let gauche = toile.width, droite = 0;
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] <= 16) continue;
    const x = (i >> 2) % toile.width;
    gauche = Math.min(gauche, x);
    droite = Math.max(droite, x);
  }
  return [gauche, droite + 1 - gauche];
}

function assembler(images, serre) {
  const { naturalWidth: large, naturalHeight: haut } = images[0];
  const bords = images.map(bordsDe);
  const { largeur, gauches } = disposerLesPoses(large, bords.map(([, l]) => l), serre);
  const toile = document.createElement('canvas');
  [toile.width, toile.height] = [largeur, haut];
  const dessin = toile.getContext('2d');
  images.forEach((image, i) => {
    const [gauche, l] = bords[i];
    dessin.drawImage(image, gauche, 0, l, haut, gauches[i], 0, l, haut);
  });
  return toile.toDataURL('image/webp');
}

/** L'adresse de l'image composée des `fichiers`, faite une fois ; un fichier manquant se retentera. */
function composer(fichiers) {
  const cle = fichiers.join(' ');
  if (!composees.has(cle)) {
    const faite = Promise.all(fichiers.map(lireImage)).then((images) => assembler(images, fichiers[0].startsWith('images/suites/')));
    faite.catch(() => composees.delete(cle));
    composees.set(cle, faite);
  }
  return composees.get(cle);
}

/** Les dessins en bâtons d'une image : un, ou deux côte à côte. */
const dessins = (liste) => (liste.length === 1 ? liste[0] : `<span class="deux-dessins">${liste.join('')}</span>`);

/**
 * Pose dans `cadre` l'image `src` de l'élève ou, à sa place, le dessin en bâtons que rend `batons` : réglage « Bâtons »,
 * image absente ou illisible. L'image est muette (alt vide) : le nom du cadre ou du bouton reste celui qu'on entend.
 * `sansBatons` : ce geste n'en a pas, l'image reste avec le réglage « Bâtons ». `src` en liste de deux : les 14 et 16.
 */
export function poserLImage(cadre, src, batons, sansBatons = false) {
  if (!sansBatons && !montreLEleve()) {
    cadre.innerHTML = batons();
    return;
  }
  const fichiers = [].concat(src);
  // Les deux temps de Bandal sont vus de dos : la séance ne les retourne pas (styles.css). La classe vient du nom du
  // fichier, l'adresse seule ne le dit pas partout (page d'essai : data:).
  const image = creer('img', /coups\/bandal-tchagui-[12]\.webp$/.test(fichiers[0]) ? 'de-dos' : '');
  image.alt = '';
  image.decoding = 'async';
  image.width = image.height = /^images\/(positions|coups)\//.test(fichiers[0]) ? 480 : 660; // les pixels des fichiers : la place est gardée
  if (fichiers[0].startsWith('images/suites/')) [image.width, image.height] = [348, 475];
  const remplacer = () => { if (image.parentNode === cadre) cadre.innerHTML = batons(); };
  image.addEventListener('error', () => remplacer());
  if (fichiers.length === 1) demander(image, fichiers[0]);
  else {
    image.dataset.poses = fichiers.join(' ');
    composer(fichiers).then((composee) => { image.src = composee; }, remplacer);
  }
  cadre.replaceChildren(image);
}

/** Un cadre carré avec l'image fixe du geste. */
export function imageDuGeste(id) {
  mouvementDe(id); // un id inconnu échoue ici, pas au chargement de l'image
  const cadre = creer('span', 'geste-image');
  poserLImage(cadre, imagesDeLecon(id), () => dessins(posesDuMouvement(id).map(batonsDuGeste)));
  return cadre;
}

// Le bouton rond posé dans le coin du cadre : une flèche qui tourne (tracé de type Feather « rotate-cw »).
const ICONE_REJOUER = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M23 4v6h-6M20.49 15a9 9 0 1 1-2.12-9.36L23 10" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function boutonRejouer() {
  const b = creer('button', 'geste-rejouer');
  b.type = 'button';
  b.setAttribute('aria-label', 'Rejouer le geste');
  b.innerHTML = ICONE_REJOUER;
  return b;
}

/**
 * Le geste du cadre de G1 et des fiches du Lexique : un tapis qui porte le cadre et son bouton « Rejouer ».
 * Rend { tapis, arreter, lancer, joue } : `tapis` est à poser dans la page ; `lancer` fait jouer depuis le début ;
 * `arreter` coupe la boucle et rend le repos ; `joue` dit si ça bouge.
 * `nom` est le nom accessible du cadre : en G1 il ne donne pas la réponse, le Lexique en images y met le nom du geste.
 * La boucle ne sait pas qu'un menu <details> fermé la cache : qui la range dans un menu en retire le cadre à la fermeture, et elle s'éteint
 * d'elle-même (cadre hors de la page, voir tick ; ecrans/images.js).
 * `chrono`, `source` (le poomsae ou la technique dont elle vient, pour les paumes), `vue` ({ off, el }, à la place de la règle),
 * `image` : un geste hors de la leçon. `aLaDemande` : la boucle ne part qu'au toucher (tant que l'élève est montré).
 * `auToucher` : appelé à la place de `lancer` au toucher de « Rejouer ».
 * `depart` : la boucle commence ce temps (secondes de la chronologie) après le début du mouvement ; négatif, pour un coup de pied : sa garde, à l'arrêt.
 * `fin` : la boucle s'arrête ce temps après le début du mouvement. `cadre` : { dist, cote, bas, devant }, le cadre d'un écran à la place de celui du fichier.
 * `chrono` peut être un coup de pied (coups/coups.js, coupEnBoucle) : il porte sa vue, son image et sa caméra. Trois n'ont pas de bâtons : quand l'élève
 * en 3D ne peut pas bouger (« Bâtons », WebGL absent, téléphone trop lent), l'image reste, sans « Rejouer ». Ap Tchagui en a : il porte une chronologie (`segs`).
 * `uneFois` (la séance) : rien à la création ; `lancer` joue un seul passage depuis sa première pose, sans image d'attente,
 * puis le cadre se vide. `garder` (avec `uneFois`) : il garde sa dernière pose. `duree` rendu : ce passage et sa demi-seconde
 * tenue, en secondes d'horloge. `tenir(auBout)` rendu : la pose de départ (ou la pose visée), tenue sans boucle ; vrai quand
 * elle est dessinée par qui devait la dessiner.
 * `voir` (la séance, animation/autre_cote.js) : la vue à prendre, et pour l'autre côté l'image et les paumes retournées.
 */
export function cadreEnBoucle(id, nom = 'Le geste à reconnaître', { chrono: c = chronoIlJang, source = TAEGEUK_IL_JANG, vue = c.vue ?? null, image: imageVoulue = c.fichier ?? null, aLaDemande = false, auToucher = null, depart: decalage = 0, fin: coupe = null, cadre: cadreVoulu = null, sansEleve = null, uneFois = false, garder = false, voir = null } = {}) {
  const m = mouvementDe(id, c);
  const image = imageVoulue ?? imageDeLecon(id);
  // La leçon (sans image imposée) : au repos, les 14 et 16 montrent leurs deux poses.
  const poses = imageVoulue ? [image] : imagesDeLecon(id);
  // Les bâtons ont leur vue (les 7 et 9 de face) ; l'élève a celle de son image, sans miroir, sauf à la séance (`voir`).
  const cam = cameraDesBatons(voir ? voir.vue(vue ?? vueDesBatons(m)) : vue ?? vueDesBatons(m));
  const vueEleve = vueDeLEleve(vue, m, voir);
  const cadrage = cadreVoulu ?? (image.startsWith('images/lecon/') ? CADRES.lecon : CADRES.gestes); // celui de l'écran, sinon le cadre du fichier montré
  const coup = c.maillage ? c : null;
  // Un coup de pied a sa caméra ; vu autrement (`voir`), c'est celle de l'image, qui suit le même cap que la sienne.
  const camera = !coup ? (f) => cameraDeLImage(vueEleve, f, cadrage)
    : !voir ? (f) => coup.camera(f, cadreVoulu ?? undefined)
      : (f) => cameraDeLImage(voir.vue(coup.vue), f, cadreVoulu ?? coup.cadre, coup.segs ? f.th : 0);
  const sansBatons = !!coup && !c.segs;
  const debut = m.t0 + decalage;
  const fin = coupe !== null ? m.t0 + coupe : m.t1 - m.tm1 > TENUE_LONGUE ? m.tm1 + TENUE_COUPEE : m.t1 - AVANT_T1;
  const fixe = instantFixe(m);
  const duree = fin - debut;
  const tourComplet = duree / VITESSE + PAUSE;
  // Lus une fois, à la création du cadre : ni « Réduire les animations » ni le réglage ne changent en pleine question.
  const reduit = mouvementReduit();
  const eleve = montreLEleve();
  // Sans bâtons : avec « Réduire les animations », c'est le toucher de « Rejouer » qui fait bouger l'élève, une fois.
  const bouge = () => eleveBouge(reduit && !sansBatons);
  const cadre = creer('span', 'geste-image geste-cadre');
  cadre.setAttribute('role', 'img');
  const bouton = boutonRejouer();
  const tapis = creer('div', 'geste-tapis');
  tapis.append(cadre, bouton);
  let rafId = null;
  let depart = null;
  let montre = null; // ce que le cadre porte : null (l'image au repos), 'batons' ou 'eleve'
  let dernier = null; // l'instant dessiné en bâtons
  let unePasse = false; // une seule passe, sans pause : le passage de « Rejouer » en mouvement réduit
  let attente = false, attenduDepuis = null; // l'image reste à l'écran le temps que la 3D soit prête
  let apresImage = false; // la boucle reprend la pose de l'image : elle commence par sa pause
  let tour = -1, avecEleve = false; // qui bouge se décide au début de chaque tour de boucle
  let paumes = null;
  const nommer = (enBoucle) => cadre.setAttribute('aria-label', enBoucle ? `${nom}, en boucle` : nom);
  const dessinerBatons = (t) => {
    if (montre === 'batons' && t === dernier) return;
    cadre.innerHTML = svgA(t, c, cam, voir?.image);
    montre = 'batons';
    dernier = t;
  };
  // Faux : la 3D ne peint pas (pas prête, cadre sans taille, panne). Ce que le cadre portait reste.
  const dessinerEleve = (t, lecture) => {
    paumes ||= coup ? {} : chronologieDesPaumes(source);
    // Un cadre donné : un écran plus grand que l'image, le trait suit.
    const fente = voir?.image ? `${id}-autre` : id; // le crochet de la veste : de l'autre côté, l'autre pan
    if (!figure.image(cadre, c, t, { paumes, camera, commeLImage: true, grandTrait: cadreVoulu !== null, fente, lecture, voir })) return false;
    // L'élève est peint : l'image ou les bâtons d'avant s'en vont dans le même tour, sans saut.
    for (const e of [...cadre.children]) if (e.localName !== 'canvas') e.remove();
    montre = 'eleve';
    return true;
  };
  // Un coup de pied n'a pas de bâtons : quand l'élève ne peut plus le jouer (trop lent en pleine question, panne, personnage
  // illisible), l'écran, s'il est là, montre ses deux images à la place (option sansEleve).
  const renoncer = () => { if (tapis.isConnected && !tapis.closest('[hidden]')) sansEleve?.(); };
  // Le repos : l'image de l'élève, ou à sa place les bâtons à la pose visée (exactement elle, pas « début + durée »).
  const repos = () => {
    nommer(false);
    cadre.style.removeProperty('--fondu');
    figure?.rendre(cadre);
    const instants = poses.length === 1 ? [fixe] : posesDuMouvement(id).map((p) => instantFixe(mouvementDe(p, c)));
    const batons = () => (sansBatons ? '' : dessins(instants.map((t) => svgA(t, c, cam, voir?.image))));
    if (voir?.image) cadre.innerHTML = batons(); // l'image du fichier montre l'autre côté : jamais
    else poserLImage(cadre, poses, batons, sansBatons);
    if (sansBatons && !bouge()) { bouton.remove(); renoncer(); } // rien à rejouer
    montre = eleve || sansBatons ? null : 'batons';
    dernier = fixe;
  };
  // Jouée une fois (la séance) : il ne reste rien, ni image ni pose d'avant qui passerait à l'écran au bruit suivant.
  const vider = () => { figure?.rendre(cadre); cadre.replaceChildren(); montre = null; };
  const tick = (ts) => {
    rafId = null;
    // Le cadre a quitté la page, ou un écran masqué le contient : la boucle s'éteint, et la toile 3D n'y reste pas.
    if (!cadre.isConnected || cadre.closest('[hidden]')) {
      if (uneFois) vider();
      else if (montre === 'eleve') repos();
      return;
    }
    if (attente) {
      attenduDepuis ??= ts;
      if (bouge() && (sansBatons || ts - attenduDepuis < ATTENTE_MAX_MS)) { // sans bâtons, l'image attend l'élève
        // La pose de l'image d'abord, à la place de l'image ; sinon on repasse à l'image suivante.
        if (!(figure?.prete() && dessinerEleve(fixe, false))) { rafId = requestAnimationFrame(tick); return; }
        attente = false;
        apresImage = true;
        tour = 0;
        avecEleve = true;
        // La pause se compte à partir de l'image suivante : le tout premier dessin de la 3D peut prendre du temps,
        // et compté dedans il mangerait la demi-seconde puis le début du geste.
        rafId = requestAnimationFrame(tick);
        return;
      }
      attente = false;
    }
    depart ??= ts;
    const ecoule = (ts - depart) / 1000 - (apresImage ? PAUSE : 0);
    // Quand le repos n'est pas la pose finale en bâtons, celle-ci reste une demi-seconde avant de lui rendre la place.
    if (unePasse && ecoule >= duree / VITESSE + (uneFois || eleve || fixe !== fin ? PAUSE : 0)) {
      if (!uneFois) repos();
      else if (!garder) vider();
      return;
    }
    let t = ecoule < 0 ? fixe : unePasse ? Math.min(fin, debut + ecoule * VITESSE) : instantDeLaBoucle(ecoule, debut, fin);
    if (coup && !unePasse && ecoule >= 0) {
      const f = fonduDeLaBoucle(ecoule, debut, fin);
      t = f.t;
      cadre.style.setProperty('--fondu', f.opacite.toFixed(2)); // lu par styles.css sur ce que le cadre porte
    }
    const n = unePasse ? 0 : Math.max(0, Math.floor(ecoule / tourComplet));
    if (n !== tour) {
      tour = n;
      avecEleve = bouge() && !!figure?.prete();
    }
    if (avecEleve && !dessinerEleve(t, true)) avecEleve = false; // panne ou contexte perdu : bâtons, tout de suite
    if (!avecEleve && sansBatons) { repos(); return; }
    if (!avecEleve) dessinerBatons(t);
    rafId = requestAnimationFrame(tick);
  };
  // Relancer coupe d'abord la demande en cours : il n'y a jamais deux boucles.
  const lancer = () => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    const veutEleve = bouge();
    if (veutEleve) chargerLaFigure().then((f) => f?.preparer());
    depart = attenduDepuis = null;
    tour = -1;
    apresImage = avecEleve = false;
    // Une image à l'écran : elle reste jusqu'à ce que la 3D soit prête. Sinon on repart tout de suite.
    attente = !uneFois && veutEleve && montre === null && (aLaDemande || reduit || sansBatons);
    unePasse = uneFois || reduit;
    nommer(!reduit && !uneFois);
    rafId = requestAnimationFrame(tick);
  };
  const arreter = () => {
    if (rafId === null) return;
    cancelAnimationFrame(rafId);
    rafId = null;
    repos();
  };
  const tenir = (auBout = false) => {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
    const t = auBout ? fixe : debut, veutEleve = bouge();
    if (veutEleve) {
      chargerLaFigure().then((f) => f?.preparer());
      if (figure?.prete() && dessinerEleve(t, false)) return true;
    }
    if (!sansBatons) dessinerBatons(t);
    else if (!veutEleve) renoncer();
    return !veutEleve;
  };
  bouton.addEventListener('click', () => (auToucher ?? lancer)());
  if (uneFois) {
    // La séance lance elle-même au bruit : d'ici là, le cadre reste vide.
  } else if (sansBatons) {
    repos();
    if (sansEleve && bouge()) {
      chargerLaFigure().then((f) => f?.preparer() ?? false).then((lu) => { if (!lu) { arreter(); renoncer(); } });
    }
    if (!aLaDemande && bouge() && !reduit) lancer();
  } else if (!reduit && !(aLaDemande && eleve)) {
    // La 3D déjà prête : pas d'éclair de bâtons avant elle.
    if (!(eleveBouge(reduit) && figure?.prete())) dessinerBatons(debut);
    lancer();
  } else repos();
  return { tapis, arreter, lancer, tenir, joue: () => rafId !== null, duree: tourComplet };
}

// ---- « Et après ? » : un seul point de vue, fixe dans la salle, celui des images de app/images/suites/ ------------------
// Trois quarts avant, sans miroir (sa gauche à notre droite) ; la caméra suit le bassin et ne tourne jamais.
export const VUE_SUITE = { off: 212, el: 12, flip: false };
const batonsDeLaSuite = (t, off = VUE_SUITE.off) => svgA(t, chronoIlJang, { camOff: off, elev: VUE_SUITE.el, flip: VUE_SUITE.flip, follow: false });

/**
 * La carte « le geste `g` à la place du mouvement `n` » (numéros), ou le mouvement `g` lui-même (0 : Joumbi) : son image, ou
 * en « Bâtons » le même dessin. Absente, elle s'en va.
 */
export function imageDeCarte(cadre, g, n = g) {
  const m = chronoIlJang.mouvements[g - 1];
  // Un coup de poing proposé est tourné d'un bloc vers le sens du moment : le dessin en bâtons tourne comme l'image.
  const off = VUE_SUITE.off + (m ? m.to.th - capDuChoix(g, n) : 0);
  const instants = () => (m ? posesDuMouvement(m.id).map((id) => instantFixe(mouvementDe(id))) : [0]);
  poserLImage(cadre, m ? imagesDuChoix(g, n) : imagesDuNumero(0), () => (montreLEleve() ? '' : dessins(instants().map((t) => batonsDeLaSuite(t, off)))));
}

/**
 * L'élève en grand de « Et après ? », dans `cadre`. `tenir(t)` : la pose à l'instant t de chronoIlJang. `jouer(m, fini)` :
 * le passage m (un mouvement, ou l'arrivée Baro) une fois à la vitesse 0,5, puis sa tenue ; « Réduire les animations » :
 * sa tenue tout de suite. Qui le montre (élève ou bâtons) se décide à chaque tenue, jamais en plein mouvement.
 */
export function eleveDeSuite(cadre) {
  const camera = (f) => cameraDeLImage(VUE_SUITE, f, CADRES.suite, 0);
  // La figure demandée comme si les animations étaient permises : l'élève reste, même quand rien ne bouge.
  const veutLEleve = () => eleveBouge(false);
  let paumes = null, instant = null, demande = null, terminer = null, avecEleve = false;
  const arreter = () => {
    if (demande !== null) cancelAnimationFrame(demande);
    demande = terminer = null;
  };
  const dessiner = (t, lecture = false) => {
    instant = t;
    if (avecEleve) {
      paumes ||= chronologieDesPaumes(TAEGEUK_IL_JANG);
      const fente = chronoIlJang.mouvements.find((m) => t >= m.t0 && t < m.t1)?.id;
      if (figure.image(cadre, chronoIlJang, t, { paumes, camera, commeLImage: true, grandTrait: true, fente, lecture })) {
        for (const e of [...cadre.children]) if (e.localName !== 'canvas') e.remove();
        return;
      }
      avecEleve = false; // panne ou contexte perdu : les bâtons, tout de suite
    }
    figure?.rendre(cadre);
    cadre.innerHTML = batonsDeLaSuite(t);
  };
  // Un changement hors d'une boucle (taille, contexte perdu, 3D arrivée) : la pose tenue se redessine, avec l'élève s'il
  // est prêt depuis. Jamais en plein mouvement.
  const redessiner = () => {
    if (instant === null || demande !== null) return;
    avecEleve ||= veutLEleve() && !!figure?.prete();
    dessiner(instant);
  };
  // La 3D lue, ses shaders se préparent encore et rien ne préviendra : on revient voir à chaque image, tant que l'écran
  // tient une pose en bâtons qu'on voudrait avec l'élève.
  let guet = null;
  const guetter = () => {
    guet = null;
    if (instant === null || avecEleve || !veutLEleve()) return;
    if (demande === null && figure.prete()) redessiner();
    else guet = requestAnimationFrame(guetter);
  };
  const tenir = (t) => {
    arreter();
    instant = t;
    const poser = () => {
      avecEleve = veutLEleve() && !!figure?.prete();
      dessiner(t);
      if (!avecEleve && veutLEleve()) figure?.preparer().then((lue) => { if (lue && guet === null) guetter(); });
    };
    // Le module de la 3D n'arrive qu'au tour d'après : sans l'attendre, la première pose serait en bâtons alors que l'élève est prêt.
    if (!figure && veutLEleve()) chargerLaFigure().then((f) => { f?.preparer(); if (instant === t && demande === null) poser(); });
    else poser();
  };
  const jouer = (m, fini = () => {}) => {
    arreter();
    const fin = m.t1 - AVANT_T1;
    const finir = () => { arreter(); dessiner(fin); fini(); };
    if (mouvementReduit()) return finir();
    let depart = null;
    const tick = (ts) => {
      demande = null;
      // Le cadre a quitté la page, ou un écran masqué le contient : la boucle s'éteint.
      if (!cadre.isConnected || cadre.closest('[hidden]')) return;
      depart ??= ts;
      const t = m.t0 + ((ts - depart) / 1000) * VITESSE;
      if (t >= fin) return finir();
      dessiner(t, true);
      demande = requestAnimationFrame(tick);
    };
    terminer = finir;
    demande = requestAnimationFrame(tick);
  };
  if (veutLEleve()) chargerLaFigure().then((f) => { f?.preparer(); f?.auChangement(redessiner); });
  return {
    tenir,
    jouer,
    redessiner,
    /** Le passage en cours, s'il y en a un, va tout de suite à sa tenue (l'app masquée). */
    finir: () => terminer?.(),
    rendre() {
      arreter();
      instant = null;
      figure?.rendre(cadre);
      cadre.replaceChildren();
    },
  };
}

/** Un bouton-image : l'image fixe du geste, sans nom (son nom accessible ne donne pas la réponse). */
export function boutonImage(id, rang) {
  const b = creer('button', 'reponse reponse-image');
  b.type = 'button';
  b.dataset.geste = id;
  b.setAttribute('aria-label', `Image ${rang}`);
  b.append(imageDuGeste(id));
  return b;
}

/** Un bouton-texte : le nom FFTDA en gras (mot de côté coloré), le français dessous en plus petit. */
export function boutonNom(id) {
  const nom = nomDuMouvement(id);
  const b = creer('button', 'reponse reponse-geste');
  b.type = 'button';
  b.dataset.geste = id;
  const fftda = creer('b', 'geste-fftda');
  fftda.append(...nomColore(nom.fftda));
  b.append(fftda, ' ', creer('span', 'geste-fr', nom.fr));
  return b;
}

/** Le nom d'un geste affiché comme question : fftda en grand (mot de côté coloré), français dessous, puis la position
 *  courte si on la demande (G2 seulement : l'image la montre déjà, et on cherche le geste d'après). */
export function blocNom(id, avecPosition = false) {
  const nom = nomDuMouvement(id);
  const fftda = creer('p', 'geste-fftda-grand');
  fftda.append(...nomColore(nom.fftda));
  const bloc = creer('div');
  bloc.append(fftda, creer('p', 'geste-fr', nom.fr));
  if (avecPosition) bloc.append(creer('p', 'geste-position', positionDuMouvement(id).courte));
  return bloc;
}

/**
 * Une tuile de G3 : l'image fixe en petit à gauche, le nom FFTDA à côté (mot de côté coloré).
 * Le nom est écrit, donc c'est aussi son nom accessible (question 5, tranchée le 26/10). `avecPosition` : la position
 * courte dessous, quand une autre tuile porte le même nom.
 */
export function boutonOrdre(id, avecPosition = false) {
  const nom = nomDuMouvement(id);
  const b = creer('button', 'reponse reponse-image reponse-ordre');
  b.type = 'button';
  b.dataset.geste = id;
  const position = avecPosition ? positionDuMouvement(id).courte : '';
  b.setAttribute('aria-label', position ? `${nom.fftda}, ${position}` : nom.fftda);
  const texte = creer('span', 'geste-nom');
  texte.append(...nomColore(nom.fftda));
  if (position) texte.append(' ', creer('span', 'geste-position', position));
  const vignette = imageDuGeste(id);
  b.append(vignette, texte);
  return b;
}
