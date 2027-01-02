// Kihapp 2, ecrans/badges.js : la carte de Moi, l'écran #badges (les peintures des mouvements), le détail d'une peinture
// et la fenêtre d'un badge gagné. Le compte est dans moteur/badges.js, les mots et le masque dans contenu/badges.js, les
// noms viennent de ecrans/gestes.js. Le détail et la fenêtre sont le <dialog id="etape-feuille"> des étapes.

import {
  CARTE_DU_JOUR, compteDePoints, degrade, imageDe, MASQUE, motDeTuile, NOMS_DES_PALIERS, paliersComptes, resteAvant, texteDesGagnes,
  texteDesPoints,
} from '../contenu/badges.js';
import { ELEMENTS } from '../contenu/elements.js';
import { annoncer, enAttente, lireBadge, PALIERS, palierDe, POINTS_PAR_JOUR, pointsDuJour, pointsGagnes } from '../moteur/badges.js';
import { avalerLeDoubleAppui, bouton, CROIX, defile, estOuverte, fermerLeDialogue, focaliserALArrivee, ouvrirLeDialogue, titre } from './etapes.js';
import { nomColore, nomDuMouvement, positionDuMouvement } from './gestes.js';
import { aujourdhui, creer, enregistrer, etatCourant } from './session.js';

const MOUVEMENTS = ELEMENTS.filter((e) => e.categorie === 'mouvement');
const IDS = MOUVEMENTS.map((e) => e.id);
const elementDe = (id) => MOUVEMENTS.find((e) => e.id === id);
const pointsDe = (id) => lireBadge(etatCourant(), id).n;
const pointsDuJourDe = (id) => pointsDuJour(etatCourant(), id, aujourdhui());
const AU_PLUS_DANS_LA_FENETRE = 3;

// ---------------------------------------------------------------- les textes (purs)

/** Ce que le détail dit du mouvement après n points. `pied` : il a un coup de pied, la peinture ne montre que lui. */
export function detailDe(id, n) {
  const { numero, avant } = elementDe(id);
  const palier = NOMS_DES_PALIERS[palierDe(n)];
  return {
    rang: `Mouvement\u00a0${numero}`,
    titre: nomDuMouvement(id).fftda,
    position: positionDuMouvement(id).longue,
    compte: palier ? `${palier}, ${compteDePoints(n)}` : compteDePoints(n),
    reste: resteAvant(n),
    pied: Boolean(avant),
  };
}

/** Le nom lu d'une peinture de la grille : le numéro toujours, deux mouvements pouvant porter le même nom. `p` : les points du jour. */
export function nomDeTuile(id, n, p) {
  const { rang, titre: nom, compte } = detailDe(id, n);
  return `${rang}, ${nom}, ${positionDuMouvement(id).courte}, ${compte}, aujourd'hui ${p} sur ${POINTS_PAR_JOUR}`;
}

/** La carte de Moi : pas pour un débutant, qui n'y verrait que des zéros. */
export const carteDeMoiVisible = (etat, dicteeOuverte) => dicteeOuverte || pointsGagnes(etat) > 0;

export const titreDeLaFenetre = (combien) => `Tu as gagné ${combien > 1 ? `${combien}\u00a0badges` : 'un badge'}`;

export function autresBadges(combien) {
  const autres = combien - AU_PLUS_DANS_LA_FENETRE;
  return autres > 0 ? `et ${autres}\u00a0autre${autres > 1 ? 's' : ''}` : '';
}

// ---------------------------------------------------------------- une peinture

/** La peinture d'un mouvement après n points. Une image absente ou illisible : le numéro en grand, à sa place. */
function peinture(id, n) {
  const etat = imageDe(n);
  const cadre = creer('span', 'bdg-peinture');
  cadre.style.background = MASQUE.papier;
  const manque = () => {
    cadre.classList.add('manque');
    cadre.replaceChildren(creer('b', '', String(elementDe(id).numero)));
  };
  const poser = (nom, masque) => {
    const image = creer('img', '');
    image.alt = ''; // le numéro, le nom et le palier sont dits à côté
    image.decoding = 'async';
    image.width = image.height = 480;
    image.addEventListener('error', manque);
    if (masque) image.style.cssText = `-webkit-mask-image:${masque};mask-image:${masque}`;
    if (nom === 'nu' && etat === 'nu') image.style.opacity = String(MASQUE.pale);
    const adresse = `images/badges/${id}-${nom}.webp`;
    image.src = adresse;
    return image;
  };
  cadre.append(...(etat === 'encre' ? [poser('nu'), poser('encre', degrade(id, n))] : [poser(etat)]));
  return cadre;
}

// ---------------------------------------------------------------- la carte de Moi et la grille

export function dessinerLaCarteDeMoi(carte) {
  carte.hidden = !carteDeMoiVisible(etatCourant(), estOuverte('dictee'));
  if (carte.hidden) return;
  const points = IDS.map(pointsDe);
  carte.querySelector('.bdg-entree-compte').textContent = texteDesGagnes(points, IDS.length);
  carte.querySelector('.bdg-entree-images').replaceChildren(...IDS.slice(0, 4).map((id, i) => peinture(id, points[i])));
}

/** Les points du jour en ronds : autant de pleins. Le texte les dit à côté, ils sont muets. */
function ronds(p) {
  const r = creer('span', 'bdg-ronds');
  r.setAttribute('aria-hidden', 'true');
  r.append(...Array.from({ length: POINTS_PAR_JOUR }, (_, i) => creer('i', i < p ? 'plein' : '')));
  return r;
}

export function afficherBadges(racine) {
  const points = IDS.map(pointsDe);
  racine.querySelector('#bdg-gagnes').textContent = texteDesGagnes(points, IDS.length);
  racine.querySelector('#bdg-comptes').textContent = paliersComptes(points);
  racine.querySelector('#bdg-grille').replaceChildren(...IDS.map((id, i) => {
    const tuile = bouton(palierDe(points[i]) ? 'bdg-tuile' : 'bdg-tuile attend', '', () => ouvrirLeDetail(id, tuile));
    const p = pointsDuJourDe(id);
    tuile.setAttribute('aria-label', nomDeTuile(id, points[i], p));
    tuile.append(peinture(id, points[i]), creer('span', 'bdg-mot', motDeTuile(points[i])), ronds(p));
    const ligne = creer('li', '');
    ligne.append(tuile);
    return ligne;
  }));
}

/** Le lendemain, l'app restée ouverte : le détail ouvert (ses ronds sont ceux d'hier) se ferme, la grille se redessine. */
export function redessinerLeJour(racine) {
  fermerLeDialogue(); // sans effet s'il est déjà fermé
  afficherBadges(racine);
}

// ---------------------------------------------------------------- le détail

const COCHE = 'M5 12.5l4.5 4.5L19 7.5';
const NON = 'M6 6l12 12M18 6L6 18';

// Une ligne « compte » ou « ne compte pas » : le dessin, et le mot caché que lit un lecteur d'écran.
function ligneDeRegle(classe, trait, [lu, texte]) {
  const ligne = creer('li', classe);
  ligne.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${trait}" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const mots = creer('span', '');
  mots.append(creer('span', 'bdg-lu', `${lu} `), texte);
  ligne.append(mots);
  return ligne;
}

/** La carte « Aujourd'hui » : les ronds, puis la règle tant qu'il reste un point à prendre, sinon « c'est plein ». */
function carteDuJour(id) {
  const p = pointsDuJourDe(id);
  const carte = creer('div', 'bdg-jour');
  const compte = creer('p', 'bdg-jour-compte', CARTE_DU_JOUR.titre);
  compte.append(ronds(p), `${p} sur ${POINTS_PAR_JOUR}`);
  if (p === POINTS_PAR_JOUR) {
    const plein = creer('p', 'bdg-regle-texte');
    plein.append(...CARTE_DU_JOUR.plein.map((phrase) => creer('span', '', phrase)));
    carte.append(compte, plein);
    return carte;
  }
  const regles = creer('ul', 'bdg-regles');
  regles.append(ligneDeRegle('oui', COCHE, CARTE_DU_JOUR.compte), ligneDeRegle('non', NON, CARTE_DU_JOUR.neComptePas));
  carte.append(compte, creer('p', 'bdg-regle-texte', CARTE_DU_JOUR.regle), regles);
  return carte;
}

/** La barre jusqu'à l'or, avec un trait à chaque palier d'avant, et sa légende dessous. */
function barre(n) {
  const or = PALIERS.at(-1);
  const place = (element, points) => {
    element.style.left = `${(100 * points) / or}%`;
    return element;
  };
  const regle = creer('div', 'bdg-regle');
  regle.setAttribute('role', 'img');
  regle.setAttribute('aria-label', `${compteDePoints(n)} sur ${or}`);
  const rempli = creer('i', '');
  rempli.style.width = `${Math.min(100, (100 * n) / or)}%`;
  regle.append(rempli, ...PALIERS.slice(0, -1).map((p) => place(creer('u', ''), p)));
  const legende = creer('div', 'bdg-paliers');
  legende.append(...PALIERS.map((p) => {
    const marque = place(creer('span', ''), p);
    marque.append(creer('b', '', String(p)), NOMS_DES_PALIERS[p]);
    return marque;
  }));
  return [regle, legende];
}

function ouvrirLeDetail(id, declencheur) {
  const n = pointsDe(id);
  const detail = detailDe(id, n);
  const croix = bouton('guide-croix etape-croix', '', () => {
    avalerLeDoubleAppui(); // sinon le second appui rouvre la peinture qui est dessous
    fermerLeDialogue();
  });
  croix.setAttribute('aria-label', 'Fermer');
  croix.innerHTML = CROIX;
  const nom = titre('');
  nom.append(...nomColore(detail.titre));
  const compte = creer('p', 'bdg-compte', detail.compte);
  compte.append(' ', creer('small', '', 'en tout'));
  const total = creer('div', 'bdg-total');
  total.append(compte, creer('p', 'bdg-reste', detail.reste));
  const tableau = creer('div', 'bdg-tableau');
  tableau.append(peinture(id, n));
  if (detail.pied) tableau.append(creer('p', 'bdg-aide', 'Ici, le coup de pied. Le coup de poing suit, dans cette position.'));
  tableau.append(total);
  const jauge = creer('div', 'bdg-jauge');
  jauge.append(...barre(n));
  const texte = [creer('p', 'etape-rang', detail.rang), nom, creer('p', 'bdg-position', detail.position), tableau, jauge, carteDuJour(id)];
  const noeuds = [croix, defile(...texte)];
  // « Et après ? » est la porte qui fait avancer le compte ; elle s'ouvre avec la dictée, comme sa tuile de Poomsae.
  if (estOuverte('dictee')) {
    const boutons = creer('div', 'etape-boutons');
    boutons.append(bouton('bouton principal', 'Faire «\u00a0Et après\u00a0?\u00a0»', (e) => {
      avalerLeDoubleAppui();
      focaliserALArrivee(e); // au clavier ou au lecteur d'écran, le focus suit sur le nouvel écran
      location.hash = '#et-apres';
    }));
    noeuds.push(boutons);
  }
  ouvrirLeDialogue(noeuds, { classe: 'bdg-detail', retour: declencheur });
}

// ---------------------------------------------------------------- les points gagnés

/** La pastille des points, à la fin de « Et après ? » et d'une leçon. Rien à dire : aucun nœud. */
export function noeudsDesPoints(points) {
  const texte = texteDesPoints(points);
  if (!texte) return [];
  const pastille = creer('p', 'points-badges', texte.pastille);
  return texte.dessous ? [pastille, creer('p', 'points-pleins', texte.dessous)] : [pastille];
}

// ---------------------------------------------------------------- la fenêtre

/**
 * La fenêtre des badges gagnés et pas encore annoncés, à la fin d'une leçon ou de « Et après ? ». Ils sont inscrits quand
 * elle s'affiche, elle ne revient donc pas ; fermée avant, elle revient à l'exercice suivant. `suite` : où mène « Plus
 * tard ». Rend faux s'il n'y a rien à annoncer.
 */
export function annoncerLesBadges(suite) {
  const ids = enAttente(etatCourant());
  if (ids.length === 0) return false;
  enregistrer(annoncer(etatCourant(), ids));
  const peintures = creer('ul', ids.length > 1 ? 'bdg-fete' : 'bdg-fete un');
  peintures.append(...ids.slice(0, AU_PLUS_DANS_LA_FENETRE).map((id) => {
    const n = pointsDe(id);
    const ligne = creer('li', '');
    ligne.append(peinture(id, n), creer('b', '', detailDe(id, n).rang), creer('span', '', motDeTuile(n)));
    return ligne;
  }));
  // « et 4 autres » complète les peintures : juste sous elles, avant le titre.
  const texte = autresBadges(ids.length) ? [creer('p', 'bdg-nom', autresBadges(ids.length))] : [];
  texte.push(titre(titreDeLaFenetre(ids.length)));
  if (ids.length === 1) {
    const nom = creer('p', 'bdg-nom');
    nom.append(...nomColore(nomDuMouvement(ids[0]).fftda));
    texte.push(nom, creer('p', 'bdg-position', positionDuMouvement(ids[0]).longue));
  }
  const boutons = creer('div', 'etape-boutons');
  boutons.append(
    bouton('bouton principal', 'Voir mes badges', (e) => {
      avalerLeDoubleAppui();
      focaliserALArrivee(e);
      location.hash = '#badges';
    }),
    bouton('bouton', 'Plus tard', fermerLeDialogue),
  );
  // Les peintures restent hors de la zone qui défile, comme l'image des étapes : elles ne sont jamais coupées.
  ouvrirLeDialogue([peintures, defile(...texte), boutons], {
    classe: 'fete bdg-fenetre',
    aLaSortie: () => {
      avalerLeDoubleAppui();
      location.hash = suite;
    },
  });
  return true;
}
