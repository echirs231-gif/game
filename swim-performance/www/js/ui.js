import { esc } from './util.js';
import { getState } from './store.js';

let toastTimer;
export function toast(msg) {
  let el = document.getElementById('toast');
  if (!el) {
    el = document.createElement('div');
    el.id = 'toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    document.body.appendChild(el);
  }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

// Модальное окно. actions: { name: (el, ev, close) => void }
let modalActions = {};
export function openModal(html, actions = {}, { wide = false, onClose } = {}) {
  closeModal();
  modalActions = actions;
  const wrap = document.createElement('div');
  wrap.id = 'modal';
  wrap.innerHTML = `<div class="modal-backdrop" data-mact="__close"></div>
    <div class="modal-card ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">
      <button class="icon-btn modal-x" data-mact="__close" aria-label="Закрыть">${icon('x')}</button>
      ${html}
    </div>`;
  wrap._onClose = onClose;
  document.body.appendChild(wrap);
  document.body.classList.add('modal-open');
  requestAnimationFrame(() => wrap.classList.add('open'));
  const first = wrap.querySelector('input, select, textarea');
  if (first && !('ontouchstart' in window)) first.focus();
  return wrap;
}

export function closeModal() {
  const m = document.getElementById('modal');
  if (m) {
    m._onClose?.();
    m.remove();
  }
  document.body.classList.remove('modal-open');
}

document.addEventListener('click', (ev) => {
  const t = ev.target.closest('[data-mact]');
  if (!t) return;
  const name = t.dataset.mact;
  if (name === '__close') { closeModal(); return; }
  modalActions[name]?.(t, ev, closeModal);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.getElementById('modal')) closeModal(); });

export function confirmDialog(title, text, okLabel = 'Подтвердить', danger = false) {
  return new Promise((resolve) => {
    let answered = false;
    openModal(`<h3>${esc(title)}</h3><p class="muted">${esc(text)}</p>
      <div class="row end gap"><button class="btn ghost" data-mact="no">Отмена</button>
      <button class="btn ${danger ? 'danger' : 'primary'}" data-mact="yes">${esc(okLabel)}</button></div>`, {
      yes: (_, __, close) => { answered = true; close(); resolve(true); },
      no: (_, __, close) => { answered = true; close(); resolve(false); },
    }, { onClose: () => { if (!answered) resolve(false); } });
  });
}

// ---------- Звук и вибрация ----------
let audioCtx;
export function beep(pattern = [880, 0.15]) {
  if (!getState().settings.sound) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const tones = Array.isArray(pattern[0]) ? pattern : [pattern];
    let t = audioCtx.currentTime;
    tones.forEach(([freq, dur]) => {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.35, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audioCtx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
      t += dur + 0.08;
    });
  } catch (e) { /* звук недоступен */ }
}
export function unlockAudio() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { /* noop */ }
}

export function vibrate(p = 200) {
  if (!getState().settings.vibration) return;
  try { navigator.vibrate?.(p); } catch (e) { /* noop */ }
}

let wakeLock = null;
export async function keepAwake(on) {
  try {
    if (on && getState().settings.keepAwake && 'wakeLock' in navigator) {
      wakeLock = await navigator.wakeLock.request('screen');
    } else if (!on && wakeLock) {
      await wakeLock.release();
      wakeLock = null;
    }
  } catch (e) { /* noop */ }
}

// ---------- Иконки (собственные, линейные) ----------
const ICONS = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v9.5h13V10"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  lab: '<path d="M4 6c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 4-1.5"/><path d="M4 12c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 4-1.5"/><path d="M4 18c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 4-1.5"/>',
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  food: '<path d="M7 3v8a2 2 0 0 0 4 0V3M9 11v10"/><path d="M17 3c-2 2-2.5 5-2.5 8h4V3zM18.5 11v10"/>',
  heart: '<path d="M12 20s-7.5-4.5-7.5-10A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 19.5 10C19.5 15.5 12 20 12 20z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.2-4 4.2-6 8-6s6.8 2 8 6"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  skip: '<path d="M5 5l10 7-10 7zM19 5v14"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  back: '<path d="M15 5 8 12l7 7"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2.5M9 2h6"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',
  alert: '<path d="M12 3 2 20h20zM12 10v4M12 17v.5"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>',
  dumbbell: '<path d="M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12"/>',
  wave: '<path d="M2 15c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5-1.5"/><path d="M2 9c2.5-2 5-2 7.5 0s5 2 7.5 0 3.5-1.5 5-1.5"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5"/>',
  scan: '<path d="M4 8V5h3M17 5h3v3M20 16v3h-3M7 19H4v-3M8 9v6M11 9v6M14 9v6M17 9v6"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  shield: '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.6 7.5 9 4.3-1.4 7.5-4.5 7.5-9V6z"/>',
  swap: '<path d="M4 8h13l-3-3M20 16H7l3 3"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5M5 4h14"/>',
  stopwatch: '<circle cx="12" cy="14" r="7"/><path d="M12 14V10M10 3h4M18.5 6.5 20 5"/>',
  minus: '<path d="M5 12h14"/>',
};
export function icon(name, cls = '') {
  return `<svg class="ico ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}
