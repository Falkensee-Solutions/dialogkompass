import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { recordReview, validateBatch, timeBudget, swipeDirection } from './review.mjs';

const examples = JSON.parse(readFileSync(new URL('./examples.json', import.meta.url), 'utf8'));

test('accepts Decision-1.1 cards without changing their model attribution', () => {
  const card = structuredClone(examples.cards[0]);
  card.model.deployment = 'Decision-1.1';
  assert.equal(validateBatch({ version: 1, cards: [card] })[0].model.deployment, 'Decision-1.1');
});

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

test('reading budget counts Unicode letters and scales with pace and length', () => {
  const sample = 'Ä ößé漢! 123 '.repeat(10);
  assert.equal(timeBudget(sample, 'slow'), 11000);
  assert.equal(timeBudget(sample, 'medium'), 9000);
  assert.equal(timeBudget(sample, 'fast'), 8000);
  assert.equal(timeBudget(sample.repeat(2), 'fast'), 10000);
  assert.equal(timeBudget(sample, 'off'), 0);
});

test('swipes distinguish the three directions without accepting taps, upward scroll or ambiguous diagonals', () => {
  assert.equal(swipeDirection(-80, 20), 'left');
  assert.equal(swipeDirection(52, -10), 'right');
  assert.equal(swipeDirection(18, 65), 'down');
  for (const [x, y] of [[20, 20], [0, -80], [60, 60], [51, 0]]) {
    assert.equal(swipeDirection(x, y), null);
  }
});
