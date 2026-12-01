import { TOPICS, SPHERES } from './data.js';
import * as store from './store.js';
import * as speech from './speech.js';
import * as stats from './stats.js';
import * as sfx from './sfx.js';
import { ALL, allItems, dueItems, topicById, source, nextTopic, searchDictionary, nativeFor } from './content.js';
import { NATIVE } from './native-data.js';
import { DIALOGUES } from './dialogues.js';
import { GRAMMAR } from './grammar.js';
import { detailView } from './detail.js';
import { dialogsList, dialogView } from './dialog.js';
import { grammarList, grammarView } from './grammar-view.js';
import { lessonView } from './lesson.js';
import { speakView } from './speak.js';
import { stepView } from './step.js';
import * as mastery from './mastery.js';
import {
  view, esc, shuffle, plural, phraseHTML, trHTML, soundBtn, slowBtn, backLink, extraHTML, toast, say, go,
  phraseRow, accentKeysHTML, insertChar, clipBtn, ICON_MIC, ICON_FLAME, ICON_STAR,
} from './ui.js';

// ---------- Озвучка по нажатию на любую кнопку со звуком ----------
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-say]');
  if (!btn) return;
  e.preventDefault();
  say(btn.dataset.say, btn.classList.contains('snd') ? btn : null, btn.dataset.slow ? true : undefined);
});

// Записи носителей.
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-clip]');
  if (!btn) return;
  e.preventDefault();
  speech.playClip(btn.dataset.clip, {
    onstart: () => btn.classList.add('playing'),
    onend: () => btn.classList.remove('playing'),
  });
});

// ---------- Установка на главный экран (веб-версия) ----------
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

// ---------- Главная ----------
function statsHTML() {
  const st = stats.streak();
  const xp = stats.todayXP();
  const goal = stats.getGoal();
  const days = stats.week();
  return `<section class="stats" aria-label="Прогресс">
      <div class="stat fire${st ? ' on' : ''}">${ICON_FLAME}<strong>${st}</strong><span>${plural(st, 'день', 'дня', 'дней')} подряд</span></div>
      <div class="stat goal">
        <div class="goal-top">${ICON_STAR}<strong>${xp} / ${goal}</strong><span>очков сегодня</span></div>
        <div class="bar"><i style="width:${Math.min(100, (xp / goal) * 100)}%"></i></div>
      </div>
      <ol class="week">${days
        .map((d) => `<li class="${d.done ? 'done' : d.active ? 'active' : ''}${d.today ? ' today' : ''}" title="${d.xp} очков"><i></i>${d.label}</li>`)
        .join('')}</ol>
    </section>`;
}

function tileHTML(t, i) {
  const n = t.items.filter((x) => store.isLearned(x.id)).length;
  return `<li><a class="tile c${i % 5}" href="#/t/${t.id}">
      <span class="tile-es" lang="es">${esc(t.es)}</span>
      <span class="tile-ru">${esc(t.ru)}</span>
      <span class="meter" aria-hidden="true"><i style="width:${(n / t.items.length) * 100}%"></i></span>
      <span class="tile-n">${n} из ${t.items.length}</span>
    </a></li>`;
}

// Кнопка «Шаг за шагом» на главной: продолжает последнюю тему, а если там всё выучено — следующую.
function stepQuick(next) {
  const last = store.getSettings().stepSrc;
  const s = last && source(last);
  const src = s && s.items.some((it) => !mastery.isMastered(it.id)) ? last : next.id;
  const t = source(src);
  const due = mastery.dueCount(allItems());
  return `<a class="quick-btn step" href="#/step/${src}">
      <span><b>Шаг за шагом</b> ${esc(t.title)}: ${mastery.count(t.items)} из ${t.items.length} на 100%${due ? `, ${due} на повтор` : ''}</span>
    </a>`;
}

function home() {
  const sphere = store.getSettings().sphere;
  const day = Math.floor(Date.now() / 86400000);
  const pod = ALL[(day * 7919) % ALL.length];
  const due = dueItems().length;
  const next = nextTopic(sphere);
  const nextLearned = next.items.filter((i) => store.isLearned(i.id)).length;
  const shown = sphere ? SPHERES.filter((s) => s.id === sphere) : SPHERES;
  let n = 0;

  view.innerHTML = `
    ${statsHTML()}
    <a class="continue" href="#/lesson/${next.id}">
      <span class="continue-label">Следующий урок</span>
      <span class="continue-es" lang="es">${esc(next.es)}</span>
      <span class="continue-ru">${esc(next.ru)}, выучено ${nextLearned} из ${next.items.length}</span>
      <span class="continue-btn">Начать урок</span>
    </a>
    <div class="quick">
      ${stepQuick(next)}
      <a class="quick-btn speak" href="#/speak/mix">${ICON_MIC}<span>Произношение</span></a>
      <a class="quick-btn review${due ? '' : ' off'}" href="#/cards/review">${due ? `<strong>${due}</strong>` : ''}<span>${due ? `${plural(due, 'карточка', 'карточки', 'карточек')} на повтор` : 'Повторять нечего'}</span></a>
    </div>
    ${installHTML()}
    <header class="hero">
      <p class="hero-label">Фраза дня</p>
      <h1 class="hero-phrase" lang="es">${phraseHTML(pod.es)}</h1>
      <p class="tr">${trHTML(pod)}</p>
      <p class="hero-ru">${esc(pod.ru)}</p>
      <div class="hero-sound">${soundBtn(pod.es, 'big')}${slowBtn(pod.es)}</div>
    </header>
    <section class="topics">
      <div class="sec-head"><h2>Темы</h2><p>${TOPICS.length} ${plural(TOPICS.length, 'тема', 'темы', 'тем')}, ${ALL.length} слов и фраз</p></div>
      <div class="chips" role="tablist" aria-label="Сферы">
        <button type="button" class="chip" role="tab" aria-selected="${!sphere}" data-sphere="">Все</button>
        ${SPHERES.map((s) => `<button type="button" class="chip" role="tab" aria-selected="${sphere === s.id}" data-sphere="${s.id}">${esc(s.ru)}</button>`).join('')}
      </div>
      ${shown
        .map((s) => {
          const list = TOPICS.filter((t) => t.sphere === s.id);
          return `<div class="sphere">
            ${sphere ? '' : `<h3 class="sphere-title">${esc(s.ru)}</h3>`}
            <ul class="tiles">${list.map((t) => tileHTML(t, n++)).join('')}</ul>
          </div>`;
        })
        .join('')}
    </section>`;

  view.onclick = (e) => {
    if (e.target.closest('[data-act="install"]')) return install();
    const chip = e.target.closest('[data-sphere]');
    if (chip) {
      store.setSettings({ sphere: chip.dataset.sphere });
      const y = view.querySelector('.topics').offsetTop - 12;
      home();
      window.scrollTo(0, y);
    }
  };
}

// ---------- Тема ----------
function stepButton(src, items) {
  const done = mastery.count(items);
  return `<a class="step-start" href="#/step/${src}">
      <span class="step-title">Шаг за шагом</span>
      <span class="step-sub">Одна фраза до 100%: перевод, слух, письмо, речь</span>
      <span class="step-meter" aria-hidden="true"><i style="width:${items.length ? (done / items.length) * 100 : 0}%"></i></span>
      <span class="step-n">Выучено на 100%: ${done} из ${items.length}</span>
    </a>`;
}

function trainingButtons(src) {
  const s = source(src);
  return `${s && s.items.length ? stepButton(src, s.items) : ''}
    <a class="btn primary big-start" href="#/lesson/${src}">Начать урок</a>
    <div class="actions">
      <a class="btn" href="#/cards/${src}">Карточки</a>
      <a class="btn speak" href="#/speak/${src}">${ICON_MIC}Произношение</a>
    </div>`;
}

function topicView(id) {
  const t = topicById(id);
  if (!t) return go('#/');
  const sphere = SPHERES.find((s) => s.id === t.sphere);
  view.innerHTML = `
    ${backLink('#/', 'Темы')}
    <header class="page-head">
      <p class="sub">${esc(sphere ? sphere.ru : '')}</p>
      <h1 class="es-title" lang="es">${esc(t.es)}</h1>
      <p class="sub">${esc(t.ru)}, ${t.items.length} ${plural(t.items.length, 'слово', 'слова', 'слов')} и фраз</p>
    </header>
    ${trainingButtons(t.id)}
    <ul class="phrases">${t.items.map((it) => phraseRow(it, { addable: true })).join('')}</ul>`;
  view.onclick = (e) => {
    // Без return: false из onclick отменил бы переход по ссылке на фразу.
    addFromDictionary(e, () => topicView(id));
  };
}

function addFromDictionary(e, rerender) {
  const add = e.target.closest('[data-add]');
  if (!add) return false;
  const it = ALL.find((x) => x.id === add.dataset.add);
  if (!it) return false;
  const extra = {};
  ['spain', 'note', 'tr'].forEach((k) => it[k] && (extra[k] = it[k]));
  store.addMine(it.es, it.ru, extra);
  toast(`Добавлено в мои слова: ${it.es}`);
  const y = window.scrollY;
  rerender();
  window.scrollTo(0, y);
  return true;
}

// ---------- Карточки ----------
function esFace(it) {
  const nat = nativeFor(it.id);
  return `<p class="card-es" lang="es">${phraseHTML(it.es)}</p>
    <p class="tr">${trHTML(it)}</p>
    <div class="snd-row">${soundBtn(it.es, 'big')}${slowBtn(it.es)}${nat.n ? clipBtn(nat.n.f, 'Носитель') : ''}</div>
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
    return;
  }
  const items =
    src === 'review'
      ? shuffle(s.items)
      : [...shuffle(s.items.filter((i) => !store.isLearned(i.id))), ...shuffle(s.items.filter((i) => store.isLearned(i.id)))].slice(0, 20);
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
    if (first === 'es' ? !open : open) say(it.es, view.querySelector('.card .snd'), undefined, true);
  }

  function finish() {
    const xp = Math.min(10, known);
    if (xp) stats.addXP(xp);
    sfx.finish();
    view.innerHTML = `
      ${backLink(s.back, s.title)}
      <div class="result">
        <p class="result-big" lang="es">¡Listo!</p>
        <p class="result-text">Знаешь ${known} из ${items.length}${xp ? `, +${xp} очков` : ''}. Карточки, которые ты ещё учишь, вернутся при повторении.</p>
        <div class="actions col">
          <button type="button" class="btn primary" data-act="again">Пройти ещё раз</button>
          <a class="btn" href="#/lesson/${src}">Начать урок</a>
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

// ---------- Мои слова и словарь ----------
const isCyrillic = (s) => /[а-яё]/i.test(s);

function mineView(query = '') {
  const list = store.getMine();
  view.innerHTML = `
    <header class="page-head">
      <h1 class="es-title" lang="es">Mis palabras</h1>
      <p class="sub">Найди слово в словаре и добавь к себе</p>
    </header>
    <div class="search">
      <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>
      <input type="search" name="q" value="${esc(query)}" placeholder="Слово по-русски или по-испански" aria-label="Поиск по словарю" autocomplete="off" autocorrect="off" spellcheck="false">
    </div>
    <div class="results" aria-live="polite"></div>
    <div class="mine-list">
      ${
        list.length
          ? `<div class="sec-head"><h2>Мои слова: ${list.length}</h2></div>
             ${trainingButtons('mine')}
             <ul class="phrases">${list.map((it) => phraseRow(it, { removable: true })).join('')}</ul>`
          : '<p class="empty-note">Здесь пока пусто. Напиши слово по-русски, например «пляж», и нажми «В мои слова».</p>'
      }
    </div>`;

  const input = view.querySelector('input[name=q]');
  const results = view.querySelector('.results');

  function manualForm(q) {
    const ru = isCyrillic(q) ? q : '';
    const es = isCyrillic(q) ? '' : q;
    return `<form class="add" autocomplete="off">
        <p class="add-title">${q ? 'В словаре этого нет. Добавь сам:' : 'Добавить своё слово'}</p>
        <label>По-испански
          <input name="es" lang="es" required value="${esc(es)}" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Например: la playa">
        </label>
        ${accentKeysHTML()}
        <div class="preview" hidden><p class="tr"></p><button type="button" class="slow" data-say="">Послушать</button></div>
        <label>Перевод
          <input name="ru" required value="${esc(ru)}" placeholder="Например: пляж">
        </label>
        <button class="btn primary wide">Добавить</button>
      </form>`;
  }

  function update() {
    const q = input.value.trim();
    const found = q ? searchDictionary(q) : [];
    results.innerHTML = q
      ? found.length
        ? `<ul class="phrases">${found.map((it) => phraseRow(it, { addable: true, topicName: topicById(it.topic)?.ru })).join('')}</ul>
           <details class="manual"><summary>Нет нужного? Добавить своё слово</summary>${manualForm(q)}</details>`
        : manualForm(q)
      : '';
    const form = results.querySelector('form.add');
    if (form) {
      const es = form.elements.es;
      const preview = form.querySelector('.preview');
      const sync = () => {
        const v = es.value.trim();
        preview.hidden = !v;
        if (!v) return;
        preview.querySelector('.tr').innerHTML = trHTML({ es: v });
        preview.querySelector('[data-say]').dataset.say = v;
      };
      es.addEventListener('input', sync);
      sync();
    }
  }
  input.addEventListener('input', update);
  update();
  if (query) input.focus();

  view.onclick = (e) => {
    const ins = e.target.closest('[data-ins]');
    if (ins) return insertChar(view.querySelector('form.add input[name=es]'), ins.dataset.ins);
    if (addFromDictionary(e, () => mineView(input.value))) return;
    const del = e.target.closest('[data-del]');
    if (del) {
      const it = list.find((w) => w.id === del.dataset.del);
      if (it && confirm(`Удалить «${it.es}»?`)) {
        store.removeMine(it.id);
        mineView(input.value);
      }
    }
  };
  view.onsubmit = (e) => {
    e.preventDefault();
    const form = e.target;
    if (!form.matches('form.add')) return;
    const es = form.elements.es.value.trim();
    const ru = form.elements.ru.value.trim();
    if (!es || !ru) return;
    store.addMine(es, ru);
    toast(`Добавлено: ${es}`);
    mineView('');
  };
}

// ---------- Практика ----------
function practiceView() {
  const due = dueItems().length;
  view.innerHTML = `
    <header class="page-head">
      <h1 class="es-title" lang="es">Práctica</h1>
      <p class="sub">Разговор, грамматика и повторение</p>
    </header>
    <ul class="hub">
      <li><a class="hub-card c-step" href="#/step/${esc(store.getSettings().stepSrc || nextTopic(store.getSettings().sphere).id)}">
        <span class="hub-es" lang="es">Paso a paso</span>
        <span class="hub-ru">Одна фраза за раз, пока не будет 100%: перевод, на слух, письмо по буквам, произношение. Старые фразы повторяются</span>
      </a></li>
      <li><a class="hub-card c-dialog" href="#/dialogs">
        <span class="hub-es" lang="es">Diálogos</span>
        <span class="hub-ru">${DIALOGUES.length} сценок из поездки: кафе, такси, отель, рынок. Слушаешь и отвечаешь сам</span>
      </a></li>
      <li><a class="hub-card c-speak" href="#/speak/mix">
        <span class="hub-es" lang="es">Pronunciación</span>
        <span class="hub-ru">Говоришь фразы в микрофон, приложение проверяет каждое слово</span>
      </a></li>
      <li><a class="hub-card c-grammar" href="#/grammar">
        <span class="hub-es" lang="es">Gramática</span>
        <span class="hub-ru">${GRAMMAR.length} коротких тем: ser и estar, глаголы, «мне нравится»</span>
      </a></li>
      <li><a class="hub-card c-review${due ? '' : ' off'}" href="#/cards/review">
        <span class="hub-es" lang="es">Repaso</span>
        <span class="hub-ru">${due ? `${due} ${plural(due, 'карточка ждёт', 'карточки ждут', 'карточек ждут')} повторения` : 'Сейчас повторять нечего'}</span>
      </a></li>
    </ul>`;
}

// ---------- Авторы записей ----------
function creditsView() {
  const speakers = new Map();
  for (const v of Object.values(NATIVE)) {
    for (const r of [v.n, v.x]) {
      if (!r) continue;
      const key = `${r.s}|${r.u}|${r.l}`;
      speakers.set(key, (speakers.get(key) || 0) + 1);
    }
  }
  const rows = [...speakers.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => {
    const [src, user, lic] = k.split('|');
    const url = src === 'tatoeba' ? `https://tatoeba.org/user/profile/${encodeURIComponent(user)}` : `https://commons.wikimedia.org/wiki/User:${encodeURIComponent(user)}`;
    return `<li><a href="${url}" target="_blank" rel="noopener">${esc(user)}</a>, ${src === 'tatoeba' ? 'Tatoeba' : 'Lingua Libre'}: ${n} ${plural(n, 'запись', 'записи', 'записей')}, лицензия ${esc(lic)}</li>`;
  });
  view.innerHTML = `
    ${backLink('#/settings', 'Настройки')}
    <header class="page-head">
      <h1 class="es-title" lang="es">Créditos</h1>
      <p class="sub">Авторы записей и материалов</p>
    </header>
    <section class="panel">
      <h2>Голоса носителей языка</h2>
      <p>Записи взяты из открытых проектов и используются без изменений, бесплатно и некоммерчески, с указанием авторов.</p>
      <ul class="credits">${rows.join('') || '<li>Записей пока нет</li>'}</ul>
    </section>
    <section class="panel">
      <h2>Тексты примеров</h2>
      <p>Предложения и переводы — <a href="https://tatoeba.org" target="_blank" rel="noopener">Tatoeba</a>, лицензия CC BY 2.0 FR.</p>
    </section>
    <section class="panel">
      <h2>Видео</h2>
      <p>Кнопка «Видео: как это говорят люди» открывает сайт YouGlish в браузере. Видео принадлежат их авторам на YouTube.</p>
    </section>
    <section class="panel">
      <h2>Шрифты</h2>
      <p>Unbounded и Golos Text, лицензия SIL Open Font License 1.1.</p>
    </section>`;
}

// ---------- Напоминание (только в APK) ----------
function reminderHTML() {
  if (!speech.isNative || !window.NativeBridge?.getReminder) return '';
  let r = { on: false, h: 19, m: 0 };
  try {
    r = JSON.parse(window.NativeBridge.getReminder());
  } catch {
    /* значения по умолчанию */
  }
  const time = `${String(r.h).padStart(2, '0')}:${String(r.m).padStart(2, '0')}`;
  return `<section class="panel">
      <h2>Напоминание</h2>
      <p>Телефон каждый день напомнит позаниматься, чтобы не прерывать серию.</p>
      <label class="toggle"><input type="checkbox" name="remind" ${r.on ? 'checked' : ''}><span>Напоминать каждый день</span></label>
      <label class="field">Время<input type="time" name="remind-time" value="${time}"></label>
    </section>`;
}

function saveReminder() {
  const on = view.querySelector('input[name=remind]')?.checked;
  const [h, m] = (view.querySelector('input[name=remind-time]')?.value || '19:00').split(':').map(Number);
  if (on) {
    window.NativeBridge.setReminder(h, m);
    toast(`Напомню каждый день в ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  } else {
    window.NativeBridge.cancelReminder();
  }
}

// ---------- Настройки ----------
function settingsView() {
  const st = store.getSettings();
  const voices = speech.spanishVoices();
  const cur = speech.currentVoice();
  const goal = stats.getGoal();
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
    ${reminderHTML()}
    <section class="panel">
      <h2>Цель на день</h2>
      <p>Сколько очков набирать каждый день. Урок даёт 10–15 очков.</p>
      <fieldset class="seg four">
        <legend class="visually-hidden">Цель на день</legend>
        ${stats.GOALS.map((g) => `<label><input type="radio" name="goal" value="${g}" ${g === goal ? 'checked' : ''}><span>${g}</span></label>`).join('')}
      </fieldset>
      <label class="toggle"><input type="checkbox" name="sfx" ${st.sfx ? 'checked' : ''}><span>Звуки правильных и неправильных ответов</span></label>
    </section>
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
      <p>Сбросить отметки «Знаю» по всем карточкам. Твои слова, очки и серия дней останутся.</p>
      <button type="button" class="btn danger wide" data-act="reset">Сбросить прогресс</button>
    </section>
    <a class="btn wide" href="#/credits">Авторы записей и материалов</a>`;

  view.querySelector('#voice')?.addEventListener('change', (e) => {
    store.setSettings({ voiceURI: e.target.value });
    say('¡Hola! Así sueno yo.');
  });
  view.querySelectorAll('input[name=speed]').forEach((r) =>
    r.addEventListener('change', () => store.setSettings({ slow: r.value === 'slow' })),
  );
  view.querySelectorAll('input[name=goal]').forEach((r) =>
    r.addEventListener('change', () => stats.setGoal(Number(r.value))),
  );
  view.querySelector('input[name=remind]')?.addEventListener('change', saveReminder);
  view.querySelector('input[name=remind-time]')?.addEventListener('change', () => {
    if (view.querySelector('input[name=remind]').checked) saveReminder();
  });
  view.querySelector('input[name=sfx]').addEventListener('change', (e) => {
    store.setSettings({ sfx: e.target.checked });
    if (e.target.checked) sfx.correct();
  });
  view.onclick = (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'install') install();
    if (act === 'tts') speech.openVoiceSettings();
    if (act === 'reset' && confirm('Сбросить весь прогресс?')) {
      store.resetProgress();
      mastery.reset();
      toast('Прогресс сброшен');
    }
  };
}

// Голоса на Android подгружаются не сразу — обновим настройки, когда появятся.
speech.onVoices(() => {
  if (location.hash === '#/settings') settingsView();
});

// ---------- Навигация ----------
const routes = [
  [/^#?\/?$/, home],
  [/^#\/t\/([\w-]+)$/, topicView],
  [/^#\/lesson\/([\w-]+)$/, lessonView],
  [/^#\/quiz\/([\w-]+)$/, (src) => go(`#/lesson/${src}`)],
  [/^#\/cards\/([\w-]+)$/, cardsView],
  [/^#\/step\/([\w-]+)$/, stepView],
  [/^#\/speak\/([\w-]+)$/, speakView],
  [/^#\/mine$/, () => mineView('')],
  [/^#\/w\/([\w-]+)$/, detailView],
  [/^#\/practice$/, practiceView],
  [/^#\/dialogs$/, dialogsList],
  [/^#\/dialog\/([\w-]+)$/, dialogView],
  [/^#\/grammar$/, grammarList],
  [/^#\/g\/([\w-]+)$/, grammarView],
  [/^#\/credits$/, creditsView],
  [/^#\/settings$/, settingsView],
];

function activeTab(hash) {
  if (hash.startsWith('#/settings') || hash.startsWith('#/credits')) return 'settings';
  if (/^#\/(practice|dialog|grammar|g\/|speak\/mix|cards\/review)/.test(hash)) return 'practice';
  if (hash.startsWith('#/mine') || /\/(cards|lesson|speak|step)\/mine$/.test(hash)) return 'mine';
  return 'home';
}

function render() {
  const hash = location.hash || '#/';
  const route = routes.find(([re]) => re.test(hash));
  if (!route) return go('#/');
  document.body.classList.remove('in-lesson');
  view.onclick = null;
  view.onsubmit = null;
  view.onchange = null;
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
