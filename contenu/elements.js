// Kihapp, contenu/elements.js (lot K19a)
// ====================================================================
// Tout ce que Kihapp fait réviser : le vocabulaire, puis les mouvements des
// poomsae. Un mouvement devient un élément du même système Leitner que les mots
// (boîte, prochaine revue), avec l'id du mouvement (t1-05) pour clé.
//
// Un élément de mouvement ne porte AUCUN texte (ni fftda ni fr) : comment un
// geste se nomme à l'écran se décide ici (motDit, nomCoreenDe, nomDuGeste).
// Une exception, `nom` (mouvements 7 et 9) : posé seulement quand la feuille de la
// jaune ne donne pas de nom à ce geste, dit alors en français.
//
// - suivant : l'id du mouvement d'après, null pour le dernier (le retour Baro
//   n'est pas un mouvement) ; sert à l'exercice « après ce geste, lequel ? ».
// - signature : ce qu'un NOM de geste peut distinguer, « mot dit|côté », avec
//   « avant+ » devant quand le mouvement porte deux techniques (le coup de pied
//   puis le coup de poing). Deux mouvements de même signature sont indiscernables
//   par le nom : les exercices ne les mettent jamais côte à côte.

import { VOCABULAIRE } from "./vocabulaire.js";
import { TAEGEUK_IL_JANG } from "./taegeuk_il_jang.js";

// À la ceinture jaune, un coup de poing se dit Montong Jileugui : la feuille du club n'a ni Bandé ni Baro, qui viennent avec
// la barrette bleue. Les ids des mouvements ne changent pas. C'est dit ici et nulle part ailleurs.
const MOT_DIT = { "montong-bande-jileugui": "montong-jileugui", "montong-baro-jileugui": "montong-jileugui" };

/** L'id du mot qui s'affiche et s'entend pour cette technique. */
export const motDit = (id) => MOT_DIT[id] ?? id;

/** Un élément par mouvement du poomsae, dans l'ordre. Le poomsae reçu n'est pas modifié. */
export function elementsDuPoomsae(poomsae) {
  return poomsae.mouvements.map((m, i, tous) => ({
    id: m.id,
    categorie: "mouvement",
    unite: poomsae.id,
    poomsae: poomsae.id,
    numero: m.numeroKukkiwon,
    technique: m.technique,
    avant: m.avant ?? null,
    cote: m.cote,
    ...(m.nom ? { nom: m.nom } : {}),
    signature: `${m.avant ? `${m.avant}+` : ""}${motDit(m.technique)}|${m.cote}`,
    suivant: tous[i + 1]?.id ?? null,
    exercice: true,
  }));
}

export const ELEMENTS = [...VOCABULAIRE, ...elementsDuPoomsae(TAEGEUK_IL_JANG)];

// ---- Lot K19b : comment un geste se nomme à l'écran ------------------------------
// Le nom ne dépend que de la signature (technique, éventuel coup de pied d'avant,
// côté) : deux mouvements de même signature se nomment pareil. Le côté est celui du
// bras qui agit (cote), écrit « gauche » ou « droite » dans le nom FFTDA et
// « bras gauche » ou « bras droit » dans le français.
const BRAS = { gauche: "bras gauche", droite: "bras droit" };

// Les 7 et 9 : la feuille ne nomme pas ce blocage, seul son français est écrit ici. Les autres français sont les
// définitions du vocabulaire, lues, jamais recopiées.
const FR_DES_7_ET_9 = "Blocage circulaire niveau moyen vers l'intérieur, côté jambe arrière";

const minuscule = (texte) => texte.charAt(0).toLowerCase() + texte.slice(1);

const motDe = (vocabulaire, id) => {
  const trouve = vocabulaire.find((v) => v.id === motDit(id));
  if (trouve === undefined) throw new Error(`nom d'un geste : « ${motDit(id)} » absent du vocabulaire`);
  return trouve;
};

/**
 * { fftda, hangeul } d'un mouvement du poomsae, sans son côté : « Ale Maki », « Ap Tchagui, puis Montong Jileugui ». Les 7
 * et 9 portent leur `nom`, en français, sans hangeul.
 */
export function nomCoreenDe(mouvement, vocabulaire = VOCABULAIRE) {
  if (mouvement.nom) return { fftda: mouvement.nom, hangeul: "" };
  const mots = [mouvement.avant, mouvement.technique].filter(Boolean).map((id) => motDe(vocabulaire, id));
  return { fftda: mots.map((m) => m.fftda).join(", puis "), hangeul: mots.map((m) => m.hangeul).join(", ") };
}

/** { fftda, fr } d'un élément de catégorie « mouvement », d'après les mots du vocabulaire ; `element.nom` prime (7 et 9). */
export function nomDuGeste(element, vocabulaire = VOCABULAIRE) {
  if (element.categorie !== "mouvement") throw new Error(`nomDuGeste : « ${element.id} » n'est pas un mouvement`);
  const bras = BRAS[element.cote];
  if (bras === undefined) throw new Error(`nomDuGeste : côté « ${element.cote} » inconnu pour « ${element.id} »`);
  const technique = motDe(vocabulaire, element.technique);
  const avant = element.avant ? motDe(vocabulaire, element.avant) : null;
  const fr = element.nom ? FR_DES_7_ET_9 : technique.fr;
  return {
    fftda: `${avant ? `${avant.fftda} puis ` : ""}${element.nom ?? technique.fftda}, ${element.cote}`,
    fr: `${avant ? `${avant.fr} puis ${minuscule(fr)}` : fr}, ${bras}`,
  };
}
