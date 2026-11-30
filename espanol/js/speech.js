// Озвучка и распознавание речи.
// В APK используется мост к Android (window.NativeBridge), в браузере — Web Speech API.
import { getSettings } from './store.js';

const native = window.NativeBridge || null;
const synth = !native && 'speechSynthesis' in window ? window.speechSynthesis : null;
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition || null;

// Сначала латиноамериканские голоса, потом остальные испанские.
const PREFERRED = ['es-US', 'es-MX', 'es-419', 'es-CO', 'es-VE', 'es-AR', 'es-CL', 'es-PE', 'es-ES'];
const LATAM = new Set(PREFERRED.filter((l) => l !== 'es-ES'));

let voices = [];
const listeners = new Set();
const norm = (lang) => (lang || '').replace('_', '-');

// ---------- События от Android ----------
const nativeHandlers = {};
window.__nativeEvent = (type, payload) => {
  if (type === 'tts-ready') listeners.forEach((fn) => fn());
  nativeHandlers[type]?.(payload);
};

function loadVoices() {
  if (!synth) return;
  voices = synth.getVoices().filter((v) => norm(v.lang).toLowerCase().startsWith('es'));
  listeners.forEach((fn) => fn(voices));
}

if (synth) {
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

export const isNative = !!native;

export function onVoices(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function supported() {
  return !!(native || synth);
}

// Есть ли испанский голос прямо сейчас.
export function ready() {
  if (native) return native.ttsReady();
  return !!currentVoice();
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

export function openVoiceSettings() {
  native?.openTtsSettings();
}

let active = null;

function stopActive() {
  if (!active) return;
  const stop = active.onend;
  active.onend = null;
  active = null;
  stop?.();
}

export function speak(text, { slow, pitch = 1, onstart, onend } = {}) {
  const clean = text.replace(/[¿¡]/g, '');
  const isSlow = slow ?? getSettings().slow;
  const rate = isSlow ? 0.6 : 0.9;
  stopActive();
  stopClip();
  const handle = { onend };
  active = handle;
  const finish = () => {
    if (active === handle) active = null;
    const done = handle.onend;
    handle.onend = null;
    done?.();
  };

  if (native) {
    nativeHandlers['tts-start'] = () => onstart?.();
    nativeHandlers['tts-end'] = finish;
    if (native.speakPitch) native.speakPitch(clean, rate, pitch);
    else native.speak(clean, rate);
    return true;
  }
  if (!synth) {
    finish();
    return false;
  }
  synth.cancel();
  const u = new SpeechSynthesisUtterance(clean);
  const voice = currentVoice();
  if (voice) u.voice = voice;
  u.lang = voice ? voice.lang : 'es-US';
  u.rate = rate;
  u.pitch = pitch;
  u.onstart = () => onstart?.();
  u.onend = finish;
  u.onerror = finish;
  synth.speak(u);
  return true;
}

// ---------- Записи носителей (mp3 внутри приложения) ----------
let clip = null;

function stopClip() {
  if (!clip) return;
  const c = clip;
  clip = null;
  c.audio.pause();
  c.done?.();
}

export function playClip(src, { onstart, onend } = {}) {
  stopActive();
  stopClip();
  if (synth) synth.cancel();
  if (native) native.stopSpeaking?.();
  const audio = new Audio(src);
  const c = { audio, done: onend };
  clip = c;
  const finish = () => {
    if (clip === c) clip = null;
    const d = c.done;
    c.done = null;
    d?.();
  };
  audio.addEventListener('playing', () => onstart?.(), { once: true });
  audio.addEventListener('ended', finish);
  audio.addEventListener('error', finish);
  audio.play().catch(finish);
}

// ---------- Распознавание речи ----------
export function canRecognize() {
  return !!(native || Recognition);
}

// Ошибки: 'no-permission' | 'no-speech' | 'network' | 'unavailable' | 'busy' | 'other'
export function recognize({ onstart } = {}) {
  stopActive();
  if (native) {
    return new Promise((resolve, reject) => {
      nativeHandlers['stt-start'] = () => onstart?.();
      nativeHandlers['stt-result'] = (json) => resolve(JSON.parse(json));
      nativeHandlers['stt-error'] = (code) => reject(new Error(code));
      native.listen('es-US');
    });
  }
  if (!Recognition) return Promise.reject(new Error('unavailable'));
  synth?.cancel();
  return new Promise((resolve, reject) => {
    const r = new Recognition();
    r.lang = 'es-US';
    r.interimResults = false;
    r.maxAlternatives = 5;
    let got = null;
    r.onstart = () => onstart?.();
    r.onresult = (e) => {
      got = [...e.results[0]].map((a) => a.transcript);
    };
    r.onerror = (e) => {
      const map = { 'not-allowed': 'no-permission', 'service-not-allowed': 'no-permission', 'no-speech': 'no-speech', network: 'network', 'audio-capture': 'no-permission' };
      got = null;
      reject(new Error(map[e.error] || 'other'));
    };
    r.onend = () => (got ? resolve(got) : reject(new Error('no-speech')));
    try {
      r.start();
    } catch {
      reject(new Error('busy'));
    }
  });
}

export function stopRecognizing() {
  native?.stopListening();
}
