// Kihapp 2, animation/autre_cote.js : le même geste de l'autre côté, pour la séance (juge du geste, 29/12, O1 et O2). Module
// pur. Les images des fichiers ne se retournent jamais (la manche rouge passerait du mauvais côté) : on retourne l'ÉTAT du
// corps que rend la chronologie, puis on redessine. Tout ce qui a un côté est échangé ou change de signe, sinon le coude part
// de 22 cm à côté et le poing qui bloque se retourne pendant la frappe.
//
// Un « voir » est ce que lisent cadreEnBoucle (ecrans/gestes.js) et la figure (ecrans/figure.js) : la vue de la caméra, et
// pour l'autre côté l'image, les paumes et le pied d'appui retournés. Absent, tout reste comme avant.

import { FENTE } from '../personnage/rendu_encre.js';

// Le crochet noir de la veste à Bandal (rendu_encre.js) : de l'autre côté, les mêmes segments sur l'autre pan, les numéros
// 72 à 80 et 128 à 131 retournés. Inscrit ici pour ne pas toucher au rendu, partagé avec l'atelier.
FENTE['bandal-tchagui-autre'] = Array.from({ length: 13 }, (_, i) => 93 + i);

const X = (v) => v && [-v[0], v[1], v[2]];
const AUTRE = { L: 'R', R: 'L' };
// { L, R } échangés, chaque côté passé par `f`.
const echange = (o, f = (v) => v) => o && { ...(o.R !== undefined && { L: f(o.R) }), ...(o.L !== undefined && { R: f(o.L) }) };
const pied = (p) => ({ ...p, x: -p.x, a: -p.a });
const axes = (p) => ({ d: X(p.d), n: X(p.n) });

function image(f) {
  const g = {
    ...f, feet: echange(f.feet, pied), pel: { ...f.pel, x: -f.pel.x }, th: -f.th, gaze: -f.gaze, LH: X(f.RH), RH: X(f.LH), ghost: null,
    coudeBas: echange(f.coudeBas), epauleEnAvant: echange(f.epauleEnAvant),
  };
  for (const k of ['bassin', 'buste', 'dAxe', 'cam']) if (typeof f[k] === 'number') g[k] = -f[k];
  if (f.genou) g.genou = X(f.genou);
  if (f.pieds) g.pieds = echange(f.pieds, axes);
  if (f.frappe) g.frappe = AUTRE[f.frappe];
  return g;
}

// La paume visée, et la torsion de l'avant-bras pendant une frappe (paumes.js) : elle suit la main.
function paumes(p) {
  const g = { ...p, LH: X(p.RH), RH: X(p.LH) };
  if (p.m?.torsion) g.m = { ...p.m, torsion: echange(p.m.torsion) };
  return g;
}

/** L'autre côté : la caméra à 360 degrés moins l'angle du côté montré, à la même hauteur, toujours en miroir. */
export const autreCote = {
  vue: ({ off, el }) => ({ off: 360 - off, el, flip: true }),
  image,
  paumes,
  appui: (c) => c && AUTRE[c],
};

/** Le côté montré, en miroir lui aussi : à la séance on suit l'élève, et en face-à-face on lève le mauvais membre (O2). */
export const enMiroir = { vue: (v) => ({ ...v, flip: true }) };
