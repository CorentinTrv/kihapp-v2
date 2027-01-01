// Kihapp, essai-3d/coups-animes/coups.js : Bandal, Mireu, Nelyeu et Ap Tchagui, jambe droite, en boucle.
// Module pur : aucun DOM, aucune horloge. Il n'importe que app/ ; pour l'y copier, seuls ces chemins changent (LISEZ.md).
//
//   const g = coupEnBoucle('bandal-tchagui');  // { id, debut, fin, fixe, vue, cadre, fichier, appui, image, paumes, maillage, camera, mouvements }
//   const f = g.image(t), m = g.maillage(perso, f, g.paumes(t), { expression: 'calme', clin: 0 }), vue = g.camera(f);
//
// Le geste est celui de l'atelier (essai-3d/techniques/), jugé contre les films : le changer d'abord là-bas. coups_test.js compare. Ap Tchagui
// est le coup de pied du 14 d'Il Jang, sans son coup de poing : sa jambe change avec le poomsae, sa garde est à lui.

import { construireSegments, frameAt, Q_ARME, Q_FRAPPE, Q_RETOUR } from '../animation/chronologie.js';
import { add, clamp, cross, D, dot, ik, len, lerp, lerp3, mul, smooth, sub } from '../animation/geometrie.js';
import { mir, POITRINE_L } from '../animation/poses.js';
import { TAEGEUK_IL_JANG } from '../contenu/taegeuk_il_jang.js';
import { cameraDeLImage } from '../personnage/camera.js';
import { paumeDe } from '../personnage/paumes.js';
import { indiceOs, maillageDuPersonnage, OS_COTE, pointsDe } from '../personnage/personnage.js';
import { squelette } from '../personnage/squelette.js';
import { AP_TCHAGUI, ARRIVEE, CADRE, COUPS, DEPART } from './donnees.js';

const HAUT = [0, 1, 0], PLANTE = 0.147; // de la cheville à la plante, où le pied d'appui pivote sans glisser
const unit = (a) => mul(a, 1 / (len(a) || 1e-9)), perp = (a, axe) => unit(sub(a, mul(axe, dot(a, axe))));
const cap = (a) => [Math.sin(a * D), 0, Math.cos(a * D)], droite = (a) => [Math.cos(a * D), 0, -Math.sin(a * D)];
function slerp(a, b, k) { const c = clamp(dot(a, b), -1, 1), w = Math.acos(c); return w < 1e-4 ? unit(lerp3(a, b, k)) : unit(add(mul(a, Math.sin((1 - k) * w)), mul(b, Math.sin(k * w)))); }
const arrive = (u) => smooth(Math.pow(clamp(u, 0, 1), 1.35)); // la frappe accélère tard et s'arrête net
const VITE = 420; // degrés par seconde de la jambe tendue à l'impact du coup marteau
const W3 = (p) => [p.x, 0.08, p.z];
const JAMBE = 0.838; // hanche à cheville, au plus : la portée de chronologie.js

// Le geste d'un coup : ses instants, en secondes, et ses deux poses au sol. technique : un id de donnees.js, ou un objet du même format.
export function coupDe(technique) {
  if ((technique.id ?? technique) === AP_TCHAGUI.id) return apTchaguiDe(technique.id ? technique : AP_TCHAGUI);
  const c = typeof technique === 'string' ? COUPS.find((x) => x.id === technique) : technique;
  if (!c) throw new Error(`coups : « ${technique} » est inconnu`);
  const d = c.durees, instants = { debut: 0.3 }; let t = 0.3;
  for (const [duree, fin] of c.sommet ? [['montee', 'arme'], ['extension', 'sommet'], ['tenu', 'bascule'], ['descente', 'impact'], ['pose', 'arrivee']] : [['montee', 'arme'], ['extension', 'impact'], ['tenu', 'repli'], ['repli', 'retour'], ['pose', 'arrivee']]) instants[fin] = t += d[duree];
  Object.assign(instants, { tenue: t + 0.12, fin: t + d.tenue - 0.01 });
  // La plante gauche ne quitte jamais sa place.
  const plante = add([DEPART.L.x, 0, DEPART.L.z], mul(cap(DEPART.L.a), PLANTE)), droit = mir(POITRINE_L);
  return { id: c.id, coup: c, plante, instants, poings: c.poings || { LH: POITRINE_L, RH: droit }, paumes: { LH: paumeDe(POITRINE_L, 'L'), RH: paumeDe(droit, 'R') }, etats: { A: DEPART, B: ARRIVEE } };
}

// Ap Tchagui : le 14 d'Il Jang, joué par le moteur du poomsae, avec la garde de la boucle du début à la fin, donc sans son coup de poing.
// `chrono` : cette chronologie, que lisent aussi les bâtons.
function apTchaguiDe(c) {
  const M = TAEGEUK_IL_JANG.mouvements, i = M.findIndex((x) => x.id === c.mouvement), garde = { ...c.poings, buste: 0 }, base = M[i];
  const chrono = construireSegments([{ ...base, id: c.id, technique: c.id, prep: garde, to: { ...base.to, ...garde }, kick: { ...base.kick, bras: c.poings, devant: undefined } }], { ...M[i - 1].to, ...garde });
  const m = chrono.mouvements[0], a = (q) => m.tm0 + q * (m.tB - m.tm0), retour = a(Q_RETOUR), arrivee = retour + m.kick.pose, droit = mir(POITRINE_L);
  return { id: c.id, coup: c, chrono, instants: { debut: m.t0, arme: a(Q_ARME), impact: a(Q_FRAPPE), retour, arrivee, tenue: arrivee + 0.12, fin: m.t1 - AVANT_T1 }, poings: c.poings, paumes: { LH: paumeDe(POITRINE_L, 'L'), RH: paumeDe(droit, 'R') } };
}
// Son image : celle du moteur, et l'élan sur la seule cheville qui frappe, vue du bassin.
function imageDApTchagui(g, t) {
  const f = { ...frameAt(g.chrono, t), frappe: 'R' }, e = g.coup.elan, d = t - g.instants.arme, q = e ? PHI(d, d < 0 ? e.avant : e.apres) : 0;
  if (!q) return f;
  const v = g.elan ||= (() => { const [a, b] = [-e.pas, e.pas].map((x) => { const { feet: { R }, pel } = frameAt(g.chrono, g.instants.arme + x); return [R.x - pel.x, R.lift - pel.h, R.z - pel.z]; }); return mul(sub(b, a), 1 / 2 / e.pas); })();
  const R = f.feet.R;
  return { ...f, feet: { ...f.feet, R: { ...R, x: R.x + v[0] * q, lift: Math.max(0, R.lift + v[1] * q), z: R.z + v[2] * q } } };
}

// Les nombres d'un état, mélangés. Le départ et l'arrivée : pied à plat, cap 0, buste droit.
const SOL = { th: 0, talon: 0, penche: 0, avance: 0 };
const nombres = (a, b, k) => Object.fromEntries(['th', 'appui', 'talon', 'penche', 'avance'].map((n) => [n, lerp(a[n], b[n], k)]));

// De 0 à 1 en passant par (0,5 ; y), sans vitesse aux deux bouts et sans reculer (cubique d'Hermite, d'un noeud à l'autre).
const hermite = (x, a, b, u, v) => { const x2 = x * x, x3 = x2 * x; return a * (2 * x3 - 3 * x2 + 1) + u * (x3 - 2 * x2 + x) + b * (3 * x2 - 2 * x3) + v * (x3 - x2); };
const passe = (x, y) => { const v = 2 * y * (1 - y); return x < 0.5 ? hermite(x * 2, 0, y, 0, v) : hermite(x * 2 - 1, y, 1, v, 0); };

// L'élan : le pied traverse l'armé sans s'y arrêter. Un humain filmé ne ralentit pas entre le décollage et la frappe (half 0:56,9 à
// 0:57,4 : 11 cm par image au moins) ; ici la montée finissait et la frappe commençait à vitesse nulle. On ajoute au geste, de
// part et d'autre de l'armé, l'écart PHI(temps) x vitesse : nul à l'armé même, dont la pose ne bouge donc pas, nul au-delà de la fenêtre.
const PHI = (d, w) => (Math.abs(d) >= w ? 0 : d * (1 - (d / w) ** 2) ** 2);
const melange = (A, B, f) => Object.fromEntries(Object.keys(A).map((k) => [k, Array.isArray(A[k]) ? A[k].map((x, i) => f(x, B[k][i])) : f(A[k], B[k])]));
function etatDroit(g, t) {
  const E = etapeDroite(g, t), e = g.coup.elan, d = t - g.instants.arme, q = e ? PHI(d, d < 0 ? e.avant : e.apres) : 0;
  if (!q) return E;
  const v = g.elan ||= (() => { const [a, b] = [-e.pas, e.pas].map((x) => etapeDroite(g, g.instants.arme + x).x), v = melange(a, b, (x, y) => (y - x) / 2 / e.pas);
    // Un coup qui pousse tout droit (Mireu) : la cheville passe l'armé dans la ligne de sa poussée.
    if (v.pied) { const c = g.coup, L = unit(sub(c.impact.cheville, c.arme.cheville)); v.pied = mul(L, dot(v.pied, L)); } return v; })();
  return { ...E, x: melange(E.x, v, (x, y) => x + y * q) };
}

// Le pied d'appui tourne sur sa plante ; le bassin se tient au-dessus de sa cheville.
// roule : le talon se lève en roulant exactement sur la plante, la cheville avance et monte. Sans lui (Bandal, déjà jugé, talon à 2 cm), elle monte seulement.
function appuiDe({ coup: c, plante }, n) {
  const roul = c.roule ? Math.asin(clamp(n.talon / PLANTE, 0, 1)) : 0, recul = PLANTE * Math.cos(roul) - 0.08 * Math.sin(roul);
  const dirL = cap(n.appui), hL = c.roule ? PLANTE * Math.sin(roul) + 0.08 * Math.cos(roul) : 0.08 + n.talon;
  return { dirL, hL, ankL: add(sub(plante, mul(dirL, recul)), [0, hL, 0]) };
}

function etapeDroite(g, t) {
  const { coup: c, etats: { A, B }, instants: I } = g, milieu3 = (p) => [(p.L.x + p.R.x) / 2, p.h, (p.L.z + p.R.z) / 2];
  const sA = { ...SOL, appui: A.L.a }, sB = { ...SOL, appui: B.L.a }, part = (a, b) => clamp((t - a) / (b - a), 0, 1);
  let n, poids = 1, phase;
  const monte = part(I.debut, I.arme), va = arrive(part(I.arme, I.impact)), revient = smooth(part(I.repli, I.retour)), descend = part(I.retour ?? I.impact, I.arrivee);
  // Le coup marteau : au sommet la jambe s'arrête, puis elle descend sans plus s'arrêter jusqu'au sol.
  const deplie = part(I.arme, I.sommet), tombe = part(I.bascule, I.impact);
  if (t >= I.arme && c.sommet) {
    if (t < I.bascule) { phase = 'deplie'; n = nombres(c.arme, c.sommet, smooth(deplie)); }
    else if (t < I.impact) { phase = 'descente'; n = nombres(c.sommet, c.impact, smooth(tombe)); }
    else { phase = 'pose'; n = nombres(c.impact, sB, smooth(descend)); poids = 1 - smooth(descend); }
  }
  else if (t < I.arme) { phase = 'montee'; n = nombres(sA, c.arme, smooth(monte)); poids = smooth(clamp(monte * 1.15, 0, 1)); }
  else if (t < I.repli) { phase = 'frappe'; n = nombres(c.arme, c.impact, va); }
  else if (t < I.retour) { phase = 'repli'; n = nombres(c.impact, c.arme, revient); }
  else { phase = 'pose'; n = nombres(c.arme, sB, smooth(descend)); poids = 1 - smooth(descend); }
  const { ankL } = appuiDe(g, n), P = phase === 'pose' ? B : A;
  const rt = droite(n.th), appuye = add([ankL[0], 0.915 + n.talon / 2, ankL[2]], add(mul(rt, 0.09), [0, 0, n.avance])), pel = lerp3(milieu3(P), appuye, poids);
  const hipR = add(pel, mul(rt, 0.09)), W = (v) => add(pel, v);
  // La jambe qui frappe : la cheville, le genou, et le devant du tibia.
  const os = (e) => { const a = W(e.cheville), k = ik(hipR, a, 0.42, 0.42, e.genou ? sub(W(e.genou), hipR) : e.pole); return [unit(sub(k, hipR)), unit(sub(a, k))]; };
  let ank, knee, pointe, orteils, a;
  if (c.sommet && phase !== 'montee') {
    a = n.th; const [p, q, m] = [os(c.arme), os(c.sommet), os(c.impact)];
    if (phase === 'deplie') {
      pointe = lerp(c.arme.pointe, c.sommet.pointe, smooth(deplie)); orteils = lerp(c.arme.orteils, c.sommet.orteils, smooth(deplie));
      knee = add(hipR, mul(slerp(p[0], q[0], passe(deplie, c.deplie.cuisse)), 0.42)); ank = add(knee, mul(slerp(p[1], q[1], passe(deplie, c.deplie.tibia)), 0.42));
    } else {
      // La jambe tendue tourne autour de la hanche : u compte l'angle, sans à-coup à l'impact (vitesse commune VITE, en degrés par seconde).
      const jambe = ([x, y]) => mul(add(x, y), 0.42), sol = sub(W3(B.R), add(milieu3(B), mul(droite(B.th), 0.09))), au = jambe(m);
      const angle = (v) => Math.atan2(v[1], Math.hypot(v[0], v[2])) / D, aS = angle(jambe(q)), aI = angle(au), aP = angle(sol), dD = c.durees.descente, dP = c.durees.pose;
      const f = phase === 'descente' ? hermite(tombe, aS, aI, 0, -VITE * dD) : hermite(descend, aI, aP, -VITE * dP, -120 * dP);
      const [x, y, k] = phase === 'descente' ? [jambe(q), au, clamp((aS - f) / (aS - aI), 0, 1)] : [au, sol, clamp((aI - f) / (aI - aP), 0, 1)], plat = ([u, , w]) => unit([u, 0, w]);
      const h = unit(lerp3(plat(x), plat(y), k)), l = add(mul(h, Math.cos(f * D)), [0, Math.sin(f * D), 0]); // droit devant, en descendant
      ank = add(hipR, mul(l, lerp(len(x), len(y), k)));
      // La rotule regarde vers le haut et le visage (celle du sommet, puis le plan de la jambe), puis devant quand la jambe est basse.
      const pli = unit(cross(l, droite(n.th)));
      knee = ik(hipR, ank, 0.42, 0.42, phase === 'pose' ? slerp(pli, unit(add(cap(n.th), cap(B.R.a))), smooth(descend)) : slerp(perp(q[0], unit(jambe(q))), pli, smooth(tombe)));
      const e = phase === 'descente' ? k : 1; pointe = lerp(c.sommet.pointe, c.impact.pointe, e); orteils = lerp(c.sommet.orteils, c.impact.orteils, e) * (phase === 'pose' ? 1 - smooth(descend) : 1);
      if (phase === 'pose') { pointe = lerp(c.impact.pointe, 0, smooth(descend)); a = lerp(n.th, B.R.a, smooth(descend)); }
    }
  } else if (phase === 'frappe' || phase === 'repli') {
    const e = phase === 'frappe' ? va : 1 - revient; pointe = lerp(c.arme.pointe, c.impact.pointe, e); orteils = lerp(c.arme.orteils, c.impact.orteils, e); a = n.th;
    if (c.trajet === 'droite') { ank = W(lerp3(c.arme.cheville, c.impact.cheville, e)); knee = ik(hipR, ank, 0.42, 0.42, slerp(unit(c.arme.genou ? sub(W(c.arme.genou), hipR) : c.arme.pole), unit(c.impact.pole), e)); }
    else { const [p, q] = [os(c.arme), os(c.impact)]; knee = add(hipR, mul(slerp(p[0], q[0], e), 0.42)); ank = add(knee, mul(slerp(p[1], q[1], e), 0.42)); }
  } else {
    const S = phase === 'pose' ? B.R : A.R, u = phase === 'pose' ? 1 - smooth(descend) : smooth(Math.pow(monte, 1.25)), devant = unit(add(cap(n.th), cap(S.a)));
    ank = lerp3([S.x, 0.08, S.z], W(c.arme.cheville), u); if (c.detour && phase === 'montee') ank = add(ank, mul(c.detour, 16 * u * u * (1 - u) * (1 - u))); a = lerp(S.a, n.th, u); pointe = c.arme.pointe; orteils = c.arme.orteils * u;
    // Le bassin part avant le pied : la jambe trop courte décolle le talon, puis le pied.
    const v = sub(ank, hipR), l = len(v); if (l > JAMBE) ank = add(hipR, mul(v, JAMBE / l));
    knee = ik(hipR, ank, 0.42, 0.42, slerp(devant, unit(c.arme.genou ? sub(W(c.arme.genou), hipR) : c.arme.pole), u));
  }
  // L'état de la jambe et du bassin, en nombres et en directions : c'est là que s'ajoute l'élan. Une poussée droite garde sa cheville.
  const x = { ...n, a, pointe, orteils, pel, ...(c.trajet === 'droite' ? { pied: sub(ank, pel), rotule: perp(sub(knee, hipR), unit(sub(ank, hipR))) } : { cuisse: unit(sub(knee, hipR)), tibia: unit(sub(ank, knee)) }) };
  return { x, phase };
}

// L'image du geste à l'instant t, au format de frameAt, avec en plus genou, pieds, orteils, penche et frappe.
export function imageDe(g, t) {
  if (g.chrono) return imageDApTchagui(g, t);
  const { coup: c } = g, { x: n } = etatDroit(g, t), { a, pointe, orteils, pel } = n, hipR = add(pel, mul(droite(n.th), 0.09)), { dirL, hL, ankL } = appuiDe(g, n);
  const knee = n.pied ? ik(hipR, add(pel, n.pied), 0.42, 0.42, n.rotule) : add(hipR, mul(unit(n.cuisse), 0.42)), ank = n.pied ? add(pel, n.pied) : add(knee, mul(unit(n.tibia), 0.42));
  // Le pied : à plat au sol ; en l'air, il prolonge le tibia et roule avec le genou. Jamais les orteils dans le tapis.
  const tib = unit(sub(ank, knee)), dev = mul(perp(sub(hipR, knee), tib), -1), vol = smooth(clamp((ank[1] - 0.08) / 0.24, 0, 1)), q = pointe * D;
  let d = unit(lerp3(cap(a), add(mul(dev, Math.cos(q)), mul(tib, Math.sin(q))), vol)); const haut = lerp3(HAUT, sub(mul(dev, Math.sin(q)), mul(tib, Math.cos(q))), vol), bas = (0.03 - ank[1]) / 0.2;
  if (d[1] < bas) { const h = unit([d[0], 0, d[2]]), y = Math.max(bas, -1); d = add(mul(h, Math.sqrt(1 - y * y)), [0, y, 0]); }
  const pitch = Math.asin(clamp(n.talon / PLANTE, 0, 1));
  return {
    s: null, m: null, feet: { L: { x: ankL[0], z: ankL[2], a: n.appui, lift: hL - 0.08 }, R: { x: ank[0], z: ank[2], a, lift: ank[1] - 0.08 } }, pel: { x: pel[0], h: pel[1], z: pel[2] },
    th: n.th, buste: 0, gaze: 0, ...g.poings, penche: n.penche, frappe: 'R', genou: knee, orteils: orteils * vol,
    pieds: { L: { d: add(mul(dirL, Math.cos(pitch)), [0, -Math.sin(pitch), 0]), n: add(mul(dirL, Math.sin(pitch)), [0, Math.cos(pitch), 0]) }, R: { d, n: perp(haut, d) } },
  };
}

export const paumesDe = (g) => g.paumes;

// Le squelette d'une image : celui de l'app, avec le genou du coup de pied et le buste penché.
export function corpsDe(f, x = {}) {
  if (!f.genou) return squelette(f, x);
  const J = squelette(f, { ...x, penche: f.penche }), c = f.frappe, v = sub(J['ank' + c], J['hip' + c]);
  J['knee' + c] = f.genou;
  // pointsDe (personnage.js) tire les orteils selon ce que la cheville avance le long de fw0 : on lui donne la valeur voulue.
  J.fw0 = mul(v, (0.35 + 0.3 * f.orteils) / dot(v, v));
  return J;
}

// Les sommets d'un pied et leur part, cherchés une fois par personnage.
const PIEDS = new WeakMap();
function piedsDe(perso) {
  if (PIEDS.has(perso)) return PIEDS.get(perso);
  const deux = Object.fromEntries(['L', 'R'].map((c) => {
    const os = new Set(OS_COTE.slice(-3).map((n) => indiceOs(c, n))), liste = [];
    for (let i = 0; i < perso.n; i++) { let w = 0; for (let k = i * 4; k < i * 4 + 4; k++) if (os.has(perso.os[k])) w += perso.poids[k]; if (w >= 0.004) liste.push([i, w]); }
    return [c, liste];
  }));
  PIEDS.set(perso, deux); return deux;
}

// Tourne un pied du maillage autour de sa cheville N, pour que ses axes (vers les orteils, dessus) deviennent ceux de f.pieds.
// Chaque sommet suit à la part de ses os du pied : la cheville se tord sans se casser.
function tournerLePied(liste, m, N, de, vers, auSol) {
  const axes = ({ d, n }) => [d, n, cross(d, n)], E = axes(de), V = axes(vers), R = (v) => E.reduce((s, e, i) => add(s, mul(V[i], dot(v, e))), [0, 0, 0]);
  for (const [i, w] of liste) {
    const a = i * 3, p = [m.pos[a], m.pos[a + 1], m.pos[a + 2]], r = [m.nor[a], m.nor[a + 1], m.nor[a + 2]], q = lerp3(p, add(N, R(sub(p, N))), w), s = lerp3(r, R(r), w);
    if (auSol) q[1] = Math.max(q[1], Math.min(p[1], auSol)); // la plante et les orteils s'appuient au sol
    for (let k = 0; k < 3; k++) { m.pos[a + k] = q[k]; m.nor[a + k] = s[k]; }
  }
}

// Le personnage posé sur une image. x : les options de maillageDuPersonnage.
export function maillageDe(perso, f, paumes, x = {}) {
  const J = corpsDe(f, x), m = maillageDuPersonnage(perso, J, f, paumes, x);
  if (!f.pieds) return m; // Ap Tchagui : le personnage sait déjà poser ces pieds-là
  const pts = pointsDe(perso.repos, J, f, paumes, x), pieds = piedsDe(perso);
  for (const c of ['L', 'R']) tournerLePied(pieds[c], m, pts[c].N, pts[c], f.pieds[c], c === f.frappe ? 0 : 0.004);
  const S = perso.traits; for (let i = 0; i < S.length; i++) for (let k = 0; k < 3; k++) m.lignes[i * 3 + k] = m.pos[S[i] * 3 + k];
  return m;
}

const AVANT_T1 = 0.01; // gestes.js arrête une boucle un centième avant t1
/**
 * Un coup prêt pour cadreEnBoucle (ecrans/gestes.js, option chrono) et la figure (ecrans/figure.js). Ap Tchagui porte en plus `segs` : il est aussi une
 * chronologie, que les bâtons savent jouer.
 */
export function coupEnBoucle(id) {
  const g = coupDe(id), { instants: { debut, arrivee, fin }, coup: c, chrono } = g, fixe = g.instants[c.fixe ?? 'impact'];
  return {
    ...chrono,
    id, debut, fin, fixe, vue: c.vue, cadre: CADRE, fichier: c.fichier, appui: 'L',
    image: (t) => imageDe(g, t), paumes: () => g.paumes, maillage: maillageDe,
    // Elle suit le bassin sans tourner avec lui (le cap d'Ap Tchagui, celui du 14, ne change pas). cadre : { dist, cote, bas, devant }, celui d'un autre écran.
    camera: (f, cadre = CADRE) => cameraDeLImage(c.vue, f, cadre, chrono ? f.th : 0),
    mouvements: [chrono ? { ...chrono.mouvements[0], fixe } : { id, t0: debut, tm0: debut, tm1: arrivee, t1: fin + AVANT_T1, fixe }],
  };
}
