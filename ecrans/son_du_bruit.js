// Kihapp, ecrans/son_du_bruit.js : le son des bruits de la dictée debout et de la séance. Rien ici ne touche au DOM : on ouvre,
// on ferme, on claque à un instant de l'horloge du téléphone, on surveille. Sans son, rien ne change à l'écran.
//
// creerSonDuBruit() rend un son à soi : chaque écran a le sien, fermer l'un ne coupe pas l'autre.

import { echantillons, SONS } from '../moteur/claquement.js';
import { sonPerdu } from '../moteur/dictee_seance.js';

export function creerSonDuBruit() {
  let son = null; // { ctx, sources, tampons, decalage, horlogeVue } ou null : pas de son
  let sessionPrise = false; // navigator.audioSession mis sur « playback »

  // Un contexte audio NEUF à chaque toucher de « Tester le son », « Commencer » et « Reprendre », l'ancien fermé avant.
  // Rien n'attend resume() ni close() : sur iPhone, leur réponse peut ne jamais venir, et la dictée part quand même.
  // La session « playback » doit être posée avant le contexte : sans elle, le bouton silencieux de l'iPhone coupe tout.
  function ouvrir() {
    fermer();
    const s = { ctx: null, sources: new Set(), tampons: new Map(), decalage: null, horlogeVue: null };
    try {
      if (navigator.audioSession) {
        navigator.audioSession.type = 'playback';
        sessionPrise = true;
      }
      s.ctx = new AudioContext();
      // Si la réponse arrive après qu'on a fermé ou remplacé ce contexte, on le referme.
      s.ctx.resume().then(() => { if (son !== s) return s.ctx.close(); }).catch(() => {});
    } catch {
      return; // pas de son : fermer() l'a déjà mis à null
    }
    son = s;
  }

  function fermer() {
    if (sessionPrise) {
      sessionPrise = false;
      navigator.audioSession.type = 'auto';
    }
    if (!son) return;
    for (const source of son.sources) {
      source.stop();
      source.disconnect();
    }
    son.ctx.close().catch(() => {});
    son = null;
  }

  // Joue le claquement `nom` à l'instant `quand` de l'horloge audio. Un son qui échoue ne gêne pas l'écran.
  function jouer(nom, quand) {
    try {
      let tampon = son.tampons.get(nom);
      if (!tampon) {
        const valeurs = echantillons(nom, son.ctx.sampleRate);
        tampon = son.ctx.createBuffer(1, valeurs.length, son.ctx.sampleRate);
        tampon.getChannelData(0).set(valeurs);
        son.tampons.set(nom, tampon);
      }
      const source = son.ctx.createBufferSource();
      source.buffer = tampon;
      source.connect(son.ctx.destination);
      source.start(quand);
      son.sources.add(source);
    } catch {
      fermer();
    }
  }

  // `quand` est un instant de l'horloge du téléphone ; le décalage le porte sur l'horloge audio.
  function claquer(nom, quand) {
    if (son && son.decalage !== null) jouer(nom, quand + son.decalage);
  }

  // Accroche le son dès que son horloge avance (un contexte « running » à l'horloge figée ne l'est pas), puis le surveille.
  // Vrai s'il faut mettre en pause. `depart` : la fin du décompte, dont les 3, 2, 1 à venir se programment à l'accroche.
  // `repriseApresPerte` (ou null) et `essaiApresPerte` : un son perdu moins de `essaiApresPerte` secondes après une reprise
  // qui suivait une perte n'est pas revenu, on continue à l'œil.
  function suivre(t, { depart, repriseApresPerte = null, essaiApresPerte = 0 }) {
    if (!son) return false;
    const { ctx } = son;
    if (son.decalage === null) {
      if (ctx.state !== 'running') return false;
      if (son.horlogeVue === null || ctx.currentTime <= son.horlogeVue) {
        son.horlogeVue = ctx.currentTime;
        return false;
      }
      son.decalage = ctx.currentTime - t;
      for (const avant of [3, 2, 1]) if (depart - avant > t) claquer('commandement', depart - avant);
      return false;
    }
    if (!sonPerdu({ aDemarre: true, etat: ctx.state, horlogeAudio: ctx.currentTime, maintenant: t, decalage: son.decalage })) return false;
    if (repriseApresPerte !== null && t - repriseApresPerte < essaiApresPerte) {
      fermer(); // il n'est pas revenu : on continue à l'œil, sans nouvelle pause
      return false;
    }
    return true;
  }

  // Les trois bruits, l'un après l'autre.
  function tester() {
    ouvrir();
    // jouer() remet son à null si un son échoue : on le revérifie à chaque fois.
    SONS.forEach((nom, i) => { if (son) jouer(nom, son.ctx.currentTime + 0.05 + i * 0.7); });
  }

  /** Vrai tant qu'un son ouvert n'est pas accroché à l'horloge : un claquement demandé maintenant se perdrait. */
  const attend = () => son !== null && son.decalage === null;

  /** Vrai s'il faut dire « Sans le son » : pas de son du tout, ou pas accroché une seconde après `debut`. */
  const muet = (t, debut) => !son || (son.decalage === null && t - debut > 1);

  return { ouvrir, fermer, claquer, suivre, tester, muet, attend };
}
