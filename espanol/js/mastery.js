// «Шаг за шагом»: фраза считается выученной, только когда её прошли без единой ошибки
// (перевод, на слух, письмо по буквам, произношение). Выученные фразы потом
// возвращаются на повторение: через 1, 3, 7, 14 и 30 дней.
const KEY = 'es.mastery';
const DAY = 24 * 60 * 60 * 1000;
const STEPS = [1, 3, 7, 14, 30];

function read() {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}');
  } catch {
    return {};
  }
}

let data = read();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    /* нет места — не страшно */
  }
}

// Номер дня по местному времени: повтор «завтра» наступает после полуночи, а не через 24 часа.
export function today() {
  const d = new Date();
  return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / DAY);
}

export const isMastered = (id) => !!data[id];
export const isDue = (id) => !!data[id] && data[id].due <= today();
export const count = (items) => items.filter((it) => data[it.id]).length;

export function master(id) {
  data[id] = { b: 0, at: today(), due: today() + STEPS[0] };
  save();
}

// Ответ на повторении: без ошибки — интервал растёт, с ошибкой — фраза снова «на сегодня».
export function review(id, ok) {
  const prev = data[id];
  if (!prev) return;
  const b = ok ? Math.min(prev.b + 1, STEPS.length - 1) : 0;
  data[id] = { ...prev, b, due: today() + (ok ? STEPS[b] : 0) };
  save();
}

// Старые фразы для повторения: сначала те, чей срок подошёл (из любой темы),
// потом последние выученные в этой теме.
export function pickReviews(srcItems, n, allItems, exclude = '') {
  const out = [];
  const add = (it) => {
    if (out.length < n && it.id !== exclude && !out.some((x) => x.id === it.id)) out.push(it);
  };
  allItems
    .filter((it) => isDue(it.id))
    .sort((a, b) => data[a.id].due - data[b.id].due || data[a.id].b - data[b.id].b)
    .forEach(add);
  srcItems
    .filter((it) => data[it.id])
    .sort((a, b) => data[b.id].at - data[a.id].at)
    .forEach(add);
  return out;
}

export function dueCount(allItems) {
  return allItems.filter((it) => isDue(it.id)).length;
}

export function reset() {
  data = {};
  save();
}
