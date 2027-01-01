// Kihapp, coups/boucles.js : les réglages des quatre boucles, repris de essai-3d/coups-animes/LISEZ.md, les mêmes au Lexique
// en images et à « Dis son nom ». `depart` et `fin` : écarts depuis le début du coup, en secondes de la chronologie (ce que
// lit cadreEnBoucle). `devant` : de combien le cadre de « Dis son nom » avance devant l'élève.
export const BOUCLES = {
  // Il part quand le pied droit décolle, et finit pied posé devant, en garde. « Dis son nom » s'arrête avant, genou replié.
  'ap-tchagui': { depart: 0.16, fin: 1.63, devant: 0.3 },
  'bandal-tchagui': { depart: -0.2, fin: 1.72, devant: 0.2 },
  'mireu-tchagui': { depart: -0.2, fin: 1.74, devant: 0.3 },
  'nelyeu-tchagui': { depart: -0.2, fin: 1.34, devant: 0.3 },
};
