// Лёгкие SVG-графики без внешних библиотек (работают офлайн).
// Линии 2px, маркеры r=4 с кольцом цвета поверхности, тонкая сетка, тултип по наведению/касанию.
import { esc } from './util.js';

export const SERIES = ['#1AA6AB', '#C98A25', '#9D80F2'];
const ACCENT = '#3FD0D4';

function niceTicks(min, max, count = 4, integer = false) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  let step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || mag * 10;
  if (integer) step = Math.max(1, Math.round(step));
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const out = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(6));
  return out;
}

let chartSeq = 0;
const registry = new Map();

// Перерисовка графиков под фактическую ширину контейнера (чтобы текст не масштабировался)
export function layoutCharts(root = document) {
  root.querySelectorAll('.chart[data-cid]').forEach((el) => {
    const spec = registry.get(el.dataset.cid);
    const w = Math.round(el.clientWidth);
    if (!spec || !w || Math.abs(w - (Number(el.dataset.w) || 0)) < 4) return;
    el.dataset.w = w;
    const svg = spec.type === 'line' ? lineSvg(spec.opts, w) : barSvg(spec.opts, w);
    el.querySelector('svg').outerHTML = svg;
  });
}
let resizeT;
window.addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => layoutCharts(), 120); });

// lineChart({ series: [{ name, color, points: [{ x: label, y, tip }] }], yFmt, height, refLine: {y, label}, invertY })
export function lineChart(opts) {
  const { series, empty = 'Нет данных' } = opts;
  const all = series.flatMap((s) => s.points.map((p) => p.y)).filter((v) => v != null && !isNaN(v));
  if (!all.length) return `<div class="chart-empty">${esc(empty)}</div>`;
  const id = `c${++chartSeq}`;
  registry.set(id, { type: 'line', opts });
  if (registry.size > 200) registry.delete(registry.keys().next().value);
  const legend = series.length > 1
    ? `<div class="legend">${series.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}</span>`).join('')}</div>`
    : '';
  return `${legend}<div class="chart" data-cid="${id}">${lineSvg(opts, 640)}<div class="tip"></div></div>`;
}

function lineSvg({ series, yFmt = (v) => v, height = 200, refLine = null, invertY = false, integer = false }, W) {
  const all = series.flatMap((s) => s.points.map((p) => p.y)).filter((v) => v != null && !isNaN(v));
  const labels = series[0].points.map((p) => p.x);
  const H = height, L = 44, R = 16, T = 14, B = 26;
  let mn = Math.min(...all, refLine ? refLine.y : Infinity);
  let mx = Math.max(...all, refLine ? refLine.y : -Infinity);
  const pad = (mx - mn) * 0.12 || 1;
  const ticks = niceTicks(mn - pad, mx + pad);
  mn = ticks[0]; mx = ticks[ticks.length - 1];
  const n = labels.length;
  const xAt = (i) => (n === 1 ? L + (W - L - R) / 2 : L + (i * (W - L - R)) / (n - 1));
  const yAt = (v) => {
    const t = (v - mn) / (mx - mn || 1);
    return invertY ? T + t * (H - T - B) : H - B - t * (H - T - B);
  };
  let g = '';
  ticks.forEach((tv) => {
    const y = yAt(tv);
    g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="grid"/>`;
    g += `<text x="${L - 8}" y="${y + 4}" class="axis" text-anchor="end">${esc(yFmt(tv))}</text>`;
  });
  const every = Math.ceil(n / Math.max(2, Math.floor((W - L - R) / 64)));
  labels.forEach((lb, i) => {
    if (i % every === 0 || i === n - 1) g += `<text x="${xAt(i)}" y="${H - 6}" class="axis" text-anchor="middle">${esc(lb)}</text>`;
  });
  if (refLine) {
    const y = yAt(refLine.y);
    g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="ref"/>`;
    g += `<text x="${W - R}" y="${y - 6}" class="ref-label" text-anchor="end">${esc(refLine.label)}</text>`;
  }
  series.forEach((s) => {
    const color = s.color || ACCENT;
    const pts = s.points.map((p, i) => (p.y == null || isNaN(p.y) ? null : [xAt(i), yAt(p.y)]));
    let d = '';
    let pen = false;
    pts.forEach((p) => {
      if (!p) { pen = false; return; }
      d += `${pen ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`;
      pen = true;
    });
    if (series.length === 1 && pts.filter(Boolean).length > 1) {
      const valid = pts.filter(Boolean);
      const base = invertY ? T : H - B;
      g += `<path d="${d} L${valid[valid.length - 1][0]},${base} L${valid[0][0]},${base}Z" fill="${color}" opacity="0.1"/>`;
    }
    g += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
    pts.forEach((p, i) => {
      if (!p) return;
      const tip = s.points[i].tip || `${labels[i]}: ${yFmt(s.points[i].y)}`;
      g += `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${color}" stroke="var(--surface)" stroke-width="2"/>`;
      g += `<circle cx="${p[0]}" cy="${p[1]}" r="14" fill="transparent" class="hit" data-tip="${esc((series.length > 1 ? s.name + ' · ' : '') + tip)}"/>`;
    });
    const last = [...pts].reverse().find(Boolean);
    const lastIdx = pts.lastIndexOf(last);
    if (last && series.length === 1) {
      g += `<text x="${Math.min(last[0], W - R - 4)}" y="${last[1] - 10}" class="end-label" text-anchor="${last[0] > W - 80 ? 'end' : 'middle'}">${esc(yFmt(s.points[lastIdx].y))}</text>`;
    }
  });
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${g}</svg>`;
}

// barChart({ bars: [{ x, y, tip }], yFmt, color, height, refLine })
export function barChart(opts) {
  const { bars, empty = 'Нет данных' } = opts;
  if (!bars.length || bars.every((b) => !b.y)) return `<div class="chart-empty">${esc(empty)}</div>`;
  const id = `c${++chartSeq}`;
  registry.set(id, { type: 'bar', opts });
  return `<div class="chart" data-cid="${id}">${barSvg(opts, 640)}<div class="tip"></div></div>`;
}

function barSvg({ bars, yFmt = (v) => v, height = 200, color = ACCENT, refLine = null, integer = true }, W) {
  const H = height, L = 44, R = 16, T = 18, B = 26;
  const mx0 = Math.max(...bars.map((b) => b.y || 0), refLine ? refLine.y : 0);
  const ticks = niceTicks(0, mx0 || 1, 4, integer);
  const mx = ticks[ticks.length - 1];
  const n = bars.length;
  const slot = (W - L - R) / n;
  const bw = Math.min(24, slot * 0.6);
  const yAt = (v) => H - B - (v / mx) * (H - T - B);
  let g = '';
  ticks.forEach((tv) => {
    const y = yAt(tv);
    g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="grid"/>`;
    g += `<text x="${L - 8}" y="${y + 4}" class="axis" text-anchor="end">${esc(yFmt(tv))}</text>`;
  });
  const every = Math.ceil(n / Math.max(2, Math.floor((W - L - R) / 52)));
  bars.forEach((b, i) => {
    const cx = L + slot * i + slot / 2;
    const v = b.y || 0;
    if (v > 0) {
      const y = yAt(v);
      const h = H - B - y;
      const r = Math.min(4, h);
      g += `<path d="M${cx - bw / 2},${H - B} V${y + r} Q${cx - bw / 2},${y} ${cx - bw / 2 + r},${y} H${cx + bw / 2 - r} Q${cx + bw / 2},${y} ${cx + bw / 2},${y + r} V${H - B}Z" fill="${b.color || color}"/>`;
    }
    g += `<rect x="${L + slot * i}" y="${T}" width="${slot}" height="${H - T - B}" fill="transparent" class="hit" data-tip="${esc(b.tip || `${b.x}: ${yFmt(v)}`)}"/>`;
    if (i % every === 0 || i === n - 1) g += `<text x="${cx}" y="${H - 6}" class="axis" text-anchor="middle">${esc(b.x)}</text>`;
  });
  if (refLine) {
    const y = yAt(refLine.y);
    g += `<line x1="${L}" x2="${W - R}" y1="${y}" y2="${y}" class="ref"/>`;
    g += `<text x="${W - R}" y="${y - 6}" class="ref-label" text-anchor="end">${esc(refLine.label)}</text>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">${g}</svg>`;
}

// Тултипы: делегирование на документ
function showTip(target) {
  const chart = target.closest('.chart');
  if (!chart) return;
  const tip = chart.querySelector('.tip');
  tip.textContent = target.dataset.tip;
  const cr = chart.getBoundingClientRect();
  const tr = target.getBoundingClientRect();
  let x = tr.left + tr.width / 2 - cr.left;
  x = Math.max(60, Math.min(cr.width - 60, x));
  tip.style.left = `${x}px`;
  tip.style.top = `${Math.max(0, tr.top - cr.top - 8)}px`;
  tip.classList.add('show');
}
document.addEventListener('pointerover', (e) => { const t = e.target.closest?.('.chart .hit'); if (t) showTip(t); });
document.addEventListener('pointerout', (e) => {
  const t = e.target.closest?.('.chart .hit');
  if (t) t.closest('.chart').querySelector('.tip').classList.remove('show');
});
document.addEventListener('click', (e) => { const t = e.target.closest?.('.chart .hit'); if (t) showTip(t); });

// Кольцевой прогресс
export function ring(value, { size = 96, stroke = 8, color = ACCENT, label = '', sub = '' } = {}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value || 0));
  return `<div class="ring" style="width:${size}px;height:${size}px">
    <svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="var(--line)" stroke-width="${stroke}" fill="none"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="${color}" stroke-width="${stroke}" fill="none" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>
    <div class="ring-text"><b>${esc(label)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div></div>`;
}

// Таблица-альтернатива для графика
export function dataTable(headers, rows) {
  return `<details class="table-view"><summary>Показать таблицей</summary><div class="table-scroll"><table><thead><tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`;
}
