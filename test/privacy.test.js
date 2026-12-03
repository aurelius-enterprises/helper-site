import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const data = JSON.parse(readFileSync(new URL('../data/processors.json', import.meta.url), 'utf8'));
const html = readFileSync(new URL('../public/privacy/index.html', import.meta.url), 'utf8');
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&mdash;/g, '—').trim();

function rows() {
  const out = {};
  for (const m of html.matchAll(/<tr data-id="([^"]+)"><th scope="row"[^>]*>(.*?)<\/th><td[^>]*>(.*?)<\/td><td[^>]*>(.*?)<\/td><td[^>]*>(.*?)<\/td><\/tr>/g)) {
    out[m[1]] = { name: decode(m[2]), purpose: decode(m[3]), sent: decode(m[4]), retention: decode(m[5]) };
  }
  return out;
}

test('privacy table lists exactly the processors in data/processors.json', () => {
  const table = rows();
  const ids = data.processors.map((p) => p.id);
  assert.deepEqual(Object.keys(table).sort(), [...ids].sort());
  for (const p of data.processors) {
    assert.deepEqual(table[p.id], { name: p.name, purpose: p.purpose, sent: p.sent, retention: p.retention }, p.id);
  }
});

test('every processor has all four fields filled', () => {
  for (const p of data.processors) for (const k of ['name', 'purpose', 'sent', 'retention']) assert.ok(p[k]?.trim(), `${p.id}.${k}`);
});

test('plain-words page exists, has the headline, and is linked from privacy', () => {
  const page = readFileSync(new URL('../public/privacy/how-we-treat-your-information/index.html', import.meta.url), 'utf8');
  assert.match(page, /Only what you pick\./);
  assert.match(html, /\/privacy\/how-we-treat-your-information\//);
});
