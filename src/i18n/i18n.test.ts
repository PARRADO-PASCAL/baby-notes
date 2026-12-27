import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const load = (name: string) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const root = new URL('../../', import.meta.url);

test('French and English have the same keys and placeholders', () => {
  const fr = load('./fr.json');
  const en = load('./en.json');
  assert.deepEqual(Object.keys(en), Object.keys(fr));
  const names = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();
  for (const key of Object.keys(fr)) assert.deepEqual(names(en[key]), names(fr[key]), key);
});

test('no French text outside translation and content files', () => {
  const files = ['App.tsx', 'index.ts', 'README.md', 'docs/specification.md'];
  for (const folder of ['src', 'modules']) {
    for (const file of readdirSync(new URL(`${folder}/`, root), { recursive: true, encoding: 'utf8' })) {
      if (/\.(ts|tsx|kt)$/.test(file)) files.push(`${folder}/${file}`);
    }
  }
  for (const file of files) {
    // Names of French publishers are proper nouns, allowed anywhere.
    const text = readFileSync(new URL(file, root), 'utf8').replace(/Sant\u00e9( publique France|\.fr)/g, '');
    // Accented letters of French, written as escapes so that this file passes its own check.
    assert.doesNotMatch(text, /[\u00e0\u00e2\u00e7\u00e8-\u00eb\u00ee\u00ef\u00f4\u00f9\u00fb\u0153]/i, file);
  }
});
