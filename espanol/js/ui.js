// Общие кусочки интерфейса.
import { transcribe, splitPhrase } from './translit.js';
import * as speech from './speech.js';
import * as store from './store.js';
import { isMastered } from './mastery.js';

export const view = document.getElementById('view');

export const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function trHTML(item) {
  const tr = item.tr || transcribe(item.es);
  return esc(tr).replace(/(.)́/g, '<span class="ac">$1́</span>');
}

// Испанская фраза с выделенным ударным слогом.
export function phraseHTML(es) {
  return splitPhrase(es)
    .map((p) =>
      'text' in p
        ? esc(p.text)
        : p.syllables.map((s, i) => (i === p.stress ? `<span class="st">${esc(s)}</span>` : esc(s))).join(''),
    )
    .join('');
}

export const ICON_SOUND =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="spk" d="M3.5 9.2h3.8L12.5 5v14l-5.2-4.2H3.5z"/><path class="w1" d="M15.5 9.3a3.8 3.8 0 0 1 0 5.4"/><path class="w2" d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8"/></svg>';
export const ICON_MIC =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7"/></svg>';
export const ICON_FLAME =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M12 2.5c.6 3.2 4.8 5.6 4.8 10.4A4.8 4.8 0 0 1 12 17.7a4.8 4.8 0 0 1-4.8-4.8c0-2 1-3.4 2.1-4.6.2 1.6 1 2.6 2 2.9-.6-3 .1-6 .7-8.7z"/><path d="M6.4 9.6A7.6 7.6 0 1 0 19.6 12"/></svg>';
export const ICON_STAR =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-2.9-5.4 2.9 1.1-6-4.5-4.2 6.1-.8z"/></svg>';
export const ICON_CLOSE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
export const ICON_PLUS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
export const ICON_CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

export function soundBtn(es, cls = '') {
  return `<button type="button" class="snd ${cls}" data-say="${esc(es)}" aria-label="Послушать «${esc(es)}»">${ICON_SOUND}</button>`;
}

// Кнопка записи живого человека (mp3 внутри приложения).
export function clipBtn(file, label = 'Голос носителя') {
  return `<button type="button" class="clip" data-clip="audio/${esc(file)}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/></svg>${esc(label)}</button>`;
}

export function slowBtn(es) {
  return `<button type="button" class="slow" data-say="${esc(es)}" data-slow="1">Медленно</button>`;
}

export function backLink(href, label) {
  return `<a class="back" href="${href}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${esc(label)}</a>`;
}

export function extraHTML(it) {
  return (
    (it.spain ? `<p class="spain">В Испании: <span lang="es">${esc(it.spain)}</span></p>` : '') +
    (it.note ? `<p class="note">${esc(it.note)}</p>` : '')
  );
}

let toastTimer;
export function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

// auto — озвучка без нажатия: молча пропускаем, если голоса нет.
export function say(text, btn, slow, auto = false) {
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

export function go(hash) {
  location.hash = hash;
}

// ---------- Проверка письменного ответа ----------
export function normalize(s) {
  return s
    .toLowerCase()
    .replace(/[¿?¡!.,;:«»"'…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
export const stripAccents = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

export function checkWritten(input, answer) {
  const a = normalize(input);
  const b = normalize(answer);
  if (a === b) return 'exact';
  if (stripAccents(a) === stripAccents(b)) return 'accents';
  return 'wrong';
}

export const ACCENT_KEYS = ['á', 'é', 'í', 'ó', 'ú', 'ñ', 'ü', '¿', '¡'];

export function accentKeysHTML(disabled = false) {
  return `<div class="accents">${ACCENT_KEYS.map((c) => `<button type="button" data-ins="${c}" ${disabled ? 'disabled' : ''}>${c}</button>`).join('')}</div>`;
}

export function insertChar(input, ch) {
  if (!input) return;
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = input.value.slice(0, start) + ch + input.value.slice(end);
  input.focus();
  input.setSelectionRange(start + ch.length, start + ch.length);
  input.dispatchEvent(new Event('input', { bubbles: true }));
}

export function phraseRow(it, { removable = false, addable = false, topicName = '' } = {}) {
  const learned = store.isLearned(it.id);
  let action = '';
  if (removable) action = `<button type="button" class="del" data-del="${esc(it.id)}">Удалить</button>`;
  if (addable) {
    action = store.hasMine(it.es)
      ? `<span class="added">${ICON_CHECK}В моих словах</span>`
      : `<button type="button" class="add-btn" data-add="${esc(it.id)}">${ICON_PLUS}В мои слова</button>`;
  }
  return `<li class="row${learned ? ' is-learned' : ''}">
    <div class="row-main">
      <a class="row-es" lang="es" href="#/w/${esc(it.id)}">${phraseHTML(it.es)}${isMastered(it.id) ? '<span class="done full">100%</span>' : learned ? '<span class="done">выучено</span>' : ''}</a>
      <p class="tr">${trHTML(it)}</p>
      <p class="row-ru">${esc(it.ru)}</p>
      ${extraHTML(it)}
      ${topicName ? `<p class="row-topic">${esc(topicName)}</p>` : ''}
      ${action}
    </div>
    ${soundBtn(it.es)}
  </li>`;
}
