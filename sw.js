// Kihapp, service worker (lot K10)
// ==================================
// Kihapp n'a aucune donnée serveur : tout ce qu'il sert ne change qu'avec une
// version. D'où un CACHE D'ABORD (le réseau n'est qu'un repli), à l'inverse de
// Stovo qui lit un stock vivant. Conséquence : un fichier modifié sans nouveau
// CACHE_NAME resterait figé sur les téléphones pour toujours. L'outil de dépôt
// (outils/deposer-kihapp.mjs) refuse donc un dépôt sans nouvelle version.
//
// L'adresse corentintrv.github.io est PARTAGÉE avec la copie GitHub Pages de
// Stovo : même Cache Storage, même localStorage. Ce fichier n'efface donc que
// les caches « kihapp-vN » et n'intercepte que ce qui est sous sa portée.
//
// Mise à jour : jamais de skipWaiting automatique. Une nouvelle version attend ;
// app.js affiche « Nouvelle version prête », et c'est le toucher de l'élève qui
// envoie le message SKIP_WAITING (patron du lot A6 de Stovo). Sans ce geste, une
// PWA iPhone rarement fermée garderait l'ancienne version des semaines.

// 23/10/2026 : première version, coquille sans audio.
// 26/10/2026 : v2, dépôt intermédiaire avant la refonte (mouvements 7 à 18, Baro, exercices de gestes).
// 27/10/2026 : v3, la refonte façon Duolingo (Ti, leçon et fin, onglets, accueil, écrans de service, poomsae).
// 27/10/2026 : v4, fond bleu piscine en clair, textes plus noirs, plus gros et plus gras (choix N1).
// 27/10/2026 : v5, le guide d'unité (feuille Pour retenir, Phrases clés, Au dojang, bouton « Guide » de la bannière).
// 28/10/2026 : v6, les erreurs notées par le jury (contenu/erreurs.js, quatre sources neuves, bloc « Ce que le jury regarde » du guide Taegueug).
// 16/12/2026 : v8, l'onglet Réviser (Passage ceinture jaune, Lexique, Lexique en images, Sources et doutes) ; Moi ne garde que les réglages.
// 16/12/2026 : v9, le Lexique et le Lexique en images en menus déroulants ; le code du guide ouvert au premier toucher (mort depuis la v7) retiré.
// 16/12/2026 : v10, l'onglet Défis (Chrono 60 secondes et Sans-faute, records et médailles, moteur/defi.js) ; l'état passe au schéma 2.
// 16/12/2026 : v11, le Défi du jour, le partage d'un score et d'un lien qui rejoue la même série (moteur/defi_lien.js) ; « Sur quoi ? » passe au-dessus des cartes.
// 16/12/2026 : v12, l'examen blanc de lexique (deux départs, « Sur ce que j'ai vu » et « Comme le jour J », notation sur 10) ; l'état passe au schéma 3.
// 16/12/2026 : v13, les leçons à voix haute à partir de la boîte 3 (« Voir la réponse », puis « Je savais », « J'ai hésité », « Je ne savais pas »), le réglage « Tout ouvrir », la leçon qui n'écrase plus un examen blanc.
// 17/12/2026 : v15, la case « Redire n mots à voix haute » de la mission du jour (janvier), l'examen blanc de la mission rendu à son intervalle de trois jours.
// 22/12/2026 : v16, Tchaliot Seugui en V de 45° entre les deux pieds (lexique en images), sans la mention « bras à faire valider ».
// 23/12/2026 : v17, une unité ouverte ne se referme plus et Ti ne recule plus, un mot raté revient une fois en fin de leçon, code de sauvegarde vérifié avant d'écrire, genou du bâton remis dans le bon sens.
// 23/12/2026 : v18, le poomsae au rythme et avec les gestes du film (tenues corrigées) ; un second toucher trop rapide ne saute plus la première question ni la correction.
// 24/12/2026 : v19, le personnage dans la grande scène de Poomsae (sol et caméra immobiles, trois vitesses, repli sur les bâtons), la frappe du mouvement 9 corrigée.
// 24/12/2026 : v20, la dictée debout (trois niveaux, claquement, écran allumé) ; un son trop lent n'arrête plus l'installation ; une version n'efface plus le cache de la suivante.
// 24/12/2026 : données du personnage kihapp-corps-2 (pied, pantalon, ceinture et pouce neufs). Un numéro kihapp-corps-N ne se réutilise jamais, même après un retour arrière.
// 24/12/2026 : v21, Il Jang corrigé (pied d'appui, talons, bras, mains, vue de côté aux 17 et 18), les mots coréens dits par une voix de synthèse (cache à part, kihapp-sons-1).
// 25/12/2026 : v22, trois techniques de plus au Lexique en images, l'élève en dobok dans les images fixes (cache à part, kihapp-images-1), Bandal, Nelyeu et Mireu en deux images.
// 25/12/2026 : v23, l'élève bouge à la place des bâtons (leçons, Lexique en images, petites images de Poomsae et leurs flèches), gestes des 14, 16 et 18, Tchaliot et Montong Maki repris (images neuves : kihapp-images-2).
// 25/12/2026 : images fixes kihapp-images-2 (mains des 14 et 16 et d'Ap Tchagui). Un numéro kihapp-images-N ne se réutilise jamais, même après un retour arrière.
// Kihapp 2 : ses rangements sont à elle (« kihapp2 »), pour ne rien toucher à ceux de l'app d'entraînement (« kihapp »).
const CACHE_NAME = 'kihapp2-v1';

// ---- DEBUT bloc pur ----
// Pas d'accès à self ici : sw_test.js extrait ce bloc du texte de ce fichier et
// l'exécute. Un service worker n'est pas importable, on teste donc le code réel.

// La coquille : TOUS les fichiers de app/, écrits à la main, hors *_test.js, hors
// sw.js, hors les sons .mp3 (leur cache, voir CACHE_SONS), hors les images de l'élève (CACHE_IMAGES),
// hors les données du personnage (FICHIERS_CORPS) et hors fichiers cachés. La liste des sons, audio/liste.json, y est :
// elle s'installe avec le code, ou la version ne s'installe pas.
// sw_test.js compare cette liste au disque : un module oublié casse le test.
const FICHIERS_COQUILLE = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './polices/nunito-latin-wght-normal.woff2',
  './polices/OFL.txt',
  './bustes/buste-concentre.webp',
  './bustes/buste-sourire.webp',
  './audio/liste.json',
  './animation/autre_cote.js',
  './animation/carte.js',
  './animation/chronologie.js',
  './animation/geometrie.js',
  './animation/poses.js',
  './animation/rendu.js',
  './animation/techniques.js',
  './contenu/dis_son_nom.js',
  './contenu/elements.js',
  './contenu/erreurs.js',
  './contenu/et_apres.js',
  './contenu/gestes_courts.js',
  './contenu/guides.js',
  './contenu/il_jang_courts.js',
  './contenu/images.js',
  './contenu/parcours.js',
  './contenu/seance.js',
  './contenu/sources.js',
  './contenu/taegeuk_il_jang.js',
  './contenu/techniques.js',
  './contenu/vocabulaire.js',
  './coups/boucles.js',
  './coups/coups.js',
  './coups/donnees.js',
  './ecrans/accueil.js',
  './ecrans/defi_fin.js',
  './ecrans/defi_jeu.js',
  './ecrans/defis.js',
  './ecrans/dictee.js',
  './ecrans/dis_son_nom.js',
  './ecrans/ecouter.js',
  './ecrans/ecran_allume.js',
  './ecrans/et_apres.js',
  './ecrans/etapes.js',
  './ecrans/examen.js',
  './ecrans/examen_blanc.js',
  './ecrans/figure.js',
  './ecrans/fin_lecon.js',
  './ecrans/gestes.js',
  './ecrans/guide.js',
  './ecrans/images.js',
  './ecrans/lecon.js',
  './ecrans/lecon_geste.js',
  './ecrans/lexique.js',
  './ecrans/moi.js',
  './ecrans/poomsae.js',
  './ecrans/poomsae_volets.js',
  './moteur/grand_ecran.js',
  './ecrans/pret.js',
  './ecrans/reglages.js',
  './ecrans/reviser.js',
  './ecrans/seance.js',
  './ecrans/session.js',
  './ecrans/son_du_bruit.js',
  './ecrans/sources.js',
  './ecrans/ti.js',
  './moteur/aleatoire.js',
  './moteur/claquement.js',
  './moteur/dates.js',
  './moteur/defi.js',
  './moteur/defi_lien.js',
  './moteur/dictee_lecteur.js',
  './moteur/dictee_plan.js',
  './moteur/dictee_seance.js',
  './moteur/dis_son_nom.js',
  './moteur/duree.js',
  './moteur/et_apres.js',
  './moteur/etapes.js',
  './moteur/examen_blanc.js',
  './moteur/exercices.js',
  './moteur/figure.js',
  './moteur/lecon_composer.js',
  './moteur/leitner.js',
  './moteur/mauvaises_reponses.js',
  './moteur/mission.js',
  './moteur/parcours_logique.js',
  './moteur/pret_examen.js',
  './moteur/sauvegarde_code.js',
  './moteur/seance_lecteur.js',
  './moteur/seance_plan.js',
  './moteur/serie.js',
  './moteur/stockage.js',
  './moteur/tirage.js',
  './moteur/vue.js',
  './personnage/camera.js',
  './personnage/fleches.js',
  './personnage/paumes.js',
  './personnage/personnage.js',
  './personnage/regle.js',
  './personnage/rendu_encre.js',
  './personnage/squelette.js',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apple-touch-icon-180.png',
];

// Les données du personnage en 3D, dans un cache à part : une version neuve de l'app ne les retélécharge pas,
// et leur absence n'empêche rien (les bâtons les remplacent). Elles changent : nouveau numéro ET nouvelles
// empreintes SHA-256 (sw_test.js les compare aux fichiers), sinon les téléphones gardent les anciennes.
const CACHE_CORPS = 'kihapp2-corps-1';
const FICHIERS_CORPS = ['./personnage/personnage.json', './personnage/personnage.bin'];
const EMPREINTES_CORPS = [
  '3a07dc48665e5de961fa5a53bfd22da3d23db39e517bb5e9a71718e2d7ee347d',
  '686764d703ee534321a7a2e75bcfca1e745ead0214468390353460f0ce399d0d',
];

// Cette adresse est-elle une des données du personnage, sous notre portée ?
function estUnFichierDuCorps(adresse, portee) {
  return FICHIERS_CORPS.some((chemin) => new URL(chemin, portee).href === adresse);
}

// Les sons des mots (MP3), dans leur cache : une version neuve de l'app ne les retélécharge pas, et leur absence
// n'empêche rien. Remplacer un son : un nouveau numéro (kihapp-sons-2), sinon les téléphones gardent l'ancien
// (sw_test.js garde la table des empreintes publiées).
const CACHE_SONS = 'kihapp2-sons-1';

// Les images fixes de l'élève (v22), et les illustrations des carrés (V2), dans leur cache : comme les sons, une version neuve ne les retélécharge pas, leur
// absence n'empêche rien (les bâtons les remplacent ; pour les coups de pied, la légende et la phrase restent), chacune est rangée seule, vérifiée à son empreinte, et une image
// manquée se range à sa première demande. Une image qui change : nouveau numéro (kihapp-images-2) ET nouvelle empreinte
// (sw_test.js les compare aux fichiers). Un numéro ne se réutilise jamais, même après un retour arrière.
const CACHE_IMAGES = 'kihapp2-images-1';
const IMAGES = [
  ['./images/carres/blocages-pancarte.webp', '2a007250c307118b0403b4f5035a9e43b7d65277ce46f0fd0615d85a78a387f3'],
  ['./images/carres/coups-de-pied-pancarte.webp', '64a6bce49f3f2de62ad750762bbeb79cad5c8eaa150386d6709284c552fca49f'],
  ['./images/carres/coups-de-poing-pancarte.webp', 'e4cf5f4c4996d4e8364be83261317a65274670cb50026f1c003873cfe1ced731'],
  ['./images/carres/examen.webp', 'a6ea9478fa47b10155dd48db9f6159cd4c376788d139cdce9e19cd8de717e009'],
  ['./images/carres/images.webp', 'c42ebed3745a3d71a06094c2790c3761d89dd4b9cf8352bf1df88fb4e7c9a3e7'],
  ['./images/carres/lexique.webp', '59c83bada90f42cb315e8c09f9cf037f150b326a3d3eef3d4dd09ee65cb81cd1'],
  ['./images/carres/passage.webp', '9a448e5d3a89882b1f051f797ad692f42df89ea48ecc4610fe6d6b303b0dc8be'],
  ['./images/carres/positions-pancarte.webp', '40767265b503403e2fee268165ccbe54dc1a5247c8f16d2951c134847b2db2f0'],
  ['./images/coups/ap-tchagui-boucle.webp', '12be8a288bbcb866bf588e5c157e57391d4574a435f8ad74ebf619760ac9cf5d'],
  ['./images/coups/bandal-tchagui-1.webp', '624ae329d8b38daaf757132e9fc3ec92a94587d062a91bfb37c59b85a9bf6b0a'],
  ['./images/coups/bandal-tchagui-2.webp', '9ed86a1325e35675d95608a8632783985442bc01c07fdb2eb803ce2b0dbec6c5'],
  ['./images/coups/bandal-tchagui-boucle.webp', 'cf6ac8b7889e96a23b9a4b9b1aeb25e2f9ec4960ed887fbc3f223d974a0ec27b'],
  ['./images/coups/mireu-tchagui-1.webp', '61ed88c5249e72bbc8866c67cd04510f903e587934a17b201897c5280e83be97'],
  ['./images/coups/mireu-tchagui-2.webp', '708d68f1a5febf6eccd051a4af0c2601e61ac96c5e8df4723788b95912106c2b'],
  ['./images/coups/mireu-tchagui-boucle.webp', 'a22fce43841daae3a25adee45ff23e46b3c201d646ffe84481f9f96737dc008d'],
  ['./images/coups/nelyeu-tchagui-1.webp', '557967ef8840ce440c5956fe39f52aa8eeccb119937abfd03a1dbb08702102ba'],
  ['./images/coups/nelyeu-tchagui-2.webp', '8731919158a4ff560f3acf6936c052d59d1e528a05d90827a37a73ba420e221d'],
  ['./images/coups/nelyeu-tchagui-boucle.webp', '8e7b9c260dbabb0edc091f94c8a70bb5f59030cdaafe9daaf7c91cd4c7f75301'],
  ['./images/gestes/ale-jileugui-face.webp', 'b231c89ad255bb58f40ddad814f7c874a723f93f30ecd33739194f739764f940'],
  ['./images/gestes/ale-jileugui.webp', 'de845f670d7457fc262ec40fa5855b4d767e445070defc2792317ecf09265bbc'],
  ['./images/gestes/ap-tchagui.webp', 'fdaa15a50bfdcbdb46bc77f0ac8f779ce816e55816adb0a101c451d4921f65c2'],
  ['./images/gestes/eulgoul-jileugui.webp', '4bcc19c8ffc2e078e7dd11948ad646a583c68b833bfb0ac084efc3f81c91ece0'],
  ['./images/gestes/montong-an-maki-face.webp', 'e69096176a1c6e60d0153afb191173c3a627a793cc6e45b909b9c1d62c66486f'],
  ['./images/gestes/montong-an-maki.webp', 'ee685ad49ee55cfd0cbeef62833e1cb72441a4048f605b01c8de670e2a779655'],
  ['./images/gestes/montong-jileugui.webp', 'e82f8386c9b01fd31a82d841c429b259c83f63e91dc8b71bcac7a31a6cb79672'],
  ['./images/lecon/t1-01.webp', '630a3aedd991f4ac6edd426633a5cd3cf00089624a3f5a3db0704403dd805d77'],
  ['./images/lecon/t1-02.webp', 'd8215376a058632af345e9b2687626cdff79a7d0649093fa2e7e86f0a607e51f'],
  ['./images/lecon/t1-03.webp', '5f942fa2eebe76d9ebdf27ce8232b5b05a53fad30c980a3c3569728101d60b93'],
  ['./images/lecon/t1-04.webp', '6f2b18b43ddfa3315c308557d453797ee0117e855ad65b2e13e36f21d4761d67'],
  ['./images/lecon/t1-05.webp', '59c2a2d8cb022cea828c421e46f0075172b2ee1fef1baf56e8e6d2f6c1575675'],
  ['./images/lecon/t1-06.webp', '61f67128dcebeb5acdb7741c4c55c93e4fb9642fc27513b13280a82e6f109fbf'],
  ['./images/lecon/t1-07.webp', '30cbdf00b2dc90601e1405187252296efefcaefbb416ca6c6108d8e467aadada'],
  ['./images/lecon/t1-08.webp', 'a9e78f1f76b701b8e5474e56100b2229693a2c14b9d61e38a21906d33e294861'],
  ['./images/lecon/t1-09.webp', '1dfc87cc9cec03b3a7ded3e697a4dde5c8bb6df182e47cf57d50b2978cbf56d3'],
  ['./images/lecon/t1-10.webp', '57e52beecaae905d5bef554d36aaef7704aca42065ed131e598406f0ddc26db6'],
  ['./images/lecon/t1-11.webp', '616fbe290b4c095ec7dde716707aab6fa9195049d615b7978868e4f196f6c162'],
  ['./images/lecon/t1-12.webp', 'bc6c5983dac60894d3fa704f3c133f917bdff753f9d576442887010db52c783a'],
  ['./images/lecon/t1-13.webp', '2896d05f59a984bbaecf06352f404a886d2966372a3a87cc8be83d4dc1533081'],
  ['./images/lecon/t1-14.webp', '8915fef042246e5c60e0f74e3279bf94c9c9ab2619d231018a88d6197dd52a66'],
  ['./images/lecon/t1-15.webp', '4154f19c0c85b5ef87560f94c45a19f1e4f9c63f8d3f13e8a4c6f902c65a94eb'],
  ['./images/lecon/t1-16.webp', '32f97b937dff8d096e4ec0981e586d2d57bb0c0cae6573fe9fd9b3f0b87a0802'],
  ['./images/lecon/t1-18.webp', 'b49597597f2768415164c8dcfe045adeaaa0b9a60b4d358c1b49618a612945d3'],
  ['./images/nom/bandal-tchagui-1.webp', '3d85f7f1061f4cf1ae9c2e886a7f8080900bbf9e98a8c959c078dd65a48b3d40'],
  ['./images/nom/bandal-tchagui-2.webp', '021659dcd1edc2f81631cc20109dbd1970a6f3bec8d92bdaaf8a1d6bb79b803d'],
  ['./images/nom/lancer-a.webp', '7e14bbc269adefa34931b2290d086ebb4ceb68629a667d6a33301d059f2e166e'],
  ['./images/nom/mireu-tchagui-1.webp', 'ff2841bd3bc6db3f6bea786f7dbf6a2cd079b821b8030a8727a1c108b03a9d5e'],
  ['./images/nom/mireu-tchagui-2.webp', 'd334cda577a5e7d6180e1160e498b581e184cbde93131e3c9ef3ce88a9e9d3a2'],
  ['./images/nom/nelyeu-tchagui-1.webp', '4c1c23663e9e8342fdfe1f8b28d823e4d42950316098f1924a1e53c7282f0fd7'],
  ['./images/nom/nelyeu-tchagui-2.webp', '6ed49657231cb32523835fa02c1f472fa23391671306dec66f5940c6636ae58e'],
  ['./images/positions/ap-koubi-seugui.webp', '3092cf9f92fc0825e0f77e6405cafc5c2ae6c46595338849ef25e8e2930da4a5'],
  ['./images/positions/ap-seugui.webp', '8a3a4f07ba2f38a61261528bbcacca7b777a479d44597fd54daaa928fa28a3dc'],
  ['./images/positions/jounbi-seugui.webp', '962c17e9cdbfb092cd617f7f5540c8b3df39295ca50304e501c2f1734bd32f79'],
  ['./images/positions/kyorugui-jounbi-seugui.webp', '30896b8a41d10dbe626f9d3978f66b7517c03fd76c24ee0e423c4dde92499c9e'],
  ['./images/positions/naranhi-seugui.webp', '856160c7e997cf609876d49e2ec0cfd3c950e8de416f97bf05f45beba62dfcca'],
  ['./images/positions/tchaliot-seugui.webp', '2f163ebfbdbb1fff070ce5bda0129b37901cccb1feaaec855ae86cde000b2e25'],
  ['./images/questions/ale-jileugui.webp', '43f8f1ebf6378c5bdf05a5351896b074681a7ee0c9ac9e9d6797b0bfb91ed7be'],
  ['./images/questions/ale-maki.webp', '0d9abc8efa8af0f864b14e453c86901071eb5a40e9fb6f7b96952c9d239f4023'],
  ['./images/questions/ap-koubi-seugui.webp', 'b5ed642633653ff9d2ff86c4e184a9bd99fbc19e598a32b7b383bf0b0f37a79b'],
  ['./images/questions/ap-seugui.webp', 'eb2c571b0b6896b9cbef12e80e4b5c437956344092a695e66c8d8fb1b2d41c43'],
  ['./images/questions/ap-tchagui.webp', 'd45e210f8cf773a1eb91a40a212062b3d3809fdcffec68492502fbb99af7dd94'],
  ['./images/questions/bandal-tchagui.webp', '559f95b764ae67d049786973fb52061b4b8df9281ab763475570e83e71e9be1b'],
  ['./images/questions/eulgoul-jileugui.webp', '5170f6c63f7023b9c1d25919404440f3470928530f14d7e489f2dd0cfa98394f'],
  ['./images/questions/eulgoul-maki.webp', 'f4eec94792d5e06d2b086e59ef217916e0a54dc1d9c52312904d9408f8f2ae80'],
  ['./images/questions/jounbi-seugui.webp', '0f4749342ddd70c8aec7f96b787365d79fde53ede0188ae1a2911252ca3096f8'],
  ['./images/questions/kyorugui-jounbi-seugui.webp', '58dc4feffd8bcf7a60e832587c027c2acab35cf57c47b482c479326f424fee6d'],
  ['./images/questions/mireu-tchagui.webp', '778761f12fac770fea91428aa88b50361a8237e22e895e9ce37b3e4c58624daa'],
  ['./images/questions/montong-an-maki.webp', '277aa674c31d5e3184a636ccda7f8cc5d86148e6070bb8089be16864f1f595dc'],
  ['./images/questions/montong-jileugui.webp', '927141a5ee29acf1ef36c91ad1a5abbb9e1e479d0e8411cd464476d57cb96750'],
  ['./images/questions/naranhi-seugui.webp', 'c2bfba7d0d6899f69bac34f0f91460a09d5e9aca3a44ef0b1ad518b39b81319a'],
  ['./images/questions/nelyeu-tchagui.webp', 'c3fe9b9113f5f4cb7de42bf47462e35c9de5156460877c10ac8de2f5cae89d74'],
  ['./images/questions/tchaliot-seugui.webp', 'aa123b286b6ab7e378f52642cf39151d196a7390c50733467565cc24d2bd3567'],
  ['./images/suites/0_0.webp', '2a61888a33ee92c8787d528e9544fcc1aa9a859e83c513ca11229d6b7b846ae8'],
  ['./images/suites/10_-90.webp', '4b419063c384882c5d9d0c5e37779a4125a1795ef85a2c6f75814c44cf12a33e'],
  ['./images/suites/11_0.webp', '8114dc08d9306c1d2a5374cb9fcf7194b2e258112cd664785d237a22035589dd'],
  ['./images/suites/12_0.webp', 'b5ef0dd6ba34e08712ee2ceeaae4d90d2d729a63cabb98fb0d0e467dd4384466'],
  ['./images/suites/13_-90.webp', 'f458c2fcf44a59921d8f5966f6766ff3bc947c979dd8d564844bc9f94f31864f'],
  ['./images/suites/14_-90.webp', '18f81d5fb08b6581b6e72b232382a293599ca7fbb519c0a0712708bafaa1b121'],
  ['./images/suites/15_90.webp', '282abd222145677eef9bfe1c9a5d31a9a165036e344f15dd29cbd79722a65a73'],
  ['./images/suites/16_90.webp', '77fceea302bb5015b32cf0c5b4d976c905c21ea47c946bce49cd669c56648d81'],
  ['./images/suites/17_180.webp', '6287c6567402444b2e92b6147a9b555c08721f2cf30b1335334bd31d8f375230'],
  ['./images/suites/18_0.webp', '344900d4330e02991b19a2898210347b06ae7b607e3da32299c3b435452d89a8'],
  ['./images/suites/18_180.webp', '1b364618af338033846fd1467538478e4e02b7690b226d7f8fdd5e18388dac01'],
  ['./images/suites/1_-90.webp', '1a748904f7ff272b735071aab8289e207617431532c93e649518b1e6e7171442'],
  ['./images/suites/2_-90.webp', '4e7d630a5e0f347f6a2460ed24c368c33201ddc73dba27994d5218822d9c0977'],
  ['./images/suites/3_90.webp', 'ecd868efc713f710a8ab34dfad7f7b7992bc0408c71f3234b6b3e90768b3465e'],
  ['./images/suites/4_0.webp', 'c7cba70b75f51fa30ebed642198b67d2b84b3d205ab6c7d5f508249b8a278ca4'],
  ['./images/suites/4_90.webp', '82253e901b6aab3d922941a74fe917fe3861c683a44d17cdd9f1884031720a9a'],
  ['./images/suites/5_0.webp', '4ee01fb504de0a7078e4e64136787b5c8117d88b0df8e77e823d6f251f59991f'],
  ['./images/suites/6_0.webp', '9f678abdd3ab8da72afa51d4d87ebc69641c9f69a8953414a1a3f1aaefb5c797'],
  ['./images/suites/6_180.webp', 'fef865abce04187a0a6dbeb6f9ce9e9c5cf0922f3a26e9ae17244c38b84ec16f'],
  ['./images/suites/7_90.webp', '0b1b05f51090880dce697efe708d92d047f547a6f4e577b9180301e9029d4bc2'],
  ['./images/suites/8_90.webp', '369ef3641ae6d3029625428398602dd4892a2cdf81486ed09e95d40e9fd3aac8'],
  ['./images/suites/9_-90.webp', '48d2c6f1e5f4ab2a85548eaa75021c3c2e008215629ff87be2db0ff8b13e4831'],
].map(([chemin, empreinte]) => ({ chemin, empreinte }));

// Les caches à effacer : dans chaque famille (version, corps, sons, images), les numéros STRICTEMENT plus petits que celui
// gardé (comparés en nombres : v9 est avant v10). Un numéro plus grand est une version en train de s'installer :
// l'effacer la laisserait vide, et l'app ne s'ouvrirait plus hors ligne. Une famille sans cache gardé, un nom de Stovo
// (stovo-app-v63), un nom mal formé (kihapp-v2-old) ou celui d'un autre outil restent intacts.
function familleEtNumero(nom) {
  const trouve = /^(kihapp2-(?:v|corps-|sons-|images-))(\d+)$/.exec(nom);
  return trouve ? { famille: trouve[1], numero: Number(trouve[2]) } : null;
}

function cachesAEffacer(noms, aGarder) {
  const gardes = aGarder.map(familleEtNumero).filter(Boolean);
  return (noms || []).filter((nom) => {
    const cache = familleEtNumero(nom);
    return gardes.some((garde) => garde.famille === cache?.famille && cache.numero < garde.numero);
  });
}

// Les sons listés par audio/liste.json (écrite par outils/liste-sons.mjs) : [{ id, fichier, empreinte }]. Une entrée
// dont le nom n'est pas « minuscules, chiffres, tirets, .mp3 » ou dont l'empreinte n'a pas 64 caractères
// hexadécimaux est ignorée, jamais une erreur : l'installation doit réussir.
function fichiersAudio(liste) {
  if (!Array.isArray(liste)) return [];
  const sons = new Map();
  for (const entree of liste) {
    if (!/^[a-z0-9-]+\.mp3$/.test(entree?.fichier) || !/^[0-9a-f]{64}$/.test(entree.empreinte)) continue;
    const chemin = './audio/' + entree.fichier;
    if (!sons.has(chemin)) sons.set(chemin, { chemin, empreinte: entree.empreinte });
  }
  return [...sons.values()];
}

// Une requête est-elle sous la portée de Kihapp (même origine ET même dossier) ?
// L'adresse de Stovo (/stovo/...) vit sur la même origine et ne doit pas être touchée.
function sousLaPortee(adresse, portee) {
  try {
    return new URL(adresse).href.startsWith(portee);
  } catch (_e) {
    return false;
  }
}
// ---- FIN bloc pur ----

// cache: 'reload' : le précache va chercher la version du SERVEUR, pas celle que le
// cache HTTP du navigateur garde (GitHub Pages en laisse dix minutes). Sans cela, une
// version neuve installée juste après un dépôt pourrait se remplir d'anciens fichiers,
// et le cache d'abord les figerait.
const requeteNeuve = (chemin) => new Request(chemin, { cache: 'reload' });

// Les téléchargements facultatifs (le son, le personnage, les images) ne bloquent jamais l'installation : un serveur muet est abandonné au
// bout du même délai. cache.add n'a pas de délai, d'où le fetch écrit ici, qui lit le corps en entier avant de le rendre : le
// délai le couvre, et un fichier coupé à moitié n'est jamais rangé.
const DELAI_TELECHARGEMENT_MS = 20000;

async function telecharger(chemin, signal) {
  const reponse = await fetch(requeteNeuve(chemin), { signal });
  if (!reponse.ok) throw new Error(`${chemin} : ${reponse.status}`);
  return new Response(await reponse.arrayBuffer(), reponse);
}

// La liste des sons, lue dans le cache de la version (elle s'y installe avec le code) ; vide si elle est illisible.
async function lireLesSons(cacheDeLaVersion) {
  const rangee = await cacheDeLaVersion.match('./audio/liste.json');
  return rangee ? fichiersAudio(await rangee.json().catch(() => null)) : [];
}

// La réponse, seulement si son contenu a l'empreinte annoncée par la liste ; null sinon.
async function garderSiIntact(reponse, empreinte) {
  const octets = await reponse.arrayBuffer();
  const somme = new Uint8Array(await crypto.subtle.digest('SHA-256', octets));
  const hexa = [...somme].map((o) => o.toString(16).padStart(2, '0')).join('');
  return hexa === empreinte ? new Response(octets, reponse) : null;
}

// Les fichiers d'une liste (les sons, les images) absents du téléphone, six à la fois, avec un seul délai pour l'ensemble.
// Chacun est rangé seul : un échec (réseau, contenu faux, place) ne fait perdre que lui, et il se rangera à sa première
// demande. Rien ne bloque la version.
const FICHIERS_A_LA_FOIS = 6;

async function precacherUnParUn(nomDuCache, listeAttendue) {
  const abandon = new AbortController();
  const minuterie = setTimeout(() => abandon.abort(), DELAI_TELECHARGEMENT_MS);
  try {
    const cache = await caches.open(nomDuCache);
    const aPrendre = [];
    for (const fichier of await listeAttendue) {
      if (!(await cache.match(fichier.chemin))) aPrendre.push(fichier);
    }
    const prendre = async () => {
      while (aPrendre.length && !abandon.signal.aborted) {
        const { chemin, empreinte } = aPrendre.shift();
        try {
          const intact = await garderSiIntact(await telecharger(chemin, abandon.signal), empreinte);
          if (intact) await cache.put(chemin, intact);
        } catch (_e) {
          // ce fichier-là manque pour l'instant
        }
      }
    };
    await Promise.all(Array.from({ length: FICHIERS_A_LA_FOIS }, prendre));
  } catch (_e) {
    // pas de stockage : ils viendront du réseau
  } finally {
    clearTimeout(minuterie);
  }
}

// Les données du personnage, les deux ensemble ou aucune, et rien à retélécharger si elles sont là.
// Un échec (réseau, place) n'empêche jamais la version de s'installer.
async function precacherLeCorps() {
  const abandon = new AbortController();
  const minuterie = setTimeout(() => abandon.abort(), DELAI_TELECHARGEMENT_MS);
  try {
    const cache = await caches.open(CACHE_CORPS);
    const rangees = await Promise.all(FICHIERS_CORPS.map((chemin) => cache.match(chemin)));
    if (rangees.every(Boolean)) return;
    const recues = await Promise.all(FICHIERS_CORPS.map((chemin) => telecharger(chemin, abandon.signal)));
    try {
      await Promise.all(recues.map((reponse, i) => cache.put(FICHIERS_CORPS[i], reponse)));
    } catch (erreur) {
      // Plus de place pour le second : on ne garde pas le premier seul.
      await Promise.all(FICHIERS_CORPS.map((chemin) => cache.delete(chemin)));
      throw erreur;
    }
  } catch (_e) {
    // pas de personnage hors ligne pour l'instant : la première demande en ligne le rangera
  } finally {
    clearTimeout(minuterie);
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(FICHIERS_COQUILLE.map(requeteNeuve));
    // En parallèle : des serveurs muets coûtent 20 secondes en tout, pas 60.
    await Promise.all([precacherUnParUn(CACHE_SONS, lireLesSons(cache)), precacherLeCorps(), precacherUnParUn(CACHE_IMAGES, IMAGES)]);
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const noms = await caches.keys();
    await Promise.all(cachesAEffacer(noms, [CACHE_NAME, CACHE_CORPS, CACHE_SONS, CACHE_IMAGES]).map((nom) => caches.delete(nom)));
    // Sans risque : l'activation n'arrive jamais toute seule (pas de skipWaiting
    // automatique), seulement au prochain lancement à froid ou après le toucher de
    // l'élève sur le bandeau, et app.js recharge alors la page lui-même.
    await self.clients.claim();
  })());
});

// Une donnée du personnage : dans son cache, sinon au réseau puis rangée (jamais une réponse en erreur).
async function repondreCorps(requete) {
  const cache = await caches.open(CACHE_CORPS);
  const rangee = await cache.match(requete);
  if (rangee) return rangee;
  const reponse = await fetch(requeteNeuve(requete.url));
  if (reponse.ok) await cache.put(requete, reponse.clone()).catch(() => {});
  return reponse;
}

// Le son de la liste que demande cette adresse, ou undefined (la liste n'est lue que pour une adresse de audio/).
async function sonDemande(adresse) {
  const portee = self.registration.scope;
  if (!adresse.startsWith(new URL('./audio/', portee).href)) return undefined;
  const sons = await lireLesSons(await caches.open(CACHE_NAME));
  return sons.find((son) => new URL(son.chemin, portee).href === adresse);
}

// Une image attendue en leçon : un serveur qui ne répond pas laisserait son cadre vide. La demande est abandonnée, elle
// échoue, et les bâtons prennent le relais. Le son garde l'attente du navigateur.
const DELAI_IMAGE_MS = 4000;

// Un son ou une image : dans son cache, sinon au réseau, vérifié puis rangé. Contenu différent de la liste : 502 et rien
// de rangé. Téléphone plein : le fichier est rendu quand même. `delai` (ms) couvre la réponse et son corps ; sans lui, rien.
async function repondreVerifie(requete, nomDuCache, empreinte, delai) {
  const cache = await caches.open(nomDuCache);
  const rangee = await cache.match(requete);
  if (rangee) return rangee;
  const abandon = new AbortController();
  const minuterie = delai && setTimeout(() => abandon.abort(), delai);
  try {
    const reponse = await fetch(requeteNeuve(requete.url), { signal: abandon.signal });
    if (!reponse.ok) return reponse;
    const intact = await garderSiIntact(reponse, empreinte);
    if (!intact) return new Response('Fichier différent de la liste', { status: 502 });
    await cache.put(requete, intact.clone()).catch(() => {});
    return intact;
  } finally {
    clearTimeout(minuterie);
  }
}

// Cache d'abord, dans le cache de CETTE version seulement (caches.match chercherait
// dans les caches de Stovo aussi). Une navigation hors ligne retombe sur index.html.
async function repondre(requete) {
  if (estUnFichierDuCorps(requete.url, self.registration.scope)) return repondreCorps(requete);
  const image = IMAGES.find((i) => new URL(i.chemin, self.registration.scope).href === requete.url);
  if (image) return repondreVerifie(requete, CACHE_IMAGES, image.empreinte, DELAI_IMAGE_MS);
  const son = await sonDemande(requete.url);
  if (son) return repondreVerifie(requete, CACHE_SONS, son.empreinte);
  const cache = await caches.open(CACHE_NAME);
  const navigation = requete.mode === 'navigate';
  const rangee = await cache.match(requete);
  if (rangee) return rangee;
  try {
    return await fetch(requete);
  } catch (erreur) {
    const accueil = navigation ? await cache.match('./index.html') : undefined;
    if (accueil) return accueil;
    throw erreur;
  }
}

self.addEventListener('fetch', (event) => {
  const requete = event.request;
  // Autre origine, autre dossier (/stovo/), autre méthode : on ne s'en mêle pas.
  if (requete.method !== 'GET' || !sousLaPortee(requete.url, self.registration.scope)) return;
  event.respondWith(repondre(requete));
});

// Le SEUL déclencheur de self.skipWaiting() de ce fichier : le message envoyé par
// app.js quand l'élève touche « Mettre à jour ». Jamais tout seul.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
