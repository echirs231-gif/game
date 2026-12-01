// Урок: смешанные задания, как в Duolingo.
import * as store from './store.js';
import * as speech from './speech.js';
import * as stats from './stats.js';
import * as sfx from './sfx.js';
import { ALL, source, nativeFor } from './content.js';
import { bestMatch } from './pronounce.js';
import {
  view, esc, shuffle, phraseHTML, trHTML, soundBtn, slowBtn, say, go, normalize, checkWritten,
  accentKeysHTML, insertChar, clipBtn, extraHTML, ICON_CLOSE, ICON_MIC, ICON_FLAME, ICON_STAR,
} from './ui.js';

const LESSON_SIZE = 8;
let speakPausedUntil = 0; // «Сейчас не могу говорить»

export const words = (es) => es.replace(/[¿?¡!.,;:…]/g, ' ').split(/\s+/).filter(Boolean);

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

function makeTiles(it, pool) {
  const target = words(it.es);
  const lower = new Set(target.map((w) => w.toLowerCase()));
  const extra = [];
  for (const x of shuffle(pool.length > 3 ? pool : ALL)) {
    for (const w of words(x.es)) {
      if (extra.length >= 3) break;
      if (!lower.has(w.toLowerCase())) {
        lower.add(w.toLowerCase());
        extra.push(w);
      }
    }
    if (extra.length >= 3) break;
  }
  return shuffle([...target, ...extra]).map((text, i) => ({ id: i, text }));
}

function buildLesson(pool) {
  const ranked = shuffle(pool).sort((a, b) => Number(store.isLearned(a.id)) - Number(store.isLearned(b.id)));
  const targets = ranked.slice(0, LESSON_SIZE);
  const voice = speech.supported() && speech.ready();
  const mic = speech.canRecognize() && Date.now() > speakPausedUntil;
  const list = [];
  let prev = '';
  targets.forEach((it) => {
    const multi = words(it.es).length >= 3;
    let types;
    if (!store.cardState(it.id)) {
      // Новое слово — сначала узнать, а не вспоминать.
      types = ['choose', 'choose-ru', ...(voice ? ['listen'] : [])];
    } else {
      types = ['choose', 'choose-ru', 'write'];
      if (voice) types.push('listen', 'dictation');
      if (multi) types.push('tiles', 'tiles');
      if (multi && mic) types.push('speak');
    }
    const options = types.filter((t) => t !== prev);
    const type = options[Math.floor(Math.random() * options.length)] || types[0];
    prev = type;
    list.push(exercise(type, it, pool));
  });
  if (pool.length >= 4) {
    const pairs = shuffle([...targets, ...pool.filter((p) => !targets.includes(p))]).slice(0, 5);
    // Уникальные пары по обоим языкам.
    const uniq = [];
    const es = new Set();
    const ru = new Set();
    for (const p of pairs) {
      if (es.has(p.es) || ru.has(p.ru)) continue;
      es.add(p.es);
      ru.add(p.ru);
      uniq.push(p);
    }
    if (uniq.length >= 3) list.splice(Math.min(3, list.length), 0, { type: 'match', pairs: uniq });
  }
  return list;
}

// Буквы одного слова вперемешку плюс две лишние: учит писать по буквам.
function makeLetters(it) {
  const word = words(it.es).join('').toLowerCase();
  const extra = shuffle([...'aeiourlnsmtcdp'].filter((c) => !word.includes(c))).slice(0, 2);
  return shuffle([...word, ...extra]).map((text, i) => ({ id: i, text }));
}

export const canLetters = (it) => {
  const w = words(it.es);
  return w.length === 1 && w[0].length >= 2 && w[0].length <= 12;
};

export function exercise(type, it, pool) {
  const ex = { type, it };
  if (type === 'choose') ex.options = makeOptions(it, pool, 'es');
  if (type === 'choose-ru' || type === 'listen') ex.options = makeOptions(it, pool, 'ru');
  if (type === 'tiles') ex.tiles = makeTiles(it, pool);
  if (type === 'letters') ex.tiles = makeLetters(it);
  return ex;
}

export function lessonView(src) {
  const s = source(src);
  if (!s) return go('#/');
  if (!s.items.length) {
    view.innerHTML = `<div class="empty"><p>${src === 'mine' ? 'Сначала добавь хотя бы одно слово.' : 'Сейчас нечего повторять.'}</p><a class="btn primary" href="${s.back}">Назад</a></div>`;
    return;
  }
  const pool = s.items;
  runLesson({ pool, queue: buildLesson(pool), back: s.back, again: () => lessonView(src) });
}

// Общий движок урока. strict — режим «Шаг за шагом»: письмо только с ударениями,
// произношение всех слов, а каждое задание с ошибкой возвращается, пока не получится.
export function runLesson({ pool, queue, back, strict = false, markEach = true, again, onFinish }) {
  document.body.classList.add('in-lesson');
  const firstTotal = queue.filter((x) => x.type !== 'intro').length;
  const wrongItems = [];
  const mistakes = []; // {id, type}
  let skippedSpeak = false;
  let retryAdded = false;
  let idx = 0;
  let firstTryCorrect = 0;
  let state = null; // результат текущего задания
  let chosen = []; // для «собери фразу»
  let match = null; // для «найди пары»

  function header() {
    const pct = Math.min(100, (idx / queue.length) * 100);
    return `<div class="lesson-top">
      <a class="lesson-close" href="${back}" aria-label="Закончить урок">${ICON_CLOSE}</a>
      <div class="bar lesson-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
    </div>`;
  }

  function optionsHTML(ex, key) {
    return `<div class="options">${ex.options
      .map((o) => {
        let cls = '';
        if (state) {
          if (o.id === ex.it.id) cls = 'right';
          else if (o.id === state.picked) cls = 'wrong';
        }
        return `<button type="button" class="opt ${cls}" data-pick="${esc(o.id)}" ${state ? 'disabled' : ''} ${key === 'es' ? 'lang="es"' : ''}>${esc(o[key])}</button>`;
      })
      .join('')}</div>`;
  }

  function writeHTML(ex) {
    return `<form class="write" autocomplete="off">
      <input name="answer" lang="es" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Пиши по-испански" aria-label="Ответ по-испански" ${state ? `disabled value="${esc(state.text || '')}"` : ''}>
      ${accentKeysHTML(!!state)}
      ${state ? '' : '<button class="btn primary wide">Проверить</button>'}
    </form>`;
  }

  function body(ex) {
    const retry = ex.retry
      ? '<p class="retry-label">Исправляем ошибку</p>'
      : ex.review
        ? '<p class="review-label">Повторяем старое</p>'
        : '';
    switch (ex.type) {
      case 'intro': {
        const nat = nativeFor(ex.it.id).n;
        return `<p class="q-label">Новая фраза</p>
          <div class="intro-card">
            <p class="q-es" lang="es">${phraseHTML(ex.it.es)}</p>
            <p class="tr">${trHTML(ex.it)}</p>
            <p class="q-ru">${esc(ex.it.ru)}</p>
            ${extraHTML(ex.it)}
            <div class="snd-row center">${soundBtn(ex.it.es, 'big')}${slowBtn(ex.it.es)}${nat ? clipBtn(nat.f, 'Носитель') : ''}</div>
          </div>
          <p class="intro-hint">Послушай несколько раз. Дальше будут задания только на эту фразу, пока всё не получится без ошибок: перевод, на слух, письмо по буквам и произношение.</p>
          <button type="button" class="btn primary wide" data-act="intro-next">Понятно, начать</button>`;
      }
      case 'letters': {
        const used = new Set(chosen);
        return `${retry}<p class="q-label">Собери слово по буквам</p><p class="q-ru">${esc(ex.it.ru)}</p>
          <div class="tile-answer letters${state ? (state.ok ? ' ok' : ' bad') : ''}" aria-label="Твой ответ" lang="es">${chosen
            .map((id) => `<button type="button" class="wtile ltile" data-unpick="${id}" ${state ? 'disabled' : ''}>${esc(ex.tiles[id].text)}</button>`)
            .join('')}</div>
          <div class="tile-bank" lang="es">${ex.tiles
            .map((t) =>
              used.has(t.id)
                ? `<span class="wtile ltile ghost">${esc(t.text)}</span>`
                : `<button type="button" class="wtile ltile" data-tile="${t.id}" ${state ? 'disabled' : ''}>${esc(t.text)}</button>`,
            )
            .join('')}</div>
          ${state ? '' : `<button type="button" class="btn primary wide" data-act="check-tiles" ${chosen.length ? '' : 'disabled'}>Проверить</button>`}`;
      }
      case 'choose':
        return `${retry}<p class="q-label">Как сказать по-испански?</p><p class="q-ru">${esc(ex.it.ru)}</p>${optionsHTML(ex, 'es')}`;
      case 'choose-ru':
        return `${retry}<p class="q-label">Что это значит?</p>
          <div class="q-es-row"><p class="q-es" lang="es">${phraseHTML(ex.it.es)}</p>${soundBtn(ex.it.es)}</div>
          ${optionsHTML(ex, 'ru')}`;
      case 'listen': {
        const nat = nativeFor(ex.it.id).n;
        return `${retry}<p class="q-label">${nat ? 'Послушай носителя и выбери перевод' : 'Послушай и выбери перевод'}</p>
          <div class="snd-row center">${soundBtn(ex.it.es, 'big')}${slowBtn(ex.it.es)}${nat ? clipBtn(nat.f, 'Носитель') : ''}</div>${optionsHTML(ex, 'ru')}`;
      }
      case 'write':
        return `${retry}<p class="q-label">Напиши по-испански</p><p class="q-ru">${esc(ex.it.ru)}</p>${writeHTML(ex)}`;
      case 'dictation':
        return `${retry}<p class="q-label">Напиши, что слышишь</p>
          <div class="snd-row center">${soundBtn(ex.it.es, 'big')}${slowBtn(ex.it.es)}</div>${writeHTML(ex)}`;
      case 'tiles': {
        const used = new Set(chosen);
        return `${retry}<p class="q-label">Собери фразу по-испански</p><p class="q-ru">${esc(ex.it.ru)}</p>
          <div class="tile-answer${state ? (state.ok ? ' ok' : ' bad') : ''}" aria-label="Твой ответ">${chosen
            .map((id) => `<button type="button" class="wtile" data-unpick="${id}" ${state ? 'disabled' : ''} lang="es">${esc(ex.tiles[id].text)}</button>`)
            .join('')}</div>
          <div class="tile-bank">${ex.tiles
            .map((t) =>
              used.has(t.id)
                ? `<span class="wtile ghost">${esc(t.text)}</span>`
                : `<button type="button" class="wtile" data-tile="${t.id}" ${state ? 'disabled' : ''} lang="es">${esc(t.text)}</button>`,
            )
            .join('')}</div>
          ${state ? '' : `<button type="button" class="btn primary wide" data-act="check-tiles" ${chosen.length ? '' : 'disabled'}>Проверить</button>`}`;
      }
      case 'speak':
        return `${retry}<p class="q-label">Скажи вслух</p>
          <div class="q-es-row"><p class="q-es" lang="es">${state && state.words ? state.words.map((w) => `<span class="${w.ok ? 'w-ok' : 'w-miss'}">${esc(w.text)}</span>`).join(' ') : phraseHTML(ex.it.es)}</p>${soundBtn(ex.it.es)}</div>
          <p class="tr">${trHTML(ex.it)}</p>
          ${
            state
              ? ''
              : `<div class="mic-area">
                  <button type="button" class="mic${ex.listening ? ' listening' : ''}" data-act="mic" aria-label="Сказать фразу">${ICON_MIC}</button>
                  <p class="mic-hint">${ex.listening ? 'Говори…' : ex.error || 'Нажми и скажи фразу'}</p>
                </div>
                <button type="button" class="link-btn" data-act="no-speak">Сейчас не могу говорить</button>`
          }`;
      case 'match': {
        if (!match) {
          match = { left: shuffle(ex.pairs), right: shuffle(ex.pairs), done: new Set(), sel: null, bad: null, mistakes: 0 };
        }
        const btn = (side, p) => {
          const done = match.done.has(p.id);
          const sel = match.sel && match.sel.side === side && match.sel.id === p.id;
          const bad = match.bad && match.bad[side] === p.id;
          return `<button type="button" class="mtile${done ? ' done' : ''}${sel ? ' sel' : ''}${bad ? ' bad' : ''}" data-m="${side}:${esc(p.id)}" ${done ? 'disabled' : ''} ${side === 'es' ? 'lang="es"' : ''}>${esc(side === 'es' ? p.es : p.ru)}</button>`;
        };
        return `<p class="q-label">Найди пары</p>
          <div class="match"><div>${match.left.map((p) => btn('es', p)).join('')}</div><div>${match.right.map((p) => btn('ru', p)).join('')}</div></div>`;
      }
      default:
        return '';
    }
  }

  function sheet(ex) {
    if (!state) return '';
    const it = ex.it;
    let title;
    if (ex.type === 'match') title = state.ok ? '¡Muy bien! Все пары найдены' : 'Все пары найдены';
    else if (!state.ok && state.verdict === 'accents') title = 'Почти! Не хватает ударения или ñ:';
    else if (!state.ok && ex.type === 'speak') title = strict ? 'Почти. Послушай, это задание сейчас вернётся' : 'Почти. Послушай и попробуй в следующий раз';
    else if (!state.ok) title = strict ? 'Правильный ответ (задание вернётся):' : 'Правильный ответ:';
    else if (state.verdict === 'accents') title = 'Верно! Только проверь ударения и ñ';
    else title = ['¡Correcto!', '¡Muy bien!', '¡Excelente!', '¡Perfecto!'][Math.floor(Math.random() * 4)];
    const answer =
      it && ex.type !== 'match'
        ? `<div class="fb-answer"><div><p class="fb-es" lang="es">${phraseHTML(it.es)}</p><p class="tr">${trHTML(it)}</p><p class="fb-ru">${esc(it.ru)}</p>${state.heard ? `<p class="fb-heard">Я услышал: «${esc(state.heard)}»</p>` : ''}</div>${soundBtn(it.es)}</div>`
        : '';
    return `<div class="sheet ${state.ok ? 'ok' : 'bad'}" role="status">
      <p class="fb-title"${/^¡/.test(title) ? ' lang="es"' : ''}>${title}</p>
      ${answer}
      <button type="button" class="btn wide" data-act="next">Дальше</button>
    </div>`;
  }

  function draw() {
    if (idx >= queue.length) return finish();
    const ex = queue[idx];
    view.innerHTML = `${header()}<section class="quiz lesson">${body(ex)}</section>${sheet(ex)}`;
    if (!state && (ex.type === 'write') ) view.querySelector('input[name=answer]')?.focus();
    if (state) view.querySelector('.sheet [data-act=next]')?.focus({ preventScroll: true });
  }

  function settle(ok, extra = {}) {
    const ex = queue[idx];
    state = { ok, ...extra };
    if (ex.type !== 'match') {
      if (markEach) store.mark(ex.it.id, ok);
      if (!ex.retry && ok) firstTryCorrect++;
      if (!ok) mistakes.push({ id: ex.it.id, type: ex.type });
      if (!ok && !wrongItems.includes(ex.it)) wrongItems.push(ex.it);
    } else if (!ex.retry && match.mistakes === 0) {
      firstTryCorrect++;
    }
    ok ? sfx.correct() : sfx.wrong();
    draw();
    if (ex.it && ex.type !== 'match') setTimeout(() => say(ex.it.es, view.querySelector('.sheet .snd'), undefined, true), 250);
  }

  function next() {
    const done = queue[idx];
    // «Шаг за шагом»: то же задание вернётся через пару шагов, пока не получится.
    if (strict && state && !state.ok && done.it) {
      queue.splice(Math.min(idx + 3, queue.length), 0, { ...exercise(done.type, done.it, pool), retry: true, review: done.review });
    }
    idx++;
    state = null;
    chosen = [];
    match = null;
    if (!strict && idx >= queue.length && !retryAdded && wrongItems.length) {
      retryAdded = true;
      wrongItems.forEach((it) => queue.push({ ...exercise(Math.random() < 0.5 ? 'choose' : 'write', it, pool), retry: true }));
    }
    draw();
    autoPlay();
  }

  function autoPlay() {
    const ex = queue[idx];
    if (!ex || state || !ex.it) return; // у «найди пары» нет одного слова
    const nat = nativeFor(ex.it.id).n;
    if (ex.type === 'listen' && nat) {
      const btn = view.querySelector('.clip');
      speech.playClip(`audio/${nat.f}`, { onstart: () => btn?.classList.add('playing'), onend: () => btn?.classList.remove('playing') });
    } else if (ex.type === 'listen' || ex.type === 'dictation') say(ex.it.es, view.querySelector('.snd.big'), undefined, true);
    if (ex.type === 'choose-ru' || ex.type === 'speak' || ex.type === 'intro') say(ex.it.es, view.querySelector('.q-es-row .snd'), undefined, true);
  }

  async function listen(ex) {
    ex.listening = true;
    ex.error = '';
    draw();
    try {
      const alts = await speech.recognize();
      ex.listening = false;
      if (queue[idx] !== ex) return;
      const r = bestMatch(ex.it.es, alts);
      settle(r.score >= (strict ? 1 : 0.7), { words: r.words, heard: r.heard });
    } catch (err) {
      ex.listening = false;
      if (queue[idx] !== ex) return;
      ex.error = err.message === 'no-permission' ? 'Нужен доступ к микрофону' : err.message === 'network' ? 'Нужен интернет или офлайн-пакет' : 'Не расслышал, попробуй ещё раз';
      draw();
    }
  }

  function finish() {
    document.body.classList.remove('in-lesson');
    if (onFinish) return onFinish({ mistakes, skippedSpeak, firstTryCorrect, firstTotal });
    const accuracy = Math.round((firstTryCorrect / firstTotal) * 100);
    const xp = 10 + (accuracy === 100 ? 5 : 0);
    const r = stats.addXP(xp);
    sfx.finish();
    view.innerHTML = `
      <div class="result lesson-done">
        ${r.reachedNow ? '<div class="confetti" aria-hidden="true">' + Array.from({ length: 28 }, (_, i) => `<i style="--i:${i}"></i>`).join('') + '</div>' : ''}
        <p class="result-big" lang="es">¡Lección completada!</p>
        <p class="result-text">${r.reachedNow ? 'Цель на сегодня выполнена!' : 'Урок пройден'}</p>
        <div class="done-stats">
          <div class="ds xp">${ICON_STAR}<strong>+${xp}</strong><span>очков</span></div>
          <div class="ds acc"><strong>${accuracy}%</strong><span>точность</span></div>
          <div class="ds fire">${ICON_FLAME}<strong>${r.streak}</strong><span>${r.streak === 1 ? 'день подряд' : 'дней подряд'}</span></div>
        </div>
        <div class="goal-line"><span>Сегодня ${r.today} из ${r.goal} очков</span><div class="bar"><i style="width:${Math.min(100, (r.today / r.goal) * 100)}%"></i></div></div>
        <div class="actions col">
          <button type="button" class="btn primary" data-act="again">Ещё урок</button>
          <a class="btn" href="${back}">Продолжить</a>
        </div>
      </div>`;
  }

  view.onclick = (e) => {
    const ex = queue[idx];
    const ins = e.target.closest('[data-ins]');
    if (ins) return insertChar(view.querySelector('input[name=answer]'), ins.dataset.ins);

    const pick = e.target.closest('[data-pick]');
    if (pick && !state) {
      const ok = pick.dataset.pick === ex.it.id;
      return settle(ok, { picked: pick.dataset.pick });
    }

    const tile = e.target.closest('[data-tile]');
    if (tile && !state) {
      chosen.push(Number(tile.dataset.tile));
      return draw();
    }
    const unpick = e.target.closest('[data-unpick]');
    if (unpick && !state) {
      chosen = chosen.filter((id) => id !== Number(unpick.dataset.unpick));
      return draw();
    }

    const m = e.target.closest('[data-m]');
    if (m && match && !state) {
      const [side, id] = m.dataset.m.split(/:(.*)/s);
      match.bad = null;
      if (!match.sel || match.sel.side === side) {
        match.sel = { side, id };
        if (side === 'es') say(ex.pairs.find((p) => p.id === id).es, null, undefined, true);
      } else {
        const esId = side === 'es' ? id : match.sel.id;
        const ruId = side === 'ru' ? id : match.sel.id;
        if (esId === ruId) {
          match.done.add(esId);
          sfx.correct();
        } else {
          match.mistakes++;
          match.bad = { es: esId, ru: ruId };
          sfx.wrong();
        }
        match.sel = null;
        if (match.done.size === ex.pairs.length) return settle(match.mistakes === 0);
      }
      return draw();
    }

    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'check-tiles' && !state) {
      const sep = ex.type === 'letters' ? '' : ' ';
      const got = normalize(chosen.map((id) => ex.tiles[id].text).join(sep));
      return settle(got === normalize(words(ex.it.es).join(sep)));
    }
    if (act === 'intro-next') return next();
    if (act === 'mic' && !ex.listening) return listen(ex);
    if (act === 'no-speak') {
      speakPausedUntil = Date.now() + 15 * 60 * 1000;
      skippedSpeak = true;
      queue[idx] = { ...exercise('choose-ru', ex.it, pool), retry: ex.retry, review: ex.review };
      draw();
      return autoPlay();
    }
    if (act === 'next') return next();
    if (act === 'again') return again();
  };

  view.onsubmit = (e) => {
    e.preventDefault();
    if (state) return;
    const value = e.target.answer?.value || '';
    if (!value.trim()) return;
    const verdict = checkWritten(value, queue[idx].it.es);
    settle(strict ? verdict === 'exact' : verdict !== 'wrong', { verdict, text: value });
  };

  draw();
  autoPlay();
}
