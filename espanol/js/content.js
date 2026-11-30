// Всё, что связано с наборами слов: темы, свои слова, повторение, поиск по словарю.
import { TOPICS } from './data.js';
import * as store from './store.js';
import { shuffle } from './ui.js';
import { GLOSSARY } from './glossary.js';
import { NATIVE } from './native-data.js';

export const ALL = TOPICS.flatMap((t) => t.items.map((it) => ({ ...it, topic: t.id })));
export const allItems = () => [...ALL, ...store.getMine()];
export const dueItems = () => allItems().filter((i) => store.isDue(i.id));
export const topicById = (id) => TOPICS.find((t) => t.id === id);

export function source(src) {
  if (src === 'mine') return { title: 'Мои слова', items: store.getMine(), back: '#/mine' };
  if (src === 'review') return { title: 'Главная', items: dueItems(), back: '#/' };
  if (src === 'mix') return { title: 'Главная', items: shuffle(ALL.filter((i) => !/^\d+$/.test(i.ru))).slice(0, 12), back: '#/' };
  const t = topicById(src);
  return t ? { title: t.es, items: t.items, back: `#/t/${t.id}` } : null;
}

// Следующая тема, в которой ещё есть что учить.
export function nextTopic(sphere) {
  const list = sphere ? TOPICS.filter((t) => t.sphere === sphere) : TOPICS;
  return list.find((t) => t.items.some((i) => !store.isLearned(i.id))) || list[0];
}

// ---------- Поиск по словарю (русский ⇄ испанский) ----------
const ARTICLE = /^(el|la|los|las|un|una|unos|unas)\s+/;

function norm(s) {
  return s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[¿?¡!.,;:«»"'…()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreText(text, q, base) {
  if (!text) return 0;
  if (text === q) return base;
  if (text.startsWith(q)) return base - 20;
  if (text.split(' ').some((w) => w.startsWith(q))) return base - 40;
  if (text.includes(q)) return base - 60;
  return 0;
}

const INDEX = ALL.map((it) => ({
  it,
  ru: it.ru.split(/[,/;]| и /).map(norm).filter(Boolean),
  es: norm(it.es).replace(ARTICLE, ''),
  esFull: norm(it.es),
}));

export function searchDictionary(query, limit = 25) {
  const q = norm(query);
  if (!q) return [];
  const found = [];
  for (const row of INDEX) {
    let score = 0;
    for (const seg of row.ru) score = Math.max(score, scoreText(seg, q, 100));
    score = Math.max(score, scoreText(row.es, q, 98), scoreText(row.esFull, q, 96));
    if (score > 0) found.push({ score, it: row.it });
  }
  found.sort((a, b) => b.score - a.score || a.it.es.length - b.it.es.length);
  return found.slice(0, limit).map((f) => f.it);
}

export const itemById = (id) => allItems().find((i) => i.id === id);
export const nativeFor = (id) => NATIVE[id] || {};

// ---------- Перевод отдельного слова ----------
// Ударения важны: está («находится») и esta («эта») — разные слова.
const wordKey = (s) => s.toLowerCase().replace(/[¿?¡!.,;:«»"'…()]/g, ' ').replace(/\s+/g, ' ').trim();
const WORDS = new Map();
for (const it of ALL) {
  const w = wordKey(it.es).split(' ');
  if (w.length === 1) WORDS.set(w[0], it.ru);
  else if (w.length === 2 && ARTICLE.test(w[0] + ' ')) WORDS.set(w[1], it.ru);
}
const GLOSS = new Map(Object.entries(GLOSSARY).map(([k, v]) => [wordKey(k), v]));

export function gloss(word) {
  const k = wordKey(word);
  return GLOSS.get(k) || WORDS.get(k) || null;
}

export function youglishURL(es) {
  const text = es.replace(/[¿?¡!.,…]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  return `https://youglish.com/pronounce/${encodeURIComponent(text)}/spanish`;
}
