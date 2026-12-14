// Единая система хранения данных. Все модули читают и пишут одно состояние.
import { SWIM_TEMPLATES, GYM_TEMPLATES, GYM_EXERCISES, DEFAULT_SCHEDULE, DEFAULT_WEEK_FACTOR } from './data/workouts.js';
import { isoDate, mondayOf, deepClone } from './util.js';

const KEY = 'swimperf.v1';
const listeners = new Set();

export function defaultState() {
  const approvals = {};
  Object.keys(GYM_EXERCISES).forEach((id) => {
    approvals[id] = { status: 'pending', by: '', date: '', note: '', allowWeight: false };
  });
  return {
    version: 1,
    profile: {
      name: '',
      age: 16,
      height: 173,
      weight: 52,
      mainStroke: 'Кроль',
      secondStroke: 'Плавание на спине',
      current50: 30.0,
      targetMin: 26,
      targetMax: 27,
      poolLength: 25,
      usualVolume: 2000,
      poolDuration: 60,
      gymDuration: '45–60',
      healthNotes: 'Ранее сообщалось о проблемах с коленями и сколиозе. Упражнения и нагрузки согласовываются со спортивным врачом или физиотерапевтом.',
      knees: true,
      scoliosis: true,
      coachName: '',
      coachContact: '',
      doctorName: '',
      doctorContact: '',
    },
    settings: {
      programStart: isoDate(mondayOf(new Date())),
      sound: true,
      vibration: true,
      keepAwake: true,
      coachMode: false,
      coachPin: '',
      hideUnapproved: false,
      onboarded: false,
    },
    schedule: deepClone(DEFAULT_SCHEDULE),
    templates: deepClone({ ...SWIM_TEMPLATES, ...GYM_TEMPLATES }),
    weeks: {}, // { [n]: { factor, notes, goal } }
    approvals,
    sessions: [],
    tests: [],
    recovery: {},
    nutrition: { diary: {}, water: {}, customFoods: [], dishes: [], plan: {} },
    media: {}, // { [techId|exId]: [{ id, name, type, size, added }] } — файлы в IndexedDB
    links: {}, // { [techId|exId]: [{ id, title, url }] } — ссылки тренера на видео
    live: null,
  };
}

function merge(base, saved) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return saved === undefined ? base : saved;
  const out = { ...base };
  if (saved && typeof saved === 'object') {
    for (const k of Object.keys(saved)) out[k] = k in base ? merge(base[k], saved[k]) : saved[k];
  }
  return out;
}

let state;
try {
  const raw = localStorage.getItem(KEY);
  state = raw ? merge(defaultState(), JSON.parse(raw)) : defaultState();
} catch (e) {
  console.warn('State load failed', e);
  state = defaultState();
}

export const getState = () => state;

let saveTimer = null;
function persist() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error(e); }
  }, 50);
}

export function flush() {
  clearTimeout(saveTimer);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.error(e); }
}

// update(fn) — fn изменяет черновик состояния
export function update(fn, { silent = false } = {}) {
  fn(state);
  persist();
  if (!silent) listeners.forEach((l) => l(state));
}

export const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };

export function replaceState(next) {
  state = merge(defaultState(), next);
  flush();
  listeners.forEach((l) => l(state));
}

export function resetState() {
  state = defaultState();
  flush();
  listeners.forEach((l) => l(state));
}

window.addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

export { DEFAULT_WEEK_FACTOR };
