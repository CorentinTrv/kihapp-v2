// contenu/gestes_courts.js (lot « les questions en images ») : les 16 gestes du programme qui se posent avec l'élève.
// Pour chacun, sa famille (elle donne la question : « Quelle position ? ») et quelques mots français, relus par le juge
// du geste le 25/12/2026. Ces mots remplacent la longue définition sous l'image ; celle du vocabulaire reste la référence.
// Espaces insécables comprises : ne pas les « corriger ». Moa, Bandé et Baro n'en sont pas : ils gardent leur question en texte.

export const FAMILLES = { position: 'Quelle position ?', blocage: 'Quel blocage ?', poing: 'Quel coup de poing ?', pied: 'Quel coup de pied ?' };
export const MOTS = {
  'tchaliot-seugui': ['position', 'Talons joints, pointes ouvertes'],
  'jounbi-seugui': ['position', 'Préparation, un pied d\'écart'],
  'naranhi-seugui': ['position', 'Pieds parallèles, largeur d\'épaules'],
  'kyorugui-jounbi-seugui': ['position', 'En garde'],
  'ap-seugui': ['position', 'Position de marche'],
  'ap-koubi-seugui': ['position', 'Position longue'],
  'ale-maki': ['blocage', 'Blocage bas'],
  'montong-an-maki': ['blocage', 'Blocage au milieu'],
  'eulgoul-maki': ['blocage', 'Blocage haut'],
  'ale-jileugui': ['poing', 'Coup\u00a0de\u00a0poing bas'],
  'montong-jileugui': ['poing', 'Coup\u00a0de\u00a0poing au milieu'],
  'eulgoul-jileugui': ['poing', 'Coup\u00a0de\u00a0poing haut'],
  'ap-tchagui': ['pied', 'Coup\u00a0de\u00a0pied avant'],
  'bandal-tchagui': ['pied', 'Coup\u00a0de\u00a0pied semi-circulaire'],
  'nelyeu-tchagui': ['pied', 'Coup\u00a0de\u00a0pied marteau'],
  'mireu-tchagui': ['pied', 'Coup\u00a0de\u00a0pied poussé'],
};
// Trop proches en image : jamais proposées ensemble dans « Quelle image ? ».
export const JUMEAUX = [['jounbi-seugui', 'naranhi-seugui'], ['ap-tchagui', 'mireu-tchagui']];
