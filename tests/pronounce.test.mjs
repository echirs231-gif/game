import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compare, bestMatch, numberToSpanish } from '../espanol/js/pronounce.js';

test('числа цифрами превращаются в слова', () => {
  assert.equal(numberToSpanish(0), 'cero');
  assert.equal(numberToSpanish(15), 'quince');
  assert.equal(numberToSpanish(25), 'veinticinco');
  assert.equal(numberToSpanish(30), 'treinta');
  assert.equal(numberToSpanish(54), 'cincuenta y cuatro');
  assert.equal(numberToSpanish(100), 'cien');
  assert.equal(numberToSpanish(1000), 'mil');
});

test('точное совпадение — 100%', () => {
  const r = compare('¿Cómo estás?', 'como estas');
  assert.equal(r.score, 1);
  assert.deepEqual(r.words.map((w) => w.ok), [true, true]);
});

test('пропущенное слово отмечается', () => {
  const r = compare('Buenas noches', 'buenas');
  assert.equal(r.score, 0.5);
  assert.deepEqual(r.words.map((w) => [w.text, w.ok]), [['Buenas', true], ['noches', false]]);
});

test('ударения не важны, но другое слово — ошибка', () => {
  assert.equal(compare('Necesito un médico', 'necesito un medico').score, 1);
  const r = compare('Necesito un médico', 'necesito un médica');
  assert.deepEqual(r.words.map((w) => w.ok), [true, true, false]);
});

test('в очень длинном слове прощается одна буква', () => {
  assert.equal(compare('Estoy de vacaciones', 'estoy de vacasiones').score, 1);
});

test('короткие слова должны совпадать точно', () => {
  const r = compare('Dos', 'tos');
  assert.equal(r.score, 0);
});

test('цифры от распознавания засчитываются', () => {
  const r = compare('Tengo veinticinco años', 'tengo 25 años');
  assert.equal(r.score, 1);
});

test('из нескольких вариантов выбирается лучший', () => {
  const r = bestMatch('La cuenta, por favor', ['la cuesta por favor', 'la cuenta por favor']);
  assert.equal(r.score, 1);
  assert.equal(r.heard, 'la cuenta por favor');
});
