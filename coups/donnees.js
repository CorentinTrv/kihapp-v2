// Kihapp, essai-3d/coups-animes/donnees.js : les nombres des quatre coups de pied animés. Données pures.
// Ils viennent de l'atelier (essai-3d/techniques/techniques.js), où chaque valeur porte sa source ; coups_test.js compare.
//
// Longueurs en mètres (x droite, y haut, z devant), angles en degrés, durées en secondes. cheville et genou : vus du bassin.
// arme, sommet, impact : les poses tenues. detour : le pied contourne la jambe d'appui en montant. elan : il traverse l'armé sans
// s'y arrêter. fixe : l'instant que montre `fichier`. vue : celle de cette image et de la boucle, sans miroir. poings : la garde de la v24 (GARDE_L et
// GARDE_R, animation/poses.js), telle quelle au poing gauche de Mireu, reprise d'environ 10 cm pour Bandal et Nelyeu. Le droit : 3 cm plus en avant pour Bandal
// (l'ourlet frottait la veste), écarté pour Mireu et Nelyeu, dont la cuisse monte entre les bras. Les images validées gardent la leur, dans l'atelier.

// Les pieds et la hauteur du bassin : la fin du 13 d'Il Jang, puis la fin du 14, posée autour de la plante gauche.
export const DEPART = { L: { x: -0.123, z: 0.25, a: 0 }, R: { x: -0.023, z: -0.25, a: 30 }, h: 0.878, th: 0 };
export const ARRIVEE = { L: { x: -0.0495, z: 0.26969426564368754, a: -30 }, R: { x: 0.0505, z: 0.7696942656436876, a: 0 }, h: 0.878, th: 0 };

// Le cadre des images de images/coups/ (essai-3d/images/images.js).
export const CADRE = { dist: 4.3, cote: 2.34, bas: 0.27, devant: 0.2 };

const PROFIL = { off: 90, el: 5, flip: false };

export const COUPS = [
  {
    // De dos, comme sur ses deux images, l'arc ne se voit pas : la boucle a sa vue (champ `boucle` de l'atelier).
    id: 'bandal-tchagui', trajet: 'fouet', vue: { off: 215, el: 12, flip: false }, fichier: 'images/coups/bandal-tchagui-boucle.webp', fixe: 'impact',
    poings: { LH: [-0.24, 0.50, 0.32], RH: [0.03, 0.32, 0.31] },
    arme: { cheville: [0.32, -0.31, 0.32], genou: [0.08, 0, 0.46], th: -30, appui: -28, talon: 0.02, penche: -4, avance: 0, pointe: 25, orteils: 0.3 },
    impact: { cheville: [0.08, 0.22, 0.86], pole: [-1, 1, 0], th: -45, appui: -45, talon: 0.02, penche: -8, avance: 0, pointe: 65, orteils: 1 },
    durees: { montee: 0.34, extension: 0.20, tenu: 0.08, repli: 0.35, pose: 0.35, tenue: 0.8 }, elan: { pas: 0.10, avant: 0.20, apres: 0.16 },
  },
  {
    id: 'mireu-tchagui', trajet: 'droite', roule: true, vue: PROFIL, fichier: 'images/coups/mireu-tchagui-boucle.webp', fixe: 'impact',
    arme: { cheville: [0.08, 0, 0.54], genou: [0.09, 0.33, 0.28], th: -15, appui: -20, talon: 0.01, penche: -7, avance: 0.05, pointe: -15, orteils: 0.5 },
    impact: { cheville: [0.07, 0.12, 0.85], pole: [0, 1, 0], th: -20, appui: -40, talon: 0.04, penche: -15, avance: 0.15, pointe: -8, orteils: 0.5 },
    poings: { LH: [-0.18, 0.49, 0.42], RH: [0.30, 0.47, 0.24] }, detour: [0.06, 0, 0.10],
    durees: { montee: 0.34, extension: 0.20, tenu: 0.15, repli: 0.30, pose: 0.35, tenue: 0.8 }, elan: { pas: 0.08, avant: 0.20, apres: 0.14 },
  },
  {
    // La jambe se déplie jusqu'au sommet, puis descend tendue, sans repli. deplie : la part du chemin faite à mi-extension.
    id: 'nelyeu-tchagui', trajet: 'marteau', roule: true, vue: PROFIL, fichier: 'images/coups/nelyeu-tchagui-boucle.webp', fixe: 'sommet',
    arme: { cheville: [0.08, -0.20, 0.48], genou: [0.09, 0.21, 0.37], th: -5, appui: -20, talon: 0.01, penche: -8, avance: 0, pointe: 20, orteils: 0.3 },
    deplie: { cuisse: 0.83, tibia: 0.56 },
    sommet: { cheville: [0.07, 0.72, 0.45], genou: [0.08, 0.36, 0.23], th: -15, appui: -60, talon: 0.03, penche: -9, avance: 0.02, pointe: 45, orteils: 0.3 },
    impact: { cheville: [0.07, 0.41, 0.765], genou: [0.08, 0.22, 0.40], th: -25, appui: -70, talon: 0.02, penche: -10, avance: 0.03, pointe: 45, orteils: 0.3 },
    poings: { LH: [-0.20, 0.47, 0.33], RH: [0.30, 0.47, 0.24] }, detour: [0.06, 0, 0],
    durees: { montee: 0.30, extension: 0.17, tenu: 0.07, descente: 0.10, pose: 0.30, tenue: 0.8 }, elan: { pas: 0.05, avant: 0.18, apres: 0.085 },
  },
];

// Ap Tchagui seul : la jambe, les pieds et le bassin sont ceux du 14 d'Il Jang, lus dans sa chronologie, jamais recopiés. La boucle
// ne donne que sa garde, son élan (la cheville traverse l'armé) et la vue de l'image validée, de profil. Le poomsae garde la sienne.
export const AP_TCHAGUI = {
  id: 'ap-tchagui', mouvement: 't1-14', vue: PROFIL, fichier: 'images/coups/ap-tchagui-boucle.webp',
  poings: { LH: [-0.20, 0.46, 0.38], RH: [0.14, 0.44, 0.28] }, elan: { pas: 0.08, avant: 0.12, apres: 0.14 },
};
