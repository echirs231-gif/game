// Всё хранится на телефоне (localStorage), интернет не нужен.

const KEYS = { progress: 'es.progress', mine: 'es.mine', settings: 'es.settings' };
const DAY = 24 * 60 * 60 * 1000;
// Через сколько дней повторить карточку на каждой «ступеньке».
const INTERVALS = [0, 1, 2, 4, 8, 16];
export const LEARNED_BOX = 2;

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* память переполнена или недоступна — просто не сохраняем */
  }
}

// ---------- Прогресс ----------
let progress = read(KEYS.progress, {});

export function cardState(id) {
  return progress[id] || null;
}

export function mark(id, known) {
  const prev = progress[id] || { box: 0 };
  const box = known ? Math.min(prev.box + 1, INTERVALS.length - 1) : 0;
  progress[id] = { box, due: Date.now() + INTERVALS[box] * DAY };
  write(KEYS.progress, progress);
}

export function isLearned(id) {
  const s = progress[id];
  return !!s && s.box >= LEARNED_BOX;
}

export function isDue(id) {
  const s = progress[id];
  return !!s && s.due <= Date.now();
}

export function resetProgress() {
  progress = {};
  write(KEYS.progress, progress);
}

// ---------- Мои слова ----------
export function getMine() {
  return read(KEYS.mine, []);
}

export function hasMine(es) {
  const key = es.trim().toLowerCase();
  return getMine().some((w) => w.es.trim().toLowerCase() === key);
}

export function addMine(es, ru, extra = {}) {
  const list = getMine();
  const item = { id: `mine-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`, es, ru, ...extra };
  list.unshift(item);
  write(KEYS.mine, list);
  return item;
}

export function removeMine(id) {
  write(KEYS.mine, getMine().filter((w) => w.id !== id));
  delete progress[id];
  write(KEYS.progress, progress);
}

// ---------- Настройки ----------
const DEFAULT_SETTINGS = { voiceURI: '', slow: false, firstSide: 'es', sfx: true, sphere: '' };

export function getSettings() {
  return { ...DEFAULT_SETTINGS, ...read(KEYS.settings, {}) };
}

export function setSettings(patch) {
  write(KEYS.settings, { ...getSettings(), ...patch });
}

// Просим браузер не удалять наши данные при нехватке места.
if (navigator.storage && navigator.storage.persist) {
  navigator.storage.persist().catch(() => {});
}
