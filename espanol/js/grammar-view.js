// Раздел «Грамматика»: короткое объяснение, примеры и мини-тест.
import * as stats from './stats.js';
import * as sfx from './sfx.js';
import { GRAMMAR } from './grammar.js';
import { view, esc, phraseHTML, soundBtn, backLink, go } from './ui.js';

const KEY = 'es.grammar';

function results() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

function saveResult(id, score) {
  const r = results();
  r[id] = Math.max(r[id] || 0, score);
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    /* не страшно */
  }
}

// **жирный** → <strong>
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong lang="es">$1</strong>');

export function grammarList() {
  const r = results();
  view.innerHTML = `
    ${backLink('#/practice', 'Практика')}
    <header class="page-head">
      <h1 class="es-title" lang="es">Gramática</h1>
      <p class="sub">Самое нужное, коротко и с примерами</p>
    </header>
    <ol class="glist">${GRAMMAR.map(
      (g) => `<li><a class="gcard" href="#/g/${g.id}">
        <span class="gcard-es" lang="es">${esc(g.es)}</span>
        <span class="gcard-ru">${esc(g.ru)}</span>
        ${g.id in r ? `<span class="done">${r[g.id]} из ${g.quiz.length}</span>` : ''}
      </a></li>`,
    ).join('')}</ol>`;
}

export function grammarView(id) {
  const idx = GRAMMAR.findIndex((x) => x.id === id);
  if (idx < 0) return go('#/grammar');
  const g = GRAMMAR[idx];
  const next = GRAMMAR[idx + 1];
  const answers = new Array(g.quiz.length).fill(null);

  function draw() {
    const answered = answers.filter((a) => a !== null).length;
    const score = answers.filter((a, i) => a === g.quiz[i][2]).length;
    view.innerHTML = `
      ${backLink('#/grammar', 'Грамматика')}
      <header class="page-head">
        <h1 class="es-title" lang="es">${esc(g.es)}</h1>
        <p class="sub">${esc(g.ru)}</p>
      </header>
      <section class="gtext">${g.text.map((t) => `<p>${rich(t)}</p>`).join('')}</section>
      <ul class="phrases">${g.examples
        .map(([es, ru]) => `<li class="row"><div class="row-main"><p class="row-es" lang="es">${phraseHTML(es)}</p><p class="row-ru">${esc(ru)}</p></div>${soundBtn(es)}</li>`)
        .join('')}</ul>
      <h2 class="mist-title">Проверь себя</h2>
      <ol class="gquiz">${g.quiz
        .map(([q, opts, right, hint], i) => {
          const a = answers[i];
          return `<li class="gq${a === null ? '' : a === right ? ' ok' : ' bad'}">
            <p class="gq-q" lang="es">${esc(q).replace('___', `<span class="blank">${a === null ? '___' : esc(opts[right])}</span>`)}</p>
            <div class="gq-opts">${opts
              .map((o, j) => {
                let cls = '';
                if (a !== null && j === right) cls = ' right';
                else if (a === j) cls = ' wrong';
                return `<button type="button" class="opt${cls}" data-q="${i}" data-o="${j}" ${a === null ? '' : 'disabled'} lang="es">${esc(o)}</button>`;
              })
              .join('')}</div>
            ${a !== null && a !== right && hint ? `<p class="gq-hint">${esc(hint)}</p>` : ''}
          </li>`;
        })
        .join('')}</ol>
      ${
        answered === g.quiz.length
          ? `<div class="dialog-done"><p class="result-big">${score} из ${g.quiz.length}</p>
             <p class="result-text">${score === g.quiz.length ? 'Отлично! +5 очков' : 'Хорошо! Посмотри подсказки к ошибкам. +5 очков'}</p>
             ${next ? `<a class="btn primary wide" href="#/g/${next.id}">Дальше: ${esc(next.ru)}</a>` : '<a class="btn primary wide" href="#/grammar">К списку тем</a>'}</div>`
          : ''
      }`;
  }

  view.onclick = (e) => {
    const b = e.target.closest('[data-q]');
    if (!b) return;
    const i = Number(b.dataset.q);
    if (answers[i] !== null) return;
    answers[i] = Number(b.dataset.o);
    answers[i] === g.quiz[i][2] ? sfx.correct() : sfx.wrong();
    const y = window.scrollY;
    if (answers.every((a) => a !== null)) {
      const score = answers.filter((a, k) => a === g.quiz[k][2]).length;
      saveResult(g.id, score);
      stats.addXP(5);
      sfx.finish();
    }
    draw();
    window.scrollTo(0, y);
  };
  draw();
}
