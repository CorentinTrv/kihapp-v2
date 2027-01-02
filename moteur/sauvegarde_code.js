// Kihapp, moteur/sauvegarde_code.js (lot K9)
// ====================================================================
// Module PUR : ni hasard, ni horloge, ni DOM, ni stockage. L'état de l'élève et
// le jour sont passés par l'appelant, rien n'est écrit nulle part.
//
// Un code de sauvegarde tient en une ligne qu'on copie et qu'on recolle :
//   KIHAPP2-<état en JSON, en base64url>-<somme de 8 caractères>
// Le 2 du préfixe dit que le code vient de la V2 : l'app d'entraînement, qui ne lit
// que « KIHAPP1- », le refuse au lieu d'écraser sa progression. La V2 lit les deux,
// le contenu et la somme sont les mêmes. Pour revenir à l'ancienne app, on écrit le même code avec « KIHAPP1- ».
// Ce n'est pas le schéma de l'état (qui voyage dedans). La somme est un FNV-1a 32 bits du segment base64url : elle ne
// protège de rien d'hostile (le code est public, l'élève le recolle chez lui),
// elle détecte un code recopié de travers ou coupé en route.

import { lireBadge } from "./badges.js";
import { ajouterJours } from "./dates.js";
import { estUneNote } from "./leitner.js";
import { estVide, migrer } from "./stockage.js";

const PREFIXE = "KIHAPP2-";
/** Le préfixe que lit l'ancienne app (v25) : le seul à passer à encoder() pour un code qui y retourne. */
export const PREFIXE_ANCIENNE = "KIHAPP1-";
const PREFIXES_LUS = ["KIHAPP1-", "KIHAPP2-"]; // même longueur
// Dix ans d'usage plein font environ 100 000 caractères : au-delà de 300 000, ce n'est pas un code Kihapp.
const LONGUEUR_MAX = 300000;
const LONGUEUR_SOMME = 8;

const PAS_UN_CODE = "Ce n'est pas un code Kihapp.";
const TROP_LONG = "Ce code est trop long pour un code Kihapp.";
const ABIME = "Ce code est abîmé, recopie-le en entier.";
const PLUS_RECENT = "Ce code vient d'une version plus récente de Kihapp. Mets l'app à jour, puis recommence.";

// base64url : lettres, chiffres, - et _ ; jamais de =, + ni /.
const SEGMENT_VALIDE = /^[A-Za-z0-9_-]+$/;
const JOUR_VALIDE = /^\d{4}-\d{2}-\d{2}$/;

const echec = (message) => ({ ok: false, message });
const estUnObjet = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

// ---- Les valeurs d'un état (lot P1) -------------------------------------------------------------------------
// La somme ne protège pas d'une valeur abîmée : un code « juste » avec un élément à null viderait l'accueil après l'import.
// On refuse donc ce qui ferait planter un calcul ou mentir un écran, et rien de plus : une règle trop stricte ferait perdre
// une vraie sauvegarde. Id d'élément inconnu, champ de tête inconnu et `mission` abîmée passent, l'app les ignore ou les refait.

// Un jour 'AAAA-MM-JJ' qui existe au calendrier (le 31 février repasserait en mars).
const estUnJour = (v) => typeof v === "string" && JOUR_VALIDE.test(v) && ajouterJours(v, 0) === v;
const estUnEntier = (v) => Number.isInteger(v) && v >= 0;
const estUnNombre = (v) => Number.isFinite(v) && v >= 0;
const sontTous = (objet, test) => estUnObjet(objet) && Object.values(objet).every(test);
const estUneListe = (liste, test) => Array.isArray(liste) && liste.every(test);

// `p` peut manquer (anciens codes), `o` n'existe que pour un mot déjà dit à voix haute.
const estUnElement = (x) =>
  estUnObjet(x) && [1, 2, 3, 4, 5].includes(x.b) && estUnEntier(x.v) && estUnEntier(x.e) && estUnJour(x.d) &&
  (x.p === undefined || estUnJour(x.p)) && (x.o === undefined || estUneNote(x.o));

const estUnExamen = (x) =>
  estUnObjet(x) && estUnJour(x.le) && estUneListe(x.mots, (mot) => typeof mot === "string") && estUneListe(x.notes, estUneNote);

const estUnDefi = (defis) =>
  estUnObjet(defis) && sontTous(defis.records, (parMode) => sontTous(parMode, estUnNombre)) &&
  (defis.jour === null || (estUnObjet(defis.jour) && estUnJour(defis.jour.le) && estUnNombre(defis.jour.points) && estUnEntier(defis.jour.justes)));

// `defis` existe à partir du schéma 2, `examens` à partir du 3 : avant, la migration les crée.
const sontValides = ({ schema, elements, jours, record, reglages, defis, examens }) =>
  sontTous(elements, estUnElement) &&
  estUnObjet(jours) && Object.entries(jours).every(([jour, marque]) => estUnJour(jour) && ["l", "c", "lc"].includes(marque)) &&
  (record === undefined || estUnEntier(record)) &&
  (reglages === undefined || estUnObjet(reglages)) &&
  (schema < 2 || estUnDefi(defis)) &&
  (schema < 3 || estUneListe(examens, estUnExamen));

/** FNV-1a 32 bits d'un texte ASCII, en 8 caractères hexadécimaux. */
export function sommeFnv(texte) {
  let hachage = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    hachage ^= texte.charCodeAt(i);
    hachage = Math.imul(hachage, 0x01000193);
  }
  return (hachage >>> 0).toString(16).padStart(LONGUEUR_SOMME, "0");
}

// Le JSON passe par UTF-8 (TextEncoder) avant le base64 : btoa seul casserait le hangeul.
function versBase64url(texte) {
  let binaire = "";
  for (const octet of new TextEncoder().encode(texte)) binaire += String.fromCharCode(octet);
  return btoa(binaire).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

// Lève si le segment n'est pas du base64 ou si les octets ne sont pas de l'UTF-8 valide.
function depuisBase64url(segment) {
  const base64 = segment.replaceAll("-", "+").replaceAll("_", "/");
  const binaire = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  const octets = Uint8Array.from(binaire, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(octets);
}

/** Le code de sauvegarde de cet état, daté du jour `aujourdhui` ('AAAA-MM-JJ'). */
export function encoder(etat, aujourdhui, prefixe = PREFIXE) {
  const segment = versBase64url(JSON.stringify({ etat, le: aujourdhui }));
  return `${prefixe}${segment}-${sommeFnv(segment)}`;
}

const pluriel = (n, un, plusieurs) => `${n} ${n === 1 ? un : plusieurs}`;

const jourEtMois = (jour) => {
  const [, mois, j] = jour.split("-");
  return `${j}/${mois}`;
};

// Le jour le plus tardif où l'élève a fait quelque chose : série, mot revu (jamais la date à revoir), examen, Défi du jour.
// Un champ absent (anciens schémas) ou null (progression abîmée) ne compte pas ; sans aucune date, undefined.
function derniereActivite({ elements, jours, examens, defis }) {
  const dates = [
    ...Object.keys(jours ?? {}), ...Object.values(elements ?? {}).map((x) => x?.d), ...(examens ?? []).map((x) => x?.le), defis?.jour?.le,
  ];
  return dates.filter(Boolean).sort().at(-1);
}

/**
 * Ce que contient une progression : « 45 éléments travaillés, record de 9 jours, dernière activité le 03/01 » (sans record
 * s'il est nul, sans date s'il n'y en a aucune), ou « rien encore ».
 */
export function mesure(etat) {
  if (estVide(etat)) return "rien encore";
  const record = etat.record ? `record de ${pluriel(etat.record, "jour", "jours")}` : "";
  const jour = derniereActivite(etat);
  const travailles = Object.keys(etat.elements ?? {}).length;
  const vus = Object.keys(etat.badges ?? {}).length;
  // Des badges sans un seul élément (gagnés en leçon ou avec « Et après ? ») : « 0 éléments travaillés » les taisait.
  return [
    travailles === 0 && vus > 0
      ? pluriel(vus, "mouvement travaillé", "mouvements travaillés")
      : pluriel(travailles, "élément travaillé", "éléments travaillés"),
    record,
    jour ? `dernière activité le ${jourEtMois(jour)}` : "",
  ].filter(Boolean).join(", ");
}

// ---- Ce que l'une a et que l'autre n'a pas ----------------------------------------------------------------------

// L'historique des examens garde les 30 derniers (MAX_EXAMENS, moteur/examen_blanc.js). Recopié ici : l'importer
// ferait une boucle (examen_blanc → defi → sauvegarde_code). Un test les compare.
const EXAMENS_GARDES = 30;
const CHAMPS_D_UN_MOT = ["b", "p", "e", "d", "o"]; // `v`, le nombre de vues, est jugé à part

const joursPerdus = (ici, autre) =>
  Object.entries(ici).filter(([jour, marque]) => [...(marque ?? "")].some((type) => !(autre[jour] ?? "").includes(type))).length;

const motsPerdus = (ici, autre) =>
  Object.entries(ici).filter(([id, mot]) => {
    const la = autre[id];
    return mot && (!la || mot.v > la.v || (mot.v === la.v && CHAMPS_D_UN_MOT.some((c) => mot[c] !== la[c])));
  }).length;

// Deux examens identiques comptent pour deux. Quand l'autre en a déjà 30, ceux d'ici qui sont aussi anciens que son plus
// ancien sont sortis tout seuls : ce n'est pas une perte.
function examensPerdus(ici, autre) {
  const cle = (x) => JSON.stringify([x.le, x.mots, x.notes, x.sur]);
  const restants = new Map();
  for (const x of autre) restants.set(cle(x), (restants.get(cle(x)) ?? 0) + 1);
  const limite = autre.length >= EXAMENS_GARDES ? autre.map((x) => x.le).sort()[0] : "";
  return ici.filter(Boolean).filter((x) => {
    const n = restants.get(cle(x)) ?? 0;
    if (n > 0) restants.set(cle(x), n - 1);
    return n === 0 && x.le > limite;
  }).length;
}

// Les records de Chrono et de Sans-faute comptent un par un. Le Défi du jour compte pour un seul, qu'il s'agisse de son
// record ou de la partie du jour.
function defisPerdus(ici, autre) {
  const plusHauts = (mode) =>
    Object.entries(ici?.records?.[mode] ?? {}).filter(([sel, score]) => score > (autre?.records?.[mode]?.[sel] ?? 0)).length;
  const [a, b] = [ici?.jour, autre?.jour];
  const partie = Boolean(a) && (!b || a.le > b.le || (a.le === b.le && a.points > b.points));
  return plusHauts("chrono") + plusHauts("sans-faute") + (partie || plusHauts("jour") > 0 ? 1 : 0);
}

// Les mouvements dont les badges ont plus de jours ici. Un code sans champ `badges` les laisse en place (ecrans/session.js) :
// il n'en manque alors aucun.
const badgesPerdus = (ici, autre) =>
  autre.badges == null ? 0 : Object.keys(ici.badges ?? {}).filter((id) => lireBadge(ici, id).n > lireBadge(autre, id).n).length;

/**
 * Ce que la progression `ici` a et que `autre` n'a pas, donc ce que l'on perdrait en remplaçant `ici` par `autre` :
 * { jours, mots, examens, defis, badges }. Un champ absent ou null vaut vide (pour `badges` de `autre` : gardés).
 */
export function manque(ici, autre) {
  return {
    jours: joursPerdus(ici.jours ?? {}, autre.jours ?? {}),
    mots: motsPerdus(ici.elements ?? {}, autre.elements ?? {}),
    examens: examensPerdus(ici.examens ?? [], autre.examens ?? []),
    defis: defisPerdus(ici.defis, autre.defis),
    badges: badgesPerdus(ici, autre),
  };
}

/**
 * « 1 jour, 8 mots, 1 examen et 2 Défis », les mouvements en dernier : seulement ce qui n'est pas nul, ou "". Chiffre et mot
 * ne se coupent pas. `badges` se dit « mouvements » : un badge n'existe qu'à partir de 50 jours, l'élève n'en a peut-être
 * vu aucun.
 */
export function nommerLeManque({ jours, mots, examens, defis, badges }) {
  const noms = [[jours, "jour", "jours"], [mots, "mot", "mots"], [examens, "examen", "examens"], [defis, "Défi", "Défis"], [badges, "mouvement", "mouvements"]]
    .filter(([n]) => n > 0)
    .map(([n, un, plusieurs]) => pluriel(n, un, plusieurs).replace(" ", "\u00a0"));
  return noms.length < 2 ? noms.join("") : `${noms.slice(0, -1).join(", ")} et ${noms.at(-1)}`;
}

/** Les mêmes contrôles qu'un code collé, pour une progression déjà lue : schéma connu et valeurs saines. */
export function estUneProgression(etat, schemaConnu) {
  return estUnObjet(etat) && Number.isInteger(etat.schema) && etat.schema >= 0 && etat.schema <= schemaConnu && sontValides(etat);
}

function resumer(etat, le) {
  return `${mesure(etat)}, sauvegardé le ${jourEtMois(le)}.`;
}

/**
 * Lit un code collé. Rend { ok: true, etat, le, resume } ou { ok: false, message }.
 * Les espaces et retours à la ligne sont ignorés (un copier-coller depuis Notes
 * en ajoute). L'état rendu est tel qu'il a été sauvegardé : si son schéma est plus
 * ancien que `schemaConnu`, la migration revient à l'appelant. Ne lève jamais.
 */
export function decoder(code, schemaConnu) {
  if (typeof code !== "string") return echec(PAS_UN_CODE);
  if (code.length > LONGUEUR_MAX) return echec(TROP_LONG); // avant tout calcul
  const net = code.replace(/\s+/g, "");
  if (!PREFIXES_LUS.some((p) => net.startsWith(p))) return echec(PAS_UN_CODE);

  // La somme est faite de caractères hexadécimaux : elle se prend par la fin, car
  // le tiret fait partie de l'alphabet base64url.
  const reste = net.slice(PREFIXE.length);
  const segment = reste.slice(0, -(LONGUEUR_SOMME + 1));
  const somme = reste.slice(-LONGUEUR_SOMME);
  if (reste.at(-(LONGUEUR_SOMME + 1)) !== "-" || !SEGMENT_VALIDE.test(segment) || somme !== sommeFnv(segment)) {
    return echec(ABIME);
  }

  let contenu;
  try {
    contenu = JSON.parse(depuisBase64url(segment));
  } catch {
    return echec(ABIME);
  }
  const { etat, le } = estUnObjet(contenu) ? contenu : {};
  if (!Number.isInteger(etat?.schema) || etat.schema < 0 || !estUnJour(le)) return echec(ABIME);
  if (etat.schema > schemaConnu) return echec(PLUS_RECENT);
  // Après PLUS_RECENT : une version d'après a pu changer la forme d'une valeur.
  if (!sontValides(etat)) return echec(ABIME);

  // Le résumé se calcule sur l'état migré ; l'état rendu reste tel qu'il a été sauvegardé.
  return { ok: true, etat, le, resume: resumer(migrer(etat), le) };
}
