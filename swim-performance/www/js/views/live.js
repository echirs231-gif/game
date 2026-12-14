// Live Training — интерактивный режим проведения тренировки. Работает офлайн:
// всё состояние сессии хранится локально и переживает перезапуск приложения.
import { getState, update, flush } from '../store.js';
import { esc, isoDate, fmtDate, fmtSec, fmtNum, uid, DAY_NAMES, weekday } from '../util.js';
import { icon, toast, openModal, confirmDialog, beep, vibrate, keepAwake, unlockAudio } from '../ui.js';
import { ring } from '../charts.js';
import { PARTS, INTENSITY, GYM_EXERCISES } from '../data/workouts.js';
import { currentWeek, weekFactor, dayTemplates, scaledItems, gymVisibleItems, templateSummary, isDone } from '../plan.js';
import { header, FEEL, FATIGUE, segmented, formData, todayRecovery, restText, APPROVAL } from './shared.js';
import { techById } from '../data/technique.js';

let ticker = null;

function buildSteps(tpls, factor) {
  const steps = [];
  tpls.forEach((t) => {
    let items = scaledItems(t, factor);
    if (t.kind === 'gym') items = gymVisibleItems(items);
    items.forEach((it, idx) => {
      const total = t.kind === 'swim' ? it.reps : it.sets;
      for (let k = 0; k < total; k++) {
        steps.push({
          key: `${t.id}:${it.id || idx}`, tplId: t.id, kind: t.kind, name: t.kind === 'gym' ? GYM_EXERCISES[it.ex]?.name || it.ex : it.name,
          ex: it.ex || null, tech: it.tech || null, part: it.part || null, set: k + 1, of: total,
          dist: Number(it.dist) || 0, reps: it.reps, rest: Number(it.restMax || it.rest) || 0, restLabel: restText(it),
          intensity: it.intensity || null, status: 'pending', actualDist: Number(it.dist) || 0, actualReps: '', weight: '', time: null,
        });
      }
    });
  });
  return steps;
}

function startSession(tplIds, { extra = false } = {}) {
  const st = getState();
  const tpls = tplIds.map((id) => st.templates[id]).filter(Boolean);
  const w = currentWeek();
  const factor = weekFactor(w);
  const steps = buildSteps(tpls, factor);
  if (!steps.length) { toast('В тренировке нет упражнений'); return; }
  unlockAudio();
  update((s) => {
    s.live = {
      id: uid(), date: isoDate(), week: w, title: tpls.map((t) => t.title).join(' + '), templateIds: tplIds, kinds: tpls.map((t) => t.kind),
      extra, factor, startedAt: Date.now(), pausedAt: null, pausedTotal: 0, steps, cursor: 0, phase: 'work',
      restEndAt: null, restRemain: null, comments: {}, sw: { startAt: null, acc: 0 },
      plannedDistance: tpls.reduce((a, t) => a + templateSummary(t, factor).volume, 0),
    };
  });
  keepAwake(true);
  location.hash = '#/live';
}

const now = () => Date.now();
function elapsedMs(L) {
  const pausedNow = L.pausedAt ? now() - L.pausedAt : 0;
  return now() - L.startedAt - L.pausedTotal - pausedNow;
}
function swMs(L) { return L.sw.acc + (L.sw.startAt ? now() - L.sw.startAt : 0); }
const doneDistance = (L) => L.steps.filter((s) => s.status === 'done' && s.kind === 'swim').reduce((a, s) => a + Number(s.actualDist || 0), 0);

function nextIndex(L, from) {
  for (let i = from + 1; i < L.steps.length; i++) if (L.steps[i].status === 'pending') return i;
  return -1;
}

function advance(s, rest) {
  const L = s.live;
  const nx = nextIndex(L, L.cursor);
  L.sw = { startAt: null, acc: 0 };
  if (nx === -1) { L.phase = 'finish'; L.restEndAt = null; return; }
  L.cursor = nx;
  if (rest > 0) { L.phase = 'rest'; L.restEndAt = now() + rest * 1000; L.restRemain = null; } else { L.phase = 'work'; L.restEndAt = null; }
}

// ---------- Экран выбора / запуска ----------
function startScreen(query) {
  const st = getState();
  const today = new Date();
  const tpls = dayTemplates(today);
  const rec = todayRecovery();
  const w = currentWeek();
  const factor = weekFactor(w);
  const risky = rec && (rec.pain || rec.fatigue === 'high' || rec.status === 'coach');
  const all = Object.values(st.templates);
  return `${header('Live Training', 'Интерактивный режим тренировки')}
  ${risky ? `<div class="banner bad" role="alert">${icon('alert')}<div><b>Сегодня отмечено: ${esc([rec.pain && 'боль', rec.fatigue === 'high' && 'высокая усталость', rec.status === 'coach' && 'необходимость консультации'].filter(Boolean).join(', '))}.</b><p>Сообщи тренеру или врачу и не выполняй нагрузку, которая вызывает боль. Начинать тренировку стоит только после согласования.</p></div></div>` : ''}
  ${!rec ? `<div class="banner info">${icon('heart')}<div><p>Сегодня нет отметки о самочувствии. <a class="link" href="#/recovery">Отметить перед тренировкой</a></p></div></div>` : ''}
  ${tpls.length ? `<section class="card start-card">
      <h2>Сегодня: ${esc(DAY_NAMES[weekday(today)])}</h2>
      <h3>${esc(tpls.map((t) => t.title).join(' + '))}</h3>
      <p class="muted">${esc(tpls.map((t) => t.subtitle).join(' → '))}${factor < 1 ? ` · облегчённая неделя ${Math.round(factor * 100)}%` : ''}</p>
      <div class="facts">${tpls.map((t) => { const sm = templateSummary(t, factor); return `<div><small>${t.kind === 'gym' ? 'Зал' : 'Бассейн'}</small><b>${t.kind === 'swim' ? `${fmtNum(sm.volume)} м` : `${sm.count} упр. · ${sm.sets} подх.`}</b></div>`; }).join('')}</div>
      ${tpls.every((t) => isDone(isoDate(), t.id)) ? `<p class="done-note">${icon('check')} Сегодняшняя тренировка уже выполнена.</p>` : ''}
      <button class="btn primary big" data-act="start" data-ids="${tpls.map((t) => t.id).join(',')}" data-risky="${risky ? 1 : 0}">${icon('play')} Start Training</button>
    </section>` : `<section class="card"><h2>Rest Day</h2><p class="muted">Сегодня по плану восстановление. Если тренер перенёс занятие, выбери тренировку ниже.</p></section>`}
  <section class="card">
    <h3>Другая тренировка</h3>
    <p class="muted small">Например, если занятие перенесено на другой день.</p>
    <div class="pick-list">${all.map((t) => `<button class="pick" data-act="start" data-ids="${t.id}" data-extra="1" data-risky="${risky ? 1 : 0}">${t.kind === 'gym' ? icon('dumbbell') : icon('wave')}<span><b>${esc(t.title)}</b><small>${esc(t.subtitle)}</small></span>${icon('chevron')}</button>`).join('')}</div>
  </section>`;
}

// ---------- Активная тренировка ----------
function liveScreen() {
  const L = getState().live;
  if (L.phase === 'finish') return finishScreen(L);
  const step = L.steps[L.cursor];
  const total = L.steps.length;
  const doneCount = L.steps.filter((s) => s.status !== 'pending').length;
  const nx = nextIndex(L, L.cursor);
  const next = nx >= 0 ? L.steps[nx] : null;
  const st = getState();
  const ap = step.kind === 'gym' ? st.approvals[step.ex] : null;
  const tech = step.tech ? techById(step.tech) : null;
  const paused = !!L.pausedAt;
  const resting = L.phase === 'rest';
  return `<div class="live ${paused ? 'paused' : ''}">
    <header class="live-top">
      <div><small>${esc(L.title)}</small><b id="lv-elapsed">${fmtSec(elapsedMs(L) / 1000)}</b></div>
      <div class="live-dist"><small>Дистанция</small><b>${fmtNum(doneDistance(L))} / ${fmtNum(L.plannedDistance)} м</b></div>
      <button class="btn ghost sm" data-act="finishEarly">${icon('stop')} Завершить</button>
    </header>
    <div class="live-progress" aria-label="Общий прогресс"><i style="width:${(doneCount / total) * 100}%"></i></div>
    <p class="live-progress-label">${doneCount} из ${total} ${step.kind === 'gym' ? 'шагов' : 'отрезков'} · ${Math.round((doneCount / total) * 100)}%</p>

    ${resting ? `<section class="rest-panel">
        <h2>Отдых</h2>
        <div id="lv-rest-ring">${restRing(L)}</div>
        <div class="row center gap wrap"><button class="btn ghost" data-act="restAdj" data-d="-15">−15 с</button><button class="btn ghost" data-act="restAdj" data-d="15">+15 с</button><button class="btn ghost" data-act="pause">${paused ? icon('play') + ' Продолжить' : icon('pause') + ' Пауза'}</button></div>
        <button class="btn primary" data-act="skipRest">Начать следующее</button>
        <p class="muted">Далее: <b>${esc(step.name)}</b> · ${stepLine(step)}</p>
      </section>` : `<section class="live-card ${step.kind}">
        <div class="live-card-head">
          <span class="muted">${step.kind === 'gym' ? 'Зал' : PARTS[step.part] || 'Бассейн'}</span>
          ${step.intensity ? `<span class="tag ${step.intensity}">${INTENSITY[step.intensity]?.label}</span>` : ''}
          ${ap ? `<span class="chip ${APPROVAL[ap.status]?.cls}">${APPROVAL[ap.status]?.label}</span>` : ''}
        </div>
        <h2 class="live-ex">${esc(step.name)}</h2>
        <div class="live-big">
          <div><small>${step.kind === 'gym' ? 'Подход' : 'Повторение'}</small><b>${step.set}<i> из ${step.of}</i></b></div>
          ${step.kind === 'swim'
            ? `<div><small>Дистанция</small><b>${step.actualDist}<i> м</i></b><div class="adj"><button class="icon-btn" data-act="distAdj" data-d="-25" aria-label="Минус 25 м">${icon('minus')}</button><button class="icon-btn" data-act="distAdj" data-d="25" aria-label="Плюс 25 м">${icon('plus')}</button></div></div>`
            : `<div><small>Повторения</small><b class="reps">${esc(step.reps)}</b></div>`}
          <div><small>Отдых</small><b class="rest-b">${esc(step.restLabel)}</b></div>
          <div><small>Осталось ${step.kind === 'gym' ? 'подходов' : 'повторений'}</small><b>${step.of - step.set}</b></div>
        </div>
        ${step.kind === 'gym' ? `<div class="gym-inputs">
            <label class="field"><span>Выполнено повторений</span><input type="number" inputmode="numeric" min="0" max="50" value="${esc(step.actualReps)}" placeholder="${esc(String(step.reps).replace(/[^\d–-]/g, '') || '—')}" data-change="stepField" data-field="actualReps" data-live="true"></label>
            ${ap?.allowWeight ? `<label class="field"><span>Вес, кг</span><input type="number" inputmode="decimal" step="0.5" min="0" value="${esc(step.weight)}" data-change="stepField" data-field="weight" data-live="true"></label>` : '<p class="muted small">Запись веса не включена тренером для этого упражнения.</p>'}
          </div>
          ${GYM_EXERCISES[step.ex]?.limits ? `<p class="limit">${icon('shield')} ${esc(GYM_EXERCISES[step.ex].limits)}</p>` : ''}` : ''}
        <div class="live-actions">
          <button class="btn primary big" data-act="done" ${paused ? 'disabled' : ''}>${icon('check')} Выполнено</button>
          <button class="btn ghost" data-act="skip" ${paused ? 'disabled' : ''}>${icon('skip')} Пропустить</button>
          <button class="btn ghost" data-act="pause">${paused ? icon('play') + ' Продолжить' : icon('pause') + ' Пауза'}</button>
        </div>
        <div class="live-tools">
          ${step.kind === 'swim' ? `<div class="stopwatch"><span>${icon('stopwatch')}</span><b id="lv-sw">${fmtSw(swMs(L))}</b>
            <button class="btn ghost sm" data-act="swToggle">${L.sw.startAt ? 'Стоп' : 'Старт'}</button>
            <button class="btn ghost sm" data-act="swReset">Сброс</button>
            ${step.time ? `<span class="muted small">записано: ${step.time.toFixed(2)} с</span>` : ''}</div>` : ''}
          <button class="btn ghost sm" data-act="comment">${icon('edit')} Комментарий${L.comments[step.key] ? ' ✓' : ''}</button>
          ${tech ? `<a class="btn ghost sm" href="#/lab/item/${tech.id}">${icon('lab')} Техника</a>` : ''}
          ${step.ex ? `<a class="btn ghost sm" href="#/lab/gym/${step.ex}">${icon('lab')} Техника</a>` : ''}
        </div>
      </section>`}
    ${paused ? '<p class="paused-label">Пауза. Таймеры остановлены.</p>' : ''}
    <section class="next-up">${next ? `<small>Следующее</small><b>${esc(next.name)}</b><span class="muted">${stepLine(next)}</span>` : '<small>Это последнее упражнение</small>'}</section>
    <details class="all-steps"><summary>Весь план тренировки</summary><ol>${L.steps.map((s, i) => `<li class="${s.status} ${i === L.cursor ? 'cur' : ''}"><span>${esc(s.name)} · ${s.set}/${s.of}</span><span>${s.kind === 'swim' ? `${s.actualDist} м` : esc(s.reps)}</span></li>`).join('')}</ol></details>
  </div>`;
}

const stepLine = (s) => (s.kind === 'swim' ? `${s.set}/${s.of} · ${s.actualDist} м · отдых ${s.restLabel}` : `подход ${s.set}/${s.of} · ${s.reps} повт.`);
const fmtSw = (ms) => { const t = ms / 1000; const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`; };

function restRemainMs(L) {
  if (L.pausedAt && L.restRemain != null) return L.restRemain;
  return Math.max(0, (L.restEndAt || 0) - now());
}
function restRing(L) {
  const step = L.steps[L.cursor];
  const prev = L.steps.slice(0, L.cursor).reverse().find((s) => s.status !== 'pending');
  const totalRest = (prev?.rest || step.rest || 60) * 1000;
  const rem = restRemainMs(L);
  return ring(rem / totalRest, { size: 200, stroke: 10, label: fmtSec(Math.ceil(rem / 1000)), sub: 'до старта' });
}

function finishScreen(L) {
  const done = L.steps.filter((s) => s.status === 'done');
  const skipped = L.steps.filter((s) => s.status === 'skipped').length;
  const exDone = new Set(done.map((s) => s.key)).size;
  const sets = done.filter((s) => s.kind === 'gym').length;
  const reps = done.filter((s) => s.kind === 'swim').length;
  const dur = elapsedMs(L) / 1000;
  return `<div class="live finish">
    <h1>Тренировка завершена</h1>
    <p class="muted">${esc(L.title)} · ${esc(fmtDate(L.date))}</p>
    <section class="stats">
      <div class="stat"><small>Продолжительность</small><b>${fmtSec(dur)}</b></div>
      <div class="stat"><small>Дистанция</small><b>${fmtNum(doneDistance(L))} м</b></div>
      <div class="stat"><small>Выполнено упражнений</small><b>${exDone}</b></div>
      <div class="stat"><small>Подходов (зал)</small><b>${sets}</b></div>
      <div class="stat"><small>Отрезков (бассейн)</small><b>${reps}</b></div>
      <div class="stat"><small>Пропущено</small><b>${skipped}</b></div>
    </section>
    <form id="finish-form" class="card form">
      <label class="field"><span>Общая оценка тренировки</span>${segmented('rating', [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], 3)}</label>
      <label class="field"><span>Самочувствие</span>${segmented('feeling', Object.entries(FEEL), 'normal')}</label>
      <label class="field"><span>Уровень усталости</span>${segmented('fatigue', Object.entries(FATIGUE), 'medium')}</label>
      <label class="check"><input type="checkbox" name="pain"> Была боль во время тренировки</label>
      <label class="field"><span>Комментарий</span><textarea name="notes" rows="3" placeholder="Что получилось, что было тяжело"></textarea></label>
      <div class="row gap wrap"><button type="button" class="btn primary big" data-act="save">${icon('check')} Сохранить тренировку</button>
      <button type="button" class="btn ghost" data-act="backToTraining">Вернуться к тренировке</button>
      <button type="button" class="btn ghost danger" data-act="discard">Не сохранять</button></div>
    </form>
  </div>`;
}

export function render(params, query) {
  clearInterval(ticker);
  const L = getState().live;
  if (L) return liveScreen();
  if (query.saved) return savedScreen(query.saved);
  return startScreen(query);
}

function savedScreen(id) {
  const s = getState().sessions.find((x) => x.id === id);
  if (!s) return startScreen({});
  return `${header('Тренировка сохранена', `${s.title} · ${fmtDate(s.date)}`)}
  <section class="card"><p>Данные переданы в аналитику${s.feeling ? ', отметка самочувствия — в Recovery' : ''}.</p>
  ${s.pain ? `<div class="banner bad">${icon('alert')}<div><b>Ты отметил боль.</b><p>Сообщи тренеру или врачу и не продолжай нагрузку, которая её вызывает.</p></div></div>` : ''}
  ${s.fatigue === 'high' ? `<div class="banner warn">${icon('alert')}<div><p>Высокая усталость. Обсуди нагрузку следующих тренировок с тренером.</p></div></div>` : ''}
  <div class="row gap wrap"><a class="btn primary" href="#/dashboard">На главную</a><a class="btn ghost" href="#/analytics">Аналитика</a><a class="btn ghost" href="#/nutrition?tab=today">Питание после тренировки</a></div></section>`;
}

export function mount(root) {
  const L = getState().live;
  if (!L || L.phase === 'finish') return;
  keepAwake(true);
  ticker = setInterval(() => {
    const cur = getState().live;
    if (!cur) { clearInterval(ticker); return; }
    const el = document.getElementById('lv-elapsed');
    if (el) el.textContent = fmtSec(elapsedMs(cur) / 1000);
    const sw = document.getElementById('lv-sw');
    if (sw) sw.textContent = fmtSw(swMs(cur));
    if (cur.phase === 'rest' && !cur.pausedAt) {
      const rem = restRemainMs(cur);
      const rr = document.getElementById('lv-rest-ring');
      if (rr) rr.innerHTML = restRing(cur);
      if (rem <= 3000 && rem > 0 && !cur._warned) { cur._warned = true; beep([660, 0.08]); }
      if (rem <= 0) {
        beep([[880, 0.18], [880, 0.18], [1175, 0.3]]);
        vibrate([250, 120, 250]);
        update((s) => { s.live.phase = 'work'; s.live.restEndAt = null; delete s.live._warned; });
      }
    }
  }, 200);
}

function stepUpdate(fn) { update((s) => fn(s.live.steps[s.live.cursor], s)); }

export const actions = {
  start: async (el) => {
    if (getState().live) { location.hash = '#/live'; return; }
    if (el.dataset.risky === '1') {
      const ok = await confirmDialog('Начать тренировку?', 'Сегодня отмечены боль, высокая усталость или необходимость консультации. Начинай только после согласования с тренером или врачом и прекращай упражнения, вызывающие боль.', 'Согласовано, начать');
      if (!ok) return;
    }
    startSession(el.dataset.ids.split(','), { extra: el.dataset.extra === '1' });
  },
  done: () => {
    const L = getState().live;
    const step = L.steps[L.cursor];
    update((s) => {
      const cur = s.live.steps[s.live.cursor];
      cur.status = 'done';
      if (s.live.sw.startAt || s.live.sw.acc) cur.time = cur.time ?? swMs(s.live) / 1000;
      advance(s, step.rest);
    });
    beep([1046, 0.12]);
    vibrate(60);
  },
  skip: () => update((s) => { s.live.steps[s.live.cursor].status = 'skipped'; advance(s, 0); }),
  pause: () => update((s) => {
    const L = s.live;
    if (L.pausedAt) {
      const d = now() - L.pausedAt;
      L.pausedTotal += d;
      if (L.phase === 'rest' && L.restRemain != null) L.restEndAt = now() + L.restRemain;
      if (L.sw.startAt) L.sw.startAt += d;
      L.pausedAt = null; L.restRemain = null;
    } else {
      L.pausedAt = now();
      if (L.phase === 'rest') L.restRemain = Math.max(0, L.restEndAt - now());
    }
  }),
  skipRest: () => update((s) => { s.live.phase = 'work'; s.live.restEndAt = null; }),
  restAdj: (el) => update((s) => {
    const d = Number(el.dataset.d) * 1000;
    if (s.live.pausedAt) s.live.restRemain = Math.max(0, (s.live.restRemain || 0) + d);
    else s.live.restEndAt = Math.max(now(), s.live.restEndAt + d);
  }),
  distAdj: (el) => stepUpdate((st) => { st.actualDist = Math.max(0, Number(st.actualDist) + Number(el.dataset.d)); }),
  stepField: (el) => stepUpdate((st) => { st[el.dataset.field] = el.value; }),
  swToggle: () => update((s) => {
    const sw = s.live.sw;
    if (sw.startAt) { sw.acc += now() - sw.startAt; sw.startAt = null; s.live.steps[s.live.cursor].time = sw.acc / 1000; } else { sw.startAt = now(); }
  }),
  swReset: () => update((s) => { s.live.sw = { startAt: null, acc: 0 }; s.live.steps[s.live.cursor].time = null; }),
  comment: () => {
    const L = getState().live;
    const step = L.steps[L.cursor];
    openModal(`<h3>Комментарий</h3><p class="muted">${esc(step.name)}</p><textarea id="cm-text" rows="4" placeholder="Например: тяжело на последних 10 м, плечо в порядке">${esc(L.comments[step.key] || '')}</textarea>
      <div class="row end gap"><button class="btn ghost" data-mact="__close">Отмена</button><button class="btn primary" data-mact="save">Сохранить</button></div>`, {
      save: (_, __, close) => { const v = document.getElementById('cm-text').value; update((s) => { s.live.comments[step.key] = v; }); close(); },
    });
  },
  finishEarly: async () => {
    const L = getState().live;
    const left = L.steps.filter((s) => s.status === 'pending').length;
    if (left && !(await confirmDialog('Завершить тренировку?', `Осталось ${left} шагов. Выполненная часть будет сохранена.`, 'Завершить'))) return;
    update((s) => { s.live.phase = 'finish'; s.live.endedEarly = left > 0; });
  },
  backToTraining: () => update((s) => {
    const L = s.live;
    const nx = L.steps.findIndex((x) => x.status === 'pending');
    if (nx === -1) { toast('Все упражнения уже отмечены'); return; }
    L.cursor = nx; L.phase = 'work'; L.endedEarly = false;
  }),
  discard: async () => {
    if (!(await confirmDialog('Не сохранять тренировку?', 'Данные этой тренировки будут удалены.', 'Удалить', true))) return;
    update((s) => { s.live = null; });
    keepAwake(false);
    location.hash = '#/dashboard';
  },
  save: () => {
    const f = formData(document.getElementById('finish-form'));
    const L = getState().live;
    const done = L.steps.filter((s) => s.status === 'done');
    const items = [];
    L.steps.forEach((s) => {
      let it = items.find((x) => x.key === s.key);
      if (!it) { it = { key: s.key, name: s.name, kind: s.kind, ex: s.ex, plannedDist: s.dist, plannedReps: s.reps, sets: [], comment: L.comments[s.key] || '' }; items.push(it); }
      it.sets.push({ status: s.status, distance: s.kind === 'swim' ? Number(s.actualDist) : null, reps: s.actualReps === '' ? null : Number(s.actualReps), weight: s.weight === '' ? null : Number(s.weight), time: s.time });
    });
    const id = L.id;
    const session = {
      id, date: L.date, week: L.week, templateIds: L.templateIds, kinds: L.kinds, title: L.title, extra: L.extra,
      status: L.endedEarly || L.steps.some((s) => s.status !== 'done') ? 'partial' : 'completed',
      startedAt: L.startedAt, endedAt: now(), durationSec: Math.round(elapsedMs(L) / 1000),
      distance: doneDistance(L), plannedDistance: L.plannedDistance,
      exercisesDone: new Set(done.map((s) => s.key)).size, setsDone: done.filter((s) => s.kind === 'gym').length, repsDone: done.filter((s) => s.kind === 'swim').length,
      items, rating: Number(f.rating), feeling: f.feeling, fatigue: f.fatigue, pain: !!f.pain, notes: f.notes || '', created: now(),
    };
    update((s) => {
      s.sessions.push(session);
      // Отметка в Recovery
      const r = s.recovery[session.date] || { date: session.date };
      r.post = [...(r.post || []), { sessionId: id, feeling: session.feeling, fatigue: session.fatigue, pain: session.pain }];
      if (session.pain) r.pain = true;
      if (!r.feeling) r.feeling = session.feeling;
      if (!r.fatigue || session.fatigue === 'high') r.fatigue = session.fatigue;
      s.recovery[session.date] = r;
      s.live = null;
    });
    flush();
    keepAwake(false);
    location.hash = `#/live?saved=${id}`;
  },
};

export { startSession };
