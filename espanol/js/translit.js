// Испанское слово → слоги, ударение и русская транскрипция.
// Произношение — латиноамериканское: c/z = «с», ll/y = «й».

const ACUTE = '́';
const VOWELS = 'aeiouáéíóúü';
const ACCENTED = 'áéíóú';
const STRONG = 'aeoáéóíú'; // í и ú с ударением ведут себя как сильные
const PLAIN = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u' };
const LETTER_RE = /[a-záéíóúüñ]+/gi;

const plain = (c) => PLAIN[c] || c;

function tokenize(word) {
  const w = word.toLowerCase();
  const units = [];
  let i = 0;
  while (i < w.length) {
    const c = w[i];
    const n1 = w[i + 1];
    const n2 = w[i + 2];
    let s = c;
    let t = 'C';
    if ((c === 'c' && n1 === 'h') || (c === 'l' && n1 === 'l') || (c === 'r' && n1 === 'r') || (c === 'q' && n1 === 'u')) {
      s = c + n1;
    } else if (c === 'g' && n1 === 'u' && n2 && 'eéií'.includes(n2)) {
      s = 'gu';
    } else if (VOWELS.includes(c)) {
      t = 'V';
    } else if (c === 'y') {
      const prev = units[units.length - 1];
      if (w.length === 1 || (i === w.length - 1 && prev && prev.t === 'V')) t = 'V';
    }
    units.push({ s, t, o: word.slice(i, i + s.length), vowel: t === 'V' ? (c === 'y' ? 'i' : c) : null });
    i += s.length;
  }
  return units;
}

function isStrong(u) {
  return STRONG.includes(u.vowel);
}

function inseparable(a, b) {
  return 'pbcfgktd'.includes(a.s) && a.s.length === 1 && (b.s === 'l' || b.s === 'r') && !(a.s === 'd' && b.s === 'l');
}

function analyze(word) {
  const units = tokenize(word);
  // Ядра слогов: подряд идущие гласные, которые не являются двумя сильными.
  const nuclei = [];
  let cur = null;
  units.forEach((u, idx) => {
    if (u.t !== 'V') {
      cur = null;
      return;
    }
    const prev = cur && units[cur[cur.length - 1]];
    if (cur && !(isStrong(prev) && isStrong(u))) {
      cur.push(idx);
    } else {
      cur = [idx];
      nuclei.push(cur);
    }
  });

  if (!nuclei.length) {
    return { units, syllables: [word], sylOf: units.map(() => 0), stress: -1, main: new Set() };
  }

  const sylOf = new Array(units.length).fill(0);
  nuclei.forEach((nuc, k) => nuc.forEach((idx) => (sylOf[idx] = k)));

  // Согласные до первого ядра и после последнего.
  for (let i = 0; i < nuclei[0][0]; i++) sylOf[i] = 0;
  const lastNuc = nuclei[nuclei.length - 1];
  for (let i = lastNuc[lastNuc.length - 1] + 1; i < units.length; i++) sylOf[i] = nuclei.length - 1;

  // Согласные между ядрами.
  for (let k = 0; k < nuclei.length - 1; k++) {
    const from = nuclei[k][nuclei[k].length - 1] + 1;
    const to = nuclei[k + 1][0];
    const cons = [];
    for (let i = from; i < to; i++) cons.push(i);
    const m = cons.length;
    let toPrev = 0;
    if (m === 2) toPrev = inseparable(units[cons[0]], units[cons[1]]) ? 0 : 1;
    else if (m === 3) toPrev = inseparable(units[cons[1]], units[cons[2]]) ? 1 : 2;
    else if (m >= 4) toPrev = 2;
    cons.forEach((idx, j) => (sylOf[idx] = j < toPrev ? k : k + 1));
  }

  const syllables = nuclei.map(() => '');
  units.forEach((u, idx) => (syllables[sylOf[idx]] += u.o));

  // Главная гласная каждого ядра.
  const main = new Set();
  nuclei.forEach((nuc) => {
    const acc = nuc.find((idx) => ACCENTED.includes(units[idx].vowel));
    const strong = nuc.find((idx) => 'aeo'.includes(units[idx].vowel));
    // Конечная «y» (muy, hoy) — всегда полугласная, если в ядре есть другая гласная.
    const weak = nuc.filter((idx) => units[idx].s !== 'y');
    main.add(acc ?? strong ?? (weak.length ? weak[weak.length - 1] : nuc[nuc.length - 1]));
  });

  // Ударение.
  let stress;
  const accIdx = units.findIndex((u) => u.t === 'V' && ACCENTED.includes(u.vowel));
  if (accIdx >= 0) {
    stress = sylOf[accIdx];
  } else {
    const last = word.toLowerCase().slice(-1);
    stress = 'aeiouns'.includes(last) && nuclei.length > 1 ? nuclei.length - 2 : nuclei.length - 1;
  }

  return { units, syllables, sylOf, stress, main, count: nuclei.length };
}

export function syllabify(word) {
  const { syllables, stress } = analyze(word);
  return { syllables, stress };
}

export function transcribeWord(word) {
  const { units, sylOf, stress, main, count } = analyze(word);
  let out = '';
  units.forEach((u, i) => {
    const next = units[i + 1];
    const prev = units[i - 1];
    let prevSound = null;
    for (let j = i - 1; j >= 0; j--) {
      if (units[j].s !== 'h') {
        prevSound = units[j];
        break;
      }
    }
    const nextV = next && next.t === 'V' ? plain(next.vowel) : null;

    if (u.t === 'C') {
      switch (u.s) {
        case 'b': case 'v': out += 'б'; break;
        case 'c': out += nextV === 'e' || nextV === 'i' ? 'с' : 'к'; break;
        case 'ch': out += 'ч'; break;
        case 'd': out += 'д'; break;
        case 'f': out += 'ф'; break;
        case 'g': out += nextV === 'e' || nextV === 'i' ? 'х' : 'г'; break;
        case 'gu': out += 'г'; break;
        case 'h': break;
        case 'j': out += 'х'; break;
        case 'k': out += 'к'; break;
        case 'l': out += next && next.t === 'V' ? 'л' : 'ль'; break;
        case 'll': case 'y': out += nextV === 'a' || nextV === 'u' ? '' : 'й'; break;
        case 'm': out += 'м'; break;
        case 'n': out += 'н'; break;
        case 'ñ': out += 'нь'; break;
        case 'p': out += 'п'; break;
        case 'qu': out += 'к'; break;
        case 'r': out += 'р'; break;
        case 'rr': out += 'рр'; break;
        case 's': out += 'с'; break;
        case 't': out += 'т'; break;
        case 'w': out += 'у'; break;
        case 'x': out += 'кс'; break;
        case 'z': out += 'с'; break;
        default: out += u.s;
      }
      return;
    }

    const v = plain(u.vowel);
    const iotate = prev && (prev.s === 'll' || (prev.s === 'y' && prev.t === 'C') || prev.s === 'ñ');
    let ch;
    if (iotate) {
      ch = { a: 'я', u: 'ю', e: 'е', o: 'о', i: 'и' }[v];
    } else if (v === 'a') ch = 'а';
    else if (v === 'o') ch = 'о';
    else if (v === 'u') ch = 'у';
    else if (v === 'i') {
      const glide = prev && prev.t === 'V' && sylOf[i - 1] === sylOf[i] && !main.has(i);
      ch = glide ? 'й' : 'и';
    } else {
      // e
      if (!prevSound) ch = 'э';
      else if (prevSound.t === 'V') ch = plain(prevSound.vowel) === 'i' ? 'е' : 'э';
      else ch = 'е';
    }
    out += ch;
    if (count > 1 && main.has(i) && sylOf[i] === stress) out += ACUTE;
  });
  return out;
}

export function transcribe(phrase) {
  return phrase
    .replace(/[¿¡]/g, '')
    .replace(LETTER_RE, (w) => transcribeWord(w));
}

// Разбивает фразу на куски: слова (со слогами) и всё остальное.
export function splitPhrase(phrase) {
  const parts = [];
  let last = 0;
  phrase.replace(LETTER_RE, (w, offset) => {
    if (offset > last) parts.push({ text: phrase.slice(last, offset) });
    const { syllables, stress } = syllabify(w);
    parts.push({ word: w, syllables, stress: syllables.length > 1 ? stress : -1 });
    last = offset + w.length;
    return w;
  });
  if (last < phrase.length) parts.push({ text: phrase.slice(last) });
  return parts;
}
