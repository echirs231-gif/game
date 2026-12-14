import { getState, update } from '../store.js';
import { esc, isoDate, fmtDate, fmtNum, DAY_NAMES, weekday, uid, deepClone } from '../util.js';
import { icon, toast, openModal, confirmDialog } from '../ui.js';
import {
  PHASES, PARTS, INTENSITY, SWIM_TEMPLATES, GYM_TEMPLATES, GYM_EXERCISES, DEFAULT_WEEK_FACTOR, TEST_WEEKS,
} from '../data/workouts.js';
import {
  TOTAL_WEEKS, currentWeek, phaseOf, weekFactor, isLightWeek, isTestWeek, weekGoal, weekDates, dayTemplates,
  isDone, weekSummary, templateSummary, programStatus, sessionsOn, swimTotal,
} from '../plan.js';
import { header, swimTable, gymTable, select, FEEL, FATIGUE, formData, segmented } from './shared.js';

const coach = () => getState().settings.coachMode;

function overview() {
  const cw = currentWeek();
  const status = programStatus();
  return `${header('Training Planner', 'План подготовки на 20 недель')}
  <section class="phases">
    ${PHASES.map((p) => `<a class="phase ${status === 'active' && phaseOf(cw).id === p.id ? 'current' : ''}" href="#/planner/phase/${p.id}">
      <small>Недели ${p.weeks[0]}–${p.weeks[1]}</small><b>${esc(p.name)}</b><span>${esc(p.ru)}</span></a>`).join('')}
  </section>
  <div class="banner info">${icon('shield')}<div><p>Это исходный план. Нагрузка не увеличивается автоматически ради календаря: объём, интенсивность и порядок упражнений корректируют спортсмен и тренер. Облегчённые недели уменьшают количество повторов основной части.</p></div></div>
  <section class="weeks-grid">
    ${Array.from({ length: TOTAL_WEEKS }, (_, i) => i + 1).map((w) => {
      const s = weekSummary(w);
      const ph = phaseOf(w);
      return `<a class="week-card ${status === 'active' && w === cw ? 'current' : ''} ph${ph.id}" href="#/planner/week/${w}">
        <div class="wk-top"><b class="wk-num">${w}</b><span class="muted small">${esc(ph.name)}</span></div>
        <p class="wk-goal">${esc(weekGoal(w))}</p>
        <div class="wk-tags">${isLightWeek(w) ? `<span class="chip">Облегчённая ${Math.round(s.factor * 100)}%</span>` : ''}${isTestWeek(w) ? '<span class="chip accent">Тест</span>' : ''}</div>
        <div class="wk-foot"><span>${s.done}/${s.planned} занятий</span><span>${fmtNum(s.plannedVol)} м</span></div>
        <div class="bar"><i style="width:${s.planned ? (s.done / s.planned) * 100 : 0}%"></i></div></a>`;
    }).join('')}
  </section>
  <section class="card">
    <h3>Еженедельное расписание</h3>
    <ul class="schedule">${[1, 2, 3, 4, 5, 6, 7].map((d) => {
      const tpls = (getState().schedule[d] || []).map((id) => getState().templates[id]).filter(Boolean);
      return `<li><b>${DAY_NAMES[d]}</b><span>${tpls.length ? tpls.map((t) => `<a class="link" href="#/planner/workout/${t.id}">${esc(t.subtitle)}</a>`).join(' → ') : '<span class="muted">Восстановление</span>'}</span></li>`;
    }).join('')}</ul>
    <p class="muted small">Расписание меняется в профиле.</p>
  </section>`;
}

function weekView(w) {
  w = Math.min(TOTAL_WEEKS, Math.max(1, Number(w) || 1));
  const st = getState();
  const ph = phaseOf(w);
  const s = weekSummary(w);
  const factor = weekFactor(w);
  const wo = st.weeks[w] || {};
  const today = isoDate();
  const factors = [[1, '100% — обычная'], [0.9, '90%'], [0.85, '85%'], [0.75, '75% — облегчённая'], [0.6, '60%'], [0.5, '50%']];
  if (!factors.some(([v]) => v === factor)) factors.push([factor, `${Math.round(factor * 100)}%`]);
  return `${header(`Неделя ${w}`, `${ph.name} · ${ph.ru}`, `<div class="row gap">${w > 1 ? `<a class="btn ghost sm" href="#/planner/week/${w - 1}">${icon('back')}</a>` : ''}${w < TOTAL_WEEKS ? `<a class="btn ghost sm" href="#/planner/week/${w + 1}">${icon('chevron')}</a>` : ''}</div>`)}
  <a class="link small back" href="#/planner">${icon('back')} Все недели</a>
  <div class="grid-2">
    <section class="card">
      <h3>Цель недели</h3>
      <textarea data-change="weekGoal" data-week="${w}" rows="2">${esc(weekGoal(w))}</textarea>
      <div class="facts"><div><small>Этап</small><b><a class="link" href="#/planner/phase/${ph.id}">${esc(ph.ru)}</a></b></div><div><small>Занятия</small><b>${s.done} / ${s.planned}</b></div><div><small>Объём плавания (план)</small><b>${fmtNum(s.plannedVol)} м</b></div><div><small>Проплыто</small><b>${fmtNum(s.doneVol)} м</b></div></div>
      ${isTestWeek(w) ? `<p class="chip accent">Контрольная неделя: тест 50 м (и 25/100 м) при хорошем самочувствии</p>` : ''}
    </section>
    <section class="card">
      <h3>Нагрузка недели</h3>
      <label class="field"><span>Объём основной части</span>${select('factor', factors.sort((a, b) => b[0] - a[0]), factor, `data-change="weekFactor" data-week="${w}"`)}</label>
      <p class="muted small">${DEFAULT_WEEK_FACTOR[w] ? `По плану это облегчённая неделя (${Math.round(DEFAULT_WEEK_FACTOR[w] * 100)}%).` : 'Обычная неделя.'} Значение выше 100% не предусмотрено: повышение нагрузки — решение тренера через изменение шаблона тренировки.</p>
      <label class="field"><span>Комментарии (спортсмен / тренер)</span><textarea rows="3" data-change="weekNotes" data-week="${w}" placeholder="Например: тренер сократил быстрые отрезки до 4×25">${esc(wo.notes || '')}</textarea></label>
    </section>
  </div>
  <section class="days">
    ${weekDates(w).map((d) => {
      const iso = isoDate(d);
      const tpls = dayTemplates(d);
      const sess = sessionsOn(iso);
      return `<article class="card day ${iso === today ? 'today' : ''}">
        <div class="day-head"><div><b>${DAY_NAMES[weekday(d)]}</b><span class="muted"> · ${fmtDate(d)}</span></div>
        ${tpls.length ? (tpls.every((t) => isDone(iso, t.id)) ? `<span class="chip ok">${icon('check')} Выполнено</span>` : iso < today ? '<span class="chip bad">Не отмечено</span>' : '') : '<span class="chip">Восстановление</span>'}</div>
        ${tpls.map((t) => {
          const sm = templateSummary(t, factor);
          return `<div class="day-tpl"><a href="#/planner/workout/${t.id}?week=${w}" class="day-tpl-link">
            ${t.kind === 'gym' ? icon('dumbbell') : icon('wave')}<div><b>${esc(t.title)}</b><span class="muted small">${esc(t.subtitle)} · ${t.kind === 'swim' ? `${fmtNum(sm.volume)} м` : `${sm.count} упр., ${sm.sets} подх.`} · ≈${t.duration} мин</span></div>${icon('chevron')}</a></div>`;
        }).join('')}
        ${sess.length ? `<ul class="plain-list small">${sess.map((x) => `<li><span>${esc(x.title)}${x.status === 'partial' ? ' (частично)' : ''}${x.manual ? ' · вручную' : ''}</span><b>${x.distance ? `${fmtNum(x.distance)} м` : ''}</b></li>`).join('')}</ul>` : ''}
        ${tpls.length && !tpls.every((t) => isDone(iso, t.id)) ? `<div class="row gap wrap">
          ${iso === today ? `<a class="btn primary sm" href="#/live?start=today">${icon('play')} Start Training</a>` : ''}
          ${iso <= today ? `<button class="btn ghost sm" data-act="manualLog" data-date="${iso}">${icon('check')} Отметить выполненной</button>` : ''}</div>` : ''}
      </article>`;
    }).join('')}
  </section>`;
}

function phaseView(id) {
  const p = PHASES.find((x) => x.id === Number(id)) || PHASES[0];
  const weeks = Array.from({ length: p.weeks[1] - p.weeks[0] + 1 }, (_, i) => p.weeks[0] + i);
  return `${header(p.name, `${p.ru} · недели ${p.weeks[0]}–${p.weeks[1]}`)}
  <a class="link small back" href="#/planner">${icon('back')} Все этапы</a>
  <section class="card phase-page ph${p.id}">
    <p class="lead">${esc(p.summary)}</p>
    <h3>Задачи этапа</h3>
    <ol class="tasks">${p.tasks.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
    <div class="grid-2">
      <div class="note"><h4>Главный принцип</h4><p>${esc(p.focus)}</p></div>
      <div class="note warn"><h4>На что обратить внимание</h4><p>${esc(p.watch)}</p></div>
    </div>
  </section>
  <section class="weeks-grid">${weeks.map((w) => {
    const s = weekSummary(w);
    return `<a class="week-card ph${p.id}" href="#/planner/week/${w}"><div class="wk-top"><b class="wk-num">${w}</b>${isLightWeek(w) ? '<span class="chip">Облегчённая</span>' : ''}${TEST_WEEKS.includes(w) ? '<span class="chip accent">Тест</span>' : ''}</div><p class="wk-goal">${esc(weekGoal(w))}</p><div class="wk-foot"><span>${s.done}/${s.planned}</span><span>${fmtNum(s.plannedVol)} м</span></div></a>`;
  }).join('')}</section>`;
}

function workoutView(id, query) {
  const st = getState();
  const t = st.templates[id];
  if (!t) return `${header('Тренировка не найдена')}<a class="link" href="#/planner">Назад</a>`;
  const w = Number(query.week) || currentWeek();
  const factor = weekFactor(w);
  const edit = coach();
  const def = SWIM_TEMPLATES[id] || GYM_TEMPLATES[id];
  const changed = JSON.stringify(def) !== JSON.stringify(t);
  return `${header(t.title, t.subtitle, edit ? `<button class="btn ghost sm" data-act="resetTpl" data-id="${id}" ${changed ? '' : 'disabled'}>Сбросить к исходному</button>` : '')}
  <a class="link small back" href="#/planner/week/${w}">${icon('back')} Неделя ${w}</a>
  <div class="grid-2">
    <section class="card">
      <h3>Цель</h3>
      ${edit ? `<textarea rows="3" data-change="tplField" data-id="${id}" data-field="goal">${esc(t.goal)}</textarea>` : `<p>${esc(t.goal)}</p>`}
      <div class="facts">
        <div><small>Продолжительность</small><b>${edit ? `<input type="number" min="10" max="180" value="${t.duration}" data-change="tplField" data-id="${id}" data-field="duration" class="inline-num"> мин` : `≈ ${t.duration} мин`}</b></div>
        ${t.kind === 'swim' ? `<div><small>Общий объём</small><b>${fmtNum(swimTotal(t.items))} м</b></div>` : `<div><small>Упражнений</small><b>${t.items.length}</b></div>`}
        <div><small>Интенсивность</small><b>${esc(t.intensity)}</b></div>
      </div>
      ${factor < 1 ? `<p class="chip">Неделя ${w}: облегчённый вариант ${Math.round(factor * 100)}% — см. таблицу</p>` : ''}
    </section>
    <section class="card">
      <h3>Технические рекомендации</h3>
      ${edit ? `<textarea rows="5" data-change="tplTips" data-id="${id}">${esc(t.tips.join('\n'))}</textarea><small class="muted">Каждая рекомендация с новой строки</small>`
        : `<ul class="tips">${t.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`}
    </section>
  </div>
  <section class="card">
    <div class="row between"><h3>Упражнения${factor < 1 ? ` (неделя ${w})` : ''}</h3>${edit ? '<span class="chip accent">Режим тренера</span>' : ''}</div>
    ${edit ? editor(t) : t.kind === 'swim' ? swimTable(t, factor) : gymTable(t, factor)}
  </section>
  ${!edit ? '<p class="muted small">Изменять шаблоны может тренер: включите «Режим тренера» в профиле.</p>' : ''}
  ${t.kind === 'gym' ? '<div class="banner warn">' + icon('shield') + '<div><p>Все силовые упражнения — предварительные варианты и требуют согласования со спортивным врачом или физиотерапевтом. Тяжёлые приседания, становая тяга и упражнения с высокой осевой нагрузкой не назначаются. Сопротивление автоматически не увеличивается.</p></div></div>' : ''}`;
}

function editor(t) {
  if (t.kind === 'swim') {
    return `<div class="editor">${t.items.map((it, i) => `<div class="ed-row" data-idx="${i}">
      <input value="${esc(it.name)}" data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="name" aria-label="Название">
      ${select('part', Object.entries(PARTS), it.part, `data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="part" aria-label="Часть"`)}
      <label class="mini"><input type="number" min="1" max="40" value="${it.reps}" data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="reps" data-num="1"><span>повт.</span></label>
      <label class="mini"><input type="number" min="25" step="25" max="2000" value="${it.dist}" data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="dist" data-num="1"><span>м</span></label>
      <label class="mini"><input type="number" min="0" max="600" value="${it.rest}" data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="rest" data-num="1"><span>отдых, с</span></label>
      ${select('intensity', Object.entries(INTENSITY).map(([k, v]) => [k, v.label]), it.intensity, `data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="intensity" aria-label="Интенсивность"`)}
      <span class="vol">${it.reps * it.dist} м</span>
      <div class="ed-btns"><button class="icon-btn" data-act="moveItem" data-id="${t.id}" data-i="${i}" data-d="-1" aria-label="Выше">↑</button><button class="icon-btn" data-act="moveItem" data-id="${t.id}" data-i="${i}" data-d="1" aria-label="Ниже">↓</button><button class="icon-btn danger" data-act="removeItem" data-id="${t.id}" data-i="${i}" aria-label="Удалить">${icon('trash')}</button></div>
    </div>`).join('')}
    <div class="total-row"><span>Итого (сумма упражнений)</span><b>${fmtNum(swimTotal(t.items))} м</b></div>
    <button class="btn ghost sm" data-act="addItem" data-id="${t.id}">${icon('plus')} Добавить упражнение</button></div>`;
  }
  return `<div class="editor">${t.items.map((it, i) => `<div class="ed-row" data-idx="${i}">
      ${select('ex', Object.entries(GYM_EXERCISES).map(([k, v]) => [k, v.name]), it.ex, `data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="ex" aria-label="Упражнение"`)}
      <label class="mini"><input type="number" min="1" max="6" value="${it.sets}" data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="sets" data-num="1"><span>подх.</span></label>
      <label class="mini"><input value="${esc(it.reps)}" data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="reps"><span>повт.</span></label>
      <label class="mini"><input type="number" min="0" max="300" value="${it.rest}" data-change="itemField" data-id="${t.id}" data-i="${i}" data-field="rest" data-num="1"><span>отдых, с</span></label>
      <div class="ed-btns"><button class="icon-btn" data-act="moveItem" data-id="${t.id}" data-i="${i}" data-d="-1" aria-label="Выше">↑</button><button class="icon-btn" data-act="moveItem" data-id="${t.id}" data-i="${i}" data-d="1" aria-label="Ниже">↓</button><button class="icon-btn danger" data-act="removeItem" data-id="${t.id}" data-i="${i}" aria-label="Удалить">${icon('trash')}</button></div>
    </div>`).join('')}
    <button class="btn ghost sm" data-act="addItem" data-id="${t.id}">${icon('plus')} Добавить упражнение</button></div>`;
}

export function render(params, query) {
  if (params[0] === 'week') return weekView(params[1]);
  if (params[0] === 'phase') return phaseView(params[1]);
  if (params[0] === 'workout') return workoutView(params[1], query);
  return overview();
}

function manualLogModal(date) {
  const d = new Date(date);
  const tpls = dayTemplates(new Date(date + 'T12:00'));
  const w = currentWeek(new Date(date + 'T12:00'));
  const factor = weekFactor(w);
  const plannedDist = tpls.reduce((s, t) => s + templateSummary(t, factor).volume, 0);
  openModal(`<h3>Отметить тренировку</h3><p class="muted">${esc(fmtDate(date))}: ${esc(tpls.map((t) => t.title).join(' + '))}</p>
    <form id="manual-form" class="form">
      <label class="field"><span>Проплыто, м</span><input type="number" name="distance" min="0" step="25" value="${plannedDist}"></label>
      <label class="field"><span>Продолжительность, мин</span><input type="number" name="minutes" min="0" value="${tpls.reduce((s, t) => s + Number(t.duration || 0), 0)}"></label>
      <label class="field"><span>Самочувствие</span>${segmented('feeling', Object.entries(FEEL), 'normal')}</label>
      <label class="field"><span>Усталость</span>${segmented('fatigue', Object.entries(FATIGUE), 'medium')}</label>
      <label class="check"><input type="checkbox" name="pain"> Была боль во время тренировки</label>
      <label class="field"><span>Комментарий</span><textarea name="notes" rows="2"></textarea></label>
      <div class="row end gap"><button type="button" class="btn ghost" data-mact="__close">Отмена</button><button type="button" class="btn primary" data-mact="save">Сохранить</button></div>
    </form>`, {
    save: (_, __, close) => {
      const f = formData(document.getElementById('manual-form'));
      update((s) => {
        s.sessions.push({
          id: uid(), date, week: w, templateIds: tpls.map((t) => t.id), title: tpls.map((t) => t.title).join(' + '),
          kinds: tpls.map((t) => t.kind), manual: true, status: 'completed', durationSec: Number(f.minutes || 0) * 60,
          distance: Number(f.distance || 0), plannedDistance: plannedDist, exercisesDone: null, setsDone: null, items: [],
          feeling: f.feeling, fatigue: f.fatigue, pain: !!f.pain, notes: f.notes || '', rating: null, created: Date.now(),
        });
      });
      close();
      toast('Тренировка сохранена');
      if (f.pain) toast('Отмечена боль — сообщи тренеру или врачу');
    },
  });
  void d;
}

function setTpl(id, fn) { update((s) => { fn(s.templates[id]); }); }

export const actions = {
  weekGoal: (el) => update((s) => { s.weeks[el.dataset.week] = { ...(s.weeks[el.dataset.week] || {}), goal: el.value.trim() }; }),
  weekNotes: (el) => update((s) => { s.weeks[el.dataset.week] = { ...(s.weeks[el.dataset.week] || {}), notes: el.value }; }),
  weekFactor: (el) => {
    update((s) => { s.weeks[el.dataset.week] = { ...(s.weeks[el.dataset.week] || {}), factor: Math.min(1, Number(el.value)) }; });
    toast('Нагрузка недели обновлена');
  },
  manualLog: (el) => manualLogModal(el.dataset.date),
  tplField: (el) => setTpl(el.dataset.id, (t) => { t[el.dataset.field] = el.type === 'number' ? Number(el.value) : el.value; }),
  tplTips: (el) => setTpl(el.dataset.id, (t) => { t.tips = el.value.split('\n').map((x) => x.trim()).filter(Boolean); }),
  itemField: (el) => setTpl(el.dataset.id, (t) => {
    const it = t.items[Number(el.dataset.i)];
    it[el.dataset.field] = el.dataset.num ? Math.max(0, Number(el.value) || 0) : el.value;
    if (el.dataset.field === 'rest') delete it.restMax;
  }),
  moveItem: (el) => setTpl(el.dataset.id, (t) => {
    const i = Number(el.dataset.i), j = i + Number(el.dataset.d);
    if (j < 0 || j >= t.items.length) return;
    [t.items[i], t.items[j]] = [t.items[j], t.items[i]];
  }),
  removeItem: async (el) => {
    if (!(await confirmDialog('Удалить упражнение?', 'Упражнение будет удалено из шаблона тренировки.', 'Удалить', true))) return;
    setTpl(el.dataset.id, (t) => { t.items.splice(Number(el.dataset.i), 1); });
  },
  addItem: (el) => setTpl(el.dataset.id, (t) => {
    if (t.kind === 'swim') t.items.push({ id: uid(), part: 'main', name: 'Кроль', reps: 1, dist: 100, rest: 20, intensity: 'moderate' });
    else t.items.push({ id: uid(), ex: 'glute_bridge', sets: 2, reps: '12', rest: 60 });
  }),
  resetTpl: async (el) => {
    if (!(await confirmDialog('Сбросить шаблон?', 'Все изменения тренера в этой тренировке будут отменены.', 'Сбросить', true))) return;
    const id = el.dataset.id;
    update((s) => { s.templates[id] = deepClone(SWIM_TEMPLATES[id] || GYM_TEMPLATES[id]); });
    toast('Шаблон восстановлен');
  },
};
