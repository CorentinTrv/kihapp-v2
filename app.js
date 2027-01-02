// Kihapp, app.js (lots K1, K13, K6, K9, K10, R7a, D2 et D3) : le routeur par ancre, puis le service worker.
// Montre la section d'écran dont l'id égale l'ancre, masque les autres.
// Une ancre vide ou inconnue ramène à #accueil.
// D3 : l'écran se choisit sur la partie de l'ancre avant « ? » ; ce qui suit (#defis?m=chrono&g=...) est un lien de défi, que
// l'écran des Défis lit lui-même (ecrans/defis.js).
// L'écran #poomsae anime en continu : on le lance quand il s'affiche et on
// l'arrête dès qu'on le quitte (sinon la boucle d'animation tourne pour rien).
// #lecon et #fin n'ont de sens qu'avec une leçon en cours ou qui vient de
// finir : sans elle (adresse tapée, rechargement), retour à l'accueil.
// D2 : #defi (la partie) et #defi-fin n'ont de sens qu'avec une partie lancée ou finie, sinon retour à #defis ; la barre d'onglets y est
// cachée comme sur #lecon et #fin, et quitter #defi, par quelque chemin que ce soit, arrête son horloge (arreterDefi).
// S1 : tout changement d'écran coupe le mot en cours d'écoute (arreterLeMot), avant que la dictée ne prenne la session audio.
// DD2 : #dictee (la dictée debout) s'ouvre toujours sur son écran prêt ; la quitter coupe le son et rend l'écran (arreterDictee).
// #seance (la séance de 15 minutes) s'ouvre toujours sur son écran d'avant ; la quitter l'arrête (arreterSeance) ; l'accueil et
// la barre d'onglets, quand on en revient, ignorent l'appui pendant 400 ms ; la garde entre les écrans de la séance est dans ecrans/seance.js.
// #et-apres (« Et après ? ») s'ouvre toujours à la question 1 ; la quitter l'oublie ; barre d'onglets et bandeau cachés comme en leçon.
// #nom (« Dis son nom ») s'ouvre toujours sur une série neuve ; la quitter l'oublie ; la barre d'onglets et le bandeau de mise à
// jour y sont cachés comme en leçon.
// E2 : #examen-blanc montre toujours son écran de départ (rien à rouvrir) ; en le quittant, oublierExamenBlanc vide ses réponses ; la barre
// d'onglets et le bandeau de mise à jour y sont cachés comme en leçon.
// P2 : #pret (« Prêt pour l'examen ») s'ouvre depuis le résumé de l'accueil et reste sous l'onglet Apprendre.
// R7a : le corps de la page porte l'écran montré (data-ecran, que styles.css lit pour cacher la barre
// d'onglets pendant une leçon et sur la fin), et la barre marque d'un aria-current l'onglet de cet écran.
// v24 : #poomsae, #examen-blanc et #nom ignorent tout appui, glissière comprise, pendant 400 ms après qu'on y arrive (le second appui
// d'un double appui sur l'écran d'avant). L'accueil et la barre d'onglets aussi, quand on arrive de l'examen blanc.
// V2 : #badges (les peintures, sous l'onglet Moi) ; #lexique et #images aussi ; sur #images, également entre les carrés et une famille.
// V2 : #fin et #defi-fin aussi, et l'accueil et la barre d'onglets quand on arrive de la fin d'une leçon.
// v24 : un écran neuf s'ouvre en haut de page, sauf la leçon, qui garde sa place.
// v24 : au retour dans l'app un autre jour, l'écran qui parle du jour ou de la série se redessine. #badges aussi, et à minuit
// s'il est resté à l'écran (ses ronds sont ceux du jour).
// Étapes (ecrans/etapes.js) : tant que « Tu débutes ? » n'a pas de réponse, tout écran sauf #reglages montre #premiere ; un
// écran encore fermé ramène à #accueil ; arriver sur un écran d'étape l'inscrit ; la barre ne montre que les onglets ouverts.

import { afficherAccueil } from "./ecrans/accueil.js";
import { afficherBadges, redessinerLeJour } from "./ecrans/badges.js";
import { afficherFinDefi } from "./ecrans/defi_fin.js";
import { afficherDefi, arreterDefi, defiCourant, defiTermine } from "./ecrans/defi_jeu.js";
import { afficherDefis } from "./ecrans/defis.js";
import { afficherDictee, arreterDictee } from "./ecrans/dictee.js";
import { afficherPremiere, ecranPermis, entrerSurLEcran, questionEnAttente, redessinerLaBarre, suivreLeJour } from "./ecrans/etapes.js";
import { afficherNom, quitterNom } from "./ecrans/dis_son_nom.js";
import { afficherEtApres, poserLaTuile, quitterEtApres } from "./ecrans/et_apres.js";
import { arreterLeMot } from "./ecrans/ecouter.js";
import { afficherExamen } from "./ecrans/examen.js";
import { afficherExamenBlanc, oublierExamenBlanc } from "./ecrans/examen_blanc.js";
import { afficherFin } from "./ecrans/fin_lecon.js";
import { afficherImages, quitterImages } from "./ecrans/images.js";
import { afficherLecon } from "./ecrans/lecon.js";
import { afficherLexique } from "./ecrans/lexique.js";
import { afficherMoi } from "./ecrans/moi.js";
import { arreterPoomsae, initialiserPoomsae } from "./ecrans/poomsae.js";
import { afficherPret } from "./ecrans/pret.js";
import { afficherReglages } from "./ecrans/reglages.js";
import { afficherReviser } from "./ecrans/reviser.js";
import { afficherSeance, arreterSeance } from "./ecrans/seance.js";
import { aujourdhui, contexteDesEtapes, etatCourant, leconCourante, leconTerminee, maintenant, unAutreOngletAEcrit } from "./ecrans/session.js";
import { afficherSources } from "./ecrans/sources.js";

const ECRAN_PAR_DEFAUT = "accueil";

// L'onglet de chaque écran de la barre ; #lecon, #fin, #defi et #defi-fin n'en ont pas (la barre y est cachée).
const ONGLET_DE = {
  accueil: "accueil", dictee: "accueil", pret: "accueil", seance: "accueil",
  poomsae: "poomsae", "et-apres": "poomsae",
  defis: "defis",
  reviser: "reviser", nom: "reviser", examen: "reviser", "examen-blanc": "reviser", lexique: "reviser", images: "reviser", sources: "reviser",
  moi: "moi", reglages: "moi", badges: "moi",
};

// Un double appui sur un bouton qui change d'écran : le second tombe sur ce que l'écran d'arrivée met au même endroit.
// Pendant 400 ms après le changement, on ne l'écoute pas. On compare l'heure de l'appui (e.timeStamp), pas celle où le
// navigateur le traite : la première ouverture de Poomsae fige l'écran, et un appui normal en attente serait avalé.
const GARDE_ARRIVEE_MS = 400;
let ecranChangeA = 0;
// Partout : une flèche retour au même endroit que celle d'avant (le « prêt » de la dictée, puis Poomsae).
document.addEventListener("click", (e) => {
  if (e.target.closest(".lien-retour a") && e.timeStamp - ecranChangeA < GARDE_ARRIVEE_MS) e.preventDefault();
});
// La fermeture d'une feuille de Poomsae compte comme une arrivée : le second appui d'un double appui tombe sur la page
// ou sur la barre d'onglets, qu'elle cachait. « close » ne remonte pas, d'où la capture.
let feuilleFermeeA = -Infinity;
document.getElementById("poomsae").addEventListener("close", (e) => { feuilleFermeeA = e.timeStamp; }, true);
// Sur Poomsae, l'examen blanc, les deux Lexiques et les deux écrans de fin : tout appui. La glissière bouge dès que le doigt se pose, d'où touchstart et mousedown.
// Un clic sans appui (detail 0 : le clavier) passe.
function avalerLAppuiTropTot(e, depuis) {
  if (e.type === "click" && e.detail === 0) return;
  if (e.timeStamp - depuis < GARDE_ARRIVEE_MS) {
    e.preventDefault();
    e.stopPropagation();
  }
}
const ignorerLAppuiDArrivee = (e) => avalerLAppuiTropTot(e, Math.max(ecranChangeA, feuilleFermeeA));
const apresUneFeuille = (e) => avalerLAppuiTropTot(e, feuilleFermeeA);
// « Retour » du résultat de l'examen blanc et « Continuer » de la fin d'une leçon mènent à l'accueil, la croix et le retour de
// « Dis son nom » à Réviser : le second appui d'un double appui tombe sur la barre d'onglets (« Défis » est à la même place
// que le bouton) ou sur l'écran d'arrivée.
let venuDUnResultat = false;
const apresUnResultat = (e) => { if (venuDUnResultat) ignorerLAppuiDArrivee(e); };
for (const type of ["touchstart", "mousedown", "click"]) {
  const options = { capture: true, passive: false };
  for (const id of ["badges", "poomsae", "examen-blanc", "images", "lexique", "et-apres", "fin", "defi-fin", "nom"]) document.getElementById(id).addEventListener(type, ignorerLAppuiDArrivee, options);
  for (const zone of [document.getElementById("accueil"), document.getElementById("reviser"), document.querySelector(".onglets")]) zone.addEventListener(type, apresUnResultat, options);
  document.querySelector(".onglets").addEventListener(type, apresUneFeuille, options);
}

let jourDuDessin; // le jour du dernier changement d'écran ou redessin
let minuit; // la minuterie de #badges
let lienAttendu = null; // un lien de défi reçu avant la réponse à « Tu débutes ? »

function afficherEcran() {
  ecranChangeA = performance.now();
  jourDuDessin = aujourdhui();
  arreterLeMot();
  const ecrans = [...document.querySelectorAll("main > section[id]")];
  const demande = location.hash.slice(1).split("?")[0];
  let cible = ecrans.some((e) => e.id === demande) ? demande : ECRAN_PAR_DEFAUT;
  if (cible === "lecon" && !leconCourante()) cible = ECRAN_PAR_DEFAUT;
  if (cible === "fin" && !leconTerminee()) cible = ECRAN_PAR_DEFAUT;
  if (cible === "defi" && !defiCourant()) cible = "defis";
  if (cible === "defi-fin" && !defiTermine()) cible = "defis";
  const question = questionEnAttente();
  // Un défi reçu avant la réponse revient au premier écran d'après, détour par « J'ai un code » compris.
  if (!question && lienAttendu !== null && demande !== "reglages") {
    history.replaceState(null, "", lienAttendu);
    lienAttendu = null;
    return afficherEcran();
  }
  if (question && cible !== "reglages") {
    if (location.hash.startsWith("#defis?")) lienAttendu = location.hash;
    cible = "premiere";
  } else if (cible === "premiere" || !ecranPermis(cible, location.hash, etatCourant(), contexteDesEtapes())) {
    cible = ECRAN_PAR_DEFAUT;
  }
  // L'adresse dit la vérité : sinon, retaper la même ancre ne changerait rien (pas de hashchange).
  if (cible !== demande) history.replaceState(null, "", `#${cible}`);
  const precedent = document.body.dataset.ecran; // l'écran qu'on quitte (absent au premier affichage)
  for (const e of ecrans) e.hidden = e.id !== cible;
  document.body.dataset.ecran = cible;
  document.body.classList.toggle("sans-onglets", question);
  entrerSurLEcran(cible);
  redessinerLaBarre();
  // La page est la même pour tous les écrans : sans cela, on arrive sur le suivant aussi bas qu'on était sur l'autre. Et au
  // « retour » du navigateur, celui-ci remettrait l'ancienne hauteur après nous : réglage propre à chaque entrée de l'historique.
  history.scrollRestoration = cible === "lecon" ? "auto" : "manual";
  if (cible !== precedent && cible !== "lecon") window.scrollTo(0, 0);
  venuDUnResultat = (cible === "accueil" && (precedent === "examen-blanc" || precedent === "fin")) || (cible === "reviser" && precedent === "nom");
  // « Arrêter », « Fin » et « Retour » de la séance tombent aussi sur la barre d'onglets.
  if (cible === "accueil" && precedent === "seance") venuDUnResultat = true;
  // La croix et « Retour à Poomsae » de « Et après ? » aussi.
  if (cible === "poomsae" && precedent === "et-apres") venuDUnResultat = true;
  const ongletCourant = ONGLET_DE[cible];
  for (const onglet of document.querySelectorAll(".onglets a")) {
    if (onglet.hash.slice(1) === ongletCourant) onglet.setAttribute("aria-current", "page");
    else onglet.removeAttribute("aria-current");
  }
  const racine = document.getElementById(cible);
  if (cible === "premiere") afficherPremiere(racine, () => { location.hash = "#accueil"; });
  if (cible === "accueil") afficherAccueil(racine);
  if (cible === "lecon") afficherLecon(racine);
  if (cible === "fin") afficherFin(racine);
  if (cible === "pret") afficherPret(racine);
  if (cible === "lexique") afficherLexique(racine);
  if (cible === "reviser") afficherReviser(racine);
  if (cible === "nom") afficherNom(racine);
  else if (precedent === "nom") quitterNom(document.getElementById("nom"));
  if (cible === "poomsae") poserLaTuile(racine);
  if (cible === "et-apres") afficherEtApres(racine);
  else if (precedent === "et-apres") quitterEtApres(document.getElementById("et-apres"));
  if (cible === "images") afficherImages(racine, precedent === "images");
  else if (precedent === "images") quitterImages(document.getElementById("images"));
  if (cible === "moi") afficherMoi(racine);
  if (cible === "badges") afficherBadges(racine);
  if (cible === "sources") afficherSources(racine);
  if (cible === "examen") afficherExamen(racine);
  if (cible === "examen-blanc") afficherExamenBlanc(racine);
  else oublierExamenBlanc();
  if (cible === "reglages") afficherReglages(racine);
  if (cible === "defis") afficherDefis(racine);
  if (cible === "defi-fin") afficherFinDefi(racine);
  if (cible === "poomsae") initialiserPoomsae(racine);
  else arreterPoomsae();
  if (cible === "defi") afficherDefi(racine);
  else arreterDefi();
  if (cible === "dictee") afficherDictee(racine);
  else arreterDictee();
  if (cible === "seance") afficherSeance(racine);
  else arreterSeance();
  attendreMinuit();
}

addEventListener("hashchange", afficherEcran);
afficherEcran();

// ---- L'app restée ouverte la nuit (v24) ---------------------------------------------
// Au retour au premier plan, on ne redessine que l'écran : ni la hauteur de page ni la garde du double appui ne bougent.
// Jamais une leçon, un défi, un examen, la dictée, Poomsae ni la fin. Et rien si un autre onglet a écrit : session.js
// recharge, et l'accueil dessiné d'abord écrirait sa mission par-dessus.
const ECRANS_DU_JOUR = { accueil: afficherAccueil, moi: afficherMoi, defis: afficherDefis, pret: afficherPret, badges: redessinerLeJour };

function redessinerSiLeJourAChange() {
  const ecran = document.body.dataset.ecran;
  if (document.visibilityState !== "visible" || !Object.hasOwn(ECRANS_DU_JOUR, ecran)) return;
  if (jourDuDessin === aujourdhui() || unAutreOngletAEcrit()) return;
  jourDuDessin = aujourdhui();
  suivreLeJour();
  ECRANS_DU_JOUR[ecran](document.getElementById(ecran));
}
document.addEventListener("visibilitychange", redessinerSiLeJourAChange);
addEventListener("pageshow", redessinerSiLeJourAChange);

// Sur #badges resté allumé, rien d'autre ne dirait que le jour a changé : une minuterie jusqu'à minuit passé d'une seconde.
function attendreMinuit() {
  clearTimeout(minuit);
  if (document.body.dataset.ecran !== "badges") return;
  const m = maintenant();
  minuit = setTimeout(() => {
    redessinerSiLeJourAChange();
    attendreMinuit();
  }, new Date(m.getFullYear(), m.getMonth(), m.getDate() + 1, 0, 0, 1) - m);
}

// ---- Hors connexion et mise à jour (lot K10) ----------------------------------------
// Le service worker (sw.js) garde l'app en cache. Quand une nouvelle version est
// installée, elle ATTEND : on affiche un bandeau, et c'est le toucher de l'élève qui
// la fait passer devant (message SKIP_WAITING), puis la page se recharge UNE fois.

const bandeauMaj = document.getElementById("maj-bandeau");
const boutonMaj = document.getElementById("maj-bouton");
let versionEnAttente = null;
let majDemandee = false; // seul un toucher sur le bandeau autorise le rechargement
let rechargementFait = false; // garde : jamais deux rechargements

function proposerLaMiseAJour(worker) {
  versionEnAttente = worker;
  bandeauMaj.hidden = false;
}

boutonMaj.addEventListener("click", () => {
  if (!versionEnAttente) return;
  majDemandee = true;
  boutonMaj.disabled = true;
  versionEnAttente.postMessage({ type: "SKIP_WAITING" });
});

async function enregistrerLeServiceWorker() {
  try {
    const enregistrement = await navigator.serviceWorker.register("sw.js", { scope: "./" });
    // Une version déjà installée attendait avant même ce chargement.
    if (enregistrement.waiting) proposerLaMiseAJour(enregistrement.waiting);
    // Ou elle s'installe pendant la session. Sans contrôleur, c'est la toute première
    // installation : rien à mettre à jour.
    enregistrement.addEventListener("updatefound", () => {
      const nouveau = enregistrement.installing;
      nouveau?.addEventListener("statechange", () => {
        if (nouveau.state === "installed" && navigator.serviceWorker.controller) proposerLaMiseAJour(nouveau);
      });
    });
  } catch (erreur) {
    console.error("Kihapp : le service worker n'a pas pu s'enregistrer.", erreur);
  }
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // La toute première installation prend aussi le contrôle (clients.claim) : pas de rechargement alors.
    if (!majDemandee || rechargementFait) return;
    rechargementFait = true;
    location.reload();
  });
  if (document.readyState === "complete") enregistrerLeServiceWorker();
  else addEventListener("load", enregistrerLeServiceWorker);
}
