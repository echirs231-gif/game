import { getState } from './store.js';
import { PHASES, DEFAULT_WEEK_FACTOR, TEST_WEEKS, WEEK_GOALS, GYM_EXERCISES } from './data/workouts.js';
import { parseISO, addDays, isoDate, weekday } from './util.js';

export const TOTAL_WEEKS = 20;

export function programStart() { return parseISO(getState().settings.programStart); }

// Номер недели программы для даты (может быть <1 или >20)
export function rawWeek(date = new Date()) {
  const start = programStart();
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.floor((d - start) / 86400000);
  return Math.floor(days / 7) + 1;
}

export function currentWeek(date = new Date()) {
  const w = rawWeek(date);
  return Math.min(TOTAL_WEEKS, Math.max(1, w));
}

export function programStatus(date = new Date()) {
  const w = rawWeek(date);
  if (w < 1) return 'before';
  if (w > TOTAL_WEEKS) return 'after';
  return 'active';
}

export const phaseOf = (week) => PHASES.find((p) => week >= p.weeks[0] && week <= p.weeks[1]) || PHASES[0];

export function weekFactor(week) {
  const o = getState().weeks[week];
  if (o && typeof o.factor === 'number') return o.factor;
  return DEFAULT_WEEK_FACTOR[week] ?? 1;
}

export const isLightWeek = (week) => weekFactor(week) < 1;
export const isTestWeek = (week) => TEST_WEEKS.includes(week);
export const weekGoal = (week) => getState().weeks[week]?.goal || WEEK_GOALS[week] || '';

export function weekDates(week) {
  const start = addDays(programStart(), (week - 1) * 7);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function dateOfWeekDay(week, wd) { return addDays(programStart(), (week - 1) * 7 + (wd - 1)); }

export function dayTemplates(date) {
  const st = getState();
  return (st.schedule[weekday(date)] || []).map((id) => st.templates[id]).filter(Boolean);
}

// Применение коэффициента облегчённой недели: уменьшаются повторы основной и скоростной частей
// (в зале — количество подходов). Увеличение нагрузки автоматически не производится.
export function scaledItems(tpl, factor = 1) {
  const f = Math.min(1, factor);
  if (tpl.kind === 'swim') {
    return tpl.items.map((it) => {
      const reps = (it.part === 'main' || it.part === 'speed') && f < 1 ? Math.max(1, Math.round(it.reps * f)) : it.reps;
      return { ...it, reps, baseReps: it.reps };
    });
  }
  return tpl.items.map((it) => ({ ...it, sets: f < 1 ? Math.max(1, Math.round(it.sets * f)) : it.sets, baseSets: it.sets }));
}

export const swimTotal = (items) => items.reduce((s, it) => s + (Number(it.reps) || 0) * (Number(it.dist) || 0), 0);

export function gymVisibleItems(items) {
  const st = getState();
  return items.filter((it) => {
    const ap = st.approvals[it.ex];
    if (ap?.status === 'excluded') return false;
    if (st.settings.hideUnapproved && ap?.status !== 'approved' && ap?.status !== 'modified') return false;
    return true;
  });
}

export function templateSummary(tpl, factor = 1) {
  const items = scaledItems(tpl, factor);
  if (tpl.kind === 'swim') return { items, volume: swimTotal(items), count: items.length };
  const vis = gymVisibleItems(items);
  return { items: vis, volume: 0, sets: vis.reduce((s, i) => s + i.sets, 0), count: vis.length };
}

export function sessionsOn(iso) { return getState().sessions.filter((s) => s.date === iso); }

export function isDone(iso, tplId) {
  return getState().sessions.some((s) => s.date === iso && s.templateIds?.includes(tplId) && s.status !== 'aborted');
}

export function weekSummary(week) {
  const factor = weekFactor(week);
  let planned = 0, done = 0, plannedVol = 0, doneVol = 0;
  weekDates(week).forEach((d) => {
    const iso = isoDate(d);
    dayTemplates(d).forEach((tpl) => {
      planned++;
      if (tpl.kind === 'swim') plannedVol += templateSummary(tpl, factor).volume;
      if (isDone(iso, tpl.id)) done++;
    });
    sessionsOn(iso).forEach((s) => { doneVol += s.distance || 0; });
  });
  return { planned, done, plannedVol, doneVol, factor };
}

export function exerciseName(exId) { return GYM_EXERCISES[exId]?.name || exId; }

// Следующая запланированная тренировка начиная с даты (не включая уже выполненные сегодня)
export function nextTraining(from = new Date()) {
  for (let i = 0; i < 14; i++) {
    const d = addDays(from, i);
    const tpls = dayTemplates(d).filter((t) => !isDone(isoDate(d), t.id));
    if (tpls.length && !(i === 0 && false)) return { date: d, tpls };
  }
  return null;
}

export function programProgress() {
  const st = getState();
  let planned = 0, done = 0;
  const now = new Date();
  for (let w = 1; w <= TOTAL_WEEKS; w++) {
    weekDates(w).forEach((d) => {
      if (d > now) return;
      dayTemplates(d).forEach((t) => { planned++; if (isDone(isoDate(d), t.id)) done++; });
    });
  }
  const totalPlanned = Array.from({ length: TOTAL_WEEKS }, (_, i) => i + 1)
    .reduce((s, w) => s + weekDates(w).reduce((a, d) => a + dayTemplates(d).length, 0), 0);
  const completed = st.sessions.filter((s) => s.status !== 'aborted').length;
  return { plannedToDate: planned, doneToDate: done, adherence: planned ? done / planned : null, totalPlanned, completed };
}
