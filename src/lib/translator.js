/* ============================================================
   translator.js — a word-by-word translation aid for Grimtian.

   This is NOT machine translation. It glosses each word using the
   dictionary and applies the regular morphology from grammar.js,
   then orders Grimtian output Subject–Verb–IndirectObj–DirectObj.
   It is meant for *simple* sentences and will flag what it can't map.

   Two public functions:
     translateToGrimtian(englishText)  -> { tokens, output, notes }
     translateToEnglish(grimtianText)  -> { tokens, output, notes }
   Each token: { source, result, kind, info }
   ============================================================ */

import {
  lookupGrimtian, bestEnglish, lookupEnglish, norm, ENTRIES,
} from './dictionary.js';
import {
  VERB, NOUN, PRONOUNS, POSSESSIVES, NUMERALS, endsWithVowel,
} from './grammar.js';

/* ---------- small English helpers ---------- */
const ARTICLES_DEF = new Set(['the']);
const ARTICLES_INDEF = new Set(['a', 'an', 'some']);
const COPULA = new Set(['am', 'is', 'are', 'was', 'were', 'be', 'been', 'being']);
const AUX_FUTURE = new Set(['will', 'shall']);
const AUX_PERFECT = new Set(['have', 'has', 'had']);
const AUX_DO = new Set(['do', 'does', 'did']); // English do-support: a grammatical marker, not a content verb

// crude English plural -> singular stemmer for noun lookup
function singularize(w) {
  if (/[^s]s$/.test(w) && !/(ss|us|is)$/.test(w)) return w.replace(/s$/, '');
  if (/ies$/.test(w)) return w.replace(/ies$/, 'y');
  if (/(ches|shes|xes|zes)$/.test(w)) return w.replace(/es$/, '');
  return w;
}
// crude English past/ing -> base for verb lookup
function deinflectVerb(w) {
  const cands = [w];
  if (/ing$/.test(w)) {
    cands.push(w.replace(/ing$/, ''), w.replace(/ing$/, 'e'));
  }
  if (/ed$/.test(w)) {
    cands.push(w.replace(/ed$/, ''), w.replace(/ed$/, 'e'));
    cands.push(w.replace(/ied$/, 'y'));
  }
  if (/s$/.test(w)) cands.push(w.replace(/s$/, ''));
  return cands;
}

function tokenizeEnglish(text) {
  // keep words, drop most punctuation but remember sentence-final ?
  return text
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((t) => t.replace(/[.,;:!]+$/g, ''))
    .filter(Boolean);
}

/* ============================================================
   ENGLISH -> GRIMTIAN
   ============================================================ */
export function translateToGrimtian(text) {
  const words = tokenizeEnglish(text || '');
  const notes = [];
  const first = (words[0] || '').toLowerCase();
  const QUESTION_STARTERS = ['do', 'does', 'did', 'is', 'are', 'am', 'was',
    'were', 'will', 'can', 'could', 'would', 'should', 'who', 'what', 'where',
    'when', 'why', 'how', 'which'];
  const isQuestion = /\?\s*$/.test(text || '') || QUESTION_STARTERS.includes(first);

  const tokens = [];
  let pendingDef = null;       // 'def' | 'indef' | null  (article waiting for a noun)
  let pendingTense = null;     // 'future' | 'perfect' | null
  let pendingProgressive = false;

  for (let i = 0; i < words.length; i++) {
    const rawW = words[i];
    const w = norm(rawW);
    if (!w) continue;

    // articles -> fold into the next noun's definiteness
    if (ARTICLES_DEF.has(w)) { pendingDef = 'def'; tokens.push({ source: rawW, result: '', kind: 'article', info: 'definiteness folded into noun' }); continue; }
    if (ARTICLES_INDEF.has(w)) { pendingDef = 'indef'; tokens.push({ source: rawW, result: '', kind: 'article', info: 'indefiniteness folded into noun' }); continue; }

    // auxiliaries -> remembered as tense/aspect on the next verb
    if (AUX_FUTURE.has(w)) { pendingTense = 'future'; tokens.push({ source: rawW, result: '', kind: 'aux', info: 'future tense on verb' }); continue; }
    if (AUX_PERFECT.has(w)) { pendingTense = 'perfect'; tokens.push({ source: rawW, result: '', kind: 'aux', info: 'perfect aspect on verb' }); continue; }
    if (AUX_DO.has(w)) {
      // "did" signals past; all do-support signals a question when sentence-initial
      if (w === 'did') pendingTense = 'past';
      tokens.push({ source: rawW, result: '', kind: 'aux', info: 'question / tense marker (do-support)' });
      continue;
    }
    if (COPULA.has(w)) {
      // "is ...ing" -> progressive; bare copula has no Grimtian word here
      pendingProgressive = true;
      tokens.push({ source: rawW, result: '', kind: 'aux', info: 'copula / progressive marker' });
      continue;
    }

    // pronouns
    const pron = PRONOUNS.find((p) => p.en_nom.includes(w) || p.en_acc.includes(w));
    if (pron) {
      const acc = pron.en_acc.includes(w) && !pron.en_nom.includes(w);
      tokens.push({ source: rawW, result: acc ? pron.acc : pron.nom, kind: 'pronoun', info: `${pron.person} ${acc ? 'accusative' : 'nominative'}` });
      continue;
    }

    // possessives
    const poss = POSSESSIVES.find((p) => p.en.includes(w));
    if (poss) { tokens.push({ source: rawW, result: poss.gr, kind: 'possessive', info: `${poss.person} possessive` }); continue; }

    // numbers (digits or number words)
    const num = NUMERALS.find((n) => String(n.n) === w || numWord(w) === n.n);
    if (num) { tokens.push({ source: rawW, result: num.gr, kind: 'number', info: `numeral ${num.n}` }); continue; }

    // ---- content words: try verb, then noun, then anything ----
    let entry = null, kind = null, applied = '';

    // verb?
    for (const cand of deinflectVerb(w)) {
      const e = bestEnglish(cand, 'v.');
      if (e && e.pos === 'v.') { entry = e; kind = 'verb'; break; }
    }
    if (entry && kind === 'verb') {
      let stem = entry.gr;
      let form = 'present', built = stem;
      if (pendingProgressive || /ing$/.test(w)) { built = VERB.progressive.build(stem); form = 'progressive'; }
      else if (pendingTense === 'future') { built = VERB.future.build(stem); form = 'future'; }
      else if (pendingTense === 'perfect') { built = VERB.perfect.build(stem); form = 'perfect'; }
      else if (pendingTense === 'past' || /ed$/.test(w)) { built = VERB.past.build(stem); form = 'past'; }
      if (isQuestion && i === verbIndexForQuestion(words)) {
        built = VERB.question.build(stem); form += '+question';
      }
      applied = built;
      tokens.push({ source: rawW, result: applied, kind: 'verb', info: `verb · ${form}` });
      pendingTense = null; pendingProgressive = false;
      continue;
    }

    // noun? (try as-is and singularized)
    let nounEntry = bestEnglish(w, 'n.');
    let wasPlural = false;
    if (!nounEntry) {
      const sg = singularize(w);
      if (sg !== w) { nounEntry = bestEnglish(sg, 'n.'); wasPlural = true; }
    }
    if (nounEntry && nounEntry.pos === 'n.') {
      let built = nounEntry.gr;
      let form = 'bare';
      if (pendingDef === 'def') { built = wasPlural ? NOUN.definitePlural.build(built) : NOUN.definiteSingular.build(built); form = wasPlural ? 'definite plural' : 'definite singular'; }
      else if (pendingDef === 'indef') { built = wasPlural ? NOUN.indefinitePlural.build(built) : NOUN.indefiniteSingular.build(built); form = wasPlural ? 'indefinite plural' : 'indefinite singular'; }
      else if (wasPlural) { built = NOUN.definitePlural.build(built); form = 'plural'; }
      tokens.push({ source: rawW, result: built, kind: 'noun', info: `noun · ${form}` });
      pendingDef = null;
      continue;
    }

    // adjective / adverb / anything else: take best gloss as-is
    const any = bestEnglish(w);
    if (any) {
      tokens.push({ source: rawW, result: any.gr, kind: posKind(any.pos), info: posLabel(any.pos) });
      pendingDef = null;
      continue;
    }

    // unknown
    notes.push(`No dictionary entry for “${rawW}”.`);
    tokens.push({ source: rawW, result: `⟨${rawW}⟩`, kind: 'unknown', info: 'not found' });
    pendingDef = null;
  }

  // Word order: English is already S V (IO) DO and adjectives precede
  // nouns, which matches Grimtian closely, so we keep token order and
  // simply drop the empty function-word slots.
  const output = tokens.map((t) => t.result).filter(Boolean).join(' ');

  if (isQuestion) notes.unshift('Treated as a question — the question suffix is added to the verb.');
  notes.push('Word-by-word aid: review against the grammar for anything subtle.');

  return { tokens, output, notes, direction: 'en2gr', isQuestion };
}

/* which verb gets the question suffix: first *content* verb, skipping
   do-support, copulas and modal-like auxiliaries that don't surface. */
function verbIndexForQuestion(words) {
  for (let i = 0; i < words.length; i++) {
    const w = norm(words[i]);
    if (AUX_DO.has(w) || COPULA.has(w) || AUX_FUTURE.has(w) || AUX_PERFECT.has(w)) continue;
    for (const cand of deinflectVerb(w)) {
      const e = bestEnglish(cand, 'v.');
      if (e && e.pos === 'v.') return i;
    }
  }
  return -1;
}

/* ============================================================
   GRIMTIAN -> ENGLISH
   ============================================================ */

// Order matters: try the longest / most specific suffixes first.
const VERB_SUFFIXES = [
  { suf: 'ängkt', form: 'question', vowel: false },
  { suf: 'ngkt',  form: 'question', vowel: true },
  { suf: 'ongs',  form: 'progressive', vowel: false },
  { suf: 'ngs',   form: 'progressive', vowel: true },
  { suf: 'ätt',   form: 'perfect' },
  { suf: 'irs',   form: 'passive' },
  { suf: 'ålv',   form: 'past', vowel: false },
  { suf: 'lv',    form: 'past', vowel: true },
];
const NOUN_SUFFIXES = [
  { suf: 'ärr', form: 'definite plural', vowel: false },
  { suf: 'rr',  form: 'definite plural', vowel: true },
  { suf: 'ap',  form: 'indefinite plural', vowel: false },
  { suf: 'yf',  form: 'possessed', vowel: false },
  { suf: 'f',   form: 'possessed', vowel: true },
  // single-letter suffixes are ambiguous; tried last & only if stem is a word
  { suf: 'i',   form: 'definite singular / future' },
  { suf: 'u',   form: 'indefinite singular' },
  { suf: 'p',   form: 'indefinite plural', vowel: true },
];

function tokenizeGrimtian(text) {
  return (text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .map((t) => t.replace(/[.,;:!?]+$/g, ''))
    .filter(Boolean);
}

export function translateToEnglish(text) {
  const words = tokenizeGrimtian(text || '');
  const notes = [];
  const tokens = [];

  for (const rawW of words) {
    const w = norm(rawW);
    if (!w) continue;

    // exact match first (covers irregular/short words, pronouns, numbers)
    const direct = lookupGrimtian(w);
    if (direct.length) {
      // inline result uses the primary sense for readability;
      // the breakdown's info field lists every sense.
      tokens.push({ source: rawW, result: direct[0].en[0], kind: posKind(direct[0].pos), info: senses(direct) });
      continue;
    }

    // pronoun by surface form?
    const pron = PRONOUNS.find((p) => norm(p.nom) === w || norm(p.acc) === w);
    if (pron) { tokens.push({ source: rawW, result: pronEnglish(pron, w), kind: 'pronoun', info: pron.person }); continue; }
    const poss = POSSESSIVES.find((p) => norm(p.gr) === w);
    if (poss) { tokens.push({ source: rawW, result: poss.en[0] || poss.person, kind: 'possessive', info: `${poss.person} possessive` }); continue; }
    const num = NUMERALS.find((n) => norm(n.gr) === w);
    if (num) { tokens.push({ source: rawW, result: String(num.n), kind: 'number', info: `numeral ${num.n}` }); continue; }

    // strip a verb suffix
    let handled = false;
    for (const s of VERB_SUFFIXES) {
      if (w.endsWith(s.suf) && w.length > s.suf.length) {
        const stem = w.slice(0, -s.suf.length);
        if (s.vowel !== undefined && endsWithVowel(stem) !== s.vowel) continue;
        const e = lookupGrimtian(stem);
        const verbHit = e.find((x) => x.pos === 'v.') || e[0];
        if (verbHit) {
          tokens.push({ source: rawW, result: inflectEnglishVerb(glossPrimary(verbHit), s.form), kind: 'verb', info: `verb · ${s.form}` });
          handled = true; break;
        }
      }
    }
    if (handled) continue;

    // strip a noun suffix
    for (const s of NOUN_SUFFIXES) {
      if (w.endsWith(s.suf) && w.length > s.suf.length) {
        const stem = w.slice(0, -s.suf.length);
        if (s.vowel !== undefined && endsWithVowel(stem) !== s.vowel) continue;
        const e = lookupGrimtian(stem);
        const nounHit = e.find((x) => x.pos === 'n.') || e[0];
        if (nounHit) {
          tokens.push({ source: rawW, result: nounEnglish(glossPrimary(nounHit), s.form), kind: 'noun', info: `noun · ${s.form}` });
          handled = true; break;
        }
      }
    }
    if (handled) continue;

    notes.push(`Could not parse “${rawW}”.`);
    tokens.push({ source: rawW, result: `⟨${rawW}⟩`, kind: 'unknown', info: 'not found' });
  }

  const output = tokens.map((t) => t.result).filter(Boolean).join(' ');
  notes.push('Word-by-word aid: short suffixes can be ambiguous, so check the result.');
  return { tokens, output, notes, direction: 'gr2en' };
}

/* ---------- gloss helpers ---------- */
function glossPrimary(e) { return e.en[0]; }
function senses(entries) {
  return entries.map((e) => `${e.pos} ${e.en.join(', ')}`).join('  ·  ');
}
function pronEnglish(p, surface) {
  return norm(p.acc) === surface ? (p.en_acc[0] || p.en_nom[0]) : (p.en_nom[0] || p.en_acc[0]);
}
function nounEnglish(base, form) {
  if (form.startsWith('definite plural') || form.startsWith('indefinite plural') || form === 'plural') return `${pluralize(base)} (pl.)`;
  if (form === 'definite singular / future') return `the ${base}`;
  if (form === 'definite singular') return `the ${base}`;
  if (form === 'indefinite singular') return `a ${base}`;
  if (form === 'possessed') return `${base} (possessed)`;
  return base;
}
function inflectEnglishVerb(base, form) {
  switch (form) {
    case 'past':        return enPast(base);
    case 'future':      return `will ${base}`;
    case 'progressive': return `${enIng(base)} (ongoing)`;
    case 'perfect':     return `have ${enPast(base)}`;
    case 'passive':     return `be ${enPast(base)}`;
    case 'question':    return `${base}?`;
    default:            return base;
  }
}
function enPast(v) {
  if (/e$/.test(v)) return v + 'd';
  if (/[^aeiou]y$/.test(v)) return v.replace(/y$/, 'ied');
  return v + 'ed';
}
function enIng(v) { return /e$/.test(v) && !/ee$/.test(v) ? v.replace(/e$/, 'ing') : v + 'ing'; }
function pluralize(n) {
  if (/(s|x|z|ch|sh)$/.test(n)) return n + 'es';
  if (/[^aeiou]y$/.test(n)) return n.replace(/y$/, 'ies');
  return n + 's';
}

/* ---------- part-of-speech display ---------- */
function posKind(pos) {
  return ({ 'n.': 'noun', 'v.': 'verb', 'adj.': 'adj', 'adv.': 'adv',
    'prep.': 'prep', 'pron.': 'pronoun', 'num.': 'number', 'conj.': 'conj',
    'det.': 'det', 'interj.': 'interj', 'dem.': 'dem', 'art.': 'article',
    'part.': 'particle' })[pos] || 'word';
}
function posLabel(pos) {
  return ({ 'n.': 'noun', 'v.': 'verb', 'adj.': 'adjective', 'adv.': 'adverb',
    'prep.': 'preposition', 'pron.': 'pronoun', 'num.': 'numeral',
    'conj.': 'conjunction', 'det.': 'determiner', 'interj.': 'interjection',
    'dem.': 'demonstrative', 'art.': 'article', 'part.': 'particle' })[pos] || pos;
}

/* ---------- tiny English number-word parser (0–20) ---------- */
function numWord(w) {
  const map = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
    eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
    fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
    nineteen: 19, twenty: 20 };
  return map[w] || null;
}
