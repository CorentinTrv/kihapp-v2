// Kihapp 2, ecrans/badges.js : la carte de Moi, l'écran #badges (les peintures des mouvements), le détail d'une peinture
// et la fenêtre d'un badge gagné. Le compte est dans moteur/badges.js, les mots et le masque dans contenu/badges.js, les
// noms viennent de ecrans/gestes.js. Le détail et la fenêtre sont le <dialog id="etape-feuille"> des étapes.

import {
  compteDeJours, degrade, imageDe, MASQUE, motDeTuile, NOMS_DES_PALIERS, paliersComptes, resteAvant, texteDesGagnes,
} from '../contenu/badges.js';
import { ELEMENTS } from '../contenu/elements.js';
import { annoncer, enAttente, joursGagnes, lireBadge, PALIERS, palierDe } from '../moteur/badges.js';
import { avalerLeDoubleAppui, bouton, CROIX, defile, estOuverte, fermerLeDialogue, focaliserALArrivee, ouvrirLeDialogue, titre } from './etapes.js';
import { nomColore, nomDuMouvement } from './gestes.js';
import { creer, enregistrer, etatCourant } from './session.js';

const MOUVEMENTS = ELEMENTS.filter((e) => e.categorie === 'mouvement');
const IDS = MOUVEMENTS.map((e) => e.id);
const elementDe = (id) => MOUVEMENTS.find((e) => e.id === id);
const joursDe = (id) => lireBadge(etatCourant(), id).n;
const AU_PLUS_DANS_LA_FENETRE = 3;

// ---------------------------------------------------------------- les textes (purs)

/** Ce que le détail dit du mouvement après n jours. `pied` : il a un coup de pied, la peinture ne montre que lui. */
export function detailDe(id, n) {
  const { numero, avant } = elementDe(id);
  const palier = NOMS_DES_PALIERS[palierDe(n)];
  return {
    rang: `Mouvement\u00a0${numero}`,
    titre: nomDuMouvement(id).fftda,
    compte: palier ? `${palier}, ${compteDeJours(n)}` : compteDeJours(n),
    reste: resteAvant(n),
    pied: Boolean(avant),
  };
}

/** Le nom lu d'une peinture de la grille : le numéro toujours, deux mouvements pouvant porter le même nom. */
export function nomDeTuile(id, n) {
  const { rang, titre: nom, compte } = detailDe(id, n);
  return `${rang}, ${nom}, ${compte}`;
}

/** La carte de Moi : pas pour un débutant, qui n'y verrait que des zéros. */
export const carteDeMoiVisible = (etat, dicteeOuverte) => dicteeOuverte || joursGagnes(etat) > 0;

export const titreDeLaFenetre = (combien) => `Tu as gagné ${combien > 1 ? `${combien}\u00a0badges` : 'un badge'}`;

export function autresBadges(combien) {
  const autres = combien - AU_PLUS_DANS_LA_FENETRE;
  return autres > 0 ? `et ${autres}\u00a0autre${autres > 1 ? 's' : ''}` : '';
}

// ---------------------------------------------------------------- une peinture

/** La peinture d'un mouvement après n jours. Une image absente ou illisible : le numéro en grand, à sa place. */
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
  const jours = IDS.map(joursDe);
  carte.querySelector('.bdg-entree-compte').textContent = texteDesGagnes(jours, IDS.length);
  carte.querySelector('.bdg-entree-images').replaceChildren(...IDS.slice(0, 4).map((id, i) => peinture(id, jours[i])));
}

export function afficherBadges(racine) {
  const jours = IDS.map(joursDe);
  racine.querySelector('#bdg-gagnes').textContent = texteDesGagnes(jours, IDS.length);
  racine.querySelector('#bdg-comptes').textContent = paliersComptes(jours);
  racine.querySelector('#bdg-grille').replaceChildren(...IDS.map((id, i) => {
    const tuile = bouton(palierDe(jours[i]) ? 'bdg-tuile' : 'bdg-tuile attend', '', () => ouvrirLeDetail(id, tuile));
    tuile.setAttribute('aria-label', nomDeTuile(id, jours[i]));
    tuile.append(peinture(id, jours[i]), creer('span', 'bdg-mot', motDeTuile(jours[i])));
    const ligne = creer('li', '');
    ligne.append(tuile);
    return ligne;
  }));
}

// ---------------------------------------------------------------- le détail

/** La barre jusqu'à l'or, avec un trait à chaque palier d'avant, et sa légende dessous. */
function barre(n) {
  const or = PALIERS.at(-1);
  const place = (element, jours) => {
    element.style.left = `${(100 * jours) / or}%`;
    return element;
  };
  const regle = creer('div', 'bdg-regle');
  regle.setAttribute('role', 'img');
  regle.setAttribute('aria-label', `${compteDeJours(n)} sur ${or}`);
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
  const n = joursDe(id);
  const detail = detailDe(id, n);
  const croix = bouton('guide-croix etape-croix', '', () => {
    avalerLeDoubleAppui(); // sinon le second appui rouvre la peinture qui est dessous
    fermerLeDialogue();
  });
  croix.setAttribute('aria-label', 'Fermer');
  croix.innerHTML = CROIX;
  const nom = titre('');
  nom.append(...nomColore(detail.titre));
  const texte = [
    creer('p', 'etape-rang', detail.rang), nom, peinture(id, n),
    creer('p', 'bdg-compte', detail.compte), creer('p', 'bdg-reste', detail.reste), ...barre(n),
  ];
  if (detail.pied) texte.push(creer('p', 'bdg-aide', 'Ici, le coup de pied. Le coup de poing suit.'));
  texte.push(creer('p', 'bdg-aide', 'Un jour compte quand ta première réponse sur ce mouvement est juste.'));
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
    const n = joursDe(id);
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
    texte.push(nom);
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
