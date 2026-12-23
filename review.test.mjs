import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { recordReview, validateBatch } from './review.mjs';

const examples = JSON.parse(readFileSync(new URL('./examples.json', import.meta.url), 'utf8'));

test('validates actual example distributions and rejects duplicate IDs', () => {
  assert.equal(validateBatch(examples).length, 3);
  assert.throws(() => validateBatch(examples, examples.cards), /Doppelte Karten-ID/);
});

test('invalid model distribution is rejected; explicit scoring failures can still be reviewed', () => {
  const card = structuredClone(examples.cards[0]);
  card.model.fit.voll = 0.3;
  const batch = { version: 1, cards: [card] };
  assert.throws(() => validateBatch(batch), /Ungültige Decision-1-Verteilung/);
  card.model = { status: 'unavailable', reason: 'Bewertung fehlgeschlagen' };
  assert.equal(validateBatch(batch).length, 1);
});

test('revision preserves the original answers and rejects incomplete reviews', () => {
  const first = recordReview(undefined, { fit: 'voll', relevance: 'hoch' }, '2026-01-01');
  const revised = recordReview(first, { fit: 'teil', relevance: 'gering' }, '2026-01-02');
  assert.deepEqual(revised.initial, { fit: 'voll', relevance: 'hoch', timestamp: '2026-01-01' });
  assert.deepEqual(revised.final, { fit: 'teil', relevance: 'gering', timestamp: '2026-01-02' });
  assert.throws(() => recordReview(first, { fit: 'voll' }, '2026-01-03'), /beide Kriterien/);
});
