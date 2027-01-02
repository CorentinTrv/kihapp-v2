// Kihapp 2, contenu/badges.js : les peintures des badges « La peinture ». Les mots qui les accompagnent, et le masque
// qui fait avancer l'encre avec les jours. Module PUR. Les noms des mouvements ne sont pas ici : ils viennent de
// nomDuMouvement (ecrans/gestes.js), qui suit les renommages.
//
// Cinq images par mouvement, images/badges/t1-02-{nu,encre,bronze,argent,or}.webp :
//   0 jour : « nu » (l'élève sans son trait), pâle ; 1 à 49 : « nu », et « encre » par-dessus, découverte par un masque ;
//   à partir de 50, 100, 200 : la peinture du palier.
// La table MASQUE est celle de maquette/v2-badges/images-de-face/masque.json, calculée par l'atelier : changer de jeu
// d'images, c'est recopier les fichiers et cette table.

import { palierDe, palierSuivant } from '../moteur/badges.js';

export const NOMS_DES_PALIERS = { 50: 'Bronze', 100: 'Argent', 200: 'Or' };

// Par mouvement, un dégradé droit : son angle, et les pourcentages du début et de la fin du trait.
export const MASQUE = {
  jours: 50, fondu: 5, fantome: 0.2, pale: 0.5, papier: '#F5EFE6',
  traits: {
    't1-01': { angle: 162, debut: 27.9, fin: 60.2 },
    't1-02': { angle: 74, debut: 50.4, fin: 74.0 },
    't1-03': { angle: 194, debut: 27.4, fin: 58.8 },
    't1-04': { angle: 286, debut: 50.5, fin: 73.7 },
    't1-05': { angle: 136, debut: 40.8, fin: 70.9 },
    't1-06': { angle: 286, debut: 52.9, fin: 75.3 },
    't1-07': { angle: 90, debut: 55.1, fin: 74.9 },
    't1-08': { angle: 288, debut: 52.8, fin: 75.1 },
    't1-09': { angle: 270, debut: 54.8, fin: 74.7 },
    't1-10': { angle: 74, debut: 52.8, fin: 75.7 },
    't1-11': { angle: 234, debut: 43.9, fin: 73.4 },
    't1-12': { angle: 74, debut: 52.8, fin: 75.6 },
    't1-13': { angle: 30, debut: 56.4, fin: 85.8 },
    't1-14': { angle: 18, debut: 22.3, fin: 73.4 },
    't1-15': { angle: 342, debut: 57.9, fin: 88.8 },
    't1-16': { angle: 342, debut: 22.0, fin: 73.5 },
    't1-17': { angle: 124, debut: 44.2, fin: 73.9 },
    't1-18': { angle: 282, debut: 55.3, fin: 78.0 },
  },
};
// Dès le premier jour, un petit bout de trait se voit.
const PART_DU_DEBUT = 0.08;

const ESPACE = '\u00a0';

/** Le nom de fichier de la peinture à montrer pour n jours : 'nu', 'encre', 'bronze', 'argent' ou 'or'. */
export function imageDe(n) {
  const palier = palierDe(n);
  if (palier) return NOMS_DES_PALIERS[palier].toLowerCase();
  return n > 0 ? 'encre' : 'nu';
}

/** Le masque de l'image « encre » après n jours : ce qui est découvert du trait, puis le reste en fantôme. */
export function degrade(id, n) {
  const { angle, debut, fin } = MASQUE.traits[id];
  const part = PART_DU_DEBUT + (1 - PART_DU_DEBUT) * Math.min(n, MASQUE.jours) / MASQUE.jours;
  const p = Math.round((debut + (fin - debut) * part) * 100) / 100;
  return `linear-gradient(${angle}deg, #000 ${p}%, rgba(0,0,0,${MASQUE.fantome}) ${Math.round((p + MASQUE.fondu) * 100) / 100}%)`;
}

const pluriel = (n, mot) => `${n}${ESPACE}${mot}${n > 1 ? 's' : ''}`;

/** « 63 jours ». */
export const compteDeJours = (n) => pluriel(n, 'jour');

/** Sous une peinture de la grille : le palier, ou « 12 sur 50 », qui passe à la ligne quand le texte est agrandi. */
export const motDeTuile = (n) => NOMS_DES_PALIERS[palierDe(n)] ?? `${n} sur ${MASQUE.jours}`;

/** « Argent à 100 : encore 37 bonnes journées. » */
export function resteAvant(n) {
  const suivant = palierSuivant(n);
  if (suivant === null) return "Tu as l'or. Le compte continue.";
  const reste = suivant - n;
  const s = reste > 1 ? 's' : '';
  return `${NOMS_DES_PALIERS[suivant]} à ${suivant}${ESPACE}: encore ${reste}${ESPACE}bonne${s} journée${s}.`;
}

/** « 4 gagnés sur 18 » : les mouvements qui ont au moins le bronze. */
export function texteDesGagnes(jours, total) {
  const gagnes = jours.filter((n) => palierDe(n)).length;
  return `${pluriel(gagnes, 'gagné')} sur ${total}`;
}

// « 2 ors » et « 2 argents » se lisent mal : au pluriel, « 2 en or », « 2 en argent ».
const PLURIELS = { Bronze: 'bronzes', Argent: 'en argent', Or: 'en or' };

/** « 1 or, 2 bronzes » : chaque mouvement à son plus haut palier ; "" tant qu'il n'y en a aucun. */
export const paliersComptes = (jours) => Object.entries(NOMS_DES_PALIERS).reverse()
  .map(([palier, nom]) => [jours.filter((n) => palierDe(n) === Number(palier)).length, nom])
  .filter(([combien]) => combien > 0)
  .map(([combien, nom]) => `${combien}${ESPACE}${combien > 1 ? PLURIELS[nom] : nom.toLowerCase()}`)
  .join(', ');
