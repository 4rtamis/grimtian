/* ============================================================
   dictionary.js — load the word list and build fast lookup maps.

   The raw data is src/data/dictionary.json, each entry shaped:
     { id, gr, ipa, pos, en: [definition, ...] }
   ============================================================ */

import raw from '../data/dictionary.json';

export const ENTRIES = raw;

/** Normalise for searching: lowercase, strip surrounding punctuation. */
export function norm(s) {
  return (s || '')
    .toLowerCase()
    .trim()
    .replace(/^[^\p{L}]+|[^\p{L}]+$/gu, '');
}

/* --- Grimtian -> entries (a spelling can have several senses) --- */
const grMap = new Map();
for (const e of ENTRIES) {
  const k = norm(e.gr);
  if (!grMap.has(k)) grMap.set(k, []);
  grMap.get(k).push(e);
}

/* --- English word -> entries.
   We index every individual English gloss AND every word inside it,
   so "rise" and "climb" both point at the entry glossed "rise, climb". */
const enMap = new Map();
for (const e of ENTRIES) {
  for (const def of e.en) {
    const full = norm(def);
    addEn(full, e);
    // also index single words within a multiword gloss
    for (const w of full.split(/\s+/)) {
      const cleaned = norm(w);
      if (cleaned && cleaned.length > 1) addEn(cleaned, e);
    }
  }
}
function addEn(key, entry) {
  if (!key) return;
  if (!enMap.has(key)) enMap.set(key, []);
  const list = enMap.get(key);
  if (!list.includes(entry)) list.push(entry);
}

export function lookupGrimtian(word) {
  return grMap.get(norm(word)) || [];
}

export function lookupEnglish(word) {
  return enMap.get(norm(word)) || [];
}

/** Pick the best entry for an English word, optionally preferring a part of speech. */
export function bestEnglish(word, preferPos) {
  const hits = lookupEnglish(word);
  if (!hits.length) return null;
  if (preferPos) {
    const p = hits.find((h) => h.pos === preferPos);
    if (p) return p;
  }
  // prefer an entry whose gloss is exactly this word
  const exact = hits.find((h) => h.en.some((d) => norm(d) === norm(word)));
  return exact || hits[0];
}
