// Kihapp 2, contenu/seance.js : la séance de 15 minutes, ses gestes, ses étapes, ses durées et ses mots. Module pur.
// Tout est recopié du contenu jugé (context/import/taekwondo/2026-12-26_kihapp2_seance-15-minutes_contenu.md, § 1 à 3, et,
// pour le bras et le coup de pied, context/import/revues/2026-12-29_kihapp2_juge_seance-regarde-puis-avec-lui.md) : on ne
// réécrit ni un mot ni une durée ici. La ligne de temps, les bruits et « Passer » sont dans moteur/seance_plan.js.
//
// mots : les mots en très grand, coupés comme dans la maquette choisie (12 signes par ligne, trois lignes au plus) ; null quand
// l'écran montre autre chose (le compte, l'élève). dessous : la ligne sous les mots, ou null.

import { FICHES } from './dis_son_nom.js';
import { TAEGEUK_IL_JANG } from './taegeuk_il_jang.js';
import { TECHNIQUES } from './techniques.js';
import { VOCABULAIRE } from './vocabulaire.js';

export const PARTIES = { route: 'En route', bras: 'Le bras', jambe: 'Le coup de pied', souffler: 'Souffler' };

/** Les gestes de la liste du Lexique que la séance ne tire jamais : Nelyeu monte haut. */
export const HORS_SEANCE = ['nelyeu-tchagui'];

// Bandal et Mireu n'ont pas de mouvement qui dise leur côté : leurs images montrent la jambe droite.
const COTE_ECRIT = { 'bandal-tchagui': 'droite', 'mireu-tchagui': 'droite' };

/** Le côté que l'élève montre pour ce geste, « gauche » ou « droite » : celui de son mouvement, sinon écrit ci-dessus. */
export function coteDuGeste(id) {
  if (COTE_ECRIT[id]) return COTE_ECRIT[id];
  const fiche = FICHES.get(id);
  const mouvement = TECHNIQUES.find((t) => t.id === fiche?.geste)?.base ?? fiche?.geste;
  const cote = TAEGEUK_IL_JANG.mouvements.find((m) => m.id === mouvement)?.cote;
  if (!cote) throw new Error(`séance : pas de côté pour le geste « ${id} »`);
  return cote;
}

/** Les répétitions d'une série, une par bruit. */
export const REPETITIONS = 10;
/** « Regarde » : un passage toutes les 5 s. */
export const PASSAGE = 5;
/** Aux bras, le geste part à ce temps de sa tranche (juge, 30/12) ; un coup de pied finit avec la sienne. */
export const DEPART_DES_BRAS = 0.8;
/** Entre deux passages de « Regarde », la fin s'efface puis le départ revient, jamais les deux poses mêlées. */
export const FONDU_REGARDE = 0.2;
/** L'élève est là, immobile et estompé, ce temps avant chaque bruit : on part avec lui, pas après. */
export const ELEVE_AVANT = 1.2;

export const COMPTE = Array.from({ length: REPETITIONS }, (_, i) => VOCABULAIRE.find((v) => v.categorie === 'compter' && v.fr === String(i + 1)).fftda);

const nomDe = (id) => VOCABULAIRE.find((v) => v.id === id).fftda;

/** « Marche sur place » : la première étape, et aussi ce qui remplace une étape passée ou précède une reprise après une longue pause. */
export const MARCHE = { mots: ['Marche', 'sur place'], dessous: 'Tranquille. Tu peux parler.' };

const MUR = 'Touche un mur si tu veux.';
const CHANGE = ['Change', 'de pied'];
const SOUFFLE = ['Souffle'];
const MISE_EN_ROUTE = [
  { id: 'marche', duree: 60, ...MARCHE },
  { id: 'epaules', duree: 40, mots: ['Roule', 'les épaules'], dessous: "Vers l'arrière, doucement." },
  { id: 'hanches', duree: 20, mots: ['Tourne', 'les hanches'], dessous: 'Mains sur les hanches, petits cercles.' },
  { id: 'autre-sens', duree: 20, mots: ['Autre', 'sens'], dessous: 'Petits cercles.' },
  { id: 'genoux', duree: 40, mots: ['Plie un peu', 'les genoux'], dessous: 'Puis remonte. Talons au sol.' },
  { id: 'marche-haute', duree: 60, mots: ['Marche,', 'genoux', 'plus hauts'], dessous: 'Sans forcer. Dos droit.' },
  { id: 'equilibre-1', duree: 15, mots: ['Tiens sur', 'un pied'], dessous: MUR },
  { id: 'equilibre-2', duree: 15, mots: CHANGE, dessous: MUR },
  { id: 'equilibre-3', duree: 15, mots: CHANGE, dessous: MUR },
  { id: 'equilibre-4', duree: 15, mots: CHANGE, dessous: MUR },
];

const AUTRE = { gauche: 'droite', droite: 'gauche' };
// « pied droit, bras droit » : l'adjectif s'accorde au masculin, la couleur et le côté restent « droite ».
const ADJECTIF = { gauche: 'gauche', droite: 'droit' };

/** Quand l'autre côté ne peut pas être montré (Bandal et Mireu sans 3D) : jamais « Regarde », « l'élève » ni « avec lui ». */
export const SANS_ELEVE = { mots: ["L'autre", 'jambe'], depart: 'Tu pars au bruit.' };
/** Et le dessous : la jambe, et cette ligne. */
export const deLAutreCote = (cote) => `De l'autre côté\u00a0: pied ${ADJECTIF[cote]}, jambe basse.`;

// Ce qui se lit à trois mètres en grand, le reste en petit, au-dessus ou dessous (juge, 30/12) : `loin` pour l'écran, la
// même phrase d'un trait pour la voix.
const aTroisMetres = (avant, grand, apres) => ({ dessous: [avant, grand, apres].filter(Boolean).join(' '), loin: { avant, grand, apres } });
const debout = aTroisMetres(null, 'Debout.', 'Tu pars avec lui, au bruit.');

// Pour un côté : « Regarde » sans bruit, « En place » sans bruit, puis la série au bruit.
function cote(partie, n, geste, { cote: c, passages, intervalle, regarde, place, serie }) {
  const commun = { partie, geste, cote: c };
  return [
    { id: `${partie}-regarder-${n}`, ...commun, duree: passages * PASSAGE, mots: ['Regarde,', 'ne bouge pas.'], dessous: regarde, regarder: true },
    { id: `${partie}-place-${n}`, ...commun, duree: 5, mots: ['En place'], ...place, place: true },
    { id: `${partie}-serie-${n}`, ...commun, duree: REPETITIONS * intervalle, mots: null, dessous: serie, loinDePlace: place.loin, serie: { intervalle } },
  ];
}

/** Les étapes de la séance, dans l'ordre, pour le bras et la jambe du jour (ids de fiche du Lexique). */
export function etapesDeLaSeance({ bras, jambe }) {
  const b = coteDuGeste(bras);
  const j = coteDuGeste(jambe);
  const leBras = (n, c, passages) => cote('bras', n, bras, {
    cote: c, passages, intervalle: 6,
    regarde: `Son pied ${ADJECTIF[c]}, son bras ${ADJECTIF[c]}.`,
    place: debout,
    serie: `Comme l'élève\u00a0: pied ${ADJECTIF[c]}, bras ${ADJECTIF[c]}.`,
  });
  const laJambe = (n, c, passages) => cote('jambe', n, jambe, {
    cote: c, passages, intervalle: 8,
    regarde: `Son pied ${ADJECTIF[c]}. Toi, vise plus bas que l'élève, sous la ceinture.`,
    place: aTroisMetres(null, `Pied ${ADJECTIF[AUTRE[c]]} devant.`, 'Tu pars avec lui, au bruit.'),
    serie: `Pied ${ADJECTIF[c]}, jambe basse.`,
  });
  return [
    ...MISE_EN_ROUTE.map((e) => ({ partie: 'route', ...e })),

    { id: 'bras-consigne', partie: 'bras', duree: 8, mots: nomDe(bras).split(' '), dessous: 'Au bruit\u00a0: un pas en avant, avec le geste.', geste: bras },
    ...leBras(1, b, 4),
    { id: 'bras-souffle-1', partie: 'bras', duree: 20, mots: SOUFFLE, ...aTroisMetres('Ensuite\u00a0:', "l'autre côté.", "Regarde d'abord.") },
    ...leBras(2, AUTRE[b], 3),
    { id: 'bras-souffle-2', partie: 'bras', duree: 30, mots: SOUFFLE, dessous: null },

    { id: 'jambe-consigne', partie: 'jambe', duree: 8, mots: nomDe(jambe).split(' '), dessous: 'Au bruit\u00a0: le coup de pied.', geste: jambe },
    ...laJambe(1, j, 4),
    { id: 'jambe-souffle-1', partie: 'jambe', duree: 30, mots: SOUFFLE, ...aTroisMetres('Ensuite\u00a0:', "l'autre jambe.", "Regarde d'abord.") },
    ...laJambe(2, AUTRE[j], 3),
    { id: 'jambe-souffle-2', partie: 'jambe', duree: 40, mots: SOUFFLE, dessous: null },

    { id: 'marche-douce', partie: 'souffler', duree: 60, mots: ['Marche', 'doucement'], dessous: null },
    { id: 'souffle-fin', partie: 'souffler', duree: 35, mots: SOUFFLE, dessous: 'Ensuite\u00a0: prends le téléphone et assieds-toi.' },
  ];
}

// ---- Les mots des écrans (contenu § 2 à 5). Ceux qui ne changent jamais sont écrits dans index.html. ----------------

/** Quand l'élève s'efface, coupé comme dans la maquette. */
export const REVIENS = { bras: ['Reviens'], jambe: ['Pose', 'le pied,', 'reviens'] };

const AVANT = {
  bras: 'Au bruit\u00a0: un pas en avant, avec le geste. Puis reviens à ta place, sans te presser.',
  jambe: 'Au bruit\u00a0: le coup de pied, puis pose le pied devant. Reviens à ta place, sans te presser.',
};
const QUART = "L'élève fait un quart de tour. Toi, avance tout droit.";
// Avant le bruit, l'élève tient la fin du geste d'avant (tous les bras sauf Ale Maki) : sans cette phrase, son bras tendu
// passe pour le geste à faire.
const GESTE_D_AVANT = "Avant le bruit, l'élève est encore dans le geste d'avant. Toi, attends debout, à ta place.";
const EN_PLUS = {
  'ale-maki': [QUART],
  'montong-an-maki': [GESTE_D_AVANT],
  'eulgoul-maki': [QUART, GESTE_D_AVANT],
  'ale-jileugui': [GESTE_D_AVANT],
  'montong-jileugui': [GESTE_D_AVANT],
  'eulgoul-jileugui': [GESTE_D_AVANT],
  'bandal-tchagui': ["Le pied d'appui tourne de 45°."],
  'mireu-tchagui': ['Pousse avec tout le dessous du pied.'],
};

/** La consigne du geste sur l'écran d'avant, trop longue pour être lue à trois mètres. */
export function consigneDAvant(id) {
  coteDuGeste(id); // un geste hors de la séance est refusé
  return [AVANT[id.endsWith('-tchagui') ? 'jambe' : 'bras'], ...(EN_PLUS[id] ?? [])].join(' ');
}

export const METS_TOI = 'Mets-toi en place';
export const ON_REPREND = 'On reprend\u00a0:';
export const onReprendAu = (rang) => `On reprend au ${rang}.`;

/**
 * Les deux lignes de la fin. « Passer » dans la mise en route ne retire rien (on marche à la place) : la séance reste de
 * 15 minutes ; ailleurs, on dit la durée tenue, arrondie à la minute.
 */
export function phraseDeFin({ passees, duree }) {
  if (passees.every((partie) => partie === 'route')) return ['Séance finie.', '15 minutes.'];
  const minutes = Math.round(duree / 60);
  return ['Séance finie.', `${minutes} minute${minutes > 1 ? 's' : ''}.`];
}

/** La ligne des questions à la fin. */
export function bonnesReponses(bons, total) {
  const s = bons > 1 ? 's' : '';
  return `${bons} bonne${s} réponse${s} sur ${total}`;
}

/**
 * La boucle de l'élève dans la séance : d'où à où elle joue, en secondes de chronologie depuis le début du mouvement. Ce sont
 * les bornes de la séance, pas celles de « Dis son nom » : au bruit, le coup finit le pied posé devant. Sans `fin`, la boucle
 * joue en entier. « Regarde » prend les mêmes. Ap Tchagui part de 0 (juge du geste, 29/12) : jambe tendue à 1,08 s.
 */
export const BORNES = {
  'ale-maki': { depart: 0 },
  'montong-an-maki': { depart: 0 },
  'eulgoul-maki': { depart: 0 },
  'ale-jileugui': { depart: 0.26 },
  'montong-jileugui': { depart: 0 },
  'eulgoul-jileugui': { depart: 0.26 },
  'ap-tchagui': { depart: 0, fin: 1.35 },
  'bandal-tchagui': { depart: 0, fin: 1.72 },
  'mireu-tchagui': { depart: 0, fin: 1.74 },
};
