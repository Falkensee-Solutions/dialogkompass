import { labels, validateBatch, recordReview } from './review.mjs';

const $ = id => document.getElementById(id);
const key = 'forum-dialog-kompass-v1';
const message = text => { $('status').textContent = text; };
const names = { fit: 'Missionspassung', relevance: 'Inhaltliche Relevanz' };
const percent = new Intl.NumberFormat('de-DE', { style: 'percent', maximumFractionDigits: 1 });

async function start() {
  const response = await fetch(new URL('./examples.json', import.meta.url));
  if (!response.ok) throw new Error(`Startkarten nicht geladen (HTTP ${response.status}).`);
  const examples = validateBatch(await response.json());
  let data = { cards: [], reviews: {} };
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) data = JSON.parse(saved);
  } catch (error) {
    throw new Error(`Lokaler Speicher nicht lesbar: ${error.message}`);
  }
  let cards = [...examples, ...data.cards];
  let index = 0;

  function save(updated) {
    try {
      localStorage.setItem(key, JSON.stringify(updated));
      data = updated;
      return true;
    } catch (error) {
      message(`Nicht gespeichert: ${error.message}`);
      return false;
    }
  }

  const getReview = id => Object.hasOwn(data.reviews, id) ? data.reviews[id] : undefined;
  const describe = answers => Object.keys(labels).map(key => labels[key][answers[key]]).join(' · ');

  function render() {
    const card = cards[index];
    const review = getReview(card.id);
    $('position').textContent = `Karte ${index + 1} / ${cards.length}`;
    $('completed').textContent = `${Object.keys(data.reviews).length} bewertet`;
    $('excerpt').textContent = card.text;
    $('source').textContent = `${card.source.title} · ${card.source.locator}`;
    for (const input of $('review').querySelectorAll('input')) {
      input.checked = input.value === review?.final[input.name];
    }
    $('submit').textContent = review ? 'Endurteil speichern' : 'Urteil abgeben';
    $('previous').disabled = index === 0;
    $('next').disabled = index === cards.length - 1;
    $('comparison').hidden = !review;
    $('model').replaceChildren();
    $('history').textContent = '';
    if (!review) return;

    const append = text => {
      const paragraph = document.createElement('p');
      paragraph.textContent = text;
      $('model').append(paragraph);
    };
    if (card.model.status === 'scored') {
      for (const [dimension, options] of Object.entries(labels)) {
        const scores = Object.entries(card.model[dimension]).sort((a, b) => b[1] - a[1]);
        append(`${names[dimension]}: ${scores.map(([option, weight]) => `${options[option]} (${percent.format(weight)})`).join(' · ')}`);
      }
      append(`Modellschätzungen, keine Gewissheit · Maßstab: ${card.model.rubric}`);
    } else {
      append(`Keine Vorbewertung verfügbar: ${card.model.reason}`);
    }
    $('history').textContent = `Ersturteil: ${describe(review.initial)}. Endurteil: ${describe(review.final)}.`;
  }

  for (const [dimension, options] of Object.entries(labels)) {
    for (const [value, title] of Object.entries(options)) {
      const input = document.createElement('input');
      Object.assign(input, { type: 'radio', name: dimension, value, required: true });
      const label = document.createElement('label');
      label.append(input, title);
      $(dimension).append(label);
    }
  }

  $('review').addEventListener('submit', event => {
    event.preventDefault();
    const id = cards[index].id;
    const previous = getReview(id);
    const review = recordReview(previous, Object.fromEntries(new FormData(event.target)), new Date().toISOString());
    if (!save({ ...data, reviews: { ...data.reviews, [id]: review } })) return;
    render();
    message(previous ? 'Endurteil gespeichert.' : 'Ersturteil gespeichert. Du kannst dein Endurteil ändern.');
    if (!previous) $('comparison-title').focus();
  });

  function go(offset) {
    index += offset;
    render();
    message('');
    $('card-title').focus();
  }
  $('previous').addEventListener('click', () => go(-1));
  $('next').addEventListener('click', () => go(1));
  $('batch').addEventListener('change', async event => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      const added = validateBatch(JSON.parse(await file.text()), cards);
      if (!save({ ...data, cards: [...data.cards, ...added] })) return;
      const first = cards.length;
      cards = [...examples, ...data.cards];
      go(first - index);
      message(`${added.length} Karten importiert.`);
    } catch (error) {
      message(`Import fehlgeschlagen: ${error.message}`);
    }
  });
  $('export').addEventListener('click', () => {
    const reviews = cards.filter(card => getReview(card.id)).map(card => ({
      id: card.id, source: card.source, model: card.model, ...getReview(card.id),
    }));
    const url = URL.createObjectURL(new Blob([JSON.stringify({ version: 1, reviews }, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    Object.assign(link, { href: url, download: 'dialogkompass-urteile.json' });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  render();
}

start().catch(error => {
  document.querySelectorAll('button, input').forEach(control => { control.disabled = true; });
  message(`Dialogkompass konnte nicht gestartet werden: ${error.message}`);
});
