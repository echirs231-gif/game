import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syllabify, transcribe, transcribeWord } from '../espanol/js/translit.js';

const A = '́'; // знак ударения

const syl = (w) => {
  const r = syllabify(w);
  return r.syllables.map((s, i) => (i === r.stress ? s.toUpperCase() : s)).join('-');
};

test('слоги и ударение', () => {
  assert.equal(syl('hola'), 'HO-la');
  assert.equal(syl('gracias'), 'GRA-cias');
  assert.equal(syl('español'), 'es-pa-ÑOL');
  assert.equal(syl('nosotros'), 'no-SO-tros');
  assert.equal(syl('estoy'), 'es-TOY');
  assert.equal(syl('adiós'), 'a-DIÓS');
  assert.equal(syl('inglés'), 'in-GLÉS');
  assert.equal(syl('ahora'), 'a-HO-ra');
  assert.equal(syl('cuidado'), 'cui-DA-do');
  assert.equal(syl('día'), 'DÍ-a');
  assert.equal(syl('miércoles'), 'MIÉR-co-les');
  assert.equal(syl('ciudad'), 'ciu-DAD');
  assert.equal(syl('mañana'), 'ma-ÑA-na');
  assert.equal(syl('calle'), 'CA-lle');
  assert.equal(syl('muy'), 'MUY');
  assert.equal(syl('aeropuerto'), 'a-e-ro-PUER-to');
  assert.equal(syl('instrucción'), 'ins-truc-CIÓN');
});

test('русская транскрипция слов', () => {
  assert.equal(transcribeWord('hola'), `о${A}ла`);
  assert.equal(transcribeWord('gracias'), `гра${A}сиас`);
  assert.equal(transcribeWord('buenos'), `буэ${A}нос`);
  assert.equal(transcribeWord('mañana'), `маnья${A}на`.replace('n', 'н'));
  assert.equal(transcribeWord('llamo'), `я${A}мо`);
  assert.equal(transcribeWord('playa'), `пла${A}я`);
  assert.equal(transcribeWord('yo'), 'йо');
  assert.equal(transcribeWord('calle'), `ка${A}йе`);
  assert.equal(transcribeWord('que'), 'ке');
  assert.equal(transcribeWord('guerra'), `ге${A}рра`);
  assert.equal(transcribeWord('agua'), `а${A}гуа`);
  assert.equal(transcribeWord('gente'), `хе${A}нте`);
  assert.equal(transcribeWord('cerveza'), `серве${A}са`.replace('в', 'б'));
  assert.equal(transcribeWord('estoy'), `эсто${A}й`);
  assert.equal(transcribeWord('seis'), 'сейс');
  assert.equal(transcribeWord('cuidado'), `куида${A}до`);
  assert.equal(transcribeWord('noche'), `но${A}че`);
  assert.equal(transcribeWord('y'), 'и');
  assert.equal(transcribeWord('hermano'), `эрма${A}но`);
  assert.equal(transcribeWord('acción'), `акcио${A}н`.replace('c', 'с'));
  assert.equal(transcribeWord('muy'), 'муй');
  assert.equal(transcribeWord('español'), `эспаньо${A}ль`);
  assert.equal(transcribeWord('el'), 'эль');
  assert.equal(transcribeWord('algo'), `а${A}льго`);
});

test('транскрипция фраз сохраняет пробелы и убирает ¿¡', () => {
  assert.equal(transcribe('¿Cómo estás?'), `ко${A}мо эста${A}с?`);
  assert.equal(transcribe('¡Buenos días!'), `буэ${A}нос ди${A}ас!`);
});
