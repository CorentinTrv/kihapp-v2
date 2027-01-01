// moteur/mauvaises_reponses.js (lot « les questions en images ») : les trois mauvaises réponses d'une question sur l'un
// des 16 gestes du programme (contenu/gestes_courts.js). Module PUR : le hasard est celui de l'appelant.
//
// Les règles du juge du geste (25/12/2026). Rien ne se relâche : si on ne trouve pas trois réponses, c'est une erreur.
//   - une position : trois autres positions, jamais une technique (l'image d'Ap Seugui montre aussi un coup de poing) ;
//   - un blocage, un coup de poing : les deux autres de la famille, et celui de même hauteur dans l'autre des deux ;
//   - un coup de pied : en noms, les trois autres ; en images, ceux que les jumeaux permettent, puis un blocage ou un coup de poing ;
//   - en images, deux jumeaux (trop proches à l'œil) ne sont jamais ensemble, la bonne réponse comprise.

import { JUMEAUX, MOTS } from "../contenu/gestes_courts.js";

const HAUTEURS = ["ale", "montong", "eulgoul"];
const hauteur = (id) => HAUTEURS.find((h) => id.startsWith(h));

export const famille = (id) => MOTS[id][0];
export const enJumeaux = (ids) => JUMEAUX.some((paire) => paire.every((id) => ids.includes(id)));

/**
 * Les trois ids des mauvaises réponses pour `id` (l'un des 16). `enImages` : les réponses seront des images.
 * `melange(liste)` rend la liste dans un ordre tiré au sort.
 */
export function mauvaisesReponses(id, enImages, melange) {
  const f = famille(id);
  const de = (...familles) => melange(Object.keys(MOTS).filter((k) => k !== id && familles.includes(famille(k))));
  const pris = [];
  const prendre = (liste) => {
    for (const k of liste) if (pris.length < 3 && !(enImages && enJumeaux([id, ...pris, k]))) pris.push(k);
  };
  prendre(de(f));
  if (f === "blocage" || f === "poing") prendre(de(f === "blocage" ? "poing" : "blocage").filter((k) => hauteur(k) === hauteur(id)));
  if (f === "pied") prendre(de("blocage", "poing"));
  if (pris.length !== 3) throw new Error(`Tirage impossible pour « ${id} » : ${pris.length} mauvaises réponses sur 3`);
  return pris;
}
