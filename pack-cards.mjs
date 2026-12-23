import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [vectors, raw, output] = process.argv.slice(2);
if (process.argv.length !== 5) throw new Error('Aufruf: node pack-cards.mjs <vektoren.json> <kapitelordner> <ausgabe.json>');
const load = async file => JSON.parse(await readFile(file, 'utf8'));
const scored = await load(vectors);
const text = value => typeof value === 'string' && value.trim().length > 0;
const axes = { fit: ['voll', 'teil', 'nicht'], relevance: ['hoch', 'gering', 'keine'] };
if (scored.deployment !== 'Decision-1.1' || !text(scored.rubric) ||
    !['author', 'book', 'copyright'].every(key => text(scored.source?.[key])) ||
    !Array.isArray(scored.chapters) || !scored.chapters.length) {
  throw new Error('Erwartet werden Decision-1.1-Bewertungen mit Maßstab und Quellenangaben.');
}
const cards = [];
const ids = new Set();
for (const chapter of scored.chapters) {
  if (!/^[\w-]+$/.test(chapter.slug)) throw new Error('Invalid chapter slug');
  const original = await load(join(raw, `${chapter.slug}.json`));
  if (original.url !== chapter.url || original.slug !== chapter.slug || original.paragraphs.length !== chapter.reviews.length) {
    throw new Error(`Source and scores do not match: ${chapter.slug}`);
  }
  chapter.reviews.forEach((review, index) => {
    if (review.status !== 'scored' || review.paragraph !== index + 1) throw new Error(`Missing score: ${chapter.slug}:${index + 1}`);
    const id = `olcu-${createHash('sha256').update(`${chapter.slug}|${review.paragraph}`).digest('hex').slice(0, 12)}`;
    if (ids.has(id) || !text(original.paragraphs[index]) || !text(chapter.chapter)) throw new Error(`Ungültige Karte: ${chapter.slug}:${index + 1}`);
    ids.add(id);
    for (const [axis, keys] of Object.entries(axes)) {
      const values = review[axis]?.probabilities;
      if (!values || Object.keys(values).length !== keys.length ||
          keys.some(key => !Number.isFinite(values[key]) || values[key] < 0 || values[key] > 1) ||
          Math.abs(keys.reduce((sum, key) => sum + values[key], 0) - 1) > 0.001) {
        throw new Error(`Ungültige Verteilung (${axis}): ${chapter.slug}:${index + 1}`);
      }
    }
    cards.push({
      id,
      chapter: chapter.chapter,
      text: original.paragraphs[index],
      source: { title: `${scored.source.author}: ${scored.source.book}`, locator: `${chapter.chapter}, Absatz ${review.paragraph}`,
        url: chapter.url, copyright: scored.source.copyright },
      model: { status: 'scored', deployment: scored.deployment, rubric: scored.rubric,
        fit: review.fit.probabilities, relevance: review.relevance.probabilities },
    });
  });
}
const batch = { version: 1, cards };
if (!cards.length) throw new Error('Keine Karten gefunden.');
await writeFile(output, JSON.stringify(batch), { flag: 'wx', mode: 0o600 });
console.log(`${cards.length} Karten vorbereitet; nichts hochgeladen.`);
