// Диалоги: послушать сценку целиком или сыграть свою роль, как в Busuu Conversations.
import * as speech from './speech.js';
import * as stats from './stats.js';
import * as sfx from './sfx.js';
import { DIALOGUES } from './dialogues.js';
import { bestMatch } from './pronounce.js';
import { tappableHTML, handleWordTap } from './detail.js';
import { view, esc, shuffle, plural, backLink, say, go, ICON_MIC, ICON_SOUND } from './ui.js';

const KEY = 'es.dialogs';
const PITCH = { A: 0.85, B: 1.2 };

function doneSet() {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) || '[]'));
  } catch {
    return new Set();
  }
}

function markDone(id) {
  const s = doneSet();
  s.add(id);
  try {
    localStorage.setItem(KEY, JSON.stringify([...s]));
  } catch {
    /* не страшно */
  }
}

export function dialogsList() {
  const done = doneSet();
  view.innerHTML = `
    ${backLink('#/practice', 'Практика')}
    <header class="page-head">
      <h1 class="es-title" lang="es">Diálogos</h1>
      <p class="sub">Сценки из поездки. Послушай, а потом сыграй свою роль</p>
    </header>
    <ul class="dlist">${DIALOGUES.map(
      (d) => `<li><a class="dcard" href="#/dialog/${d.id}">
        <span class="dcard-es" lang="es">${esc(d.es)}</span>
        <span class="dcard-ru">${esc(d.ru)}, ${d.lines.length} ${plural(d.lines.length, 'реплика', 'реплики', 'реплик')}</span>
        ${done.has(d.id) ? '<span class="done">пройден</span>' : ''}
      </a></li>`,
    ).join('')}</ul>`;
}

function speakLine(line, btn) {
  return new Promise((resolve) => {
    if (!speech.supported() || !speech.ready()) return resolve();
    speech.speak(line[1], {
      pitch: PITCH[line[0]],
      onstart: () => btn?.classList.add('playing'),
      onend: () => {
        btn?.classList.remove('playing');
        resolve();
      },
    });
  });
}

export function dialogView(id) {
  const d = DIALOGUES.find((x) => x.id === id);
  if (!d) return go('#/dialogs');
  let mode = 'read'; // read | play | role
  let shown = d.lines.length; // сколько реплик видно
  let showRu = true;
  let mistakes = 0;
  let choice = null; // { options, wrong }
  let listening = false;
  let heard = '';
  let run = 0; // чтобы останавливать старое воспроизведение
  const others = shuffle(DIALOGUES.filter((x) => x.id !== id).flatMap((x) => x.lines.filter((l) => l[0] === 'B')));

  function bubble(line, i) {
    const who = line[0] === 'A' ? d.a : 'Ты';
    return `<li class="bubble ${line[0] === 'A' ? 'them' : 'me'}${mode !== 'read' && i === shown - 1 ? ' new' : ''}">
      <span class="who">${esc(who)}</span>
      <p class="b-es" lang="es">${tappableHTML(line[1])}</p>
      ${showRu ? `<p class="b-ru">${esc(line[2])}</p>` : ''}
      <button type="button" class="b-play" data-line="${i}" aria-label="Послушать реплику">${ICON_SOUND}</button>
    </li>`;
  }

  function turnHTML() {
    if (mode !== 'role' || shown >= d.lines.length) return '';
    const line = d.lines[shown];
    if (line[0] !== 'B') return '';
    if (!choice) {
      const opts = [line[1], ...others.filter((l) => l[1] !== line[1]).slice(0, 2).map((l) => l[1])];
      others.push(...others.splice(0, 2));
      choice = { options: shuffle(opts), wrong: new Set() };
    }
    return `<div class="turn">
      <p class="q-label">Твоя очередь. Что ответишь?</p>
      <p class="turn-ru">${esc(line[2])}</p>
      <div class="options">${choice.options
        .map((o) => `<button type="button" class="opt${choice.wrong.has(o) ? ' wrong' : ''}" data-reply="${esc(o)}" lang="es" ${choice.wrong.has(o) ? 'disabled' : ''}>${esc(o)}</button>`)
        .join('')}</div>
      ${
        speech.canRecognize()
          ? `<div class="mic-row"><button type="button" class="mic small${listening ? ' listening' : ''}" data-act="mic" aria-label="Сказать ответ">${ICON_MIC}</button>
             <span class="mic-hint">${listening ? 'Говори…' : heard ? `Я услышал: «${esc(heard)}». Попробуй ещё раз или выбери ответ` : 'Или скажи ответ вслух'}</span></div>`
          : ''
      }
    </div>`;
  }

  function draw() {
    const finished = mode !== 'read' && shown >= d.lines.length;
    view.innerHTML = `
      ${backLink('#/dialogs', 'Диалоги')}
      <header class="page-head">
        <h1 class="es-title" lang="es">${esc(d.es)}</h1>
        <p class="sub">${esc(d.ru)}. Ты — правая сторона</p>
      </header>
      <div class="dmodes">
        <button type="button" class="btn${mode === 'play' ? ' primary' : ''}" data-act="play">Слушать диалог</button>
        <button type="button" class="btn${mode === 'role' ? ' primary' : ''}" data-act="role">Сыграть роль</button>
      </div>
      <label class="toggle small"><input type="checkbox" name="ru" ${showRu ? 'checked' : ''}><span>Показывать перевод</span></label>
      <div class="gloss-slot"></div>
      <ol class="chat">${d.lines.slice(0, shown).map(bubble).join('')}</ol>
      ${turnHTML()}
      ${
        finished && mode === 'role'
          ? `<div class="dialog-done"><p class="result-big" lang="es">¡Bien hecho!</p>
             <p class="result-text">${mistakes ? `Ошибок: ${mistakes}. ` : 'Без ошибок! '}+5 очков</p>
             <button type="button" class="btn primary wide" data-act="role">Сыграть ещё раз</button></div>`
          : ''
      }`;
    view.querySelector('.chat .bubble.new')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    view.querySelector('.turn')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  async function playAll() {
    const my = ++run;
    mode = 'play';
    shown = 0;
    for (let i = 0; i < d.lines.length; i++) {
      if (my !== run) return;
      shown = i + 1;
      draw();
      await speakLine(d.lines[i], view.querySelector(`[data-line="${i}"]`));
      await new Promise((r) => setTimeout(r, 350));
    }
  }

  async function advance() {
    const my = run;
    while (shown < d.lines.length && d.lines[shown][0] === 'A') {
      shown++;
      draw();
      await speakLine(d.lines[shown - 1], view.querySelector(`[data-line="${shown - 1}"]`));
      if (my !== run) return;
      await new Promise((r) => setTimeout(r, 250));
    }
    draw();
    if (shown >= d.lines.length) finishRole();
  }

  function finishRole() {
    markDone(d.id);
    stats.addXP(5);
    sfx.finish();
  }

  async function accept() {
    const line = d.lines[shown];
    sfx.correct();
    choice = null;
    heard = '';
    shown++;
    draw();
    await speakLine(line, view.querySelector(`[data-line="${shown - 1}"]`));
    if (shown >= d.lines.length) {
      draw();
      return finishRole();
    }
    advance();
  }

  function startRole() {
    run++;
    mode = 'role';
    shown = 0;
    mistakes = 0;
    choice = null;
    heard = '';
    advance();
  }

  view.onclick = async (e) => {
    if (handleWordTap(e, view)) return;
    const line = e.target.closest('[data-line]');
    if (line) {
      const i = Number(line.dataset.line);
      return speakLine(d.lines[i], line);
    }
    const reply = e.target.closest('[data-reply]');
    if (reply) {
      if (reply.dataset.reply === d.lines[shown][1]) return accept();
      mistakes++;
      choice.wrong.add(reply.dataset.reply);
      sfx.wrong();
      return draw();
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'play') return playAll();
    if (act === 'role') return startRole();
    if (act === 'mic' && !listening) {
      listening = true;
      draw();
      try {
        const alts = await speech.recognize();
        listening = false;
        const r = bestMatch(d.lines[shown][1], alts);
        heard = r.heard;
        if (r.score >= 0.6) return accept();
        sfx.wrong();
        mistakes++;
      } catch (err) {
        listening = false;
        heard = '';
      }
      draw();
    }
  };
  view.onchange = (e) => {
    if (e.target.name === 'ru') {
      showRu = e.target.checked;
      draw();
    }
  };
  draw();
}
