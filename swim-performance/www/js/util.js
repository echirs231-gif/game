export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

export const pad = (n) => String(n).padStart(2, '0');

export function isoDate(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISO(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(date, n) {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

export function mondayOf(date = new Date()) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const wd = (d.getDay() + 6) % 7; // 0 = Monday
  return addDays(d, -wd);
}

// 1 = Monday … 7 = Sunday
export const weekday = (date) => ((date.getDay() + 6) % 7) + 1;

export const DAY_NAMES = ['', 'Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота', 'Воскресенье'];
export const DAY_SHORT = ['', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const MONTHS = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];

export function fmtDate(iso, opts = {}) {
  const d = typeof iso === 'string' ? parseISO(iso) : iso;
  const s = opts.short ? `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}` : `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return opts.year ? `${s} ${d.getFullYear()}` : s;
}

export function fmtSec(sec) {
  if (sec == null || isNaN(sec)) return '—';
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60;
  return h ? `${h}:${pad(m)}:${pad(r)}` : `${m}:${pad(r)}`;
}

// Результат заплыва: 29.84 → "29.84", 65.3 → "1:05.30"
export function fmtSwim(t) {
  if (t == null || isNaN(t)) return '—';
  if (t < 60) return t.toFixed(2);
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`;
}

// Разбор "1:05.3" / "29,84" → секунды
export function parseSwim(str) {
  if (str == null) return NaN;
  const s = String(str).trim().replace(',', '.');
  if (!s) return NaN;
  if (s.includes(':')) {
    const [m, rest] = s.split(':');
    return Number(m) * 60 + Number(rest);
  }
  return Number(s);
}

export const fmtNum = (n, d = 0) => (n == null || isNaN(n) ? '—' : Number(n).toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }));

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function plural(n, one, few, many) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

export function deepClone(o) { return JSON.parse(JSON.stringify(o)); }
