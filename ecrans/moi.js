// Kihapp, ecrans/moi.js (lot R7a de la refonte) : l'écran #moi, derrière l'onglet Moi.
// Ti, « Ceinture blanche, vers la jaune », la barre vers la ceinture jaune et « Unité n sur N » (N = le nombre d'unités du parcours),
// puis « Mes jours » (la série, la semaine et le cours au club), puis les lignes de réglages qui sont du HTML fixe (index.html ; les ressources, passage ceinture
// jaune, lexique, lexique en images et sources, sont sur l'onglet Réviser, du HTML fixe aussi). Ici, seulement ce qui vit : la barre, l'unité en cours, « Mes jours » et le mot du rythme.
//
// resumeMoi, motDuRythme, texteDesJours et texteDuCoursAjoute sont purs (moi_test.js les garde) ; afficherMoi(racine)
// lit l'état courant à chaque affichage de l'écran. Seul un cours ajouté écrit (le jour, et le record).
//
// Double appui : les réponses « Aujourd'hui » et « Hier » apparaissent sous le doigt quand la page monte ; elles et le
// bouton ignorent tout appui pendant 400 ms ; après la réponse, tout l'écran de même, car les réglages remontent à leur place.

import { ELEMENTS } from '../contenu/elements.js';
import { UNITES } from '../contenu/parcours.js';
import { ajouterJours } from '../moteur/dates.js';
import { rythmeRetenu } from '../moteur/dictee_seance.js';
import { etatUnites, uniteEnCours } from '../moteur/parcours_logique.js';
import { marquerJour, peutMarquerCours, semaineDe, serieCourante, texteSerie } from '../moteur/serie.js';
import { montrerAuDessusDeLaBarre } from './accueil.js';
import { dessinerLaCarteDeMoi } from './badges.js';
import { garderLArrivee } from './examen_blanc.js';
import { dessinerLaSemaine } from './fin_lecon.js';
import { afficherBandeaux, aujourdhui, enregistrer, etatCourant } from './session.js';
import { svgTi } from './ti.js';

/** Le mot du rythme de la dictée : « Lent » (4 s), sinon « Moyen » (dont l'ancien « Rapide 1,5 s » et une valeur absente). */
export function motDuRythme(rythme) {
  return rythmeRetenu(rythme) === 4 ? 'Lent' : 'Moyen';
}

/**
 * Où en est l'élève vers la ceinture jaune : le rang (à partir de 1) de la dernière unité
 * ouverte de la grille, le nombre d'unités de la grille, et les sommes des éléments acquis et interrogeables des unités de la
 * grille (la barre vers la jaune : l'unité 8 « Pour aller plus loin », `horsGrille`, n'y est pas). Lecture seule : l'état n'est pas modifié.
 */
export function resumeMoi(etat, elements, unites) {
  const lignes = etatUnites(etat, elements, unites);
  const grille = lignes.filter((u) => !u.horsGrille); // les unités de la grille : l'unité 8 (hors grille) ne compte nulle part
  return {
    uniteEnCours: uniteEnCours(lignes) + 1,
    totalUnites: grille.length,
    acquis: grille.reduce((somme, u) => somme + u.acquis, 0),
    total: grille.reduce((somme, u) => somme + u.total, 0),
  };
}

/** La ligne de tête de « Mes jours » : les jours d'affilée ; à 0, le record ou l'invitation (moteur/serie.js). Pur. */
export function texteDesJours(etat, jour) {
  const serie = serieCourante(etat, jour);
  return serie > 0 ? `${serie} jour${serie > 1 ? 's' : ''} d'affilée` : texteSerie(etat, jour);
}

/** Ce qui répond après l'ajout (`range` faux : l'écriture est refusée). Le lundi, « Hier » est hors de la semaine montrée : c'est cette ligne qui le dit. Pur. */
export const texteDuCoursAjoute = (quand, range) => `Cours d'${quand === 'hier' ? 'hier' : 'aujourd\'hui'} ${range ? 'ajouté' : 'pas enregistré'}.`;

let racineBranchee = null;
let reponsesOuvertesA = -Infinity; // l'heure où « Aujourd'hui » et « Hier » sont arrivés
let coursAjouteA = -Infinity; // l'heure où la réponse a refermé le bloc

function dessinerLesJours(racine) {
  const etat = etatCourant();
  const jour = aujourdhui();
  racine.querySelector('#moi-jours-texte').textContent = texteDesJours(etat, jour);
  dessinerLaSemaine(racine.querySelector('#moi-semaine'), racine.querySelector('#moi-cours-ligne'), semaineDe(etat, jour));
}

function montrerLesReponses(racine, ouvertes) {
  racine.querySelector('#moi-cours-choix').hidden = !ouvertes;
  racine.querySelector('#moi-cours').setAttribute('aria-expanded', String(ouvertes));
}

function ajouterUnCours(racine, quand) {
  const jour = quand === 'hier' ? ajouterJours(aujourdhui(), -1) : aujourdhui();
  if (!peutMarquerCours(jour, aujourdhui())) return;
  const range = enregistrer(marquerJour(etatCourant(), jour, 'c'));
  coursAjouteA = performance.now();
  dessinerLesJours(racine);
  montrerLesReponses(racine, false);
  const bandeaux = racine.querySelector('#moi-bandeaux');
  afficherBandeaux(bandeaux);
  racine.querySelector('#moi-cours-dit').textContent = texteDuCoursAjoute(quand, range);
  racine.querySelector('#moi-cours').focus({ preventScroll: true });
  if (!range) bandeaux.scrollIntoView({ block: 'nearest' }); // écriture refusée : le message est en haut, on l'amène sous les yeux
}

function brancherLeCours(racine) {
  const choix = racine.querySelector('#moi-cours-choix');
  racine.querySelector('#moi-cours').addEventListener('click', () => {
    montrerLesReponses(racine, choix.hidden);
    if (choix.hidden) return;
    reponsesOuvertesA = performance.now();
    montrerAuDessusDeLaBarre(choix);
  });
  // Le bouton avec les réponses : sans cela, un double appui ouvre puis referme.
  garderLArrivee(racine.querySelector('.moi-jours'), () => reponsesOuvertesA);
  garderLArrivee(racine, () => coursAjouteA);
  for (const b of choix.querySelectorAll('button')) b.addEventListener('click', () => ajouterUnCours(racine, b.dataset.jour));
}

export function afficherMoi(racine) {
  if (racineBranchee !== racine) {
    racineBranchee = racine;
    brancherLeCours(racine);
  }
  afficherBandeaux(racine.querySelector('#moi-bandeaux'));
  dessinerLesJours(racine);
  montrerLesReponses(racine, false);
  racine.querySelector('#moi-cours-dit').textContent = '';
  const etat = etatCourant();
  const resume = resumeMoi(etat, ELEMENTS, UNITES);
  racine.querySelector('#moi-ti').innerHTML = svgTi('attente', { taille: 80 });
  const barre = racine.querySelector('#moi-barre');
  barre.setAttribute('aria-valuemax', String(resume.total));
  barre.setAttribute('aria-valuenow', String(resume.acquis));
  barre.querySelector('.barre-rempli').style.transform = `scaleX(${resume.total === 0 ? 0 : resume.acquis / resume.total})`;
  racine.querySelector('#moi-unite').textContent = `Unité ${resume.uniteEnCours} sur ${resume.totalUnites}`;
  racine.querySelector('#moi-rythme-valeur').textContent = motDuRythme(etat.reglages?.rythme);
  dessinerLaCarteDeMoi(racine.querySelector('#moi-badges'));
}
