// Kihapp, moteur/grand_ecran.js (V2-1) : les règles du grand écran de Poomsae, l'élève sur toute la fenêtre quand le
// téléphone est couché. Module pur : ni page, ni stockage, ni horloge. ecrans/poomsae.js mesure, ce module décide.

/** Le téléphone couché : la condition de la dictée (styles.css). Un ordinateur, plus haut, n'y entre pas. */
export const CONDITION_COUCHE = '(orientation: landscape) and (max-height: 500px)';
/** Un second appui arrivé avant n'a pas été visé (ouverture, fermeture, boutons qui reviennent). */
export const GARDE_MS = 400;
const EFFACEMENT_MS = 2000;

/**
 * Faut-il montrer le grand écran ? `ferme` : l'élève l'a fermé ; il ne l'oublie qu'en redressant le téléphone ou en
 * quittant l'onglet. `feuille` : une feuille de Poomsae est ouverte, le grand écran attend qu'elle se ferme.
 */
export function regleDuGrandEcran({ ferme, surPoomsae, couche, feuille }) {
  const encoreFerme = ferme && surPoomsae && couche;
  return { ouvert: surPoomsae && couche && !encoreFerme && !feuille, ferme: encoreFerme };
}

/**
 * Le mouvement d'avant (sens -1) ou d'après (sens 1) celui de l'instant t ; null s'il n'y en a pas. `suite` : les
 * mouvements puis le retour Baro. On compte depuis le dernier mouvement commencé : au départ, aucun.
 */
export function mouvementVoisin(suite, t, sens) {
  let i = -1;
  while (i + 1 < suite.length && t >= suite[i + 1].t0 - 1e-9) i += 1;
  return suite[i + sens] ?? null;
}

/** Le numéro au milieu de la colonne (m null : le départ) : ce qui s'écrit, et ce que VoiceOver lit. */
export function numeroDuMouvement(m) {
  if (!m) return { ecrit: '0', lu: 'Départ' };
  if (m.fin) return { ecrit: 'Baro', lu: 'Baro' };
  return { ecrit: String(m.numeroKukkiwon), lu: `Mouvement ${m.numeroKukkiwon}` };
}

/** Le choix d'après, en boucle. */
export const suivant = (liste, actuel) => liste[(liste.indexOf(actuel) + 1) % liste.length];

/** Les boutons s'effacent pendant la lecture, 2 secondes après le dernier toucher ; jamais sous un focus visible. */
export const boutonsEffaces = ({ lecture, focus, maintenant, dernier }) => lecture && !focus && maintenant - dernier >= EFFACEMENT_MS;

/** Vrai si cet appui suit `depuis` de trop près. Un clic sans doigt (detail 0 : clavier, VoiceOver) passe toujours. */
export const appuiTropTot = (e, depuis) => !(e.type === 'click' && e.detail === 0) && e.timeStamp - depuis < GARDE_MS;
