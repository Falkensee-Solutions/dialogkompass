export const labels = Object.freeze({
  fit: Object.freeze({ voll: 'Vollständig passend', teil: 'Teilweise passend', nicht: 'Nicht passend' }),
  relevance: Object.freeze({ hoch: 'Sehr relevant', gering: 'Weniger relevant', keine: 'Nicht relevant' }),
});

const text = value => typeof value === 'string' && value.trim().length > 0;

export function validateBatch(batch, existing = []) {
  if (batch?.version !== 1 || !Array.isArray(batch.cards) || !batch.cards.length) {
    throw new Error('Erwartet wird ein Kartenpaket der Version 1 mit mindestens einer Karte.');
  }
  const ids = new Set(existing.map(card => card.id));
  for (const card of batch.cards) {
    if (!card || !text(card.id) || !text(card.text) || !text(card.source?.title) || !text(card.source?.locator)) {
      throw new Error('Jede Karte braucht eine ID, einen Text, einen Quellentitel und eine Fundstelle.');
    }
    if (ids.has(card.id)) throw new Error(`Doppelte Karten-ID: ${card.id}`);
    ids.add(card.id);
    if (card.model?.status === 'unavailable' && text(card.model.reason)) continue;
    if (card.model?.status !== 'scored' || card.model.deployment !== 'Decision-1' || !text(card.model.rubric)) {
      throw new Error(`Decision-1-Status oder Maßstab fehlt: ${card.id}`);
    }
    for (const [dimension, options] of Object.entries(labels)) {
      const scores = card.model[dimension];
      if (!scores || Object.keys(scores).length !== Object.keys(options).length ||
          Object.keys(options).some(key => !Number.isFinite(scores[key]) || scores[key] < 0 || scores[key] > 1) ||
          Math.abs(Object.values(scores).reduce((sum, score) => sum + score, 0) - 1) > 0.001) {
        throw new Error(`Ungültige Decision-1-Verteilung (${dimension}): ${card.id}`);
      }
    }
  }
  return batch.cards;
}

export function recordReview(previous, answers, timestamp) {
  if (Object.keys(labels).some(key => !Object.hasOwn(labels[key], answers[key]))) {
    throw new Error('Bitte beide Kriterien bewerten.');
  }
  const judgment = { ...answers, timestamp };
  return { initial: previous?.initial ?? judgment, final: judgment };
}
