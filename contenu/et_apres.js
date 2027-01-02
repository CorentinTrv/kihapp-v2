// Kihapp, contenu/et_apres.js : les mots de « Et après ? ». Les phrases sont celles, jugées, de
// context/import/taekwondo/2026-12-26_kihapp2_et-apres_contenu.md, mot pour mot. Ce qui se déduit du poomsae (les mots d'un
// choix, le geste, son nom, le sens d'une image) se calcule depuis la chronologie et le vocabulaire. Module pur.

import { TAEGEUK_IL_JANG as T } from './taegeuk_il_jang.js';
import { nomCoreenDe, positionDuGeste } from './elements.js';
import { posesDuMouvement } from './images.js';

// Par mouvement à trouver, les mouvements d'Il Jang proposés à tort. La PREMIÈRE est le piège, toujours montré ; l'autre est
// tirée parmi les suivantes. Au 18, deux seulement : de dos, le coup de pied (14) ne se verrait pas.
export const MAUVAISES = {
  1: [3, 13, 7], 2: [14, 3, 5], 3: [15, 7, 5], 4: [16, 1, 5], 5: [17, 1, 9], 6: [18, 7, 13], 7: [13, 9, 3], 8: [16, 9, 11], 9: [1, 13, 11],
  10: [14, 7, 11], 11: [17, 15, 7], 12: [4, 13, 7], 13: [7, 15, 1], 14: [2, 15, 17], 15: [3, 7, 17], 16: [4, 13, 17], 17: [5, 13, 1], 18: [6, 5],
};

const mouvement = (n) => T.mouvements[n - 1];
// Le sens (cap, degrés) dans lequel l'élève tient le mouvement n ; 0 : Joumbi.
const capDe = (n) => (n ? mouvement(n).to.th : 0);

const HAUTEUR = { 'ale-maki': 'blocage bas', 'montong-an-maki': 'blocage au milieu', 'eulgoul-maki': 'blocage haut' };

/** Ce que dit un choix : le geste `g` fait à la place du mouvement `n`. Un blocage finit où `g` regarde ; un coup de poing part tout droit. */
export function dire(g, n) {
  const x = mouvement(g);
  const hauteur = HAUTEUR[x.technique];
  if (!hauteur) return x.avant ? 'Coup de pied, coup de poing' : !x.foot ? 'Pieds fixes, coup de poing' : x.kihap ? 'Un pas, coup de poing et cri' : 'Un pas, coup de poing';
  const tour = ((x.to.th - capDe(n - 1) + 540) % 360) - 180;
  const ou = Math.abs(tour) === 180 ? 'Demi-tour' : x.to.th === 0 ? "Vers l'avant" : x.to.th === 180 ? 'Vers le départ' : tour === 0 ? 'Tout droit' : tour < 0 ? 'À gauche' : 'À droite';
  return `${ou}, ${hauteur}`;
}

/** Le geste en français, sans le côté : « Blocage haut » ; les 14 et 16 disent leurs deux coups. */
export function geste(n) {
  const x = mouvement(n);
  const mots = HAUTEUR[x.technique] ?? (x.avant ? 'coup de pied, coup de poing' : 'coup de poing');
  return mots[0].toUpperCase() + mots.slice(1);
}

/** { nom, hangeul } du mouvement n (contenu/elements.js) : les 7 et 9 disent « Montong An Maki ». */
export function nomCoreen(n) {
  const { fftda, hangeul } = nomCoreenDe(mouvement(n));
  return { nom: fftda, hangeul };
}

/** La position du mouvement n, courte : « Ap Seugui ». À part de son nom, jamais sur les cartes (elle aiderait à deviner). */
export const positionDe = (n) => positionDuGeste(mouvement(n)).courte;

/** Le sens de la carte « le geste `g` à la place du mouvement `n` » : un blocage garde le sien, un coup de poing celui du moment. */
export const capDuChoix = (g, n) => (HAUTEUR[mouvement(g).technique] ? capDe(g) : capDe(n - 1));
export const imageDuChoix = (g, n) => `images/suites/${g}_${capDuChoix(g, n)}.webp`;
/** L'image numérotée du mouvement n (0 : Joumbi), à la fin et dans « Revoir ces passages ». */
export const imageDuNumero = (n) => `images/suites/${n}_${capDe(n)}.webp`;
// Les mêmes, en liste : aux 14 et 16, le coup de pied puis le coup de poing, dans le même sens.
const poses = (n, cap) => (n ? posesDuMouvement(mouvement(n).id).map((id) => mouvement(Number(id.slice(3))).numeroKukkiwon) : [0]).map((m) => `images/suites/${m}_${cap}.webp`);
export const imagesDuChoix = (g, n) => poses(g, capDuChoix(g, n));
export const imagesDuNumero = (n) => poses(n, capDe(n));

// Les quatre sens dans la salle, en degrés.
const SENS = { 0: "vers l'avant de la salle", 90: 'vers la droite', '-90': 'vers la gauche', 180: 'vers le départ' };
/** Lu par le lecteur d'écran sur l'élève en grand : là où il est (0 : Jounbi Seugui), jamais la suite. */
export function position(n) {
  if (!n) return `Jounbi Seugui, tourné ${SENS[capDe(n)]}`;
  return `Mouvement ${n}, ${nomCoreen(n).nom}, ${positionDe(n)}, tourné ${SENS[capDe(n)]}`;
}

// Après la réponse, le côté exact : une phrase par mouvement.
export const COTE = {
  1: 'Quart de tour à gauche', 2: 'Pied droit, poing droit', 3: 'Demi-tour vers la droite', 4: 'Pied gauche, poing gauche',
  5: "Quart de tour à gauche, vers l'avant de la salle", 6: 'Pieds fixes, poing droit', 7: 'Quart de tour à droite', 8: 'Pied gauche, poing droit',
  9: 'Demi-tour vers la gauche', 10: 'Pied droit, poing gauche', 11: "Quart de tour à droite, vers l'avant de la salle", 12: 'Pieds fixes, poing gauche',
  13: 'Quart de tour à gauche', 14: 'Pied droit frappe, puis poing droit', 15: 'Demi-tour vers la droite', 16: 'Pied gauche frappe, puis poing gauche',
  17: 'Quart de tour à droite, vers le départ', 18: 'Pied droit, poing droit, et le cri',
};

// Après une faute aux neuf carrefours seulement : la phrase, et ce que montre le petit plan (la ligne, et où l'on va).
export const POURQUOI = {
  3: ['Ligne 1, premier coup de poing : demi-tour, et tu refais le blocage bas.', { ligne: 1, va: 'droite' }],
  5: ['Ligne 1, deuxième coup de poing : il reste des lignes devant, tu avances en blocage bas.', { ligne: 1, va: 'avant' }],
  6: ["Tu viens d'avancer : pieds fixes, coup de poing.", { ligne: 1, va: 'fixe' }],
  9: ['Ligne 2, premier coup de poing : demi-tour, et tu refais le blocage au milieu.', { ligne: 2, va: 'gauche' }],
  11: ['Ligne 2, deuxième coup de poing : il reste une ligne devant, tu avances en blocage bas.', { ligne: 2, va: 'avant' }],
  12: ["Tu viens d'avancer : pieds fixes, coup de poing.", { ligne: 2, va: 'fixe' }],
  15: ['Ligne 3, premier coup de poing : demi-tour, et tu refais le blocage haut.', { ligne: 3, va: 'droite' }],
  17: ["Ligne 3, deuxième coup de poing : c'est la dernière, tu rentres vers le départ en blocage bas.", { ligne: 3, va: 'depart' }],
  18: ['Tu rentres vers le départ : un pas, coup de poing et cri.', { ligne: 3, va: 'arrive' }],
};

// Après le 18, l'élève fait Baro, sans question.
export const BARO = 'Baro : demi-tour vers la gauche, retour à la position de départ.';

export const TEXTES = {
  titre: 'Et après\u00a0?', compte: (n) => `${n} sur 18`,
  juste: 'Bien joué !', faux: 'Pas tout à fait', continuer: 'Continuer', compris: 'Compris', // le bandeau de la leçon
  premier: 'du premier coup', sansFaute: 'Tout Il Jang, sans caler.',
  cale: (rates) => (rates.length > 3 ? `Tu as calé à ${rates.length} endroits` : `Tu as calé ${rates.map((n) => `au ${n}`).join(', ').replace(/, (?=au \d+$)/, ' et ')}`),
  regarde: 'Regarde bien', // « Revoir ces passages » : pendant qu'il rejoue les deux mouvements d'avant
  revoir: 'Revoir ces passages', recommencer: 'Recommencer', retour: 'Retour à Poomsae',
};
