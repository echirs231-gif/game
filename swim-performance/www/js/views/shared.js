import { getState } from '../store.js';
import { esc, isoDate, fmtNum } from '../util.js';
import { icon } from '../ui.js';
import { PARTS, INTENSITY, GYM_EXERCISES } from '../data/workouts.js';
import { scaledItems, swimTotal, gymVisibleItems } from '../plan.js';

export const APPROVAL = {
  pending: { label: 'Требует согласования', cls: 'warn' },
  approved: { label: 'Согласовано специалистом', cls: 'ok' },
  modified: { label: 'Согласовано с изменениями', cls: 'ok' },
  excluded: { label: 'Исключено специалистом', cls: 'bad' },
};

export function header(title, sub = '', right = '') {
  return `<header class="page-head"><div><h1>${esc(title)}</h1>${sub ? `<p class="muted">${esc(sub)}</p>` : ''}</div>${right ? `<div class="page-head-right">${right}</div>` : ''}</header>`;
}

export function tabs(items, active, base) {
  return `<div class="tabs" role="tablist">${items.map(([id, label]) => `<a role="tab" href="${base}?tab=${id}" class="${id === active ? 'active' : ''}" aria-selected="${id === active}">${esc(label)}</a>`).join('')}</div>`;
}

export const restText = (it) => (it.rest ? `${it.rest}${it.restMax ? `–${it.restMax}` : ''} сек` : '—');

export function swimTable(tpl, factor = 1, { compact = false } = {}) {
  const items = scaledItems(tpl, factor);
  const total = swimTotal(items);
  let html = '';
  Object.keys(PARTS).forEach((part) => {
    const list = items.filter((i) => i.part === part);
    html += `<div class="part"><h4>${PARTS[part]}</h4>`;
    if (!list.length) { html += '<p class="muted small">Не предусмотрена в этой тренировке.</p></div>'; return; }
    html += `<ul class="ex-list">${list.map((it) => {
      const vol = it.reps * it.dist;
      const changed = it.baseReps !== undefined && it.baseReps !== it.reps;
      return `<li><div class="ex-main"><span class="ex-name">${esc(it.name)}</span>
        ${compact ? '' : `<span class="tag ${it.intensity}">${INTENSITY[it.intensity]?.label || ''}</span>`}</div>
        <div class="ex-meta"><b>${it.reps > 1 ? `${it.reps} × ${it.dist} м` : `${it.dist} м`}</b>${changed ? `<s class="muted small">${it.baseReps} ×</s>` : ''}
        <span class="muted">отдых ${restText(it)}</span><span class="vol">${vol} м</span></div></li>`;
    }).join('')}</ul></div>`;
  });
  html += `<div class="total-row"><span>Итого (сумма упражнений)</span><b>${fmtNum(total)} м</b></div>`;
  return html;
}

export function gymTable(tpl, factor = 1) {
  const st = getState();
  const items = gymVisibleItems(scaledItems(tpl, factor));
  const hidden = tpl.items.length - items.length;
  return `<ul class="ex-list">${items.map((it) => {
    const ex = GYM_EXERCISES[it.ex];
    const ap = APPROVAL[st.approvals[it.ex]?.status || 'pending'];
    return `<li><div class="ex-main"><a class="ex-name link" href="#/lab/gym/${it.ex}">${esc(ex?.name || it.ex)}</a>
      <span class="chip ${ap.cls}">${ap.label}</span></div>
      <div class="ex-meta"><b>${it.sets} × ${esc(it.reps)}</b>${it.baseSets !== it.sets ? `<s class="muted small">${it.baseSets} подх.</s>` : ''}<span class="muted">отдых ${restText(it)}</span></div></li>`;
  }).join('')}</ul>${hidden ? `<p class="muted small">${hidden} упр. скрыто (исключено специалистом или не согласовано — см. настройки профиля).</p>` : ''}`;
}

// Состояние восстановления на сегодня
export function todayRecovery() { return getState().recovery[isoDate()] || null; }

export function readinessBanner() {
  const r = todayRecovery();
  if (!r) return '';
  if (r.pain || r.status === 'coach' || r.fatigue === 'high') {
    const reasons = [r.pain && 'отмечена боль', r.fatigue === 'high' && 'высокая усталость', r.status === 'coach' && 'нужна консультация тренера'].filter(Boolean).join(', ');
    return `<div class="banner bad" role="alert">${icon('alert')}<div><b>Сегодня ${esc(reasons)}.</b>
      <p>Сообщи тренеру или врачу перед тренировкой и не выполняй нагрузку, которая вызывает боль. Приложение не ставит диагнозов.</p></div></div>`;
  }
  if (r.status === 'light') {
    return `<div class="banner warn">${icon('alert')}<div><b>Отмечено: нужна облегчённая нагрузка.</b><p>Обсуди с тренером сокращённый вариант. В Live Training можно пропускать упражнения и менять дистанцию.</p></div></div>`;
  }
  return '';
}

// Подсказка питания, связанная с тренировочным днём
export function nutritionHint(tpls) {
  const kinds = tpls.map((t) => t.kind);
  if (kinds.includes('gym') && kinds.includes('swim')) {
    return { title: 'День двойной нагрузки', text: 'Сначала зал, затем бассейн. Полноценный приём пищи за 2–3 часа до зала, между залом и бассейном — вода и лёгкий перекус (банан, йогурт), после бассейна — полноценная еда с белком и углеводами.', topic: 'double' };
  }
  if (kinds.includes('swim')) {
    return { title: 'Тренировочный день', text: 'До бассейна — приём пищи за 2–3 часа или лёгкий перекус за 30–60 минут. После — еда с белком и углеводами в течение 1–2 часов.', topic: 'before' };
  }
  return { title: 'День отдыха', text: 'Регулярное полноценное питание помогает восстановлению: завтрак, обед, ужин и перекусы, как обычно. Не «экономь» на еде в день отдыха.', topic: 'rest' };
}

export function empty(text, cta = '') {
  return `<div class="empty"><p>${esc(text)}</p>${cta}</div>`;
}

export function fieldRow(label, inner, hint = '') {
  return `<label class="field"><span>${esc(label)}</span>${inner}${hint ? `<small class="muted">${esc(hint)}</small>` : ''}</label>`;
}

export function select(name, options, value, attrs = '') {
  return `<select name="${name}" ${attrs}>${options.map(([v, l]) => `<option value="${esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
}

export function segmented(name, options, value) {
  return `<div class="seg" role="radiogroup">${options.map(([v, l]) => `<label class="${String(v) === String(value) ? 'on' : ''}"><input type="radio" name="${name}" value="${esc(v)}" ${String(v) === String(value) ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
}

export function formData(form) {
  const o = {};
  new FormData(form).forEach((v, k) => { o[k] = v; });
  return o;
}

export const FEEL = { good: 'Хорошее', normal: 'Нормальное', bad: 'Плохое' };
export const FATIGUE = { low: 'Низкая', medium: 'Средняя', high: 'Высокая' };
export const STATUS = { ready: 'Готов к тренировке', light: 'Нужна облегчённая нагрузка', coach: 'Нужна консультация тренера' };
