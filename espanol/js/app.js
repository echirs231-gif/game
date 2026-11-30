import { TOPICS } from './data.js';
import { transcribe, splitPhrase } from './translit.js';
import * as store from './store.js';
import * as speech from './speech.js';
import { bestMatch } from './pronounce.js';

const view = document.getElementById('view');
const ALL = TOPICS.flatMap((t) => t.items);
const ACCENT_KEYS = ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'];
const QUIZ_LENGTH = 10;

// ---------- Мелочи ----------
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

const allItems = () => [...ALL, ...store.getMine()];
const dueItems = () => allItems().filter((i) => store.isDue(i.id));

function trHTML(item) {
  const tr = item.tr || transcribe(item.es);
  return esc(tr).replace(/(.)́/g, '<span class="ac">$1́</span>');
}

// Испанская фраза с выделенным ударным слогом.
function phraseHTML(es) {
  return splitPhrase(es)
    .map((p) =>
      'text' in p
        ? esc(p.text)
        : p.syllables.map((s, i) => (i === p.stress ? `<span class="st">${esc(s)}</span>` : esc(s))).join(''),
    )
    .join('');
}

const ICON_SOUND =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="spk" d="M3.5 9.2h3.8L12.5 5v14l-5.2-4.2H3.5z"/><path class="w1" d="M15.5 9.3a3.8 3.8 0 0 1 0 5.4"/><path class="w2" d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>';

const ICON_MIC =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';

function soundBtn(es, cls = '') {
  return `<button type="button" class="snd ${cls}" data-say="${esc(es)}" aria-label="Послушать «${esc(es)}»">${ICON_SOUND}</button>`;
}

function slowBtn(es) {
  return `<button type="button" class="slow" data-say="${esc(es)}" data-slow="1">Медленно</button>`;
}

function backLink(href, label) {
  return `<a class="back" href="${href}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${esc(label)}</a>`;
}

function extraHTML(it) {
  return (
    (it.spain ? `<p class="spain">В Испании: <span lang="es">${esc(it.spain)}</span></p>` : '') +
    (it.note ? `<p class="note">${esc(it.note)}</p>` : '')
  );
}

let toastTimer;
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// ---------- Звук ----------
// auto — озвучка без нажатия: молча пропускаем, если голоса нет.
function say(text, btn, slow, auto = false) {
  if (!speech.supported() || !speech.ready()) {
    if (auto) return;
    toast('Испанский голос не найден. В «Настройках» написано, как его включить.');
    if (!speech.supported()) return;
  }
  speech.speak(text, {
    slow,
    onstart: () => btn?.classList.add('playing'),
    onend: () => btn?.classList.remove('playing'),
  });
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-say]');
  if (!btn) return;
  e.preventDefault();
  say(btn.dataset.say, btn.classList.contains('snd') ? btn : null, btn.dataset.slow ? true : undefined);
});

// ---------- Источники карточек ----------
function source(src) {
  if (src === 'mine') return { title: 'Мои слова', items: store.getMine(), back: '#/mine' };
  if (src === 'review') return { title: 'Темы', items: dueItems(), back: '#/' };
  if (src === 'mix') return { title: 'Темы', items: shuffle(ALL.filter((i) => !/^\d+$/.test(i.ru))).slice(0, 12), back: '#/' };
  const t = TOPICS.find((x) => x.id === src);
  return t ? { title: t.es, items: t.items, back: `#/t/${t.id}` } : null;
}

// ---------- Установка на главный экран ----------
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  if (/^#?\/?$|settings/.test(location.hash)) render();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  toast('Приложение установлено. Ищи иконку «Español» на экране.');
});

function installHTML() {
  return installPrompt
    ? `<button type="button" class="install" data-act="install"><strong>Установить на телефон</strong><span>Иконка на главном экране, работает без интернета</span></button>`
    : '';
}

async function install() {
  if (!installPrompt) return;
  installPrompt.prompt();
  await installPrompt.userChoice.catch(() => {});
  installPrompt = null;
  render();
}

// ---------- Экраны ----------
function home() {
  const day = Math.floor(Date.now() / 86400000);
  const pod = ALL[(day * 7919) % ALL.length];
  const due = dueItems().length;
  const items = allItems();
  const learned = items.filter((i) => store.isLearned(i.id)).length;

  view.innerHTML = `
    <header class="hero">
      <p class="hero-label">Фраза дня</p>
      <h1 class="hero-phrase" lang="es">${phraseHTML(pod.es)}</h1>
      <p class="tr">${trHTML(pod)}</p>
      <p class="hero-ru">${esc(pod.ru)}</p>
      <div class="hero-sound">${soundBtn(pod.es, 'big')}${slowBtn(pod.es)}</div>
    </header>
    ${installHTML()}
    <a class="speak-entry" href="#/speak/mix">
      <span class="speak-entry-icon">${ICON_MIC}</span>
      <span><strong>Тренировать произношение</strong><span>Слушаешь фразу, говоришь сам, приложение проверяет</span></span>
    </a>
    ${due ? `<a class="review" href="#/cards/review"><strong>Повторить ${due} ${plural(due, 'карточку', 'карточки', 'карточек')}</strong><span>Пора освежить их в памяти</span></a>` : ''}
    <section>
      <div class="sec-head"><h2>Темы</h2><p>Выучено ${learned} из ${items.length}</p></div>
      <ul class="tiles">
        ${TOPICS.map((t, i) => {
          const n = t.items.filter((x) => store.isLearned(x.id)).length;
          return `<li><a class="tile c${i % 5}" href="#/t/${t.id}">
            <span class="tile-es" lang="es">${esc(t.es)}</span>
            <span class="tile-ru">${esc(t.ru)}</span>
            <span class="meter" aria-hidden="true"><i style="width:${(n / t.items.length) * 100}%"></i></span>
            <span class="tile-n">${n} из ${t.items.length}</span>
          </a></li>`;
        }).join('')}
      </ul>
    </section>`;
  view.onclick = (e) => {
    if (e.target.closest('[data-act="install"]')) install();
  };
}

function phraseRow(it, { removable = false } = {}) {
  const learned = store.isLearned(it.id);
  return `<li class="row${learned ? ' is-learned' : ''}">
    <div class="row-main">
      <p class="row-es" lang="es">${phraseHTML(it.es)}${learned ? '<span class="done" title="Выучено">выучено</span>' : ''}</p>
      <p class="tr">${trHTML(it)}</p>
      <p class="row-ru">${esc(it.ru)}</p>
      ${extraHTML(it)}
      ${removable ? `<button type="button" class="del" data-del="${esc(it.id)}">Удалить</button>` : ''}
    </div>
    ${soundBtn(it.es)}
  </li>`;
}

function trainingButtons(src) {
  return `<div class="actions">
      <a class="btn primary" href="#/cards/${src}">Учить карточки</a>
      <a class="btn" href="#/quiz/${src}">Проверить себя</a>
      <a class="btn speak" href="#/speak/${src}">${ICON_MIC}Произношение</a>
    </div>`;
}

function topicView(id) {
  const t = TOPICS.find((x) => x.id === id);
  if (!t) return go('#/');
  view.innerHTML = `
    ${backLink('#/', 'Темы')}
    <header class="page-head">
      <h1 class="es-title" lang="es">${esc(t.es)}</h1>
      <p class="sub">${esc(t.ru)}, ${t.items.length} ${plural(t.items.length, 'фраза', 'фразы', 'фраз')}</p>
    </header>
    ${trainingButtons(t.id)}
    <ul class="phrases">${t.items.map((it) => phraseRow(it)).join('')}</ul>`;
  view.onclick = null;
}

function esFace(it) {
  return `<p class="card-es" lang="es">${phraseHTML(it.es)}</p>
    <p class="tr">${trHTML(it)}</p>
    <div class="snd-row">${soundBtn(it.es, 'big')}${slowBtn(it.es)}</div>
    ${extraHTML(it)}`;
}

function ruFace(it) {
  return `<p class="card-ru">${esc(it.ru)}</p>`;
}

function emptyHTML(s, text) {
  return `${backLink(s.back, s.title)}<div class="empty"><p>${text}</p><a class="btn primary" href="${s.back}">Назад</a></div>`;
}

function cardsView(src) {
  const s = source(src);
  if (!s) return go('#/');
  if (!s.items.length) {
    view.innerHTML = emptyHTML(s, src === 'mine' ? 'Сначала добавь хотя бы одно слово.' : 'Сейчас нечего повторять. Загляни завтра!');
    view.onclick = null;
    return;
  }
  const items =
    src === 'review'
      ? shuffle(s.items)
      : [...shuffle(s.items.filter((i) => !store.isLearned(i.id))), ...shuffle(s.items.filter((i) => store.isLearned(i.id)))];
  let idx = 0;
  let known = 0;
  let open = false;
  let first = store.getSettings().firstSide;

  function draw() {
    if (idx >= items.length) return finish();
    const it = items[idx];
    const front = first === 'es' ? esFace(it) : ruFace(it);
    const back = first === 'es' ? ruFace(it) : esFace(it);
    view.innerHTML = `
      ${backLink(s.back, s.title)}
      <div class="deck-top">
        <span class="count">${idx + 1} из ${items.length}</span>
        <button type="button" class="switch" data-act="side">Сначала: ${first === 'es' ? 'испанский' : 'русский'}</button>
      </div>
      <div class="bar" aria-hidden="true"><i style="width:${(idx / items.length) * 100}%"></i></div>
      <article class="card${open ? ' open' : ''}">
        <div class="face">${front}</div>
        ${open ? `<div class="reveal">${back}</div>` : ''}
      </article>
      <div class="card-actions">
        ${
          open
            ? '<button type="button" class="btn" data-act="no">Ещё учу</button><button type="button" class="btn primary" data-act="yes">Знаю</button>'
            : '<button type="button" class="btn primary wide" data-act="show">Показать ответ</button>'
        }
      </div>`;
    // Озвучиваем испанский, как только он появился на экране.
    if (first === 'es' ? !open : open) {
      say(it.es, view.querySelector('.card .snd'), undefined, true);
    }
  }

  function finish() {
    view.innerHTML = `
      ${backLink(s.back, s.title)}
      <div class="result">
        <p class="result-big" lang="es">¡Listo!</p>
        <p class="result-text">Знаешь ${known} из ${items.length}. Карточки, которые ты ещё учишь, вернутся при повторении.</p>
        <div class="actions col">
          <button type="button" class="btn primary" data-act="again">Пройти ещё раз</button>
          <a class="btn" href="#/quiz/${src}">Проверить себя</a>
        </div>
      </div>`;
  }

  view.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;
    if (act === 'show') open = true;
    if (act === 'yes' || act === 'no') {
      store.mark(items[idx].id, act === 'yes');
      if (act === 'yes') known++;
      idx++;
      open = false;
    }
    if (act === 'side') {
      first = first === 'es' ? 'ru' : 'es';
      store.setSettings({ firstSide: first });
      open = false;
    }
    if (act === 'again') return cardsView(src);
    draw();
  };
  draw();
}

// ---------- Проверка ----------
function normalize(s) {
  return s
    .toLowerCase()
    .replace(/[¿?¡!.,;:«»"'…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const stripAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

function checkWritten(input, answer) {
  const a = normalize(input);
  const b = normalize(answer);
  if (a === b) return 'exact';
  if (stripAccents(a) === stripAccents(b)) return 'accents';
  return 'wrong';
}

function makeOptions(it, pool, key) {
  const seen = new Set([it[key]]);
  const out = [it];
  for (const x of [...shuffle(pool), ...shuffle(ALL)]) {
    if (out.length === 4) break;
    if (!seen.has(x[key])) {
      seen.add(x[key]);
      out.push(x);
    }
  }
  return shuffle(out);
}

function quizView(src) {
  const s = source(src);
  if (!s) return go('#/');
  if (!s.items.length) {
    view.innerHTML = emptyHTML(s, src === 'mine' ? 'Сначала добавь хотя бы одно слово.' : 'Сейчас нечего проверять.');
    view.onclick = null;
    return;
  }
  const canListen = speech.supported() && speech.ready();
  const types = canListen ? ['choose', 'write', 'listen'] : ['choose', 'write'];
  const qs = shuffle(s.items)
    .slice(0, QUIZ_LENGTH)
    .map((it, i) => {
      const type = types[(i + Math.floor(Math.random() * types.length)) % types.length];
      return { it, type, options: type === 'write' ? null : makeOptions(it, s.items, type === 'choose' ? 'es' : 'ru') };
    });
  let idx = 0;
  let score = 0;
  let answered = null; // { ok, verdict, picked }
  const mistakes = [];

  function promptHTML(q) {
    if (q.type === 'choose') return `<p class="q-label">Как сказать по-испански?</p><p class="q-ru">${esc(q.it.ru)}</p>`;
    if (q.type === 'listen')
      return `<p class="q-label">Послушай и выбери перевод</p><div class="snd-row center">${soundBtn(q.it.es, 'big')}${slowBtn(q.it.es)}</div>`;
    return `<p class="q-label">Напиши по-испански</p><p class="q-ru">${esc(q.it.ru)}</p>`;
  }

  function answerHTML(q) {
    if (q.type === 'write') {
      return `<form class="write" autocomplete="off">
        <input name="answer" lang="es" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Пиши здесь" aria-label="Ответ по-испански" ${answered ? `disabled value="${esc(answered.text || '')}"` : ''}>
        <div class="accents">${ACCENT_KEYS.map((c) => `<button type="button" data-ins="${c}" ${answered ? 'disabled' : ''}>${c}</button>`).join('')}</div>
        ${answered ? '' : '<button class="btn primary wide">Проверить</button>'}
      </form>`;
    }
    const key = q.type === 'choose' ? 'es' : 'ru';
    return `<div class="options">${q.options
      .map((o) => {
        let cls = '';
        if (answered) {
          if (o.id === q.it.id) cls = 'right';
          else if (o.id === answered.picked) cls = 'wrong';
        }
        return `<button type="button" class="opt ${cls}" data-pick="${esc(o.id)}" ${answered ? 'disabled' : ''} ${key === 'es' ? 'lang="es"' : ''}>${esc(o[key])}</button>`;
      })
      .join('')}</div>`;
  }

  function feedbackHTML(q) {
    if (!answered) return '';
    const head = answered.ok
      ? answered.verdict === 'accents'
        ? '<p class="fb-title">Почти! Проверь ударения и ñ</p>'
        : '<p class="fb-title" lang="es">¡Correcto!</p>'
      : '<p class="fb-title">Правильный ответ:</p>';
    return `<div class="feedback ${answered.ok ? 'ok' : 'bad'}">
      ${head}
      <div class="fb-answer">
        <div><p class="fb-es" lang="es">${phraseHTML(q.it.es)}</p><p class="tr">${trHTML(q.it)}</p><p class="fb-ru">${esc(q.it.ru)}</p></div>
        ${soundBtn(q.it.es)}
      </div>
      <button type="button" class="btn primary wide" data-act="next">${idx + 1 < qs.length ? 'Дальше' : 'Результат'}</button>
    </div>`;
  }

  function draw() {
    if (idx >= qs.length) return finish();
    const q = qs[idx];
    view.innerHTML = `
      ${backLink(s.back, s.title)}
      <div class="deck-top"><span class="count">Вопрос ${idx + 1} из ${qs.length}</span><span class="count">Верно: ${score}</span></div>
      <div class="bar" aria-hidden="true"><i style="width:${(idx / qs.length) * 100}%"></i></div>
      <section class="quiz">${promptHTML(q)}${answerHTML(q)}${feedbackHTML(q)}</section>`;
    if (q.type === 'write' && !answered) view.querySelector('input[name=answer]').focus();
    if (q.type === 'listen' && !answered) say(q.it.es, view.querySelector('.quiz .snd'), undefined, true);
    if (answered) view.querySelector('.feedback [data-act=next]').focus({ preventScroll: true });
  }

  function answer(ok, verdict, picked, text) {
    const q = qs[idx];
    answered = { ok, verdict, picked, text };
    if (ok) score++;
    else mistakes.push(q.it);
    store.mark(q.it.id, ok);
    draw();
    view.querySelector('.feedback').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    say(q.it.es, view.querySelector('.feedback .snd'), undefined, true);
  }

  function finish() {
    const pct = score / qs.length;
    const [es, ru] =
      pct >= 0.9 ? ['¡Excelente!', 'Отлично!'] : pct >= 0.6 ? ['¡Muy bien!', 'Очень хорошо!'] : ['¡Sigue así!', 'Продолжай в том же духе!'];
    view.innerHTML = `
      ${backLink(s.back, s.title)}
      <div class="result">
        <p class="result-score"><strong>${score}</strong> из ${qs.length}</p>
        <p class="result-big" lang="es">${es}</p>
        <p class="result-text">${ru}</p>
        ${
          mistakes.length
            ? `<h2 class="mist-title">Повтори эти фразы</h2><ul class="phrases">${mistakes.map((it) => phraseRow(it)).join('')}</ul>`
            : ''
        }
        <div class="actions col">
          <button type="button" class="btn primary" data-act="again">Пройти ещё раз</button>
          <a class="btn" href="#/cards/${src}">Учить карточки</a>
        </div>
      </div>`;
  }

  view.onclick = (e) => {
    const ins = e.target.closest('[data-ins]');
    if (ins) return insertChar(view.querySelector('input[name=answer]'), ins.dataset.ins);
    const pick = e.target.closest('[data-pick]');
    if (pick && !answered) {
      const ok = pick.dataset.pick === qs[idx].it.id;
      return answer(ok, ok ? 'exact' : 'wrong', pick.dataset.pick);
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'next') {
      idx++;
      answered = null;
      draw();
    }
    if (act === 'again') quizView(src);
  };
  view.onsubmit = (e) => {
    e.preventDefault();
    if (answered) return;
    const value = e.target.answer?.value || '';
    if (!value.trim()) return;
    const verdict = checkWritten(value, qs[idx].it.es);
    answer(verdict !== 'wrong', verdict, null, value);
  };
  draw();
}

function insertChar(input, ch) {
  if (!input) return;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = input.value.slice(0, start) + ch + input.value.slice(end);
  input.focus();
  input.setSelectionRange(start + ch.length, start + ch.length);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

// ---------- Произношение ----------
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

function speakView(src) {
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
    view.innerHTML = `
      ${backLink(s.back, s.title)}
      <div class="result">
        <p class="result-score"><strong>${Math.round(avg * 100)}%</strong> средний результат</p>
        <p class="result-big" lang="es">${es}</p>
        <p class="result-text">${ru}</p>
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

// ---------- Мои слова ----------
function mineView() {
  const list = store.getMine();
  view.innerHTML = `
    <header class="page-head">
      <h1 class="es-title" lang="es">Mis palabras</h1>
      <p class="sub">Слова и фразы, которые ты добавляешь сам</p>
    </header>
    <form class="add" autocomplete="off">
      <label>По-испански
        <input name="es" lang="es" required autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Например: la playa">
      </label>
      <div class="accents">${ACCENT_KEYS.map((c) => `<button type="button" data-ins="${c}">${c}</button>`).join('')}</div>
      <div class="preview" hidden>
        <p class="tr"></p>
        <button type="button" class="slow" data-say="">Послушать</button>
      </div>
      <label>Перевод
        <input name="ru" required placeholder="Например: пляж">
      </label>
      <button class="btn primary wide">Добавить</button>
    </form>
    ${
      list.length
        ? `<div class="sec-head"><h2>${list.length} ${plural(list.length, 'слово', 'слова', 'слов')}</h2></div>
           ${trainingButtons('mine')}
           <ul class="phrases">${list.map((it) => phraseRow(it, { removable: true })).join('')}</ul>`
        : '<p class="empty-note">Здесь пока пусто. Добавь слово, которое хочешь выучить: услышал в песне, увидел в меню, понадобилось в поездке.</p>'
    }`;

  const form = view.querySelector('form.add');
  const esInput = form.elements.es;
  const preview = form.querySelector('.preview');
  esInput.addEventListener('input', () => {
    const v = esInput.value.trim();
    preview.hidden = !v;
    if (!v) return;
    preview.querySelector('.tr').innerHTML = trHTML({ es: v });
    preview.querySelector('[data-say]').dataset.say = v;
  });

  view.onclick = (e) => {
    const ins = e.target.closest('[data-ins]');
    if (ins) return insertChar(esInput, ins.dataset.ins);
    const del = e.target.closest('[data-del]');
    if (del) {
      const it = list.find((w) => w.id === del.dataset.del);
      if (it && confirm(`Удалить «${it.es}»?`)) {
        store.removeMine(it.id);
        mineView();
      }
    }
  };
  view.onsubmit = (e) => {
    e.preventDefault();
    const es = form.elements.es.value.trim();
    const ru = form.elements.ru.value.trim();
    if (!es || !ru) return;
    store.addMine(es, ru);
    toast(`Добавлено: ${es}`);
    mineView();
    view.querySelector('input[name=es]').focus();
  };
}

// ---------- Настройки ----------
function settingsView() {
  const st = store.getSettings();
  const voices = speech.spanishVoices();
  const cur = speech.currentVoice();
  let voiceHTML;
  if (speech.isNative) {
    voiceHTML = speech.ready()
      ? '<p class="ok-line">Испанский голос телефона готов.</p>'
      : '<p class="warn">Испанский голос не найден. Скачай его по инструкции ниже.</p>';
    voiceHTML += '<button type="button" class="btn wide" data-act="tts">Открыть настройки голоса</button>';
  } else if (!speech.supported()) {
    voiceHTML = '<p class="warn">Этот браузер не умеет озвучивать текст. Открой приложение в Chrome.</p>';
  } else if (!voices.length) {
    voiceHTML = '<p class="warn">Испанский голос пока не найден. Включи его по инструкции ниже.</p>';
  } else {
    voiceHTML = `<label class="field">Голос
      <select id="voice">${voices
        .map(
          (v) =>
            `<option value="${esc(v.voiceURI)}" ${cur && cur.voiceURI === v.voiceURI ? 'selected' : ''}>${esc(v.name)} (${speech.isLatam(v) ? 'Латинская Америка' : 'Испания'})</option>`,
        )
        .join('')}</select></label>`;
  }

  view.innerHTML = `
    <header class="page-head">
      <h1 class="es-title" lang="es">Ajustes</h1>
      <p class="sub">Настройки</p>
    </header>
    ${installHTML()}
    <section class="panel">
      <h2>Произношение</h2>
      ${voiceHTML}
      <fieldset class="seg">
        <legend>Скорость</legend>
        <label><input type="radio" name="speed" value="normal" ${st.slow ? '' : 'checked'}><span>Обычная</span></label>
        <label><input type="radio" name="speed" value="slow" ${st.slow ? 'checked' : ''}><span>Медленная</span></label>
      </fieldset>
      <button type="button" class="btn wide" data-say="Hola, ¿cómo estás? Me encanta el español.">Послушать пример</button>
    </section>
    <section class="panel">
      <h2>Звук без интернета</h2>
      <p>Голос берётся из телефона. Чтобы он работал в самолёте и в роуминге, скачай испанский голос один раз:</p>
      <ol>
        <li>Открой «Настройки» телефона и найди через поиск «Синтез речи».</li>
        <li>Выбери «Синтезатор речи Google» и нажми на шестерёнку рядом.</li>
        <li>Открой «Установить голосовые данные».</li>
        <li>Скачай «Español (Estados Unidos)»: это латиноамериканское произношение.</li>
      </ol>
      <p class="small">Названия пунктов могут немного отличаться на разных телефонах.</p>
    </section>
    <section class="panel">
      <h2>Тренировка произношения</h2>
      <p>Телефон слушает тебя через микрофон и проверяет, что ты сказал. Чтобы это работало без интернета:</p>
      <ol>
        <li>Открой приложение Google, нажми на свой аватар → «Настройки» → «Голосовой поиск».</li>
        <li>Выбери «Распознавание речи офлайн» и скачай «Español (Estados Unidos)».</li>
      </ol>
      <p class="small">С интернетом распознавание работает и без этого.</p>
    </section>
    <section class="panel">
      <h2>Прогресс</h2>
      <p>Сбросить отметки «Знаю» по всем карточкам. Твои слова останутся.</p>
      <button type="button" class="btn danger wide" data-act="reset">Сбросить прогресс</button>
    </section>`;

  view.querySelector('#voice')?.addEventListener('change', (e) => {
    store.setSettings({ voiceURI: e.target.value });
    say('¡Hola! Así sueno yo.');
  });
  view.querySelectorAll('input[name=speed]').forEach((r) =>
    r.addEventListener('change', () => store.setSettings({ slow: r.value === 'slow' })),
  );
  view.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'install') install();
    if (act === 'tts') speech.openVoiceSettings();
    if (act === 'reset' && confirm('Сбросить весь прогресс?')) {
      store.resetProgress();
      toast('Прогресс сброшен');
    }
  };
  view.onsubmit = null;
}

// Голоса на Android подгружаются не сразу — обновим настройки, когда появятся.
speech.onVoices(() => {
  if (location.hash === '#/settings') settingsView();
});

// ---------- Навигация ----------
const routes = [
  [/^#?\/?$/, home],
  [/^#\/t\/([\w-]+)$/, topicView],
  [/^#\/cards\/([\w-]+)$/, cardsView],
  [/^#\/quiz\/([\w-]+)$/, quizView],
  [/^#\/speak\/([\w-]+)$/, speakView],
  [/^#\/mine$/, mineView],
  [/^#\/settings$/, settingsView],
];

function go(hash) {
  location.hash = hash;
}

function activeTab(hash) {
  if (hash.startsWith('#/settings')) return 'settings';
  if (hash.startsWith('#/mine') || /\/(cards|quiz|speak)\/mine$/.test(hash)) return 'mine';
  return 'home';
}

function render() {
  const hash = location.hash || '#/';
  const route = routes.find(([re]) => re.test(hash));
  if (!route) return go('#/');
  view.onclick = null;
  view.onsubmit = null;
  route[1](...hash.match(route[0]).slice(1));
  const tab = activeTab(hash);
  document.querySelectorAll('.tabs a').forEach((a) => {
    if (a.dataset.tab === tab) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

let lastHash = null;
window.addEventListener('hashchange', () => {
  render();
  if (location.hash !== lastHash) {
    window.scrollTo(0, 0);
    view.focus({ preventScroll: true });
  }
  lastHash = location.hash;
});
render();
lastHash = location.hash;

// В APK файлы и так лежат внутри приложения — сервис-воркер не нужен.
if ('serviceWorker' in navigator && !speech.isNative) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
