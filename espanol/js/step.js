// «Шаг за шагом»: одна новая фраза за урок, до 100%, плюс 1–2 вопроса по уже выученным.
import * as store from './store.js';
import * as speech from './speech.js';
import * as stats from './stats.js';
import * as sfx from './sfx.js';
import * as mastery from './mastery.js';
import { source, allItems } from './content.js';
import { runLesson, exercise, words, canLetters } from './lesson.js';
import { view, esc, plural, phraseHTML, trHTML, soundBtn, go, ICON_STAR, ICON_FLAME } from './ui.js';

const SKILL = {
  'choose': 'перевод', 'choose-ru': 'перевод', 'listen': 'на слух', 'dictation': 'на слух',
  'write': 'письмо', 'letters': 'письмо', 'tiles': 'письмо', 'speak': 'произношение', 'match': 'перевод',
};

function abilities() {
  return { voice: speech.supported() && speech.ready(), mic: speech.canRecognize() };
}

// Задания на новую фразу — от лёгкого к трудному, письмо дважды: в середине и в конце по памяти.
function newPhraseTypes(it, { voice, mic }) {
  const multi = words(it.es).length >= 2;
  return [
    'choose-ru',
    voice && 'listen',
    'choose',
    multi ? 'tiles' : canLetters(it) ? 'letters' : null,
    voice && 'dictation',
    'write',
    mic && 'speak',
    'write',
  ].filter(Boolean);
}

// На старые фразы — задания на вспоминание, по очереди разные.
function reviewTypes(it, { voice, mic }) {
  const multi = words(it.es).length >= 2;
  return ['write', mic && 'speak', voice && 'dictation', multi ? 'tiles' : canLetters(it) ? 'letters' : 'choose'].filter(Boolean);
}

function reviewExercises(reviews, pool, ab) {
  let k = Math.floor(Math.random() * 4);
  return reviews.map((it) => {
    const types = reviewTypes(it, ab);
    return { ...exercise(types[k++ % types.length], it, pool), review: true };
  });
}

function buildQueue(cur, reviews, pool) {
  const ab = abilities();
  const main = newPhraseTypes(cur, ab).map((t) => exercise(t, cur, pool));
  const old = reviewExercises(reviews, pool, ab);
  // Старое вставляем между заданиями на новую фразу, чтобы оно не шло подряд.
  [3, 6].forEach((pos, i) => old[i] && main.splice(Math.min(pos + i, main.length), 0, old[i]));
  return [{ type: 'intro', it: cur }, ...main];
}

export function stepView(src) {
  const s = source(src);
  if (!s || src === 'review' || src === 'mix') return go('#/');
  const items = s.items;
  if (!items.length) {
    view.innerHTML = `<div class="empty"><p>Сначала добавь хотя бы одно слово.</p><a class="btn primary" href="${s.back}">Назад</a></div>`;
    return;
  }
  store.setSettings({ stepSrc: src });
  const cur = items.find((it) => !mastery.isMastered(it.id));
  if (!cur) return allDone(src, s, items);
  const reviews = mastery.pickReviews(items, 2, allItems(), cur.id);
  start(src, s, items, cur, reviews, buildQueue(cur, reviews, items));
}

function allDone(src, s, items) {
  const due = mastery.pickReviews(items, 8, allItems()).filter((it) => mastery.isDue(it.id));
  view.innerHTML = `
    <div class="result">
      <p class="result-big" lang="es">¡Todo listo!</p>
      <p class="result-text">Все ${items.length} ${plural(items.length, 'фраза', 'фразы', 'фраз')} темы «${esc(s.title)}» выучены на 100%.
        ${due.length ? `Пора повторить: ${due.length}.` : 'Выученное вернётся на повторение через несколько дней.'}</p>
      <div class="actions col">
        <button type="button" class="btn primary" data-act="review">Повторить выученное</button>
        <a class="btn" href="${s.back}">Назад</a>
      </div>
    </div>`;
  view.onclick = (e) => {
    if (!e.target.closest('[data-act=review]')) return;
    const reviews = mastery.pickReviews(items, 8, allItems());
    start(src, s, items, null, reviews, reviewExercises(reviews, items, abilities()));
  };
}

function start(src, s, items, cur, reviews, queue) {
  runLesson({
    pool: items,
    queue,
    back: s.back,
    strict: true,
    markEach: false,
    again: () => stepView(src),
    onFinish: (r) => finish(src, s, items, cur, reviews, { ...r, spoke: queue.some((x) => x.type === 'speak' && x.it === cur) }),
  });
}

function finish(src, s, items, cur, reviews, r) {
  const wrong = (id) => r.mistakes.filter((m) => m.id === id);
  const curOk = cur && !wrong(cur.id).length;
  if (curOk) {
    mastery.master(cur.id);
    while (!store.isLearned(cur.id)) store.mark(cur.id, true);
  }
  const oldRows = reviews.map((it) => {
    const ok = !wrong(it.id).length;
    mastery.review(it.id, ok);
    store.mark(it.id, ok);
    return `<li class="rv ${ok ? 'ok' : 'bad'}"><span lang="es">${esc(it.es)}</span><span>${ok ? 'без ошибок' : 'с ошибкой, повторим ещё'}</span></li>`;
  });
  const xp = cur ? (curOk ? 15 : 5) : 10;
  const res = stats.addXP(xp);
  sfx.finish();
  const done = mastery.count(items);
  const skills = cur ? [...new Set(wrong(cur.id).map((m) => SKILL[m.type]))] : [];
  const left = items.find((it) => !mastery.isMastered(it.id));

  let head;
  if (!cur) head = `<p class="result-big" lang="es">¡Repaso hecho!</p><p class="result-text">Повторение пройдено</p>`;
  else if (curOk)
    head = `<p class="result-big" lang="es">¡Perfecto!</p>
      <p class="result-text">Фраза выучена на 100%: перевод, на слух, письмо${r.spoke && !r.skippedSpeak ? ' и произношение' : ''}</p>`;
  else
    head = `<p class="result-big" lang="es">¡Casi!</p>
      <p class="result-text">Ошибки были: ${esc(skills.join(', '))}. Фраза засчитается, когда пройдёшь её без единой ошибки. Давай ещё круг, так она точно запомнится.</p>`;

  const phrase = cur
    ? `<div class="fb-answer step-phrase"><div><p class="fb-es" lang="es">${phraseHTML(cur.es)}</p><p class="tr">${trHTML(cur)}</p><p class="fb-ru">${esc(cur.ru)}</p></div>${soundBtn(cur.es)}</div>`
    : '';

  let primary;
  if (cur && !curOk) primary = `<button type="button" class="btn primary" data-act="again">Ещё раз эту фразу</button>`;
  else if (left) primary = `<button type="button" class="btn primary" data-act="again">Следующая фраза</button>`;
  else primary = `<button type="button" class="btn primary" data-act="again">Готово</button>`;

  view.innerHTML = `
    <div class="result lesson-done">
      ${curOk ? '<div class="confetti" aria-hidden="true">' + Array.from({ length: 28 }, (_, i) => `<i style="--i:${i}"></i>`).join('') + '</div>' : ''}
      ${head}
      ${phrase}
      ${oldRows.length ? `<div class="rv-box"><p class="rv-title">Старые фразы</p><ul class="rv-list">${oldRows.join('')}</ul></div>` : ''}
      <div class="done-stats">
        <div class="ds xp">${ICON_STAR}<strong>+${xp}</strong><span>очков</span></div>
        <div class="ds acc"><strong>${done}/${items.length}</strong><span>на 100%</span></div>
        <div class="ds fire">${ICON_FLAME}<strong>${res.streak}</strong><span>${res.streak === 1 ? 'день подряд' : 'дней подряд'}</span></div>
      </div>
      <div class="goal-line"><span>Тема «${esc(s.title)}»: выучено ${done} из ${items.length}</span><div class="bar"><i style="width:${(done / items.length) * 100}%"></i></div></div>
      <div class="actions col">
        ${primary}
        <a class="btn" href="${s.back}">К теме</a>
      </div>
    </div>`;
}
