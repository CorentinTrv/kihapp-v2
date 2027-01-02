// Kihapp, contenu/guides.js (lot « guide d'unité »)
// ====================================================================
// Les sept guides des unités 1 à 7 de parcours.js, dans le même ordre ; l'unité 8 « Pour aller plus loin » n'a pas de guide. Chaque guide a trois
// blocs de texte : « Pour retenir » (1 à 3 astuces, écrites par le Jarvis), « Au dojang »
// (0 à 2 faits sourcés) et « Ce que le jury regarde » (ce que note la feuille du club ; seul
// Taegeuk Il Jang en a, 1 ligne). [] = le bloc n'existe pas à l'écran. Le
// bloc « Phrases clés » ne s'écrit PAS ici : l'écran le tire d'ELEMENTS (tous les éléments de l'unité).
//
// - retenir : { texte, mots } ; `mots` liste les ids du vocabulaire que l'astuce nomme.
// - dojang : { texte, sources, mots? } ; `sources` sont des clés de SOURCES, jamais J.
// - jury : { texte, sources } ; mêmes sources que dojang, et aucune ligne ne nomme un mot du vocabulaire.
// guides_test.js vérifie que chaque mot existe et que son fftda figure tel quel dans le texte.
//
// Source des textes : context/import/taekwondo/2026-10-27_kihapp_guides-unite_contenu.md.
// Donnée pure : aucun accès à window ni à document.

export const GUIDES = [
  {
    unite: "compter",
    retenir: [
      {
        texte: "Par paires : Hana, Dul ; Set, Net ; Dosot, Yosot. Set et Net ne changent que d'une lettre, Dosot et Yosot finissent pareil.",
        mots: ["hana", "doul", "set", "net", "dasot", "yosot"],
      },
      {
        texte: "Ilgop, comme « il galope », pour 7 ; Ahop, comme « allez, hop ! », pour 9 ; Yeul, le plus court, ferme la série à 10.",
        mots: ["ilgop", "ahop", "yeul"],
      },
    ],
    dojang: [],
    jury: [],
  },
  {
    unite: "commandements",
    retenir: [
      {
        texte: "Par contraires : Sijak (Commencez) et Keuman (Arrêtez), Tchalyot (Garde à vous) et Chwio (Repos).",
        mots: ["shijak", "keuman", "tchaliot", "chwio"],
      },
    ],
    dojang: [
      // « Ce nom, c'est toi qui l'annonces » vient du livret du club, transcrit dans
      // context/import/taekwondo/2026-12-18_programme-club_grilles-adultes-8e-a-1er-keup.md, et non de la source T1.
      {
        texte: "Avant Taegeuk Il Jang : Tchalyot, Kyongnye, Joumbi, puis le nom du poomsae et Sijak. Ce nom, c'est toi qui l'annonces, à voix haute : le livret du club le demande. À la fin, Baro te ramène en position de départ, puis Tchalyot et Kyongnye : tu salues.",
        sources: ["T1"],
        mots: ["taegueug-il-jang", "tchaliot", "kyongnye", "tchoumbi", "shijak", "baro"],
      },
      {
        texte: "Kihap, le cri, se pousse une seule fois dans Taegeuk Il Jang : au dernier coup de poing.",
        sources: ["T1", "K"],
        mots: ["kihap", "taegueug-il-jang"],
      },
    ],
    jury: [],
  },
  {
    unite: "salle",
    retenir: [
      {
        texte: "Les deux mots en Do vont ensemble : le Dojang, la salle, et le Dobok, la tenue que tu y portes.",
        mots: ["dojang", "dobok"],
      },
    ],
    dojang: [],
    jury: [],
  },
  {
    unite: "corps",
    retenir: [
      {
        texte: "Trois étages, de bas en haut : Alé, Montong, Eulgoul. Montre-les sur toi en les disant.",
        mots: ["ale", "montong", "eulgoul"],
      },
      {
        texte: "Ces trois mots reviennent devant les blocages de l'unité 6 : Ale Maki, Montong Maki, Eulgoul Maki.",
        mots: ["ale-maki", "montong-an-maki", "eulgoul-maki"],
      },
    ],
    dojang: [],
    jury: [],
  },
  {
    unite: "positions",
    retenir: [
      {
        texte: "Toutes finissent par Seugui, la position : retiens le premier mot.",
        mots: ["seugui"],
      },
      {
        texte: "Ap Seugui, un pas entre les pieds ; Ap Koubi Seugui, un pas et demi de long et une largeur d'épaule de côté : le mot en plus, c'est le demi-pas en plus.",
        mots: ["ap-seugui", "ap-koubi-seugui"],
      },
      {
        texte: "Jounbi Seugui, les pieds à un pied d'écart ; Naranhi Seugui, à une largeur d'épaules : le plus large des deux, c'est Naranhi.",
        mots: ["jounbi-seugui", "naranhi-seugui"],
      },
    ],
    dojang: [
      {
        texte: "Joumbi, la position de départ du poomsae, se prend en Jounbi Seugui.",
        sources: ["T1"],
        mots: ["tchoumbi", "jounbi-seugui"],
      },
    ],
    jury: [],
  },
  {
    unite: "techniques",
    retenir: [
      {
        texte: "Le dernier mot dit le geste : Maki bloque, Jileugui frappe du poing, Tchagui frappe du pied. Le premier dit souvent la hauteur, vue dans Les niveaux.",
        mots: ["maki", "jileugui", "tchagui"],
      },
    ],
    dojang: [],
    jury: [],
  },
  {
    unite: "taegeuk-il-jang",
    retenir: [
      {
        texte: "Trois parties sur le même modèle : quatre gestes en Ap Seugui, blocage puis coup de poing, deux fois ; puis Ale Maki et un coup de poing en Ap Koubi Seugui.",
        mots: ["ap-seugui", "ale-maki", "ap-koubi-seugui"],
      },
      {
        texte: "Le blocage monte d'une partie à l'autre : Ale Maki, puis Montong An Maki, puis Eulgoul Maki.",
        mots: ["ale-maki", "montong-an-maki-arriere", "eulgoul-maki"],
      },
      {
        texte: "Le coup de poing a deux noms. Montong Bandé Jileugui, côté jambe avant : 2, 4, 14, 16 et 18. Montong Baro Jileugui, côté jambe arrière : 6, 8, 10 et 12.",
        mots: ["montong-bande-jileugui", "montong-baro-jileugui"],
      },
      {
        texte: "Dans la troisième partie, Ap Tchagui vient avant les coups de poing ; le Kihap tombe sur le tout dernier, le 18.",
        mots: ["ap-tchagui", "kihap"],
      },
    ],
    dojang: [],
    jury: [
      {
        texte: "Ta feuille du club note le poomsae sur 20 : le diagramme, donc le tracé au sol, et l'exécution.",
        sources: ["C"],
      },
    ],
  },
];
