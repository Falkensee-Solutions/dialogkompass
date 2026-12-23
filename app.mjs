import { labels, validateBatch, recordReview, timeBudget, swipeDirection } from './review.mjs';

const $ = id => document.getElementById(id);
const key = 'forum-dialog-kompass-v1';
const message = text => { $('status').textContent = text; };
const names = { fit: 'Missionspassung', relevance: 'Inhaltliche Relevanz' };
const questions = { fit: 'Wie gut passt der Text zur Mission?', relevance: 'Wie relevant ist der Inhalt für unsere Arbeit?' };
const directions = { left: '←', down: '↓', right: '→' };
const values = { fit: { left: 'nicht', down: 'teil', right: 'voll' }, relevance: { left: 'keine', down: 'gering', right: 'hoch' } };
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
  let draft = {};
  let finished = false;
  let roundRunning = false;
  let deadline = 0;
  let remaining = 0;
  let budget = 0;
  let tick;
  let gesture;
  const cardElement = $('card');
  const pace = $('pace');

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
  const dimension = () => draft.fit ? 'relevance' : 'fit';
  const canChoose = () => !finished && !getReview(cards[index].id);

  function showTime(ms) {
    $('time-bar').max = budget || 1;
    $('time-bar').value = ms;
    const seconds = `${Math.ceil(ms / 1000)} s`;
    if ($('seconds').textContent !== seconds) $('seconds').textContent = seconds;
  }

  function stopClock() {
    clearInterval(tick);
    if (deadline) remaining = Math.max(0, deadline - performance.now());
    deadline = 0;
  }

  function expire() {
    stopClock();
    resetGesture();
    if (index + 1 < cards.length) {
      go(1);
      message('Zeit abgelaufen. Karte ohne Urteil übersprungen.');
    } else {
      finished = true;
      roundRunning = false;
      draft = {};
      render();
      message('Zeit abgelaufen. Letzte Karte ohne Urteil übersprungen; Runde beendet.');
      $('restart').focus();
    }
  }

  function syncClock() {
    $('clock').hidden = !canChoose() || !budget;
    $('clock-toggle').hidden = !canChoose() || !budget;
    $('clock-toggle').textContent = roundRunning ? 'Pause' : remaining < budget ? 'Fortsetzen' : 'Zeit starten';
    if (!canChoose() || !budget) return;
    showTime(remaining);
    if (!roundRunning || deadline) return;
    deadline = performance.now() + remaining;
    tick = setInterval(() => {
      const ms = deadline - performance.now();
      if (ms <= 0) expire();
      else showTime(ms);
    }, 100);
  }

  function resetClock() {
    stopClock();
    remaining = budget = timeBudget(cards[index].text, pace.value);
  }

  function renderQuestion() {
    const current = dimension();
    $('question').textContent = `${current === 'fit' ? '1' : '2'} / 2 · ${questions[current]}`;
    $('swipe-hint').textContent = current === 'fit' ? 'Wische die Karte nach links, unten oder rechts.' :
      `Missionspassung: ${labels.fit[draft.fit]}. Wische noch einmal.`;
    for (const button of $('directions').children) {
      button.lastChild.textContent = labels[current][values[current][button.value]];
    }
  }

  function render() {
    const card = cards[index];
    const review = getReview(card.id);
    $('position').textContent = `Karte ${index + 1} / ${cards.length}`;
    $('completed').textContent = `${Object.keys(data.reviews).length} bewertet`;
    $('excerpt').textContent = card.text;
    $('source').textContent = [card.source.title, card.source.locator, card.source.copyright].filter(Boolean).join(' · ');
    for (const input of $('review').querySelectorAll('input')) {
      input.checked = input.value === review?.final[input.name];
    }
    $('review').hidden = !review;
    $('swipe').hidden = !canChoose();
    cardElement.classList.toggle('swipeable', canChoose());
    if (canChoose()) renderQuestion();
    $('previous').disabled = index === 0;
    $('next').disabled = index === cards.length - 1;
    $('skip').textContent = cards.length > index + 1 ? 'Überspringen →' : 'Runde beenden';
    $('skip').hidden = !canChoose();
    $('restart').hidden = index !== cards.length - 1 || (!review && !finished);
    $('comparison').hidden = !review;
    $('model').replaceChildren();
    $('history').textContent = '';
    syncClock();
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

  function choose(direction) {
    if (!canChoose()) return;
    if (deadline && performance.now() >= deadline) {
      expire();
      return;
    }
    const current = dimension();
    const value = values[current][direction];
    if (current === 'fit') {
      draft = { fit: value };
      if (budget && !roundRunning && remaining === budget) {
        roundRunning = true;
        syncClock();
      }
      renderQuestion();
      $('question').focus({ preventScroll: true });
      return;
    }
    const id = cards[index].id;
    const review = recordReview(undefined, { ...draft, relevance: value }, new Date().toISOString());
    if (!save({ ...data, reviews: { ...data.reviews, [id]: review } })) return;
    stopClock();
    render();
    message('Ersturteil gespeichert. Du kannst dein Endurteil ändern.');
    $('comparison-title').focus();
  }

  for (const [direction, arrow] of Object.entries(directions)) {
    const button = document.createElement('button');
    const icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = arrow;
    Object.assign(button, { type: 'button', value: direction });
    button.append(icon, document.createTextNode(''));
    button.addEventListener('click', () => choose(direction));
    $('directions').append(button);
  }

  cardElement.addEventListener('pointerdown', event => {
    if (!canChoose() || !event.isPrimary || event.button !== 0) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
    cardElement.setPointerCapture(event.pointerId);
    cardElement.classList.add('dragging');
  });
  function resetGesture() {
    gesture = undefined;
    cardElement.classList.remove('dragging');
    cardElement.style.removeProperty('--drag-x');
    cardElement.style.removeProperty('--drag-y');
  }
  cardElement.addEventListener('lostpointercapture', resetGesture);
  cardElement.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    cardElement.style.setProperty('--drag-x', `${Math.max(-30, Math.min(30, dx * 0.3))}px`);
    cardElement.style.setProperty('--drag-y', `${Math.max(0, Math.min(24, dy * 0.3))}px`);
  });
  cardElement.addEventListener('pointerup', event => {
    if (gesture?.id !== event.pointerId) return;
    const direction = swipeDirection(event.clientX - gesture.x, event.clientY - gesture.y);
    resetGesture();
    if (direction) choose(direction);
  });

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
    message('Endurteil gespeichert.');
  });

  function go(offset) {
    resetGesture();
    draft = {};
    finished = false;
    index += offset;
    resetClock();
    render();
    message('');
    $('card-title').focus();
  }
  $('previous').addEventListener('click', () => go(-1));
  $('next').addEventListener('click', () => go(1));
  $('skip').addEventListener('click', () => {
    if (finished) return;
    if (index + 1 < cards.length) {
      go(1);
      message('Karte übersprungen.');
    } else {
      stopClock();
      resetGesture();
      draft = {};
      finished = true;
      render();
      message('Runde beendet.');
      $('restart').focus();
    }
  });
  $('restart').addEventListener('click', () => {
    roundRunning = pace.value !== 'off';
    go(-index);
  });
  $('clock-toggle').addEventListener('click', () => {
    roundRunning = !roundRunning;
    if (!roundRunning) stopClock();
    syncClock();
  });
  pace.addEventListener('change', () => {
    roundRunning = pace.value !== 'off';
    resetClock();
    syncClock();
  });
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
  resetClock();
  render();
}

start().catch(error => {
  document.querySelectorAll('button, input, select').forEach(control => { control.disabled = true; });
  message(`Dialogkompass konnte nicht gestartet werden: ${error.message}`);
});
