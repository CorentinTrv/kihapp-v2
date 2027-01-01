// Kihapp, contenu/dis_son_nom.js : les dix gestes de « Dis son nom ». La vue, l'image et la chronologie de chacun sont celles
// de sa fiche du Lexique (contenu/images.js) ; ici, ce que l'exercice change : où la boucle part et s'arrête (secondes de
// chronologie après le début du mouvement), de combien le cadre avance devant l'élève (m), et les trois mauvaises réponses,
// liste fermée du juge du geste (26/12/2026, bras revus le 27). Les coupes sont obligatoires : sans elles, Ale et Eulgoul Jileugui montrent
// d'abord un Montong Jileugui, qui est dans les réponses. Module pur.
import { CADRE as CADRE_DES_COUPS } from '../coups/donnees.js';
import { BOUCLES } from '../coups/boucles.js';
import { CADRES } from '../personnage/camera.js';
import { FAMILLES } from './images.js';

const COUPS_DE_PIED = ['ap-tchagui', 'bandal-tchagui', 'nelyeu-tchagui', 'mireu-tchagui'];
const autresCoups = (id) => COUPS_DE_PIED.filter((x) => x !== id);
const enBoucle = (id) => ({ id, ...BOUCLES[id], faux: autresCoups(id) });

export const GESTES = [
  // Deux familles, deux niveaux : les quatre noms jouent le même rôle, on ne trouve pas sans regarder (juge du geste, 27/12/2026).
  { id: 'ale-maki', depart: 0, devant: 0, faux: ['montong-an-maki', 'ale-jileugui', 'montong-jileugui'] },
  { id: 'montong-an-maki', depart: 0.36, devant: 0, faux: ['eulgoul-maki', 'montong-jileugui', 'eulgoul-jileugui'] },
  { id: 'eulgoul-maki', depart: 0.45, devant: 0, faux: ['ale-maki', 'eulgoul-jileugui', 'ale-jileugui'] },
  { id: 'ale-jileugui', depart: 0.65, devant: 0.1, faux: ['eulgoul-jileugui', 'ale-maki', 'eulgoul-maki'] },
  { id: 'montong-jileugui', depart: 0.65, devant: 0.1, faux: ['ale-jileugui', 'montong-an-maki', 'ale-maki'] },
  { id: 'eulgoul-jileugui', depart: 0.65, devant: 0.1, faux: ['montong-jileugui', 'eulgoul-maki', 'montong-an-maki'] },
  // De la garde au pied reposé, comme les trois autres (juge du geste, 27/12/2026).
  { ...enBoucle('ap-tchagui'), depart: -0.2 },
  // Les numéros des deux images (secours) vont en bas à droite pour Bandal, et « À revoir » montre Nelyeu la jambe levée.
  { ...enBoucle('bandal-tchagui'), aDroite: true },
  { ...enBoucle('nelyeu-tchagui'), vignette: 1 },
  enBoucle('mireu-tchagui'),
];

/** La fiche du Lexique de chacun. */
export const FICHES = new Map(FAMILLES.flatMap((f) => f.fiches).map((f) => [f.mot, f]));

/**
 * La place de l'image d'attente dans le cadre de l'exercice, en parts de sa hauteur : sa hauteur, son bas, son décalage vers la
 * droite. Le fichier a son propre cadre (images/lecon/, images/gestes/ ou images/coups/) : même distance, même vue (`off`,
 * `el` en degrés, `flip` en miroir), mais une autre taille et un autre `devant`, donc un autre point visé. De trois quarts,
 * le point visé avancé
 * devant l'élève se décale moins en travers qu'en profil, et se rapproche aussi de la caméra.
 */
export function placeDeLImage(image, vue, devant) {
  const c = image.startsWith('images/lecon/') ? CADRES.lecon : image.startsWith('images/coups/') ? CADRE_DES_COUPS : CADRES.gestes;
  const { dist, cote, bas } = CADRES.nom;
  const off = vue.off * Math.PI / 180, ecart = c.devant - devant;
  const recul = Math.cos(off) * ecart; // le point visé par l'image, plus loin (+) ou plus près (-) de la caméra de l'exercice (m)
  const perspective = dist / (dist + recul);
  return {
    hauteur: c.cote / cote * perspective,
    bas: (1 - perspective) / 2 + (bas - c.bas + recul * Math.sin(vue.el * Math.PI / 180)) * perspective / cote,
    dx: (vue.flip ? 1 : -1) * Math.sin(off) * ecart * perspective / cote,
  };
}
