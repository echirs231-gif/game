import { getState } from '../store.js';
import { esc, isoDate, fmtDate, fmtSwim, fmtNum, DAY_SHORT, weekday, plural, addDays } from '../util.js';
import { icon } from '../ui.js';
import { lineChart, ring } from '../charts.js';
import {
  currentWeek, phaseOf, programStatus, dayTemplates, weekFactor, templateSummary, isDone, weekDates,
  nextTraining, programProgress, TOTAL_WEEKS, isLightWeek, isTestWeek, sessionsOn,
} from '../plan.js';
import { testsSorted, mainConditions, comparableKey, insights, INSIGHT_NOTE } from '../insights.js';
import { RECOVERY_TIPS } from '../data/education.js';
import { DAY_FOCUS, GYM_EXERCISES } from '../data/workouts.js';
import { readinessBanner, nutritionHint, todayRecovery, FEEL, FATIGUE, STATUS } from './shared.js';
import { dayTotals, dayEntries, entryMacros, r0 } from '../nutrition.js';
import { MEALS } from '../data/foods.js';

export function current50() {
  const st = getState();
  const t50 = testsSorted(50);
  if (t50.length) return { time: t50[t50.length - 1].time, source: `контрольный заплыв ${fmtDate(t50[t50.length - 1].date, { short: true })}` };
  return { time: Number(st.profile.current50), source: 'оценка из профиля' };
}

function goalLane(cur, tMin, tMax) {
  // Где окажется пловец с текущим результатом в момент, когда пловец с целевым результатом касается стенки
  const posFast = (50 * tMin) / cur;
  const posSlow = (50 * tMax) / cur;
  const reached = cur <= tMax;
  const W = 600, x = (m) => 20 + (m / 50) * (W - 40);
  const marks = [0, 10, 20, 25, 30, 40, 50].map((m) => `<line x1="${x(m)}" x2="${x(m)}" y1="${m === 25 ? 14 : 22}" y2="${m === 25 ? 86 : 78}" class="lane-tick ${m === 25 ? 'mid' : ''}"/><text x="${x(m)}" y="104" text-anchor="middle" class="axis">${m}</text>`).join('');
  const buoys = Array.from({ length: 31 }, (_, i) => `<circle cx="${20 + i * ((W - 40) / 30)}" cy="10" r="3" class="buoy ${i % 5 === 0 ? 'b2' : ''}"/><circle cx="${20 + i * ((W - 40) / 30)}" cy="90" r="3" class="buoy ${i % 5 === 0 ? 'b2' : ''}"/>`).join('');
  const band = reached ? '' : `<rect x="${x(Math.min(posFast, 50))}" y="30" width="${Math.max(2, x(Math.min(posSlow, 50)) - x(Math.min(posFast, 50)))}" height="40" rx="6" class="lane-band"/>`;
  const curX = x(reached ? 50 : (posFast + posSlow) / 2);
  return `<svg class="lane" viewBox="0 0 ${W} 112" role="img" aria-label="Дорожка 50 метров">
      <rect x="20" y="18" width="${W - 40}" height="64" rx="4" class="lane-water"/>${buoys}${marks}${band}
      <line x1="${x(50)}" x2="${x(50)}" y1="18" y2="82" class="lane-finish"/>
      <circle cx="${x(50)}" cy="50" r="7" class="swimmer target"/>
      <circle cx="${curX}" cy="50" r="7" class="swimmer current"/>
    </svg>
    <p class="lane-caption">${reached
      ? 'Текущий результат уже в целевом диапазоне. Обсуди с тренером дальнейшие задачи.'
      : `Когда пловец с целевым временем ${tMin}–${tMax} с касается финиша, пловец с текущим результатом ${fmtSwim(cur)} с находится примерно на отметке <b>${fmtNum(posFast, 1)}–${fmtNum(posSlow, 1)} м</b>. Разница — около ${fmtNum(50 - posSlow, 1)}–${fmtNum(50 - posFast, 1)} м.`}</p>`;
}

function todayCard(today) {
  const iso = isoDate(today);
  const tpls = dayTemplates(today);
  const week = currentWeek();
  const factor = weekFactor(week);
  const st = getState();
  if (st.live) {
    return `<section class="card today live-active"><h2>Today's Training</h2><p>Тренировка в процессе: <b>${esc(st.live.title)}</b>.</p><a class="btn primary big" href="#/live">${icon('play')} Продолжить тренировку</a></section>`;
  }
  if (!tpls.length) {
    return `<section class="card today rest"><h2>Rest Day</h2><p class="lead">Сегодня день восстановления.</p>
      <ul class="tips">${RECOVERY_TIPS.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      <a class="btn ghost" href="#/recovery">${icon('heart')} Отметить самочувствие</a></section>`;
  }
  const allDone = tpls.every((t) => isDone(iso, t.id));
  const totals = tpls.map((t) => templateSummary(t, factor));
  const vol = totals.reduce((s, x) => s + x.volume, 0);
  const dur = tpls.reduce((s, t) => s + (Number(t.duration) || 0), 0);
  const type = tpls.map((t) => (t.kind === 'gym' ? 'Зал' : 'Бассейн')).join(' → ');
  return `<section class="card today">
    <div class="today-head"><h2>Today's Training</h2>${factor < 1 ? `<span class="chip">Облегчённая неделя · ${Math.round(factor * 100)}%</span>` : ''}</div>
    <h3 class="today-title">${tpls.map((t) => esc(t.title)).join(' + ')}</h3>
    <p class="muted">${esc(tpls.map((t) => t.subtitle).join(' · '))}</p>
    <div class="facts"><div><small>Тип</small><b>${type}</b></div><div><small>Время</small><b>≈ ${dur} мин</b></div><div><small>Объём плавания</small><b>${fmtNum(vol)} м</b></div></div>
    ${tpls.map((t, i) => `<div class="today-block"><h4>${t.kind === 'gym' ? icon('dumbbell') : icon('wave')} ${esc(t.subtitle)}</h4>
      <ol class="mini-list">${totals[i].items.map((it) => `<li><span>${esc(t.kind === 'gym' ? exName(it.ex) : it.name)}</span><b>${t.kind === 'swim' ? (it.reps > 1 ? `${it.reps}×${it.dist}` : `${it.dist}`) + ' м' : `${it.sets}×${esc(it.reps)}`}</b></li>`).join('')}</ol></div>`).join('')}
    ${allDone ? `<p class="done-note">${icon('check')} Тренировка на сегодня выполнена и сохранена.</p>` : `<a class="btn primary big" href="#/live?start=today">${icon('play')} Start Training</a>`}
  </section>`;
}

const exName = (id) => GYM_EXERCISES[id]?.name || id;

function weekStrip() {
  const w = currentWeek();
  const today = isoDate();
  return `<div class="week-strip">${weekDates(w).map((d) => {
    const iso = isoDate(d);
    const tpls = dayTemplates(d);
    const done = tpls.length && tpls.every((t) => isDone(iso, t.id));
    const partial = !done && sessionsOn(iso).length > 0;
    const missed = tpls.length && !done && !partial && iso < today;
    return `<a href="#/planner/week/${w}" class="ws-day ${iso === today ? 'today' : ''} ${tpls.length ? 'train' : 'rest'} ${done ? 'done' : ''} ${missed ? 'missed' : ''}">
      <small>${DAY_SHORT[weekday(d)]}</small><b>${d.getDate()}</b>
      <span class="ws-icons">${tpls.length ? tpls.map((t) => (t.kind === 'gym' ? icon('dumbbell') : icon('wave'))).join('') : '<i class="dot"></i>'}</span>
      <span class="ws-state">${done ? 'готово' : partial ? 'частично' : missed ? 'пропуск' : tpls.length ? '' : 'отдых'}</span></a>`;
  }).join('')}</div>`;
}

export function render() {
  const st = getState();
  const p = st.profile;
  const now = new Date();
  const status = programStatus();
  const week = currentWeek();
  const phase = phaseOf(week);
  const cur = current50();
  const pp = programProgress();
  const totalDist = st.sessions.reduce((s, x) => s + (x.distance || 0), 0);
  const elapsed = status === 'before' ? 0 : status === 'after' ? 1 : (week - 1 + (weekday(now) / 7)) / TOTAL_WEEKS;

  // Динамика 50 м — только сопоставимые условия
  const key = mainConditions(50);
  const t50 = testsSorted(50).filter((t) => comparableKey(t) === key);
  const nxt = nextTraining(addDays(now, 1));
  const tpls = dayTemplates(now);
  const hint = nutritionHint(tpls);
  const rec = todayRecovery();
  const todayIso = isoDate();
  const nt = dayTotals(todayIso);
  const lastEntries = dayEntries(todayIso).slice(-4).reverse();
  const ins = insights().slice(0, 3);
  const recDays = Object.entries(st.recovery).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 7);
  const sleepAvg = recDays.filter(([, r]) => r.sleep).reduce((s, [, r], _, arr) => s + Number(r.sleep) / arr.length, 0);
  const recentTests = testsSorted().slice(-3).reverse();
  const recentSessions = st.sessions.slice(-3).reverse();

  return `
  <header class="hero">
    <div>
      <h1 class="wordmark">SWIM PERFORMANCE</h1>
      <p class="tagline">Your personal swimming performance system.</p>
    </div>
    <div class="hero-meta">
      <span>${fmtDate(now)}</span>
      <span>${status === 'before' ? 'Программа ещё не началась' : status === 'after' ? 'Программа 20 недель завершена' : `Неделя ${week} из ${TOTAL_WEEKS} · ${phase.name}`}</span>
      ${isLightWeek(week) && status === 'active' ? '<span class="chip">Облегчённая неделя</span>' : ''}
      ${isTestWeek(week) && status === 'active' ? '<span class="chip accent">Контрольная неделя</span>' : ''}
    </div>
  </header>
  ${readinessBanner()}
  <section class="card goal">
    <div class="goal-head">
      <h2>50M Freestyle Goal</h2>
      <a href="#/analytics?tab=tests" class="link small">Контрольные тесты</a>
    </div>
    <div class="goal-nums">
      <div><small>Current</small><b class="num">${fmtSwim(cur.time)}<i>sec</i></b><span class="muted small">${esc(cur.source)}</span></div>
      <div><small>Target</small><b class="num accent">${p.targetMin}–${p.targetMax}<i>sec</i></b><span class="muted small">целевой ориентир</span></div>
    </div>
    ${goalLane(cur.time, Number(p.targetMin), Number(p.targetMax))}
    <div class="goal-chart">
      <h4>Динамика результата на 50 м</h4>
      ${t50.length ? lineChart({ series: [{ name: '50 м', points: t50.map((t) => ({ x: fmtDate(t.date, { short: true }), y: t.time, tip: `${fmtDate(t.date, { short: true })}: ${fmtSwim(t.time)} с` })) }], yFmt: (v) => v.toFixed(1), height: 150, invertY: true, refLine: { y: Number(p.targetMax), label: `цель ${p.targetMax} с` } })
        : `<div class="chart-empty">Здесь появится график после первого контрольного заплыва. <a class="link" href="#/analytics?tab=tests&add=50">Записать результат</a></div>`}
    </div>
    <p class="disclaimer">Цель — ориентир, а не гарантированный результат. Прогресс зависит от многих факторов, включая рост и восстановление.</p>
  </section>

  <section class="stats">
    <div class="stat"><small>Текущий результат 50 м</small><b>${fmtSwim(cur.time)} с</b></div>
    <div class="stat"><small>Целевой результат</small><b>${p.targetMin}–${p.targetMax} с</b></div>
    <div class="stat"><small>Пройдено тренировок</small><b>${pp.completed}</b></div>
    <div class="stat"><small>Текущая неделя</small><b>${status === 'active' ? `${week} / ${TOTAL_WEEKS}` : status === 'before' ? '—' : 'завершено'}</b><span class="muted small">${status === 'active' ? esc(phase.ru) : ''}</span></div>
    <div class="stat stat-ring">${ring(elapsed, { size: 64, stroke: 6, label: `${Math.round(elapsed * 100)}%` })}<div><small>Прогресс 20 недель</small><span class="muted small">${pp.adherence != null ? `выполнено ${Math.round(pp.adherence * 100)}% занятий` : 'по календарю'}</span></div></div>
    <div class="stat"><small>Общий объём плавания</small><b>${fmtNum(totalDist / 1000, 1)} км</b></div>
  </section>

  <div class="grid-2">
    ${todayCard(now)}
    <div class="stack">
      <section class="card">
        <h3>Следующая тренировка</h3>
        ${nxt ? `<p><b>${esc(nxt.tpls.map((t) => t.title).join(' + '))}</b></p><p class="muted">${esc(fmtDate(nxt.date))}, ${esc(DAY_FOCUS[weekday(nxt.date)])}</p>` : '<p class="muted">Нет запланированных тренировок.</p>'}
      </section>
      <section class="card">
        <div class="row between"><h3>Неделя</h3><a class="link small" href="#/planner/week/${week}">План недели</a></div>
        ${weekStrip()}
      </section>
      <section class="card hint">
        <h3>${icon('food')} ${esc(hint.title)}</h3>
        <p>${esc(hint.text)}</p>
        <a class="link small" href="#/nutrition?tab=learn&topic=${hint.topic}">Подробнее о питании</a>
      </section>
    </div>
  </div>

  <div class="grid-3">
    <section class="card">
      <div class="row between"><h3>Последние результаты</h3><a class="link small" href="#/analytics">Аналитика</a></div>
      ${recentTests.length || recentSessions.length ? `<ul class="plain-list">
        ${recentTests.map((t) => `<li><span>${t.distance} м · ${esc(fmtDate(t.date, { short: true }))}</span><b>${fmtSwim(t.time)} с</b></li>`).join('')}
        ${recentSessions.map((s) => `<li><span>${esc(s.title)} · ${esc(fmtDate(s.date, { short: true }))}</span><b>${s.distance ? `${fmtNum(s.distance)} м` : `${s.setsDone || 0} подх.`}</b></li>`).join('')}
      </ul>` : '<p class="muted">Пока нет записей. Результаты появятся после тренировок и контрольных заплывов.</p>'}
    </section>
    <section class="card">
      <div class="row between"><h3>Питание сегодня</h3><a class="link small" href="#/nutrition">Дневник</a></div>
      ${nt.count ? `<div class="macro-mini"><span><b>${r0(nt.p)}</b> г белки</span><span><b>${r0(nt.f)}</b> г жиры</span><span><b>${r0(nt.c)}</b> г углеводы</span></div>
        <ul class="plain-list">${lastEntries.map((e) => { const m = entryMacros(e); return `<li><span>${esc(m.food?.name || 'Продукт удалён')}</span><small class="muted">${esc(MEALS.find((x) => x.id === e.meal)?.name || '')}</small></li>`; }).join('')}</ul>`
        : '<p class="muted">Записей за сегодня нет.</p>'}
      <p class="muted small">${icon('drop')} Вода: ${fmtNum(nt.water)} мл</p>
    </section>
    <section class="card">
      <div class="row between"><h3>Восстановление</h3><a class="link small" href="#/recovery">Отметить</a></div>
      ${rec ? `<ul class="plain-list"><li><span>Сон</span><b>${rec.sleep ? `${rec.sleep} ч` : '—'}</b></li><li><span>Самочувствие</span><b>${FEEL[rec.feeling] || '—'}</b></li><li><span>Усталость</span><b>${FATIGUE[rec.fatigue] || '—'}</b></li><li><span>Состояние</span><b>${STATUS[rec.status] || '—'}</b></li></ul>`
        : '<p class="muted">Сегодня ещё нет отметки о самочувствии.</p>'}
      ${recDays.length ? `<p class="muted small">Средний сон за ${recDays.length} ${plural(recDays.length, 'запись', 'записи', 'записей')}: ${fmtNum(sleepAvg, 1)} ч</p>` : ''}
    </section>
  </div>

  ${ins.length ? `<section class="card insights"><h3>Наблюдения</h3><ul>${ins.map((i) => `<li class="${i.kind}">${esc(i.text)}</li>`).join('')}</ul><p class="disclaimer">${esc(INSIGHT_NOTE)}</p></section>` : ''}
  `;
}
