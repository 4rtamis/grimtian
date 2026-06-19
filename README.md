# Grimtian Lexicon

A front-end-only reference site for the **Grimtian** language: a searchable
dictionary, the full grammar, and a word-by-word translator. Built with
[Astro](https://astro.build) — no backend, no database, fast to host anywhere
static (GitHub Pages, Netlify, Cloudflare Pages, itch.io, a USB stick…).

Dark, rustic-fantasy theme: deep brown-black parchment, gold IM Fell English
titles, white Labrada body text.

---

## Running it

You need [Node.js](https://nodejs.org) 18.14 or newer.

```bash
npm install      # once, to fetch Astro
npm run dev      # local dev server at http://localhost:4321
npm run build    # builds the static site into dist/
npm run preview  # serve the built site locally to check it
```

To publish, run `npm run build` and upload the contents of `dist/` to any
static host.

> **Deploying to a sub-path?** (e.g. `username.github.io/grimtian/`)
> Open `astro.config.mjs` and set `site` and `base`, e.g.
> `base: '/grimtian/'`. All internal links already use `import.meta.env.BASE_URL`,
> so they will adjust automatically.

---

## Project layout

```
src/
  data/
    dictionary.json     ← the word list (generated from the CSV)
  lib/
    dictionary.js       ← loads the list, builds search indexes
    grammar.js          ← ALL the language rules live here
    translator.js       ← the bidirectional translation engine
  components/
    Nav.astro
    DictionarySearch.astro
  layouts/
    Base.astro          ← fonts, header, footer, <head>
  pages/
    index.astro         ← home + dictionary search
    grammar.astro       ← grammar reference (built from lib/grammar.js)
    translator.astro    ← translator UI
  styles/
    global.css          ← design tokens (colours, fonts) + base styles
public/
  favicon.svg
```

---

## How to maintain it

### Change colours or fonts

Everything visual is driven by CSS custom properties at the top of
`src/styles/global.css` (`--bg`, `--title`, `--font-display`, …). Change them
in one place and the whole site follows.

### Add or edit dictionary words

The dictionary is `src/data/dictionary.json`. Each entry looks like:

```json
{ "id": 42, "gr": "sjo", "ipa": "/ɧʊ/", "pos": "n.", "en": ["dog"] }
```

- `gr` — Grimtian spelling
- `ipa` — pronunciation
- `pos` — part of speech (`n.`, `v.`, `adj.`, `adv.`, `prep.`, `pron.`,
  `num.`, `conj.`, `det.`, `interj.`, `dem.`, `art.`, `part.`)
- `en` — one or more English meanings (an array)

To regenerate the JSON from an updated `Grimtian.csv`, run the helper script:

```bash
node scripts/csv-to-json.mjs path/to/Grimtian.csv
```

The CSV is expected to have the columns
`Grimtian,Pronunciation,Part of speech,English`, with multiple English
meanings separated by `;`.

### Change a grammar rule

All morphology lives in `src/lib/grammar.js` — noun and verb suffixes,
pronouns, possessives, numbers, derivation rules. Editing a rule there updates
**three things at once**: the Grammar page tables, the worked examples on that
page, and the translator's behaviour. They can't drift apart because they all
read from the same source.

For example, the past-tense rule is:

```js
past: { label: 'Past', gloss: 'Xed',
  build: (s) => s + (endsWithVowel(s) ? 'lv' : 'ålv') },
```

---

## About the translator

It is a **word-by-word glossing aid**, not full machine translation. It:

- looks each word up in the dictionary,
- applies Grimtian's regular suffixes (tense, aspect, number, definiteness,
  the question ending, …),
- keeps English's word order (which closely matches Grimtian's
  Subject–Verb–Indirect–Direct), and
- flags anything it can't place with `⟨brackets⟩`.

It's best on short, simple sentences and shows a word-by-word breakdown so
players can see and correct its reasoning. Irregular or poetic phrasing should
be checked against the Grammar page.
