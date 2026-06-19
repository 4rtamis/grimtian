/* ============================================================
   grammar.js — the rules of Grimtian, in one editable place.

   Everything the translator knows about morphology lives here so
   the language can be tuned without touching the UI. Affixes are
   written in Grimtian SPELLING (not IPA), because the dictionary
   is keyed by spelling and that is what players type.

   Spelling note: a final vowel is detected with `endsWithVowel`,
   which treats the Grimtian written vowels a ä å e i o ö u y as
   vowels.
   ============================================================ */

export const VOWELS = ['a', 'ä', 'å', 'e', 'i', 'o', 'ö', 'u', 'y'];

export function endsWithVowel(word) {
  if (!word) return false;
  return VOWELS.includes(word[word.length - 1].toLowerCase());
}

/* ---- Sentence-level facts (shown in the Grammar page too) ---- */
export const SYNTAX = {
  wordOrder: 'Subject – Verb – Indirect object – Direct object',
  adjectives: 'Adjectives come before the noun.',
  adposition: 'Postpositions (the adposition follows its noun).',
};

/* ---- Noun inflection ----
   Each entry: how to build the form from a bare noun stem. */
export const NOUN = {
  definiteSingular:   { label: 'Definite singular',   gloss: 'the X',     build: (s) => s + 'i' },
  definitePlural:     { label: 'Definite plural',     gloss: 'the Xs',    build: (s) => s + (endsWithVowel(s) ? 'rr' : 'ärr') },
  indefiniteSingular: { label: 'Indefinite singular', gloss: 'a X',       build: (s) => s + 'u' },
  indefinitePlural:   { label: 'Indefinite plural',   gloss: 'some Xs',   build: (s) => s + (endsWithVowel(s) ? 'p' : 'ap') },
  possessed:          { label: 'Possessed',           gloss: "(sb's) X",  build: (s) => s + (endsWithVowel(s) ? 'f' : 'yf') },
};

/* ---- Verb inflection ---- */
export const VERB = {
  present:     { label: 'Present',     gloss: 'X',           build: (s) => s },
  past:        { label: 'Past',        gloss: 'Xed',         build: (s) => s + (endsWithVowel(s) ? 'lv' : 'ålv') },
  future:      { label: 'Future',      gloss: 'will X',      build: (s) => s + 'i' },
  progressive: { label: 'Progressive', gloss: 'be Xing',     build: (s) => s + (endsWithVowel(s) ? 'ngs' : 'ongs') },
  perfect:     { label: 'Perfect',     gloss: 'have Xed',    build: (s) => s + 'ätt' },
  passive:     { label: 'Passive',     gloss: 'be Xed',      build: (s) => s + 'irs' },
  question:    { label: 'Question',    gloss: 'X?',          build: (s) => s + (endsWithVowel(s) ? 'ngkt' : 'ängkt') },
};

/* ---- Pronouns (nominative / accusative) ----
   Keyed so the translator can map English pronouns onto them. */
export const PRONOUNS = [
  { person: '1sg',        nom: 'spruk', acc: 'ply',  en_nom: ['i'],    en_acc: ['me'] },
  { person: '2sg',        nom: 'irt',   acc: 'i',     en_nom: ['you'],  en_acc: ['you'] },
  { person: '3sg',        nom: 'pu',    acc: 'gå',    en_nom: ['he', 'she', 'it'], en_acc: ['him', 'her', 'it'] },
  { person: '1pl.incl',   nom: 'pi',    acc: 'bla',   en_nom: ['we'],   en_acc: ['us'] },
  { person: '1pl.excl',   nom: 'hu',    acc: 'spi',   en_nom: [],       en_acc: [] },
  { person: '2pl',        nom: 'trä',   acc: 'gräl',  en_nom: ['you', 'you all', "y'all"], en_acc: ['you', 'you all'] },
  { person: '3pl',        nom: 'vö',    acc: 'of',    en_nom: ['they'], en_acc: ['them'] },
];

/* ---- Possessive determiners ---- */
export const POSSESSIVES = [
  { person: '1sg',      gr: 'krö',  en: ['my'] },
  { person: '2sg',      gr: 'klu',  en: ['your'] },
  { person: '3sg',      gr: 'vä',   en: ['his', 'her', 'its'] },
  { person: '1pl.incl', gr: 'batt', en: ['our'] },
  { person: '1pl.excl', gr: 'my',   en: [] },
  { person: '2pl',      gr: 'i',    en: ['your'] },
  { person: '3pl',      gr: 'fla',  en: ['their'] },
];

/* ---- Numbers (base-20) ---- */
export const NUMERALS = [
  { n: 1, gr: 'grik' }, { n: 2, gr: 'pock' }, { n: 3, gr: 'vu' },
  { n: 4, gr: 'pla' },  { n: 5, gr: 'ma' },   { n: 6, gr: 'vi' },
  { n: 7, gr: 'bro' },  { n: 8, gr: 'la' },   { n: 9, gr: 'pä' },
  { n: 10, gr: 'vy' },  { n: 11, gr: 'ni' },  { n: 12, gr: 'flars' },
  { n: 13, gr: 'unt' }, { n: 14, gr: 'sju' }, { n: 15, gr: 'fuv' },
  { n: 16, gr: 'svörko' }, { n: 17, gr: 'ja' }, { n: 18, gr: 'o' },
  { n: 19, gr: 'e' },   { n: 20, gr: 'to' },  { n: 400, gr: 'i' },
  { n: 8000, gr: 'bä' },
];

/* ---- Derivational morphology (reference + used lightly) ---- */
export const DERIVATION = [
  { from: 'Adjective', to: 'Adverb',                rule: 'vowel: +gs · else +ägs' },
  { from: 'Adjective', to: 'Noun (quality of)',     rule: '+o' },
  { from: 'Adjective', to: 'Verb (to make X)',      rule: '+a' },
  { from: 'Noun',      to: 'Adjective (having X)',  rule: 'vowel: +ngs · else +ings' },
  { from: 'Noun',      to: 'Adjective (relating to)', rule: '+e' },
  { from: 'Noun',      to: 'Verb',                  rule: '+un' },
  { from: 'Verb',      to: 'Adjective (result of)', rule: '+itt' },
  { from: 'Verb',      to: 'Noun (act of)',         rule: '+ymn' },
  { from: 'Verb',      to: 'Noun (product of)',     rule: 'vowel: +mti · else +ämti' },
  { from: 'Verb',      to: 'Agent (one who Xs)',    rule: '+i' },
  { from: 'Noun',      to: 'Place of',              rule: '+e' },
  { from: 'any',       to: 'Tending to',            rule: '+u' },
  { from: 'any',       to: 'Diminutive',            rule: 'vowel: +di · else +udi' },
  { from: 'any',       to: 'Augmentative',          rule: '+å' },
];
