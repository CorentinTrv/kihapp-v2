// Kihapp, ecrans/lecon_geste.js (lot « les questions en images ») : ce qui est propre aux 16 gestes du programme dans
// l'écran #lecon. Pour eux (contenu/gestes_courts.js), une question O1, O2, V1 ou V2 montre l'élève au milieu et en
// grand avec quelques mots, au lieu de la longue définition, qui vient avec la réponse :
//   O2  « Quelle position ? », l'élève et ses mots courts, puis la carte nom, hangeul, haut-parleur, définition ;
//   V2  la même chose, quatre noms deux par deux ;
//   O1  la carte du nom, un « ? » à la place de l'élève, puis l'élève, les mots courts et la définition ;
//   V1  la carte du nom, quatre images avec leurs mots courts.
// Les gestes eux-mêmes (poomsae, G1 à G4) sont dans gestes.js. lecon.js garde les boutons, les gardes et la
// correction ; ce module dessine. Tous les autres exercices restent comme avant : habiller() défait tout.

import { FAMILLES, MOTS } from '../contenu/gestes_courts.js';
import { VOCABULAIRE } from '../contenu/vocabulaire.js';
import { creer } from './session.js';

const TYPES_EN_IMAGES = ['O1', 'O2', 'V1', 'V2'];
const MARGE_NOTES = 8; // px sous les notes après un défilement

/** Vrai pour une question sur l'un des 16 gestes qui se pose avec leur image. */
export const estEnImages = (exercice) => Object.hasOwn(MOTS, exercice.id) && TYPES_EN_IMAGES.includes(exercice.type);

const elementDe = (id) => VOCABULAIRE.find((e) => e.id === id);

/** Le titre et la ligne du dessous. Vers le coréen, « en coréen » reste écrit : sinon les mots courts auraient l'air d'être la réponse. */
export function textesDe({ id, type }) {
  if (type.endsWith('1')) return { titre: 'Que veut dire ce mot ?', aide: type === 'O1' ? 'Dis-le en français, à voix haute' : "Choisis l'image" };
  return { titre: FAMILLES[MOTS[id][0]], aide: type === 'O2' ? 'Dis son nom en coréen, à voix haute' : 'Choisis son nom en coréen' };
}

/** La réponse d'un V2 dans le bandeau : le nom puis la définition du vocabulaire, mot pour mot. */
export function reponseDeV2({ id, juste }) {
  const { fftda, fr } = elementDe(id);
  return { prefixe: juste ? '' : 'Bonne réponse : ', nom: fftda, definition: fr };
}

/** Les ids dont une image servira dans ces exercices (les quatre d'un V1, celle de la question ailleurs), sans doublon. */
export const imagesDeLaLecon = (exercices) =>
  [...new Set(exercices.filter(estEnImages).flatMap((x) => (x.type === 'V1' ? x.choixIds : [x.id])))];

// Muette : les mots courts disent la même chose. Une image absente disparaît, le cadre garde son ciel et les mots suffisent.
// Elle ne suit pas le réglage « Bâtons » (trois coups de pied n'ont pas de dessin en bâtons).
function imageDe(id) {
  const image = creer('img');
  image.alt = '';
  image.decoding = 'async';
  image.addEventListener('error', () => image.remove());
  image.src = `images/questions/${id}.webp`;
  return image;
}

/** À l'ouverture d'une leçon : ses images partent tout de suite, aucune question n'attend la sienne. */
export function prechargerLesImages(exercices) {
  for (const id of imagesDeLaLecon(exercices)) imageDe(id);
}

/**
 * Habille l'écran pour cet exercice, ou le remet comme avant (à appeler à chaque question, avant ses boutons).
 * L'écran porte data-images (le type) et, après la réponse, data-vu : styles.css s'en sert.
 */
export function habiller(racine, exercice) {
  const figure = racine.querySelector('#lecon-figure');
  const sous = racine.querySelector('#lecon-sous');
  const etiquettes = ['#lecon-nouveau', '#lecon-rattrapage'].map((s) => racine.querySelector(s));
  const enImages = estEnImages(exercice);
  delete racine.dataset.images;
  delete racine.dataset.vu;
  figure.replaceChildren();
  figure.hidden = !enImages || exercice.type === 'V1';
  sous.hidden = !enImages;
  racine.querySelectorAll('.carte-mot > .lecon-ecoute, .carte-mot > .ecouter-erreur').forEach((e) => e.remove()); // le haut-parleur d'un O1
  racine.querySelector('#lecon-ti').hidden = enImages && exercice.type === 'O1';
  if (!enImages) {
    racine.querySelector('#lecon-consigne').before(...etiquettes);
    return;
  }
  racine.dataset.images = exercice.type;
  const { titre, aide } = textesDe(exercice);
  racine.querySelector('#lecon-consigne').textContent = titre;
  racine.querySelector('#lecon-aide').textContent = aide;
  sous.append(...etiquettes); // « Nouveau » et « On le revoit » à droite de la ligne, sans prendre de hauteur
  if (exercice.type.endsWith('2')) racine.querySelector('#lecon-mot').hidden = true;
  if (exercice.type === 'V1') return;
  const scene = creer('div', 'lecon-scene');
  if (exercice.type === 'O1') {
    const mystere = creer('span', 'lecon-mystere', '?');
    mystere.setAttribute('aria-hidden', 'true');
    scene.append(mystere); // ni image ni mots courts avant la réponse
    figure.append(scene);
    return;
  }
  scene.append(imageDe(exercice.id));
  figure.append(scene, creer('p', 'lecon-court', MOTS[exercice.id][1]));
}

/** Une réponse de V1 : l'image du geste et ses mots courts, qui sont aussi le nom que lit un lecteur d'écran. */
export function tuileEnImage(id) {
  const bouton = creer('button', 'reponse reponse-mot lecon-tuile');
  bouton.type = 'button';
  const vignette = creer('span', 'lecon-vignette');
  vignette.append(imageDe(id));
  bouton.append(vignette, creer('span', null, MOTS[id][1]));
  return bouton;
}

/**
 * La réponse d'un oral sur l'un des 16 : pose la carte (et, en O1, l'élève à la place du « ? ») et rend la boîte qui
 * prend le focus. `ecoute` porte le haut-parleur, sa mention et sa ligne d'erreur ; il reste hors de la boîte.
 */
export function decouvrir(racine, exercice, ecoute) {
  const { fftda, fr, hangeul } = elementDe(exercice.id);
  const ligne = ecoute.querySelector('.ecouter-erreur');
  const boite = creer('div', 'oral-reponse');
  racine.dataset.vu = '';
  if (exercice.type === 'O2') {
    boite.classList.add('lecon-nom');
    const coreen = creer('p', 'lecon-ko', hangeul);
    coreen.lang = 'ko';
    boite.append(creer('p', 'lecon-fftda', fftda), coreen, creer('p', 'lecon-def', fr));
    const fiche = creer('div', 'lecon-fiche');
    fiche.append(boite, ecoute);
    if (ligne) fiche.append(ligne);
    racine.querySelector('#lecon-reponse').replaceChildren(fiche);
  } else {
    racine.querySelector('.lecon-scene').replaceChildren(imageDe(exercice.id));
    const carte = racine.querySelector('.carte-mot'); // le haut-parleur va dans la carte du nom
    carte.append(ecoute);
    if (ligne) carte.append(ligne);
    boite.classList.add('lecon-sens');
    boite.append(creer('p', 'lecon-court', MOTS[exercice.id][1]), creer('p', 'lecon-def', fr));
    racine.querySelector('#lecon-reponse').replaceChildren(boite);
  }
  // La phrase d'erreur du son arrive après coup et pousse les notes : elles se remettent en vue.
  if (ligne) new ResizeObserver(() => { if (ligne.textContent && ligne.isConnected) montrerLesNotes(racine); }).observe(ligne);
  return boite;
}

/** Après la réponse à choix : la page sait qu'elle est répondue, et un V2 lit le nom puis la définition dans le bandeau. */
export function corrigerEnImages(racine, exercice) {
  racine.dataset.vu = '';
  if (exercice.type !== 'V2') return; // V1 : le bandeau d'aujourd'hui
  const { prefixe, nom, definition } = reponseDeV2(exercice);
  racine.querySelector('#lecon-retour-detail').replaceChildren(prefixe, creer('b', null, nom), creer('br'), definition);
}

/** Les trois notes en entier à l'écran : sinon la page défile d'un coup, juste ce qu'il faut (écran bas, phrase d'erreur). */
export function montrerLesNotes(racine) {
  const depasse = racine.querySelector('#lecon-choix').getBoundingClientRect().bottom - window.innerHeight;
  if (depasse > 0) window.scrollBy(0, Math.ceil(depasse) + MARGE_NOTES);
}
