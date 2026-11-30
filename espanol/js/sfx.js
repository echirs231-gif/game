// Короткие звуки «верно / неверно / урок пройден». Генерируются на лету, файлов нет.
import { getSettings } from './store.js';

let ctx = null;

function tone(freq, start, dur, type = 'sine', gain = 0.14) {
  if (!getSettings().sfx) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  } catch {
    /* звук недоступен — ничего страшного */
  }
}

export function correct() {
  tone(660, 0, 0.14);
  tone(990, 0.09, 0.22);
}

export function wrong() {
  tone(240, 0, 0.2, 'triangle', 0.18);
  tone(190, 0.13, 0.26, 'triangle', 0.18);
}

export function finish() {
  [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.3));
}
