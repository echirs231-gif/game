// Сравнение того, что сказал человек, с правильной фразой.

const UNITS = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve',
  'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve',
  'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete',
  'veintiocho', 'veintinueve'];
const TENS = { 30: 'treinta', 40: 'cuarenta', 50: 'cincuenta', 60: 'sesenta', 70: 'setenta', 80: 'ochenta', 90: 'noventa' };
const HUNDREDS = { 1: 'ciento', 2: 'doscientos', 3: 'trescientos', 4: 'cuatrocientos', 5: 'quinientos',
  6: 'seiscientos', 7: 'setecientos', 8: 'ochocientos', 9: 'novecientos' };

export function numberToSpanish(n) {
  if (n < 30) return UNITS[n];
  if (n < 100) {
    const t = Math.floor(n / 10) * 10;
    return n % 10 ? `${TENS[t]} y ${UNITS[n % 10]}` : TENS[t];
  }
  if (n === 100) return 'cien';
  if (n < 1000) {
    const rest = n % 100;
    return HUNDREDS[Math.floor(n / 100)] + (rest ? ` ${numberToSpanish(rest)}` : '');
  }
  if (n === 1000) return 'mil';
  return String(n);
}

const strip = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');

function tokens(s) {
  return s
    .replace(/\d+/g, (d) => ` ${Number(d) <= 1000 ? numberToSpanish(Number(d)) : d} `)
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
}

const key = (w) => strip(w.toLowerCase()).replace(/ñ/g, 'n');

function distance(a, b) {
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

// Слова должны совпадать (ударения не важны). Только в очень длинных словах
// прощаем одну букву: распознавание иногда пишет их по-разному.
function similar(a, b) {
  if (a === b) return true;
  return a.length >= 8 && distance(a, b) <= 1;
}

export function compare(target, heard) {
  const t = tokens(target);
  const tk = t.map(key);
  const hk = tokens(heard).map(key);
  // Наибольшая общая подпоследовательность слов.
  const n = tk.length;
  const m = hk.length;
  const L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      L[i][j] = similar(tk[i], hk[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    }
  }
  const ok = new Array(n).fill(false);
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (similar(tk[i], hk[j]) && L[i][j] === L[i + 1][j + 1] + 1) {
      ok[i] = true;
      i++;
      j++;
    } else if (L[i + 1][j] >= L[i][j + 1]) i++;
    else j++;
  }
  const matched = ok.filter(Boolean).length;
  return { score: n ? matched / n : 0, words: t.map((text, k) => ({ text, ok: ok[k] })) };
}

export function bestMatch(target, alternatives) {
  let best = { score: -1, words: [], heard: '' };
  for (const heard of alternatives) {
    const r = compare(target, heard);
    if (r.score > best.score) best = { ...r, heard };
  }
  return best;
}
