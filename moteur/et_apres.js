// Kihapp, moteur/et_apres.js : la partie « Et après ? ». Module pur, le hasard est reçu (creerAlea). La partie n'est pas
// gardée : ni boîtes, ni série (seuls les badges comptent ses premières réponses). Les 18 questions dans l'ordre d'Il Jang,
// une seule réponse chacune ; `n` est le mouvement
// cherché, et les choix sont des numéros de mouvement. Chaque fonction rend une partie neuve ou celle reçue, sans la modifier.

import { MAUVAISES } from '../contenu/et_apres.js';
import { TAEGEUK_IL_JANG as T } from '../contenu/taegeuk_il_jang.js';
import { choisir, melanger } from './aleatoire.js';

// La bonne, le piège (la première mauvaise, toujours), une des autres ; l'ordre des trois est tiré.
function question(n, alea) {
  const [piege, ...autres] = MAUVAISES[n];
  return { n, choix: melanger([n, piege, choisir(autres, alea)], alea), choisi: null };
}

export const composerPartie = (alea) => ({ questions: T.mouvements.map((_, i) => question(i + 1, alea)), rang: 0, reprise: false });

/** « Revoir ces passages » : une partie à part sur les seuls ratés ; celle reçue garde son score et ses réponses. */
export const composerReprise = (partie, alea) => ({ questions: bilan(partie).rates.map((n) => question(n, alea)), rang: 0, reprise: true });

/** Les mouvements que l'élève refait avant de reposer la question `n` : les deux d'avant, moins au début. */
export const mouvementsAvant = (n) => [n - 2, n - 1].filter((k) => k >= 1);

/** La question à montrer, ou null à la fin. */
export const questionCourante = (partie) => partie.questions[partie.rang] ?? null;

/** La réponse à la question courante : une seule compte, et seulement parmi les choix montrés. */
export function repondre(partie, choisi) {
  const q = questionCourante(partie);
  if (!q || q.choisi !== null || !q.choix.includes(choisi)) return partie;
  const questions = [...partie.questions];
  questions[partie.rang] = { ...q, choisi };
  return { ...partie, questions };
}

/** La question suivante, seulement une fois répondu : deux « Continuer » n'en sautent pas une. */
export const suivante = (partie) => ((questionCourante(partie)?.choisi ?? null) === null ? partie : { ...partie, rang: partie.rang + 1 });

const repondues = (partie) => partie.questions.filter((q) => q.choisi !== null);

/** { bons, rates } : le score du premier coup et les numéros ratés, dans l'ordre. */
export function bilan(partie) {
  const reponses = repondues(partie);
  const rates = reponses.filter((q) => q.choisi !== q.n).map((q) => q.n);
  return { bons: reponses.length - rates.length, rates };
}

/**
 * [{ id, juste }] des premières réponses, partie inachevée comprise ; `id` est le mouvement cherché. Une reprise n'en a pas.
 * C'est ce que comptent les badges (ecrans/et_apres.js).
 */
export const premieresReponses = (partie) => (partie.reprise ? [] : repondues(partie).map((q) => ({ id: T.mouvements[q.n - 1].id, juste: q.choisi === q.n })));
