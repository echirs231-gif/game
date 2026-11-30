// Очки опыта, цель на день и серия дней подряд.
const KEY = 'es.stats';
export const GOALS = [10, 20, 30, 50];

function read() {
  try {
    return { days: {}, goal: 20, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { days: {}, goal: 20 };
  }
}

function write(s) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* нет места — не страшно */
  }
}

export function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getGoal() {
  return read().goal;
}

export function setGoal(goal) {
  const s = read();
  s.goal = goal;
  write(s);
}

export function todayXP() {
  return read().days[dayKey()] || 0;
}

export function streak() {
  const { days } = read();
  const d = new Date();
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days[dayKey(d)]) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function addXP(amount) {
  const s = read();
  const key = dayKey();
  const before = s.days[key] || 0;
  s.days[key] = before + amount;
  write(s);
  return {
    gained: amount,
    today: s.days[key],
    goal: s.goal,
    reachedNow: before < s.goal && s.days[key] >= s.goal,
    streak: streak(),
  };
}

const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

export function week() {
  const { days, goal } = read();
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const xp = days[dayKey(d)] || 0;
    out.push({ label: WEEKDAYS[d.getDay()], xp, done: xp >= goal, active: xp > 0, today: i === 0 });
  }
  return out;
}
