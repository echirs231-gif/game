import { getState, update } from '../store.js';
import { esc, isoDate, fmtDate, fmtSwim, fmtNum, parseSwim, uid, addDays, parseISO, fmtSec } from '../util.js';
import { icon, toast, openModal, confirmDialog } from '../ui.js';
import { lineChart, barChart, dataTable, SERIES } from '../charts.js';
import { header, tabs, segmented, formData, select } from './shared.js';
import { testsSorted, mainConditions, comparableKey, bestTest, insights, INSIGHT_NOTE, START_TYPES, sessionWeekKey } from '../insights.js';
import { TEST_WEEKS, GYM_EXERCISES } from '../data/workouts.js';
import { dateOfWeekDay, programProgress, weekDates } from '../plan.js';

const condLabel = (key) => {
  if (!key) return '';
  const [, start, pool] = key.split('|');
  return `${START_TYPES[start] || start}, бассейн ${pool} м`;
};

function distChart(dist) {
  const key = mainConditions(dist);
  const list = testsSorted(dist).filter((t) => comparableKey(t) === key);
  const other = testsSorted(dist).length - list.length;
  const p = getState().profile;
  return `<section class="card">
    <div class="row between"><h3>Динамика результата на ${dist} м</h3><button class="btn ghost sm" data-act="addTest" data-dist="${dist}">${icon('plus')} Результат</button></div>
    ${key ? `<p class="muted small">Сопоставимые условия: ${esc(condLabel(key))}${other ? ` · ещё ${other} в других условиях не показаны` : ''}. Меньше — лучше.</p>` : ''}
    ${lineChart({
      series: [{ name: `${dist} м`, points: list.map((t) => ({ x: fmtDate(t.date, { short: true }), y: t.time, tip: `${fmtDate(t.date, { short: true })}: ${fmtSwim(t.time)} с` })) }],
      yFmt: (v) => (dist === 100 ? fmtSwim(v) : v.toFixed(1)), invertY: true, height: 180,
      refLine: dist === 50 ? { y: Number(p.targetMax), label: `цель ${p.targetMax} с` } : null,
      empty: `Нет контрольных результатов на ${dist} м.`,
    })}
    ${list.length ? dataTable(['Дата', 'Время', 'Старт', 'Бассейн', 'Условия'], list.map((t) => [fmtDate(t.date, { year: true }), fmtSwim(t.time), START_TYPES[t.start], `${t.pool} м`, t.conditions || ''])) : ''}
  </section>`;
}

function weeklyVolume() {
  const st = getState();
  const weeks = [];
  const start = addDays(new Date(), -7 * 11);
  for (let i = 0; i < 12; i++) {
    const d = addDays(start, i * 7);
    const key = sessionWeekKey(isoDate(d));
    weeks.push({ key, label: fmtDate(key, { short: true }) });
  }
  const sums = {};
  st.sessions.forEach((s) => { const k = sessionWeekKey(s.date); sums[k] = (sums[k] || 0) + (s.distance || 0); });
  return weeks.map((w) => ({ x: w.label, y: sums[w.key] || 0, tip: `Неделя с ${w.label}: ${fmtNum(sums[w.key] || 0)} м` }));
}

function monthlyCount() {
  const st = getState();
  const now = new Date();
  const out = [];
  const names = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const n = st.sessions.filter((s) => s.date.startsWith(key)).length;
    out.push({ x: names[d.getMonth()], y: n, tip: `${names[d.getMonth()]} ${d.getFullYear()}: ${n} тренировок` });
  }
  return out;
}

function overview() {
  const st = getState();
  const pp = programProgress();
  const ins = insights();
  const prs = [25, 50, 100].map((d) => ({ d, best: bestTest(d), first: testsSorted(d)[0] }));
  const changes = [25, 50, 100].map((d) => {
    const key = mainConditions(d);
    const list = testsSorted(d).filter((t) => comparableKey(t) === key);
    if (list.length < 2) return null;
    return { d, first: list[0], last: list[list.length - 1] };
  }).filter(Boolean);
  const totalDist = st.sessions.reduce((s, x) => s + (x.distance || 0), 0);
  return `<section class="stats">
      <div class="stat"><small>Завершённых тренировок</small><b>${pp.completed}</b></div>
      <div class="stat"><small>Соблюдение программы</small><b>${pp.adherence != null ? `${Math.round(pp.adherence * 100)}%` : '—'}</b><span class="muted small">${pp.doneToDate} из ${pp.plannedToDate} на сегодня</span></div>
      <div class="stat"><small>Общая дистанция</small><b>${fmtNum(totalDist / 1000, 1)} км</b></div>
      <div class="stat"><small>Лучший результат 50 м</small><b>${prs[1].best ? `${fmtSwim(prs[1].best.time)} с` : '—'}</b></div>
    </section>
    <section class="card">
      <h3>Личные рекорды</h3>
      <div class="pr-grid">${prs.map(({ d, best }) => `<div class="pr"><small>${d} м кроль</small><b>${best ? fmtSwim(best.time) : '—'}</b><span class="muted small">${best ? `${esc(fmtDate(best.date, { year: true }))} · ${esc(START_TYPES[best.start])}` : 'нет данных'}</span></div>`).join('')}</div>
      <p class="muted small">Рекорды показаны по всем условиям; для сравнения динамики используются только сопоставимые заплывы.</p>
    </section>
    <section class="card">
      <h3>Изменение показателей</h3>
      ${changes.length ? `<ul class="plain-list">${changes.map((c) => { const diff = c.last.time - c.first.time; return `<li><span>${c.d} м: ${fmtSwim(c.first.time)} → ${fmtSwim(c.last.time)} <small class="muted">(${esc(condLabel(comparableKey(c.last)))})</small></span><b class="${diff < 0 ? 'pos' : ''}">${diff < 0 ? '−' : diff > 0 ? '+' : ''}${Math.abs(diff).toFixed(2)} с</b></li>`; }).join('')}</ul>`
        : '<p class="muted">Нужно минимум два контрольных заплыва в сопоставимых условиях.</p>'}
    </section>
    <section class="card insights"><h3>Аналитические комментарии</h3>
      ${ins.length ? `<ul>${ins.map((i) => `<li class="${i.kind}">${esc(i.text)}<small>Основание: ${esc(i.basis)}</small></li>`).join('')}</ul>` : '<p class="muted">Пока недостаточно данных для наблюдений.</p>'}
      <p class="disclaimer">${esc(INSIGHT_NOTE)}</p></section>`;
}

function swim() {
  const st = getState();
  const tests = testsSorted();
  const speeds = [25, 50, 100].map((d) => { const b = bestTest(d); return b ? { d, v: d / b.time } : null; }).filter(Boolean);
  const swimSessions = st.sessions.filter((s) => s.distance > 0);
  const avgDist = swimSessions.length ? swimSessions.reduce((s, x) => s + x.distance, 0) / swimSessions.length : 0;
  const wv = weeklyVolume();
  return `<section class="stats">
      <div class="stat"><small>Тренировок в бассейне</small><b>${swimSessions.length}</b></div>
      <div class="stat"><small>Общая дистанция</small><b>${fmtNum(swimSessions.reduce((s, x) => s + x.distance, 0))} м</b></div>
      <div class="stat"><small>Средний объём тренировки</small><b>${fmtNum(avgDist)} м</b></div>
      <div class="stat"><small>Контрольных заплывов</small><b>${tests.length}</b></div>
    </section>
    <section class="card"><h3>Средняя скорость</h3>
      ${speeds.length ? `<div class="pr-grid">${speeds.map((s) => `<div class="pr"><small>${s.d} м (лучший заплыв)</small><b>${s.v.toFixed(2)} м/с</b></div>`).join('')}</div>` : '<p class="muted">Появится после контрольных заплывов.</p>'}
      <p class="muted small">Считается по контрольным заплывам: дистанция / время. Тренировки с отдыхом для этого не используются.</p></section>
    ${distChart(50)}${distChart(100)}${distChart(25)}
    <section class="card"><h3>Объём плавания за неделю</h3>
      ${barChart({ bars: wv, yFmt: (v) => fmtNum(v), empty: 'Пока нет записанных тренировок.' })}
      ${dataTable(['Неделя с', 'Метры'], wv.map((b) => [b.x, fmtNum(b.y)]))}</section>
    <section class="card"><h3>Количество тренировок за месяц</h3>
      ${barChart({ bars: monthlyCount(), yFmt: (v) => fmtNum(v), empty: 'Пока нет записанных тренировок.' })}</section>`;
}

function gym(query) {
  const st = getState();
  const per = {};
  st.sessions.forEach((s) => (s.items || []).filter((i) => i.kind === 'gym').forEach((i) => {
    const p = per[i.ex] || (per[i.ex] = { sessions: 0, sets: 0, reps: 0, maxW: null, hist: [] });
    const done = i.sets.filter((x) => x.status === 'done');
    if (!done.length) return;
    p.sessions++;
    p.sets += done.length;
    p.reps += done.reduce((a, x) => a + (x.reps || 0), 0);
    const w = done.map((x) => x.weight).filter((x) => x != null && !isNaN(x));
    const mw = w.length ? Math.max(...w) : null;
    if (mw != null) p.maxW = Math.max(p.maxW ?? 0, mw);
    p.hist.push({ date: s.date, sets: done.length, reps: done.reduce((a, x) => a + (x.reps || 0), 0), w: mw });
  }));
  const ids = Object.keys(per);
  const sel = query.ex && per[query.ex] ? query.ex : ids[0];
  const h = sel ? per[sel].hist : [];
  return `<section class="stats">
      <div class="stat"><small>Упражнений выполнено</small><b>${ids.length}</b></div>
      <div class="stat"><small>Подходов всего</small><b>${ids.reduce((a, k) => a + per[k].sets, 0)}</b></div>
      <div class="stat"><small>Повторений записано</small><b>${ids.reduce((a, k) => a + per[k].reps, 0)}</b></div>
    </section>
    <section class="card"><h3>Упражнения</h3>
      ${ids.length ? `<div class="table-scroll"><table><thead><tr><th>Упражнение</th><th>Тренировок</th><th>Подходов</th><th>Повторений</th><th>Макс. вес</th></tr></thead><tbody>
      ${ids.map((k) => `<tr class="${k === sel ? 'sel' : ''}"><td><a class="link" href="#/analytics?tab=gym&ex=${k}">${esc(GYM_EXERCISES[k]?.name || k)}</a></td><td>${per[k].sessions}</td><td>${per[k].sets}</td><td>${per[k].reps || '—'}</td><td>${per[k].maxW != null ? `${per[k].maxW} кг` : '—'}</td></tr>`).join('')}</tbody></table></div>`
        : '<p class="muted">Данные появятся после силовых тренировок в Live Training.</p>'}
    </section>
    ${sel ? `<section class="card"><h3>Динамика: ${esc(GYM_EXERCISES[sel]?.name || sel)}</h3>
      ${h.some((x) => x.w != null) ? `<h4>Рабочий вес, кг</h4>${lineChart({ series: [{ name: 'Вес', points: h.map((x) => ({ x: fmtDate(x.date, { short: true }), y: x.w })) }], yFmt: (v) => fmtNum(v, 1), height: 160 })}` : '<p class="muted small">Вес не записывался (запись веса включает тренер для каждого упражнения).</p>'}
      <h4>Повторений за тренировку</h4>${barChart({ bars: h.map((x) => ({ x: fmtDate(x.date, { short: true }), y: x.reps })), height: 160, empty: 'Повторения не записывались.' })}
      <p class="muted small">Сопротивление не увеличивается автоматически — решения о весе принимает тренер или специалист.</p></section>` : ''}`;
}

function testsTab() {
  const list = testsSorted().slice().reverse();
  const today = isoDate();
  return `<section class="card">
      <div class="row between"><h3>Контрольные тесты</h3><button class="btn primary sm" data-act="addTest" data-dist="50">${icon('plus')} Записать результат</button></div>
      <p class="muted small">Основной тест — 50 м кролем, дополнительные — 25 и 100 м. Сравниваются только результаты в сопоставимых условиях (тот же способ старта и длина бассейна). Приложение не создаёт результатов само.</p>
      <div class="test-plan">${TEST_WEEKS.map((w) => {
        const dates = weekDates(w).map(isoDate);
        const has = getState().tests.some((t) => dates.includes(t.date));
        const d = dateOfWeekDay(w, 1);
        return `<div class="tp ${has ? 'done' : isoDate(d) < today ? 'missed' : ''}"><b>${w === 1 ? 'Старт' : `Неделя ${w}`}</b><small>${fmtDate(d, { short: true })}</small><span>${has ? 'выполнен' : '—'}</span></div>`;
      }).join('')}</div>
    </section>
    <section class="card"><h3>Все результаты</h3>
      ${list.length ? `<div class="table-scroll"><table><thead><tr><th>Дата</th><th>Дистанция</th><th>Время</th><th>Старт</th><th>Бассейн</th><th>Условия</th><th></th></tr></thead><tbody>
        ${list.map((t) => `<tr><td>${esc(fmtDate(t.date, { year: true }))}</td><td>${t.distance} м</td><td><b>${fmtSwim(t.time)}</b></td><td>${esc(START_TYPES[t.start])}</td><td>${t.pool} м</td><td>${esc(t.conditions || '')}${t.note ? `<br><small class="muted">${esc(t.note)}</small>` : ''}</td><td><button class="icon-btn danger" data-act="delTest" data-id="${t.id}" aria-label="Удалить">${icon('trash')}</button></td></tr>`).join('')}
      </tbody></table></div>` : '<p class="muted">Результатов пока нет. Запиши стартовый тест на 50 м.</p>'}
    </section>`;
}

export function render(params, query) {
  const tab = query.tab || 'overview';
  const body = tab === 'swim' ? swim() : tab === 'gym' ? gym(query) : tab === 'tests' ? testsTab() : overview();
  return `${header('Performance Analytics', 'Отслеживание спортивного прогресса')}
    ${tabs([['overview', 'Обзор'], ['swim', 'Плавание'], ['gym', 'Зал'], ['tests', 'Контрольные тесты']], tab, '#/analytics')}
    ${body}`;
}

export function mount(root, params, query) {
  if (query.add) {
    history.replaceState(null, '', location.hash.replace(/&?add=\d+/, ''));
    addTestModal(Number(query.add));
  }
}

function addTestModal(dist = 50) {
  const p = getState().profile;
  const last = testsSorted(dist).slice(-1)[0];
  openModal(`<h3>Контрольный результат</h3>
    <form id="test-form" class="form">
      <div class="grid-2 tight">
        <label class="field"><span>Дата</span><input type="date" name="date" value="${isoDate()}" max="${isoDate()}" required></label>
        <label class="field"><span>Дистанция</span>${select('distance', [[25, '25 м'], [50, '50 м'], [100, '100 м']], dist)}</label>
      </div>
      <label class="field"><span>Время (сек или мм:сс.сс)</span><input name="time" inputmode="decimal" placeholder="${dist === 100 ? '1:05.30' : '29.84'}" required></label>
      <label class="field"><span>Способ старта</span>${segmented('start', Object.entries(START_TYPES), last?.start || 'block')}</label>
      <label class="field"><span>Длина бассейна, м</span>${select('pool', [[25, '25 м'], [50, '50 м']], last?.pool || p.poolLength)}</label>
      <label class="field"><span>Условия измерения</span><input name="conditions" placeholder="Ручной секундомер, тренер; после разминки 600 м" value="${esc(last?.conditions || '')}"></label>
      <label class="field"><span>Заметка</span><input name="note" placeholder="Самочувствие, особенности"></label>
      <p class="muted small" id="test-err" role="alert"></p>
      <div class="row end gap"><button type="button" class="btn ghost" data-mact="__close">Отмена</button><button type="button" class="btn primary" data-mact="save">Сохранить</button></div>
    </form>`, {
    save: (_, __, close) => {
      const f = formData(document.getElementById('test-form'));
      const time = parseSwim(f.time);
      const d = Number(f.distance);
      const err = document.getElementById('test-err');
      if (!f.date) { err.textContent = 'Укажите дату.'; return; }
      if (!time || isNaN(time) || time < d * 0.3 || time > d * 4) { err.textContent = 'Проверьте время: введите, например, 29.84 или 1:05.30.'; return; }
      update((s) => { s.tests.push({ id: uid(), date: f.date, distance: d, time, start: f.start, pool: Number(f.pool), conditions: f.conditions, note: f.note, created: Date.now() }); });
      close();
      toast('Результат сохранён');
    },
  });
}

export const actions = {
  addTest: (el) => addTestModal(Number(el.dataset.dist) || 50),
  delTest: async (el) => {
    if (!(await confirmDialog('Удалить результат?', 'Запись контрольного заплыва будет удалена.', 'Удалить', true))) return;
    update((s) => { s.tests = s.tests.filter((t) => t.id !== el.dataset.id); });
  },
};
