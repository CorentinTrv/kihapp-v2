// Kihapp, contenu/elements.js (lot K19a)
// ====================================================================
// Tout ce que Kihapp fait réviser : le vocabulaire, puis les mouvements des
// poomsae. Un mouvement devient un élément du même système Leitner que les mots
// (boîte, prochaine revue), avec l'id du mouvement (t1-05) pour clé.
//
// Un élément de mouvement ne porte AUCUN texte (ni fftda ni fr) : comment un
// geste se nomme à l'écran se décide ici (nomCoreenDe, nomDuGeste).
// Aux 7 et 9, `mot` donne le mot qui les nomme quand ce n'est pas celui du geste.
//
// - suivant : l'id du mouvement d'après, null pour le dernier (le retour Baro
//   n'est pas un mouvement) ; sert à l'exercice « après ce geste, lequel ? ».
// - signature : ce qu'un NOM de geste peut distinguer, « mot dit|côté », avec
//   « avant+ » devant quand le mouvement porte deux techniques (le coup de pied
//   puis le coup de poing). Deux mouvements de même signature sont indiscernables
//   par le nom : les exercices ne les mettent jamais côte à côte.
// - position : l'id de la position (ap-seugui, ap-koubi-seugui). Elle ne fait PAS partie du nom ni de la signature :
//   elle s'affiche à part (positionDuGeste), jamais avant la réponse sauf là où deux noms seraient les mêmes.

import { VOCABULAIRE } from "./vocabulaire.js";
import { TAEGEUK_IL_JANG } from "./taegeuk_il_jang.js";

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
    position: m.position,
    ...(m.mot ? { mot: m.mot } : {}),
    signature: `${m.avant ? `${m.avant}+` : ""}${m.mot ?? m.technique}|${m.cote}`,
    suivant: tous[i + 1]?.id ?? null,
    exercice: true,
  }));
}

// Un mot hors de la feuille s'apprend après avoir vu le geste : il se range juste après le premier mouvement qui le porte,
// pas avec le vocabulaire.
function elementsAReviser() {
  const aRanger = new Map(VOCABULAIRE.filter((v) => v.horsFeuille).map((v) => [v.id, v]));
  const suite = elementsDuPoomsae(TAEGEUK_IL_JANG).flatMap((m) => {
    const id = m.mot ?? m.technique, mot = aRanger.get(id);
    return aRanger.delete(id) ? [m, mot] : [m];
  });
  return [...VOCABULAIRE.filter((v) => !v.horsFeuille), ...suite];
}

export const ELEMENTS = elementsAReviser();

// ---- Lot K19b : comment un geste se nomme à l'écran ------------------------------
// Le nom ne dépend que de la signature (technique, éventuel coup de pied d'avant,
// côté) : deux mouvements de même signature se nomment pareil. Le côté est celui du
// bras qui agit (cote), écrit « gauche » ou « droite » dans le nom FFTDA et
// « bras gauche » ou « bras droit » dans le français.
const BRAS = { gauche: "bras gauche", droite: "bras droit" };

// Les français sont les définitions du vocabulaire, lues, jamais recopiées.
const minuscule = (texte) => texte.charAt(0).toLowerCase() + texte.slice(1);

const motDe = (vocabulaire, id) => {
  const trouve = vocabulaire.find((v) => v.id === id);
  if (trouve === undefined) throw new Error(`nom d'un geste : « ${id} » absent du vocabulaire`);
  return trouve;
};

/** { fftda, hangeul } d'un mouvement du poomsae, sans son côté : « Ale Maki », « Ap Tchagui, puis Montong Jileugui ». */
export function nomCoreenDe(mouvement, vocabulaire = VOCABULAIRE) {
  const mots = [mouvement.avant, mouvement.mot ?? mouvement.technique].filter(Boolean).map((id) => motDe(vocabulaire, id));
  return { fftda: mots.map((m) => m.fftda).join(", puis "), hangeul: mots.map((m) => m.hangeul).join(", ") };
}

/** { fftda, fr } d'un élément de catégorie « mouvement », d'après les mots du vocabulaire. */
export function nomDuGeste(element, vocabulaire = VOCABULAIRE) {
  if (element.categorie !== "mouvement") throw new Error(`nomDuGeste : « ${element.id} » n'est pas un mouvement`);
  const bras = BRAS[element.cote];
  if (bras === undefined) throw new Error(`nomDuGeste : côté « ${element.cote} » inconnu pour « ${element.id} »`);
  const technique = motDe(vocabulaire, element.mot ?? element.technique);
  const avant = element.avant ? motDe(vocabulaire, element.avant) : null;
  return {
    fftda: `${avant ? `${avant.fftda} puis ` : ""}${technique.fftda}, ${element.cote}`,
    fr: `${avant ? `${avant.fr} puis ${minuscule(technique.fr)}` : technique.fr}, ${bras}`,
  };
}

/**
 * La position d'un mouvement, d'après le vocabulaire : { courte: « Ap Seugui », longue: « Ap Seugui, position de marche » }.
 * La suite de la définition (avant la première virgule) vient du mot, jamais recopiée.
 */
export function positionDuGeste(element, vocabulaire = VOCABULAIRE) {
  const { fftda, fr } = motDe(vocabulaire, element.position);
  return { courte: fftda, longue: `${fftda}, ${minuscule(fr.split(",")[0])}` };
}
