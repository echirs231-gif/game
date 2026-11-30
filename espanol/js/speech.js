// Озвучка встроенным голосом телефона (Google TTS на Android).
import { getSettings } from './store.js';

const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
// Сначала латиноамериканские голоса, потом остальные испанские.
const PREFERRED = ['es-US', 'es-MX', 'es-419', 'es-CO', 'es-VE', 'es-AR', 'es-CL', 'es-PE', 'es-ES'];
const LATAM = new Set(PREFERRED.filter((l) => l !== 'es-ES'));

let voices = [];
const listeners = new Set();

function norm(lang) {
  return (lang || '').replace('_', '-');
}

function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices().filter((v) => norm(v.lang).toLowerCase().startsWith('es'));
  listeners.forEach((fn) => fn(voices));
}

if (synth) {
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

export function onVoices(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function supported() {
  return !!synth;
}

export function spanishVoices() {
  return [...voices].sort((a, b) => rank(a) - rank(b));
}

export function isLatam(v) {
  return LATAM.has(norm(v.lang));
}

function rank(v) {
  const i = PREFERRED.indexOf(norm(v.lang));
  return (i < 0 ? 50 : i) * 2 + (v.localService ? 0 : 1);
}

export function currentVoice() {
  const { voiceURI } = getSettings();
  return voices.find((v) => v.voiceURI === voiceURI) || spanishVoices()[0] || null;
}

let active = null;

export function speak(text, { slow, onstart, onend } = {}) {
  if (!synth) {
    onend?.();
    return false;
  }
  synth.cancel();
  if (active) {
    const stop = active.onend;
    active.onend = null;
    stop?.();
  }
  const u = new SpeechSynthesisUtterance(text.replace(/[¿¡]/g, ''));
  const voice = currentVoice();
  if (voice) u.voice = voice;
  u.lang = voice ? voice.lang : 'es-US';
  const isSlow = slow ?? getSettings().slow;
  u.rate = isSlow ? 0.6 : 0.9;
  const handle = { onend };
  active = handle;
  u.onstart = () => onstart?.();
  const finish = () => {
    if (active === handle) active = null;
    const done = handle.onend;
    handle.onend = null;
    done?.();
  };
  u.onend = finish;
  u.onerror = finish;
  synth.speak(u);
  return true;
}
