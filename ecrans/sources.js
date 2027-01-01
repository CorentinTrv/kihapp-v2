// Kihapp, ecrans/sources.js (lot K9) : l'écran #sources.
// D'où vient chaque mot : les documents de contenu/sources.js avec leur date et
// leur lien, puis les doutes en clair avec les mots qu'ils concernent, pour les
// seuls mots au programme. Le contenu est fixe : l'écran se remplit une seule fois.
//
// Aucune adresse ni numéro personnel ici : le dépôt de Kihapp est public. La
// porte ouverte (« Dis-le à Corentin au club ») est du texte fixe d'index.html.

import { UNITES_AU_PROGRAMME } from '../contenu/parcours.js';
import { SOURCES } from '../contenu/sources.js';
import { VOCABULAIRE } from '../contenu/vocabulaire.js';
import { SONS_DISPONIBLES } from './ecouter.js';
import { creer } from './session.js';

// Les mots des unités au programme : leurs doutes et leurs documents sont les seuls montrés.
const MOTS_AU_PROGRAMME = VOCABULAIRE.filter((m) => UNITES_AU_PROGRAMME.some((u) => u.id === m.unite));

/** Ce qui se lit sous un document sans adresse : sa mention puis sa date (« Reçue le 16/12/2026 »). Avec une adresse, la date seule. */
export function datePourAffichage(source) {
  return source.url ? source.date : [source.mention, source.date].filter(Boolean).join(' ');
}

function ligneDocument(source) {
  const li = creer('li', 'src-doc');
  if (source.url) {
    const lien = creer('a', '', source.titre);
    lien.href = source.url;
    lien.target = '_blank';
    lien.rel = 'noopener noreferrer';
    li.append(lien);
  } else {
    li.append(creer('span', '', source.titre));
  }
  li.append(creer('span', 'src-date', datePourAffichage(source)));
  return li;
}

// Un doute : son texte (le même pour tous les mots qui le portent) et les graphies concernées. L'écran les numérote à la
// suite, sans les trous que laissent les doutes des autres grades.
function ligneDoute(n) {
  const concernes = MOTS_AU_PROGRAMME.filter((m) => m.doute?.n === n);
  const li = creer('li', 'src-doute');
  li.append(
    creer('p', '', concernes[0].doute.texte),
    creer('p', 'src-mots', `Concerne : ${concernes.map((m) => m.fftda).join(', ')}`),
  );
  return li;
}

let rempli = false;

export function afficherSources(racine) {
  if (rempli) return;
  rempli = true;
  const documents = Object.entries(SOURCES).filter(([cle]) => MOTS_AU_PROGRAMME.some((m) => m.sources.includes(cle)));
  racine.querySelector('#src-documents').replaceChildren(...documents.map(([, source]) => ligneDocument(source)));
  const numeros = [...new Set(MOTS_AU_PROGRAMME.filter((m) => m.doute).map((m) => m.doute.n))].sort((a, b) => a - b);
  racine.querySelector('#src-doutes').replaceChildren(...numeros.map(ligneDoute));
  racine.querySelector('#src-voix').hidden = !SONS_DISPONIBLES;
}
