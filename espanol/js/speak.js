// Тренировка произношения: слушаешь, говоришь, приложение проверяет.
import * as speech from './speech.js';
import * as stats from './stats.js';
import * as sfx from './sfx.js';
import { source } from './content.js';
import { bestMatch } from './pronounce.js';
import { view, esc, shuffle, phraseHTML, trHTML, soundBtn, slowBtn, backLink, say, go, phraseRow, ICON_MIC } from './ui.js';

function emptyHTML(s, text) {
  return `${backLink(s.back, s.title)}<div class="empty"><p>${text}</p><a class="btn primary" href="${s.back}">Назад</a></div>`;
}

const SPEAK_ERRORS = {
  'no-permission': 'Разреши доступ к микрофону, чтобы тренировать произношение.',
  'no-speech': 'Ничего не услышал. Нажми на микрофон и скажи фразу чуть громче.',
  network: 'Для распознавания нужен интернет или скачанный испанский пакет. Инструкция в «Настройках».',
  unavailable: 'На этом телефоне нет распознавания речи. Установи приложение Google из Play Маркета.',
  busy: 'Микрофон занят. Попробуй ещё раз через секунду.',
  other: 'Не получилось распознать. Попробуй ещё раз.',
};

function verdict(score) {
  if (score >= 0.9) return ['¡Perfecto!', 'Звучит отлично'];
  if (score >= 0.6) return ['¡Casi!', 'Почти. Повтори слова, выделенные розовым'];
  return ['Otra vez', 'Послушай медленно и попробуй ещё раз'];
}

export function speakView(src) {
  const s = source(src);
  if (!s) return go('#/');
  if (!s.items.length) {
    view.innerHTML = emptyHTML(s, 'Сначала добавь хотя бы одно слово.');
    return;
  }
  const items = src === 'mix' ? s.items : shuffle(s.items).slice(0, 15);
  const best = new Array(items.length).fill(0);
  let idx = 0;
  let phase = 'idle'; // idle | listening | result | error
  let result = null;
  let error = '';

  function wordsHTML(words) {
    return words.map((w) => `<span class="${w.ok ? 'w-ok' : 'w-miss'}">${esc(w.text)}</span>`).join(' ');
  }

  function micHTML() {
    if (!speech.canRecognize()) return `<p class="speak-msg">${SPEAK_ERRORS.unavailable}</p>`;
    const listening = phase === 'listening';
    const hint = listening ? 'Говори…' : phase === 'result' ? 'Нажми, чтобы сказать ещё раз' : 'Нажми и скажи фразу';
    return `<button type="button" class="mic${listening ? ' listening' : ''}" data-act="mic" aria-label="${listening ? 'Остановить' : 'Сказать фразу'}">${ICON_MIC}</button>
      <p class="mic-hint" aria-live="polite">${hint}</p>`;
  }

  function resultHTML() {
    if (phase === 'error') return `<p class="speak-msg" role="alert">${esc(error)}</p>`;
    if (phase !== 'result') return '';
    const [es, ru] = verdict(result.score);
    return `<div class="speak-result ${result.score >= 0.9 ? 'good' : result.score >= 0.6 ? 'mid' : 'low'}">
        <p class="sr-score">${Math.round(result.score * 100)}%</p>
        <div><p class="sr-title" lang="es">${es}</p><p class="sr-text">${ru}</p></div>
      </div>
      <p class="heard">Я услышал: <span lang="es">«${esc(result.heard)}»</span></p>
      <button type="button" class="btn primary wide" data-act="next">${idx + 1 < items.length ? 'Следующая фраза' : 'Результат'}</button>`;
  }

  function draw() {
    if (idx >= items.length) return finish();
    const it = items[idx];
    view.innerHTML = `
      ${backLink(s.back, s.title)}
      <div class="deck-top">
        <span class="count">Фраза ${idx + 1} из ${items.length}</span>
        ${phase === 'result' ? '' : '<button type="button" class="switch" data-act="skip">Пропустить</button>'}
      </div>
      <div class="bar" aria-hidden="true"><i style="width:${(idx / items.length) * 100}%"></i></div>
      <article class="card speak-card">
        <p class="speak-label">Послушай и повтори</p>
        <p class="card-es" lang="es">${phase === 'result' ? wordsHTML(result.words) : phraseHTML(it.es)}</p>
        <p class="tr">${trHTML(it)}</p>
        <p class="speak-ru">${esc(it.ru)}</p>
        <div class="snd-row">${soundBtn(it.es, 'big')}${slowBtn(it.es)}</div>
      </article>
      <div class="mic-area">${micHTML()}</div>
      ${resultHTML()}`;
  }

  async function listen() {
    phase = 'listening';
    draw();
    try {
      const alternatives = await speech.recognize();
      if (!view.querySelector('.speak-card')) return; // ушли с экрана
      result = bestMatch(items[idx].es, alternatives);
      best[idx] = Math.max(best[idx], result.score);
      phase = 'result';
      result.score >= 0.9 ? sfx.correct() : sfx.wrong();
    } catch (err) {
      if (!view.querySelector('.speak-card')) return;
      phase = 'error';
      error = SPEAK_ERRORS[err.message] || SPEAK_ERRORS.other;
    }
    draw();
    if (phase === 'result') view.querySelector('.speak-result').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  function finish() {
    const avg = best.reduce((a, b) => a + b, 0) / items.length;
    const weak = items.filter((_, i) => best[i] < 0.9);
    const [es, ru] = verdict(avg);
    const good = best.filter((b) => b >= 0.9).length;
    const xp = Math.min(10, good * 2);
    if (xp) stats.addXP(xp);
    sfx.finish();
    view.innerHTML = `
      ${backLink(s.back, s.title)}
      <div class="result">
        <p class="result-score"><strong>${Math.round(avg * 100)}%</strong> средний результат</p>
        <p class="result-big" lang="es">${es}</p>
        <p class="result-text">${ru}${xp ? `. +${xp} очков` : ''}</p>
        ${weak.length ? `<h2 class="mist-title">Потренируй ещё</h2><ul class="phrases">${weak.map((it) => phraseRow(it)).join('')}</ul>` : ''}
        <div class="actions col">
          <button type="button" class="btn primary" data-act="again">Ещё раз</button>
          <a class="btn" href="${s.back}">Готово</a>
        </div>
      </div>`;
  }

  view.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'mic') {
      if (phase === 'listening') speech.stopRecognizing();
      else listen();
    }
    if (act === 'next' || act === 'skip') {
      idx++;
      phase = 'idle';
      result = null;
      draw();
      if (idx < items.length) say(items[idx].es, view.querySelector('.speak-card .snd'), undefined, true);
    }
    if (act === 'again') speakView(src);
  };
  draw();
  say(items[0].es, view.querySelector('.speak-card .snd'), undefined, true);
}

