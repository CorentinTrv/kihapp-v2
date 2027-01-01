// Kihapp 2, moteur/seance_plan.js : la ligne de temps de la séance de 15 minutes, et le tirage de ses deux gestes. Module PUR :
// ni window, ni document, ni horloge, ni son ; le hasard est l'alea reçu. Les mots et les durées sont dans contenu/seance.js ;
// ici, pour chaque étape, son instant de départ, ses bruits et où mène « Passer ».
//
// Un seul bruit par instant : une série, dix « mouvement » et rien d'autre ; le « Souffle » qui suit une série arrive sans
// bruit (sinon l'élève fait un 11e geste), « En place » aussi ; partout ailleurs, un « commandement » à l'ouverture de
// l'étape, et rien pendant les passages de « Regarde ».

import { FAMILLES, listesDeLEpreuve } from '../contenu/images.js';
import { etapesDeLaSeance, HORS_SEANCE, REPETITIONS } from '../contenu/seance.js';
import { tirerEpreuve } from './tirage.js';

const gestesDe = (liste) => liste.fiches.map((f) => f.mot).filter((id) => !HORS_SEANCE.includes(id));

/**
 * { bras, jambe } : les ids des gestes que la séance peut tirer, ceux de « L'épreuve Techniques » sans Nelyeu. Un geste
 * annoncé « Bientôt » annule le tirage de l'épreuve, pas la séance : elle tire parmi les gestes que l'app montre.
 */
export function gestesDeLaSeance(familles = FAMILLES) {
  const listes = listesDeLEpreuve(familles.map((f) => ({ ...f, bientot: [] })));
  return { bras: gestesDe(listes.bras), jambe: gestesDe(listes.jambes) };
}

export const GESTES_DE_LA_SEANCE = gestesDeLaSeance();

/** { bras, jambe } tirés au hasard, jamais le même deux fois de suite (`precedent` : le couple d'avant, ou null). */
export function tirerLesGestes(alea, precedent = null) {
  const tire = tirerEpreuve({
    bras: GESTES_DE_LA_SEANCE.bras,
    jambes: GESTES_DE_LA_SEANCE.jambe,
    precedent: { bras: precedent?.bras, jambes: precedent?.jambe },
    alea,
  });
  return { bras: tire.bras, jambe: tire.jambes };
}

function bruitsDe(etape, avant) {
  if (etape.serie) return Array.from({ length: REPETITIONS }, (_, k) => ({ t: k * etape.serie.intervalle, son: 'mouvement', rang: k + 1 }));
  if (avant?.serie || etape.place) return [];
  return [{ t: 0, son: 'commandement' }];
}

// Où mène « Passer » : null quand le bouton est absent. En mise en route, on marche sur place jusqu'à la fin de l'étape (les
// quatre équilibres comptant pour une) ; ailleurs on saute à la fin de la partie.
function passerDe(etape) {
  const { id, partie } = etape;
  if (id === 'marche' || id.includes('souffle')) return null;
  if (partie === 'route') return { marcheJusqua: id.startsWith('equilibre') ? 'equilibre-4' : id };
  if (partie === 'bras' || partie === 'jambe') return { vers: `${partie}-souffle-2` };
  return { vers: 'souffle-fin' };
}

/** La liste des étapes : celles du contenu, avec { debut, duree, bruits: [{ t, son, rang? }], passer }. */
export function planDeLaSeance({ bras, jambe }) {
  if (!GESTES_DE_LA_SEANCE.bras.includes(bras) || !GESTES_DE_LA_SEANCE.jambe.includes(jambe)) {
    throw new Error(`séance : gestes hors de la liste (bras « ${bras} », jambe « ${jambe} »)`);
  }
  let debut = 0;
  return etapesDeLaSeance({ bras, jambe }).map((etape, i, etapes) => {
    const complete = { ...etape, debut, bruits: bruitsDe(etape, etapes[i - 1]), passer: passerDe(etape) };
    debut += etape.duree;
    return complete;
  });
}

/**
 * Les questions d'après la séance (contenu, § 5) : le geste de bras puis le coup de pied du jour, s'ils n'ont pas été passés.
 * `passees` : les parties où « Passer » a servi. Rien n'est noté ailleurs.
 */
export function questionsDeLaSeance({ bras, jambe }, passees) {
  return [['bras', bras], ['jambe', jambe]].filter(([partie]) => !passees.includes(partie)).map(([, geste]) => ({ type: 'nom', geste }));
}
