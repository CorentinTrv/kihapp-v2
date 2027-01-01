// Kihapp 2, ecrans/seance.js : l'écran #seance, la séance de 15 minutes, debout, le téléphone posé à trois mètres.
// Ce qu'on fait et combien de temps : contenu/seance.js et moteur/seance_plan.js. Le temps qui passe : moteur/seance_lecteur.js.
// Ici : ce qui se voit à un instant (vueDeTravail, sans rien du navigateur), puis l'écran, le son et les gestes du doigt.
// Au bout du temps viennent les questions (seance_plan.js, questionsDeLaSeance), puis la fin.
//
// Les états : avant, attente (le son et la 3D s'apprêtent), travail, pause, mal (« J'ai mal »), question, fin. À retenir :
//  - rien n'est écrit : ni progression, ni jour de série, ni « dernière séance » ;
//  - tout ce qui coupe la séance passe par interrompre() : page cachée, téléphone figé, son perdu, autre écran ;
//  - l'élève ne joue qu'une fois par bruit (cadreEnBoucle, uneFois) et attend, estompé, son départ ; le premier dessin en 3D,
//    qui fige la page, se fait sur l'écran d'avant, sans rien montrer ;
//  - pour l'autre côté, jamais une image de fichier : le corps est retourné (animation/autre_cote.js), et s'il ne peut pas
//    être montré, des mots, jamais un cadre vide ni « Regarde ».
//
// afficherSeance(racine) : à chaque affichage, une séance neuve, sur l'écran d'avant. arreterSeance() : en quittant l'écran.

import { autreCote, enMiroir } from '../animation/autre_cote.js';
import { chronologieDeTechnique, techniqueEnPoomsae } from '../animation/techniques.js';
import { coupEnBoucle } from '../coups/coups.js';
import { FICHES, GESTES } from '../contenu/dis_son_nom.js';
import { motDeLaFiche } from '../contenu/images.js';
import {
  BORNES, bonnesReponses, COMPTE, consigneDAvant, coteDuGeste, deLAutreCote, DEPART_DES_BRAS, ELEVE_AVANT, FONDU_REGARDE,
  MARCHE, METS_TOI, ON_REPREND, onReprendAu, PARTIES, PASSAGE, phraseDeFin, REPETITIONS, REVIENS, SANS_ELEVE,
} from '../contenu/seance.js';
import { TAEGEUK_IL_JANG } from '../contenu/taegeuk_il_jang.js';
import { TECHNIQUES } from '../contenu/techniques.js';
import { creerAlea } from '../moteur/aleatoire.js';
import { figeDepuisTropLongtemps } from '../moteur/dictee_seance.js';
import { choisirFigure } from '../moteur/figure.js';
import { composerSerie } from '../moteur/dis_son_nom.js';
import { avancer, commencer, finir, passer, pause, reprendre, bilan } from '../moteur/seance_lecteur.js';
import { planDeLaSeance, questionsDeLaSeance, tirerLesGestes } from '../moteur/seance_plan.js';
import { CADRES, cameraDeLImage } from '../personnage/camera.js';
import { chronologieDesPaumes } from '../personnage/paumes.js';
import { corriger, detailDuNom, poserLeGeste, reserverSousLeBandeau } from './dis_son_nom.js';
import { ecranPeutSEteindre, garderLEcranAllume, rendreLEcran } from './ecran_allume.js';
import { arreterLeMot } from './ecouter.js';
import { aWebgl2, cadreEnBoucle, chargerLaFigure, chronoIlJang, montreLEleve, mouvementReduit, poserLImage } from './gestes.js';
import { creer, figurePreferee, graineNeuve } from './session.js';
import { creerSonDuBruit } from './son_du_bruit.js';

const GARDE_MS = 400; // après un écran changé au doigt, le second appui d'un double appui ne compte pas
const ATTENTE_3D_S = 3; // « commencer » attend le premier dessin en 3D au plus ce temps, puis images fixes toute la séance
const ATTENTE_SON_S = 1; // et le son au plus ce temps après le toucher : le premier bruit ne se perd pas
const ESSAI_DU_SON_APRES_PERTE = 3; // comme la dictée : un son perdu aussitôt après « Reprendre » n'est pas revenu
const REVIENS_BRAS = 3.8; // secondes après le bruit, au plus (contenu, § 2) : quand l'élève bouge, à la fin de sa
const REVIENS_JAMBE = 3; //   boucle si elle finit avant, jamais un tapis vide en attendant
const LARGE_MIN = 1.62; // mètres visibles en largeur autour de l'élève, pour qu'un coup de pied ne soit pas coupé
const RECUL_ETROIT = { 'eulgoul-maki': 1.06 }; // sous 360 de large, ses orteils passaient sous le bord du tapis
const INDICES = Object.keys(PARTIES);

// ---- Ce qui se voit à un instant (pur) -------------------------------------------------------------------------------

/** Le coup de pied en boucle de coups/coups.js, ou null s'il ne connaît pas ce geste. */
export const coupDuGeste = (id) => {
  try {
    return coupEnBoucle(id);
  } catch (erreur) {
    if (!erreur.message.includes('inconnu')) throw erreur;
    return null;
  }
};

/**
 * La boucle de l'élève pour un geste (id de fiche du Lexique) : { id, options, devant }, ce que lit cadreEnBoucle. Un coup de
 * pied que coups/coups.js connaît y prend son mouvement ; les autres gestes, la chronologie de leur fiche. Les bornes sont
 * celles de la séance (contenu/seance.js) ; `devant`, le cadrage, vient de « Dis son nom ». La séance seule garde le miroir,
 * on y suit l'élève : le côté montré passe en miroir, `autre` le retourne (animation/autre_cote.js).
 */
export function boucleDuGeste(geste, { autre = false } = {}) {
  const fiche = FICHES.get(geste);
  const coup = coupDuGeste(geste);
  const bornes = BORNES[geste];
  if (!fiche || !bornes) throw new Error(`séance : pas de boucle pour le geste « ${geste} »`);
  const { depart, fin } = bornes;
  const { devant } = GESTES.find((g) => g.id === geste);
  const voir = autre ? autreCote : enMiroir;
  if (coup) return { id: geste, options: { chrono: coup, depart, fin, voir }, devant };
  const t = TECHNIQUES.find((x) => x.id === fiche.geste);
  const options = { chrono: t && chronologieDeTechnique(t.id), source: t && techniqueEnPoomsae(t.id), vue: fiche.vue ?? t?.vue, image: fiche.image, depart, fin, voir };
  return { id: fiche.geste, options, devant };
}

const dureeDe = (plan, partie) => {
  const etapes = plan.filter((e) => e.partie === partie);
  const debut = etapes[0].debut, fin = etapes.at(-1).debut + etapes.at(-1).duree;
  return { debut, fin };
};

// Les barres du haut : pleine avant la partie en cours, vide après.
function avance(plan, partie, pos) {
  const i = INDICES.indexOf(partie);
  const { debut, fin } = dureeDe(plan, partie);
  return INDICES.map((_, k) => (k < i ? 1 : k > i ? 0 : Math.min(1, Math.max(0, (pos - debut) / (fin - debut)))));
}

const secondes = (s) => Math.ceil(s - 0.001);

// « Comme l'élève : pied droit, bras droit. » : ce qui précède les deux points en petit, puis un membre par ligne.
function phraseDuCote(etape) {
  const [prefixe, reste] = etape.dessous.includes(': ') ? etape.dessous.split(/(?<=:) /) : [null, etape.dessous];
  return { prefixe, membres: reste.split(/(?<=,) /), cote: etape.cote, jambe: etape.partie === 'jambe' };
}

// Le bloc d'« En place » : sans image, l'élève ne part avec personne.
const blocDePlace = (loin, sansImage) => (sansImage ? { ...loin, apres: SANS_ELEVE.depart } : loin);
// La série garde sous le tapis la place de ce bloc : sa phrase peut rétrécir, le tapis ne bouge pas au bruit.
function dessousDeSerie(etape, sansImage = false) {
  const dite = sansImage ? { ...etape, dessous: deLAutreCote(etape.cote) } : etape;
  return { phrase: phraseDuCote(dite), reserve: { loin: blocDePlace(etape.loinDePlace, sansImage) } };
}

/**
 * L'écran de travail à l'instant `t` (secondes du téléphone), d'après le lecteur. `dureeBoucle` : la durée d'un passage de
 * l'élève quand il bouge, sinon null. `sansImage` : le côté de l'étape ne peut être montré ni par l'élève ni par ses bâtons.
 * Cadre « eleve » : `passage` null, l'élève tient sa pose de départ (`estompe` avant un bruit) ; sinon un passage neuf à
 * jouer à chaque nouvelle valeur.
 */
export function vueDeTravail(lecteur, t, { dureeBoucle = null, sansImage = false } = {}) {
  const { plan } = lecteur;
  const etape = plan[lecteur.i];
  const partie = etape.partie;
  const base = {
    id: etape.id, partie, indice: INDICES.indexOf(partie), titre: PARTIES[partie], geste: etape.geste ?? null, cote: etape.cote ?? null,
    cadre: 'mots', mots: null, temps: null, dessous: null, passer: false, faits: null, pas: null, part: 0,
  };
  const marche = lecteur.ajout;
  // Avant un bruit de série (le premier après « Mets-toi en place », ou la marche), l'élève est déjà là.
  const departSerie = (reste) => etape.serie && !sansImage && reste <= ELEVE_AVANT + 1e-6;
  const attend = { cadre: 'eleve', classe: 'bouge', estompe: true, passage: null, mots: null };
  if (t < (marche ? marche.debut : lecteur.depart) - 1e-6) {
    const reste = (marche ? marche.debut : lecteur.depart) - t;
    const vue = { ...base, avance: avance(plan, partie, lecteur.reprise), cadre: 'decompte', mots: [METS_TOI], chiffre: secondes(reste), annonce: METS_TOI };
    return !marche && departSerie(reste) ? { ...vue, ...attend, chiffre: null, dessous: dessousDeSerie(etape) } : vue;
  }
  if (marche && t < marche.fin - 1e-6) {
    const vue = {
      ...base, classe: 'route', avance: avance(plan, partie, lecteur.reprise), mots: MARCHE.mots, temps: secondes(marche.fin - t),
      dessous: { ligne: MARCHE.dessous }, part: 1 - (marche.fin - t) / (marche.fin - marche.debut),
      annonce: `${MARCHE.mots.join(' ')}. ${MARCHE.dessous}`,
    };
    return departSerie(marche.fin - t) ? { ...vue, ...attend, temps: null, dessous: dessousDeSerie(etape) } : vue;
  }
  const pos = Math.max(t, lecteur.depart) - lecteur.zero;
  const s = Math.min(Math.max(0, pos - etape.debut), etape.duree);
  const vue = {
    ...base, avance: avance(plan, partie, pos), passer: etape.passer !== null, part: s / etape.duree,
    temps: secondes(etape.duree - s), dessous: etape.loin ? { loin: etape.loin } : etape.dessous ? { ligne: etape.dessous } : null,
    mots: etape.mots, classe: etape.mots?.[0] === 'Souffle' ? 'mot souffle' : partie === 'route' || partie === 'souffler' ? 'route' : 'mot',
    annonce: [etape.mots?.join(' '), etape.dessous].filter(Boolean).join(' '),
  };
  if (etape.serie) return vueDeSerie(vue, etape, s, { dureeBoucle, sansImage });
  if (etape.regarder) return sansImage ? vueSansEleve(vue, etape) : vueDeRegard(vue, etape, s, dureeBoucle);
  // Au « Souffle » entre deux côtés, `sansImage` parle du côté qui suit : rien à regarder, on ne le demande pas.
  if (!etape.place && sansImage && etape.loin) {
    const loin = { ...etape.loin, apres: null };
    return { ...vue, dessous: { loin }, annonce: `${etape.mots.join(' ')} ${loin.avant} ${loin.grand}` };
  }
  if (!etape.place) return vue;
  // « En place » garde sous le tapis la hauteur du côté de la série qui suit : le tapis ne rétrécit pas au premier bruit.
  const serie = plan[lecteur.i + 1];
  if (sansImage) {
    const loin = blocDePlace(etape.loin, true);
    return { ...vue, dessous: { loin, reserve: phraseDuCote({ ...serie, dessous: deLAutreCote(serie.cote) }) }, annonce: `${etape.mots.join(' ')} ${loin.grand} ${loin.apres}` };
  }
  const place = { ...vue, dessous: { ...vue.dessous, reserve: phraseDuCote(serie) } };
  return s >= etape.duree - ELEVE_AVANT - 1e-6 ? { ...place, ...attend } : place;
}

// Un passage toutes les 5 s : le départ tenu, puis le geste (aux bras à heure fixe, un coup de pied finit avec sa tranche).
// `fondu` : l'opacité de l'élève, qui s'efface à la fin d'une tranche et revient au départ de la suivante.
function vueDeRegard(vue, etape, s, dureeBoucle) {
  const k = Math.floor(s / PASSAGE + 1e-6), d = s - k * PASSAGE;
  const depart = etape.partie === 'bras' ? DEPART_DES_BRAS : PASSAGE - dureeBoucle;
  const joue = dureeBoucle !== null && d >= depart - 1e-6;
  const revient = k > 0 ? d / FONDU_REGARDE : 1, sEfface = k < etape.duree / PASSAGE - 1 ? (PASSAGE - d) / FONDU_REGARDE : 1;
  const fondu = dureeBoucle === null ? 1 : Math.max(0, Math.min(1, revient, sEfface));
  return { ...vue, cadre: 'eleve', classe: 'regarde', mots: null, estompe: false, passage: joue ? k : null, fondu, dessous: { grand: etape.mots, ligne: etape.dessous } };
}

// « Regarde » quand rien ne peut être montré : la jambe en grand sur le tapis, et de quel pied.
function vueSansEleve(vue, etape) {
  const ligne = deLAutreCote(etape.cote);
  return { ...vue, classe: 'mot', mots: SANS_ELEVE.mots, dessous: { ligne }, annonce: `${SANS_ELEVE.mots.join(' ')}. ${ligne}` };
}

// Dix répétitions, une par bruit : au bruit l'élève part, puis « Reviens », puis il attend, estompé, le bruit suivant.
function vueDeSerie(vue, etape, s, { dureeBoucle, sansImage }) {
  const { intervalle } = etape.serie;
  const rang = Math.min(REPETITIONS, Math.floor(s / intervalle + 1e-6) + 1);
  const depuis = s - (rang - 1) * intervalle;
  const auPlus = etape.partie === 'bras' ? REVIENS_BRAS : REVIENS_JAMBE;
  const approche = !sansImage && rang < REPETITIONS && depuis >= intervalle - ELEVE_AVANT - 1e-6;
  const reviens = !approche && depuis >= Math.min(dureeBoucle || auPlus, auPlus) - 1e-6;
  const commun = {
    ...vue, temps: null, rang, faits: rang, pas: REPETITIONS, mots: null, reviens, estompe: approche,
    dessous: dessousDeSerie(etape, sansImage),
    compte: { n: rang, mot: COMPTE[rang - 1] }, nom: motDeLaFiche({ mot: etape.geste }).fftda,
    annonce: `${motDeLaFiche({ mot: etape.geste }).fftda}. ${etape.dessous}`,
  };
  if (reviens) return { ...commun, classe: 'mot', mots: REVIENS[etape.partie] };
  if (sansImage) return { ...commun, classe: 'seul', cadre: 'chiffre', compte: null, chiffre: rang, sousChiffre: COMPTE[rang - 1] };
  return { ...commun, classe: 'bouge', cadre: 'eleve', passage: approche ? null : rang };
}

/** Sur l'écran « En pause » : d'où l'élève repart. */
export function repriseDeSeance(lecteur, { sansImage = false } = {}) {
  if (lecteur.rang !== null) return onReprendAu(lecteur.rang);
  const etape = lecteur.plan[lecteur.i];
  return `${ON_REPREND} ${(sansImage && etape.regarder ? SANS_ELEVE.mots : etape.mots).join(' ')}`;
}

// ---- L'écran ----------------------------------------------------------------------------------------------------------

let ecran = null; // la section branchée (une seule dans l'app)
let ou = 'hors';
let gestes = null; // { bras, jambe } tirés à l'ouverture ; gardés pour ne jamais retomber deux fois de suite sur le même
let alea = null;
let lecteur = null;
let planDuJour = null; // fait au toucher de « commencer », montré tel quel pendant l'attente
let toucheA = 0; // l'instant (s) du toucher de « commencer »
let depuisMs = -Infinity; // le dernier écran changé au doigt
let apresDepart = false; // … par « commencer » ou « Reprendre » : « J'ai mal » ignore alors aussi le second appui
let dernierTic = 0;
let debutDuSon = 0;
let perteDuSon = false;
let repriseApresPerte = null;
let tic = null;
let image = null;
let dernierDessin = '';
let chaud = false; // le premier dessin en 3D est fait
let besoinDe3D = false;
let sansEleve = false; // la 3D n'était pas prête : images fixes pour toute la séance
let figure = null;
let paumesIlJang = null;
let boucle = null; // { cle, taille, tenir, lancer, duree, tenue } : l'élève du geste et du côté en cours
let rangJoue = null;
let chauffage = null;
let questions = [], rangQ = 0, bons = 0;
const leSon = creerSonDuBruit();

const maintenant = () => performance.now() / 1000;
const $ = (selecteur) => ecran.querySelector(selecteur);

const PAGES = { avant: 'avant', attente: 'travail', travail: 'travail', pause: 'pause', mal: 'mal', question: 'question', fin: 'fin' };

// Change d'écran. `doigt` : c'est un appui qui l'a demandé, le second appui d'un double appui ne doit pas compter.
function montrer(nouveau, { doigt = true, depart = false } = {}) {
  ou = nouveau;
  if (doigt) [depuisMs, apresDepart] = [performance.now(), depart];
  for (const page of new Set(Object.values(PAGES))) $(`#sea-${page}`).hidden = PAGES[ou] !== page;
  for (const p of ecran.querySelectorAll('.sea-eteint')) p.hidden = !ecranPeutSEteindre();
  window.scrollTo(0, 0);
  $(`#sea-${PAGES[ou]} h2`)?.focus({ preventScroll: true });
}

const majEteint = () => { for (const p of ecran.querySelectorAll('.sea-eteint')) p.hidden = !ecranPeutSEteindre(); };

// ---- L'écran d'avant ----

function poserLesImages(zone, geste) {
  const fiche = FICHES.get(geste);
  if (fiche.images) {
    zone.replaceChildren(...fiche.images.map(({ fichier }, n) => {
      const figureEl = creer('figure');
      const cadre = creer('span', 'geste-image');
      poserLImage(cadre, fichier, () => '', true);
      const numero = creer('b', null, String(n + 1));
      numero.setAttribute('aria-hidden', 'true');
      figureEl.append(cadre, numero); // sans légende : illisible à trois mètres
      return figureEl;
    }));
    return;
  }
  const cadre = creer('span', 'geste-image');
  poserLImage(cadre, fiche.image, () => '', true);
  zone.replaceChildren(cadre);
}

function poserLEcranDAvant() {
  for (const [partie, geste] of Object.entries(gestes)) {
    const ligne = $(`.sea-gestes [data-partie="${partie}"]`);
    const nom = motDeLaFiche({ mot: geste }).fftda;
    ligne.querySelector('.sea-geste-nom').textContent = nom;
    ligne.querySelector('.sea-consigne').textContent = consigneDAvant(geste);
    ligne.querySelector('.sea-changer').setAttribute('aria-label', `Changer : ${nom}`);
    const vignette = creer('span', 'geste-image');
    const fiche = FICHES.get(geste);
    poserLImage(vignette, fiche.images ? fiche.images[1].fichier : fiche.image, () => '', true);
    ligne.querySelector('.sea-vignette').replaceChildren(vignette);
  }
}

function changer(partie) {
  const tire = tirerLesGestes(alea, gestes);
  gestes = { ...gestes, [partie]: tire[partie] };
  poserLEcranDAvant();
  prechargerLesImages();
}

// Un dessin caché n'est exécuté qu'au premier dessin montré, qui fige alors la page près d'une seconde. Lire un point
// attend la fin du dessin : ce temps se paie ici, sur l'écran d'avant, où rien ne sonne.
function finirLeDessin(zone) {
  const gl = zone.querySelector('canvas')?.getContext('webgl2');
  gl?.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
}

// Le premier dessin en 3D prépare les shaders et fige la page : il se fait ici, dans un cadre caché de l'écran d'avant.
function chauffer() {
  clearTimeout(chauffage);
  chaud = false;
  besoinDe3D = montreLEleve() && aWebgl2() && !mouvementReduit();
  if (!besoinDe3D) return;
  chargerLaFigure().then((f) => {
    if (!f || ou === 'hors') return;
    figure = f;
    f.preparer();
    paumesIlJang ||= chronologieDesPaumes(TAEGEUK_IL_JANG);
    const essayer = () => {
      if (ou !== 'avant' && ou !== 'attente') return;
      const zone = $('#sea-chauffe');
      chaud = f.prete() && f.image(zone, chronoIlJang, 0.1, { paumes: paumesIlJang, camera: (x) => cameraDeLImage({ off: 100, el: 6, flip: true }, x, CADRES.gestes), commeLImage: true });
      if (!chaud) chauffage = setTimeout(essayer, 50);
      else {
        finirLeDessin(zone);
        f.rendre(zone);
      }
    };
    essayer();
  });
}

// ---- Le départ, la pause, la fin ----

function arreterLesBoucles() {
  clearInterval(tic);
  cancelAnimationFrame(image);
  tic = image = null;
}

function couperLeSonEtLEcran() {
  arreterLesBoucles();
  leSon.fermer();
  rendreLEcran();
}

function lancerLesBoucles() {
  arreterLesBoucles();
  dernierDessin = '';
  tic = setInterval(tourner, 100);
  const dessiner = () => {
    image = requestAnimationFrame(dessiner);
    tourner();
    if (ou === 'travail' || ou === 'attente') peindre();
  };
  dessiner();
}

// « commencer » : le son et le verrou d'écran se demandent dans le toucher ; le temps part quand le son est accroché et la
// 3D prête, au plus tard une seconde après pour le son, trois pour la 3D.
function partir() {
  leSon.ouvrir();
  garderLEcranAllume(majEteint);
  toucheA = debutDuSon = dernierTic = maintenant();
  lecteur = null;
  planDuJour = planDeLaSeance(gestes);
  perteDuSon = false;
  repriseApresPerte = null;
  boucle = null;
  rangJoue = null;
  montrer('attente', { depart: true });
  lancerLesBoucles();
}

function essayerDePartir(t) {
  leSon.suivre(t, { depart: t });
  const son = !leSon.attend() || t - toucheA >= ATTENTE_SON_S;
  const eleve = !besoinDe3D || chaud || t - toucheA >= ATTENTE_3D_S;
  if (!son || !eleve) return;
  sansEleve = besoinDe3D && !chaud;
  clearTimeout(chauffage);
  lecteur = commencer(planDuJour, t + 0.02);
  dernierTic = t;
  ou = 'travail';
}

// Programme les bruits qui tombent dans la demi-seconde à venir.
function tourner() {
  const t = maintenant();
  if (ou === 'attente') return essayerDePartir(t);
  if (ou !== 'travail') return;
  if (figeDepuisTropLongtemps(dernierTic, t)) return interrompre();
  // « Mets-toi en place » est muet.
  if (leSon.suivre(t, { depart: t, repriseApresPerte, essaiApresPerte: ESSAI_DU_SON_APRES_PERTE })) {
    perteDuSon = true;
    return interrompre();
  }
  dernierTic = t;
  const { lecteur: apres, aProgrammer, fige } = avancer(lecteur, t);
  if (fige) return interrompre();
  lecteur = apres;
  for (const b of aProgrammer) leSon.claquer(b.son, b.quand);
  if (lecteur.etat === 'fini') finirLaSeance();
}

// Page cachée, téléphone figé, son perdu, autre écran, « Pause » : tout s'arrête, rien ne repartira seul.
function interrompre({ doigt = false } = {}) {
  if (ou === 'attente') {
    couperLeSonEtLEcran();
    return montrer('avant', { doigt });
  }
  if (ou !== 'travail') return;
  lecteur = pause(lecteur, maintenant(), Date.now());
  if (lecteur.etat === 'fini') return finirLaSeance();
  couperLeSonEtLEcran();
  montrerLaPause({ doigt });
}

function montrerLaPause({ doigt }) {
  $('#sea-reprise').textContent = repriseDeSeance(lecteur, { sansImage: sansImageDe(lecteur.plan[lecteur.i]) });
  montrer('pause', { doigt });
}

function repartir() {
  const t = maintenant();
  leSon.ouvrir();
  garderLEcranAllume(majEteint);
  lecteur = reprendre(lecteur, t, Date.now());
  repriseApresPerte = perteDuSon ? t : null;
  perteDuSon = false;
  dernierTic = debutDuSon = t;
  boucle = null;
  rangJoue = null;
  montrer('travail', { depart: true });
  lancerLesBoucles();
}

function jaiMal() {
  if (ou === 'attente') lecteur = null;
  else if (ou === 'travail') lecteur = pause(lecteur, maintenant(), Date.now());
  couperLeSonEtLEcran();
  montrer('mal');
}

// « Touché par erreur » : la pause, sans avoir rien perdu.
function retourDeMal() {
  // Parti avant le premier instant de la séance : l'écran d'avant, et l'élève se prépare à nouveau.
  if (!lecteur) { montrer('avant'); return chauffer(); }
  if (lecteur.etat === 'fini') return finirLaSeance({ doigt: true });
  montrerLaPause({ doigt: true });
}

// Le temps est écoulé : le son se ferme, puis les questions, assis. L'écran reste allumé jusqu'à la fin.
function finirLaSeance({ doigt = false } = {}) {
  arreterLesBoucles();
  leSon.fermer();
  lecteur = finir(lecteur, maintenant());
  $('#sea-eleve').replaceChildren();
  boucle = null;
  questions = questionsDeLaSeance(gestes, bilan(lecteur).passees);
  [rangQ, bons] = [0, 0];
  montrerLaQuestion({ doigt });
}

// La question de « Dis son nom », les quatre noms tout de suite.
function montrerLaQuestion({ doigt = true } = {}) {
  arreterLeMot();
  const q = questions[rangQ];
  if (!q) return montrerLaFin({ doigt });
  const page = $('#sea-question'), zone = $('#sea-q-geste'), choix = page.querySelector('.choix');
  page.className = 'dsn temps2';
  page.style.paddingBottom = '';
  page.querySelector('.correction').hidden = true;
  page.querySelector('.correction-titre').textContent = '';
  page.querySelector('.correction-detail').replaceChildren();
  page.querySelector('.dsn-choisir').hidden = false;
  $('#sea-q-compte').textContent = `${rangQ + 1} / ${questions.length}`;
  avancee(rangQ);
  zone.replaceChildren();
  page.querySelector('h2').textContent = 'Quel est ce geste\u00a0?';
  const geste = GESTES.find((g) => g.id === q.geste);
  q.choix ||= composerSerie([geste], alea).questions[0].choix;
  choix.className = 'choix';
  choix.replaceChildren(...q.choix.map((id) => creer('button', 'reponse reponse-mot', motDeLaFiche({ mot: id }).fftda)));
  for (const b of choix.children) b.type = 'button';
  montrer('question', { doigt });
  // Une fois la page montrée : un cadre caché n'a pas de taille, et sa boucle s'éteindrait.
  poserLeGeste(zone, geste, () => { questions.splice(rangQ, 1); montrerLaQuestion({ doigt: false }); });
}

function avancee(faits) {
  const barre = $('#sea-q-barre');
  barre.setAttribute('aria-valuemax', String(questions.length));
  barre.setAttribute('aria-valuenow', String(faits));
  barre.firstElementChild.style.transform = `scaleX(${faits / questions.length})`;
}

function repondreALaQuestion(bouton) {
  const q = questions[rangQ], page = $('#sea-question');
  const i = [...bouton.parentNode.children].indexOf(bouton);
  if (ou !== 'question' || q.repondu) return;
  q.repondu = true;
  depuisMs = performance.now();
  apresDepart = false;
  page.querySelector('.dsn-choisir').hidden = true;
  const juste = q.choix[i] === q.geste;
  bons += juste;
  page.className = 'dsn vu';
  const detail = detailDuNom(motDeLaFiche({ mot: q.geste }), juste, () => depuisMs);
  corriger(page, q.choix, q.geste, q.choix[i], detail);
  avancee(rangQ + 1);
}

function montrerLaFin({ doigt }) {
  rendreLEcran();
  $('#sea-q-geste').replaceChildren();
  const [titre, duree] = phraseDeFin(bilan(lecteur));
  $('#sea-fin-titre').replaceChildren(titre, creer('br'), duree);
  $('#sea-fin-reponses').textContent = bonnesReponses(bons, questions.length);
  $('#sea-fin-reponses').hidden = questions.length === 0; // les deux gestes passés : pas de « 0 bonne réponse sur 0 »
  montrer('fin', { doigt });
}

function passerLEtape() {
  const t = maintenant();
  const apres = passer(lecteur, t);
  if (apres.i === lecteur.i) return;
  lecteur = apres;
  depuisMs = performance.now();
  apresDepart = false;
  rangJoue = null;
  peindre();
}

// ---- Le dessin ----

// L'élève en 3D bouge : sinon la boucle ne sert que d'image fixe, ou les bâtons. Comme aux leçons (moteur/figure.js),
// un téléphone jugé lent ne joue plus : on le sait dès le « Souffle » qui précède l'autre côté.
const eleveBouge = () => !sansEleve && choisirFigure({ preference: figurePreferee(), webgl2: aWebgl2(), mouvementReduit: mouvementReduit(), enPanne: figure?.enPanne() ?? null }).figure === 'personnage';
// Bandal et Mireu n'ont pas de bâtons.
const aDesBatons = (geste) => { const coup = coupDuGeste(geste); return !coup || !!coup.segs; };
const cleDe = (geste, cote) => `${geste}:${cote}`;
// L'élève a renoncé en route (« boucle.sansImage ») ou ne peut pas bouger : Bandal et Mireu n'ont alors rien de l'autre côté.
const sansImageDe = ({ geste, cote }) => !!cote && cote !== coteDuGeste(geste) && !aDesBatons(geste)
  && (!eleveBouge() || (boucle?.cle === cleDe(geste, cote) && !!boucle.sansImage));
const rien = () => true;

const tailleDe = (e) => `${e.clientWidth}x${e.clientHeight}`;

// Le cadre d'un geste, d'un côté : { cle, taille, tenir, lancer, duree, sansImage? }. `tenir` pose le départ, `lancer` joue un passage.
function preparerLaBoucle(geste, cote) {
  const cle = cleDe(geste, cote);
  if (boucle?.cle === cle) return boucle;
  const zone = $('#sea-eleve');
  const autre = cote !== coteDuGeste(geste);
  const reduit = mouvementReduit();
  const fiche = FICHES.get(geste);
  // Le côté montré garde les deux images du Lexique quand l'élève ne peut pas bouger ; jamais l'autre côté.
  const images = () => {
    if (autre) zone.replaceChildren();
    else poserLesImages(zone, geste);
    boucle = { cle, taille: tailleDe(zone), tenir: rien, lancer: rien, duree: null, sansImage: autre };
    return boucle;
  };
  if (autre ? !aDesBatons(geste) && !eleveBouge() : sansEleve || (fiche.images && !eleveBouge())) return images();
  const b = boucleDuGeste(geste, { autre });
  const forme = zone.clientWidth / zone.clientHeight;
  const cotes = Math.max(CADRES.nom.cote, LARGE_MIN / forme) * ((innerWidth < 360 && RECUL_ETROIT[geste]) || 1);
  const cadre = { ...CADRES.nom, devant: b.devant, cote: cotes, bas: CADRES.nom.bas + (cotes - CADRES.nom.cote) * 0.42 };
  // « Réduire les animations » : le côté montré, son image de repos ; l'autre côté, les bâtons à la pose visée.
  const montre = cadreEnBoucle(b.id, motDeLaFiche({ mot: geste }).fftda, {
    ...b.options, cadre, uneFois: !reduit || autre, garder: true,
    // Trop lent ou en panne en cours de route : les deux images, comme au Lexique.
    sansEleve: fiche.images ? images : null,
  });
  montre.tapis.querySelector('.geste-rejouer')?.remove();
  zone.replaceChildren(montre.tapis);
  const pose = reduit ? (autre ? () => montre.tenir(true) : rien) : () => montre.tenir();
  boucle = { cle, taille: tailleDe(zone), tenir: pose, lancer: reduit ? pose : montre.lancer, duree: reduit ? null : montre.duree };
  return boucle;
}

const texte = (selecteur, valeur) => {
  const e = $(selecteur);
  e.textContent = valeur ?? '';
  e.hidden = valeur === null || valeur === undefined || valeur === '';
};
const lignesDe = (selecteur, mots) => {
  const e = $(selecteur);
  e.replaceChildren(...(mots ?? []).map((mot) => creer('span', null, mot)));
  e.hidden = !mots;
};

function peindreLeDessous(d) {
  const zone = $('#sea-dessous');
  zone.hidden = !d;
  if (!d) return;
  let elements = [];
  if (d.grand) {
    const grand = creer('p', 'sea-grand sea-ajuste');
    grand.append(...d.grand.map((mot) => creer('span', null, mot)));
    elements.push(grand);
  }
  if (d.ligne) elements.push(creer('p', 'sea-ligne', d.ligne));
  if (d.loin) elements.push(blocDeLoin(d.loin));
  if (d.phrase) elements.push(...blocDuCote(d.phrase));
  if (d.reserve) {
    // Ce qui se voit en un seul bloc : la réserve, invisible, s'y superpose et lui donne sa hauteur.
    const vu = creer('div');
    vu.append(...elements);
    const reserve = creer('div', 'sea-reserve');
    reserve.setAttribute('aria-hidden', 'true');
    reserve.append(...(d.reserve.loin ? [blocDeLoin(d.reserve.loin)] : blocDuCote(d.reserve)));
    elements = [vu, reserve];
  }
  zone.replaceChildren(...elements);
  zone.className = `sea-dessous${d.grand ? ' sea-nu' : ''}${d.reserve ? ' sea-deux' : ''}`;
}

function blocDeLoin({ avant, grand, apres }) {
  const bloc = creer('div');
  if (avant) bloc.append(creer('p', 'sea-petit', avant));
  bloc.append(creer('p', 'sea-loin', grand));
  if (apres) bloc.append(creer('p', 'sea-petit', apres));
  return bloc;
}

function blocDuCote({ prefixe, membres, cote, jambe }) {
  const phrase = creer('p', `sea-cote sea-ajuste cote-${cote}`);
  phrase.append(...membres.map((m, i) => creer('span', jambe && i > 0 ? 'sea-basse' : null, m)));
  return prefixe ? [creer('p', 'sea-petit', prefixe), phrase] : [phrase];
}

// N'écrit que ce qui a changé ; l'élève et la bordure se dessinent à chaque image.
function peindre() {
  const t = maintenant();
  let vue;
  if (ou === 'attente') vue = vueDeTravail({ plan: planDuJour, i: 0, depart: t, zero: t, ajout: null }, t);
  else {
    const etape = lecteur.plan[lecteur.i];
    vue = vueDeTravail(lecteur, t, {
      dureeBoucle: boucle && boucle.cle === cleDe(etape.geste, etape.cote) ? boucle.duree : null,
      sansImage: sansImageDe(etape.loin && !etape.place ? lecteur.plan[lecteur.i + 1] : etape),
    });
  }
  const { avance: barres, temps, part, faits, pas, fondu = 1, ...stable } = vue;
  const cle = JSON.stringify(stable);
  const change = cle !== dernierDessin;
  peindreLeTemps(temps); // avant ajuster() : une heure effacée rend sa place au compte dès ce dessin
  if (change) {
    dernierDessin = cle;
    $('#sea-travail').className = `sea-travail ${vue.classe ?? ''}`;
    $('#sea-travail').dataset.etape = vue.id; // lu par outils/bancs/banc-seance.mjs
    texte('#sea-partie', vue.compte ? null : vue.titre);
    const compte = $('#sea-compte');
    compte.hidden = !vue.compte;
    if (vue.compte) compte.replaceChildren(creer('b', null, String(vue.compte.n)), creer('span', null, vue.compte.mot));
    texte('#sea-nom', vue.nom);
    const grand = vue.cadre === 'mots' ? vue.mots : null;
    lignesDe('#sea-grand', grand);
    $('#sea-buste').hidden = !(vue.cadre === 'mots' && (vue.classe === 'route' || vue.classe === 'mot souffle'));
    texte('#sea-ensuite', vue.cadre === 'decompte' ? vue.mots[0] : null);
    texte('#sea-chiffre', vue.chiffre);
    texte('#sea-sous-chiffre', vue.sousChiffre);
    peindreLeDessous(vue.dessous);
    $('#sea-eleve').hidden = vue.cadre !== 'eleve';
    $('#sea-eleve').classList.toggle('sea-estompe', !!vue.estompe);
    $('#sea-passer').hidden = !vue.passer;
    if ($('#sea-annonce').textContent !== vue.annonce) $('#sea-annonce').textContent = vue.annonce;
    ajuster();
  }
  $('#sea-muet').hidden = !leSon.muet(t, debutDuSon);
  barres.forEach((p, i) => ecran.querySelector(`.sea-avance i:nth-child(${i + 1})`).style.setProperty('--p', p.toFixed(3)));
  $('.sea-avance').setAttribute('aria-label', `${vue.titre}, partie ${vue.indice + 1} sur ${INDICES.length}`);
  $('#sea-travail').style.setProperty('--soleil', vue.classe === 'route' && vue.partie === 'route' ? barres[0].toFixed(3) : vue.classe === 'mot souffle' ? '0.5' : '1');
  peindreLaBordure(pas ? faits / pas : part, pas);
  $('#sea-eleve').style.opacity = fondu < 1 ? fondu.toFixed(2) : '';
  if (ou === 'travail') animer(vue);
}

// L'élève tient son départ, puis joue un passage à chaque `passage` neuf : au bruit, ou à sa tranche de « Regarde ».
function animer(vue) {
  if (vue.cadre !== 'eleve') return;
  const cle = vue.passage === null ? null : `${vue.id}:${vue.passage}`;
  // La ligne sous le tapis change de hauteur d'une étape à l'autre, et le tapis avec elle : le cadrage de l'élève se refait,
  // sinon il est coupé sur les bords. Jamais au milieu d'un passage.
  if (boucle && boucle.taille !== tailleDe($('#sea-eleve')) && (cle === null || rangJoue !== cle)) boucle = null;
  const b = preparerLaBoucle(vue.geste, vue.cote);
  if (cle !== null && rangJoue === cle) return;
  rangJoue = cle;
  b.tenue ||= b.tenir(); // le départ, dessiné tout de suite : jamais un tapis vide au bruit
  if (cle === null) return;
  b.tenue = false;
  b.lancer();
}

function peindreLeTemps(temps) {
  const e = $('#sea-temps');
  const ecrit = temps === null ? '' : `${Math.floor(temps / 60)}:${String(temps % 60).padStart(2, '0')}`;
  if (e.textContent !== ecrit) e.textContent = ecrit;
  e.hidden = temps === null;
}

// La bordure du tapis qui se remplit dans le sens des aiguilles ; en répétitions, coupée en autant de morceaux.
let bordure = '';
function peindreLaBordure(fait, pas) {
  const s = $('.sea-minuterie');
  const w = s.clientWidth, h = s.clientHeight, cle = `${w}x${h}:${pas ?? 0}`;
  if (cle !== bordure) {
    bordure = cle;
    const e = 8, r = 26;
    const d = `M${w / 2} ${e} H${w - e - r} A${r} ${r} 0 0 1 ${w - e} ${e + r} V${h - e - r} A${r} ${r} 0 0 1 ${w - e - r} ${h - e} H${e + r} A${r} ${r} 0 0 1 ${e} ${h - e - r} V${e + r} A${r} ${r} 0 0 1 ${e + r} ${e} Z`;
    s.setAttribute('viewBox', `0 0 ${w} ${h}`);
    s.innerHTML = `<path class="bord" d="${d}"/><path class="piste" d="${d}"/><path class="fait" d="${d}" pathLength="1"/>`;
    const bord = s.querySelector('.bord');
    const long = pas && bord.getTotalLength ? bord.getTotalLength() : 0;
    for (let i = 0; long && i < pas; i++) {
      const a = bord.getPointAtLength((long * i) / pas), b = bord.getPointAtLength(((long * i) / pas + 1) % long);
      const k = Math.hypot(b.x - a.x, b.y - a.y), n = [-((b.y - a.y) / k) * 6, ((b.x - a.x) / k) * 6];
      s.insertAdjacentHTML('beforeend', `<path class="cran" d="M${a.x - n[0]} ${a.y - n[1]} L${a.x + n[0]} ${a.y + n[1]}"/>`);
    }
  }
  s.querySelector('.fait').style.strokeDasharray = `${Math.max(0, Math.min(1, fait)).toFixed(4)} 1`;
}

// Les plus grandes tailles qui tiennent dans la largeur et dans le tapis, comme ajuster() de la dictée ; jamais sous le
// plancher écrit dans styles.css (--sea-min).
function ajuster() {
  for (const e of ecran.querySelectorAll('#sea-travail .sea-ajuste:not([hidden])')) {
    e.style.fontSize = '';
    const min = parseFloat(getComputedStyle(e).getPropertyValue('--sea-min')) || 52;
    let taille = parseFloat(getComputedStyle(e).fontSize);
    const cadre = e.closest('.sea-cadre');
    const trop = () => [...e.querySelectorAll('span'), e].some((x) => x.scrollWidth > x.clientWidth + 0.5)
      || (cadre && cadre.scrollHeight > cadre.clientHeight + 0.5);
    while (taille > min && trop()) e.style.fontSize = `${(taille -= 2)}px`;
  }
}

// Les images des deux gestes se chargent dès l'ouverture : jamais une étape qui commence sur un cadre vide.
function prechargerLesImages() {
  for (const geste of Object.values(gestes)) {
    const fiche = FICHES.get(geste);
    const sources = fiche.images ? fiche.images.map((i) => i.fichier) : [fiche.image];
    const boucleImage = boucleDuGeste(geste).options.chrono?.fichier;
    for (const src of boucleImage ? [...sources, boucleImage] : sources) new Image().src = src;
  }
}

// ---- Le branchement ---------------------------------------------------------------------------------------------------

const APPUIS = {
  'sea-commencer': partir,
  'sea-pause-bouton': () => interrompre({ doigt: true }),
  'sea-passer': passerLEtape,
  'sea-reprendre': repartir,
  'sea-erreur': retourDeMal,
  'sea-q-continuer': () => { rangQ += 1; montrerLaQuestion(); },
};

function brancher(racine) {
  ecran = racine;
  racine.addEventListener('click', (evenement) => {
    const cible = evenement.target.closest('button, a, summary');
    if (!cible) return;
    const mal = cible.classList.contains('sea-mal');
    // « J'ai mal » n'ignore qu'un appui : le second d'un double appui sur « commencer » ou « Reprendre ».
    // L'instant de l'appui, pas celui où on le lit : la page figée par la 3D ne fait pas passer le second d'un double appui.
    if (evenement.timeStamp - depuisMs < GARDE_MS && (!mal || apresDepart)) return evenement.preventDefault();
    if (mal) return jaiMal();
    if (cible.matches('#sea-question .choix button')) repondreALaQuestion(cible);
    else if (cible.dataset.changer) changer(cible.dataset.changer);
    else APPUIS[cible.id]?.();
  });
  // Les bustes : l'adresse se pose ici (la page d'essai retouche cette ligne).
  for (const image of racine.querySelectorAll('img[data-adresse]')) image.src = image.dataset.adresse;
  // Le bandeau grandit après coup (la phrase d'erreur du son) : la place se reprend.
  new ResizeObserver(() => reserverSousLeBandeau($('#sea-question'))).observe($('#sea-question .correction'), { box: 'border-box' });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'hidden' || ou === 'hors') return;
    interrompre();
    leSon.fermer();
  });
  addEventListener('resize', () => {
    if (ou === 'travail' || ou === 'attente') {
      dernierDessin = '';
      boucle = null;
    }
  });
}

export function afficherSeance(racine) {
  if (ecran !== racine) brancher(racine);
  arreterSeance();
  alea ||= creerAlea(graineNeuve());
  gestes = tirerLesGestes(alea, gestes);
  poserLEcranDAvant();
  prechargerLesImages();
  montrer('avant');
  chauffer();
}

export function arreterSeance() {
  if (!ecran) return;
  couperLeSonEtLEcran();
  clearTimeout(chauffage);
  figure?.rendre($('#sea-chauffe'));
  $('#sea-eleve').replaceChildren();
  $('#sea-q-geste').replaceChildren();
  $('#sea-question .correction-detail').replaceChildren();
  lecteur = null;
  boucle = null;
  rangJoue = null;
  ou = 'hors';
}
