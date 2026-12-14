import { getState, subscribe } from './store.js';
import { icon, closeModal } from './ui.js';
import { layoutCharts } from './charts.js';
import * as dashboard from './views/dashboard.js';
import * as planner from './views/planner.js';
import * as lab from './views/lab.js';
import * as live from './views/live.js';
import * as analytics from './views/analytics.js';
import * as nutrition from './views/nutrition.js';
import * as recovery from './views/recovery.js';
import * as profile from './views/profile.js';

const ROUTES = {
  '': dashboard, dashboard, planner, lab, live, analytics, nutrition, recovery, profile,
};

const NAV = [
  { id: 'dashboard', label: 'Dashboard', ru: 'Главная', icon: 'home' },
  { id: 'planner', label: 'Training Planner', ru: 'План', icon: 'calendar' },
  { id: 'lab', label: 'Technical Lab', ru: 'Техника', icon: 'lab' },
  { id: 'live', label: 'Live Training', ru: 'Live', icon: 'play' },
  { id: 'analytics', label: 'Performance Analytics', ru: 'Аналитика', icon: 'chart' },
  { id: 'nutrition', label: 'Nutrition Center', ru: 'Питание', icon: 'food' },
  { id: 'recovery', label: 'Recovery', ru: 'Восстановление', icon: 'heart' },
  { id: 'profile', label: 'Profile', ru: 'Профиль', icon: 'user' },
];
const MOBILE_MAIN = ['dashboard', 'planner', 'live', 'nutrition'];

let current = null;
let currentParams = [];
let currentQuery = {};

export function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, qs] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  return { route: parts[0] || 'dashboard', params: parts.slice(1), query };
}

export function go(hash) {
  if (location.hash === hash) render(); else location.hash = hash;
}

function shell() {
  const app = document.getElementById('app');
  app.innerHTML = `
    <aside class="sidebar" aria-label="Разделы">
      <a class="brand" href="#/dashboard"><span class="brand-mark">${icon('wave')}</span><span>SWIM<br>PERFORMANCE</span></a>
      <nav>${NAV.map((n) => `<a href="#/${n.id}" data-nav="${n.id}">${icon(n.icon)}<span>${n.label}</span></a>`).join('')}</nav>
      <p class="sidebar-foot">Данные хранятся на этом устройстве и работают без интернета.</p>
    </aside>
    <main id="view" tabindex="-1"></main>
    <nav class="bottom-nav" aria-label="Разделы">
      ${MOBILE_MAIN.map((id) => { const n = NAV.find((x) => x.id === id); return `<a href="#/${id}" data-nav="${id}" class="${id === 'live' ? 'bn-live' : ''}">${icon(n.icon)}<span>${n.ru}</span></a>`; }).join('')}
      <button data-act="__more" data-nav="more">${icon('chevron', 'rot')}<span>Ещё</span></button>
    </nav>
    <div class="more-sheet" id="more-sheet" hidden>
      <div class="more-backdrop" data-act="__more"></div>
      <div class="more-panel">${NAV.filter((n) => !MOBILE_MAIN.includes(n.id)).map((n) => `<a href="#/${n.id}" data-act="__moreClose">${icon(n.icon)}<span>${n.label}<small>${n.ru}</small></span></a>`).join('')}</div>
    </div>`;
}

export function render() {
  const { route, params, query } = parseHash();
  const view = ROUTES[route] || dashboard;
  current = view;
  currentParams = params;
  currentQuery = query;
  const root = document.getElementById('view');
  const scrollKeep = root.dataset.route === location.hash ? window.scrollY : 0;
  document.body.classList.toggle('live-mode', route === 'live' && !!getState().live);
  root.innerHTML = view.render(params, query);
  root.dataset.route = location.hash;
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const active = a.dataset.nav === (route || 'dashboard');
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  const moreActive = !MOBILE_MAIN.includes(route);
  document.querySelector('[data-nav="more"]')?.classList.toggle('active', moreActive);
  view.mount?.(root, params, query);
  layoutCharts(root);
  window.scrollTo(0, scrollKeep);
}

// Перерисовка без потери фокуса, если пользователь печатает
let rerenderQueued = false;
function softRender() {
  if (rerenderQueued) return;
  rerenderQueued = true;
  requestAnimationFrame(() => {
    rerenderQueued = false;
    // Сохраняем фокус: после перерисовки возвращаем его на то же поле
    const a = document.activeElement;
    let sel = null;
    if (a && a !== document.body && a.closest('#view')) {
      const attrs = ['data-change', 'data-act', 'data-i', 'data-field', 'data-key', 'data-day', 'name', 'id', 'value'];
      sel = a.tagName.toLowerCase() + attrs.filter((k) => a.hasAttribute(k) && !(k === 'value' && !['checkbox', 'radio'].includes(a.type)))
        .map((k) => `[${k}="${CSS.escape(a.getAttribute(k))}"]`).join('');
    }
    render();
    if (sel) {
      const el = document.querySelector(`#view ${sel}`);
      if (el) el.focus({ preventScroll: true });
    }
  });
}

function handle(evName, ev) {
  const attr = evName === 'click' ? 'act' : evName;
  const el = ev.target.closest(`[data-${attr}]`);
  if (!el) return;
  const name = el.dataset[attr];
  if (name === '__more') { toggleMore(); return; }
  if (name === '__moreClose') { toggleMore(false); return; }
  const fn = current?.actions?.[name];
  if (fn) fn(el, ev, { params: currentParams, query: currentQuery });
}

function toggleMore(force) {
  const s = document.getElementById('more-sheet');
  const open = force ?? s.hidden;
  s.hidden = !open;
}

function boot() {
  shell();
  document.addEventListener('click', (e) => handle('click', e));
  document.addEventListener('change', (e) => handle('change', e));
  document.addEventListener('input', (e) => handle('input', e));
  document.addEventListener('submit', (e) => {
    const f = e.target.closest('form[data-submit]');
    if (!f) return;
    e.preventDefault();
    current?.actions?.[f.dataset.submit]?.(f, e, { params: currentParams, query: currentQuery });
  });
  window.addEventListener('hashchange', () => { closeModal(); toggleMore(false); render(); });
  subscribe(softRender);
  render();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !window.Capacitor) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

boot();
