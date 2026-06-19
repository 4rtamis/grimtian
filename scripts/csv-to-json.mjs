#!/usr/bin/env node
/* ------------------------------------------------------------------
   csv-to-json.mjs
   Regenerate src/data/dictionary.json from a Grimtian CSV export.

   Usage:  node scripts/csv-to-json.mjs path/to/Grimtian.csv

   Expected CSV header (UTF-8, comma-separated):
     Grimtian,Pronunciation,Part of speech,English
   Multiple English meanings are separated by ';'.
   ------------------------------------------------------------------ */

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, '..', 'src', 'data', 'dictionary.json');

const inPath = process.argv[2];
if (!inPath) {
  console.error('Usage: node scripts/csv-to-json.mjs <Grimtian.csv>');
  process.exit(1);
}

// Strip a UTF-8 BOM if present.
let text = readFileSync(inPath, 'utf8');
if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

/* Minimal CSV parser that respects quoted fields. */
function parseCSV(src) {
  const rows = [];
  let row = [], field = '', inQ = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQ) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      if (field !== '' || row.length) { row.push(field); rows.push(row); row = []; field = ''; }
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows;
}

const rows = parseCSV(text);
const header = rows.shift();
const idx = {
  gr: header.indexOf('Grimtian'),
  ipa: header.indexOf('Pronunciation'),
  pos: header.indexOf('Part of speech'),
  en: header.indexOf('English'),
};
if (Object.values(idx).some((v) => v < 0)) {
  console.error('CSV header must be: Grimtian,Pronunciation,Part of speech,English');
  console.error('Got:', header.join(','));
  process.exit(1);
}

const entries = rows
  .filter((r) => r[idx.gr] && r[idx.gr].trim())
  .map((r, i) => ({
    id: i,
    gr: r[idx.gr].trim(),
    ipa: (r[idx.ipa] || '').trim(),
    pos: (r[idx.pos] || '').trim(),
    en: (r[idx.en] || '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean),
  }));

writeFileSync(OUT, JSON.stringify(entries), 'utf8');
console.log(`Wrote ${entries.length} entries to ${OUT}`);
