// parcours.js, lot K2 de Kihapp
//
// Une ceinture et ses huit unités, dans l'ordre où l'élève les rencontre. Les unités 1 à 7 ne
// contiennent que ce que la grille du club demande pour la ceinture jaune ; la 8e, « Pour aller plus
// loin », reçoit les mots hors grille (sous-titre « Hors grille du club »). Les catégories famille et
// nombre-dictee n'ont pas d'unité.
//
// La V2 ne montre et n'interroge que la feuille de la jaune (décision de Corentin, 01/01/2027). C'est dit ICI et nulle
// part ailleurs : une unité `horsGrille` n'est pas au programme. Ses mots, leurs sons, leurs ids et les boîtes déjà
// gagnées restent, pour les ceintures suivantes.

export const CEINTURES = [
  { id: "vers-jaune", titre: "Vers la ceinture jaune" },
];

// Le jour du passage de ceinture au club (donnée du club, en dur, rien de réglable) : le compte à
// rebours du tableau « prêt pour l'examen » (moteur/pret_examen.js) part de cette date.
export const DATE_DU_PASSAGE = "2027-01-30";

export const UNITES = [
  { id: "compter", titre: "Compter", ceinture: "vers-jaune", ordre: 1 },
  { id: "commandements", titre: "Les commandements", ceinture: "vers-jaune", ordre: 2 },
  { id: "salle", titre: "La salle et les gens", ceinture: "vers-jaune", ordre: 3 },
  { id: "corps", titre: "Les niveaux", ceinture: "vers-jaune", ordre: 4 },
  { id: "positions", titre: "Les positions", ceinture: "vers-jaune", ordre: 5 },
  { id: "techniques", titre: "Les techniques", ceinture: "vers-jaune", ordre: 6 },
  { id: "taegeuk-il-jang", titre: "Taegeuk Il Jang", ceinture: "vers-jaune", ordre: 7 },
  { id: "plus-loin", titre: "Pour aller plus loin", sousTitre: "Hors grille du club", horsGrille: true, ceinture: "vers-jaune", ordre: 8 },
];

/** Les unités au programme : le chemin, le Lexique, les Défis et les Sources ne connaissent qu'elles. */
export const UNITES_AU_PROGRAMME = UNITES.filter((u) => !u.horsGrille);

const UNITES_CACHEES = new Set(UNITES.filter((u) => u.horsGrille).map((u) => u.id));

/** Ce mot ou ce geste peut-il se réviser et se proposer en réponse ? */
export const auProgramme = (element) => !UNITES_CACHEES.has(element.unite);
