// Аналитические комментарии на основе записей пользователя.
// Это наблюдения, а не прогнозы и не медицинские заключения.
import { getState } from './store.js';
import { isoDate, addDays, fmtSwim, fmtNum, parseISO } from './util.js';
import { currentWeek, isTestWeek, weekDates, programStatus, programProgress } from './plan.js';

export const START_TYPES = { block: 'Со стартовой тумбы', water: 'Из воды (от стенки)' };

export const comparableKey = (t) => `${t.distance}|${t.start}|${t.pool}`;

export function testsSorted(distance) {
  return getState().tests.filter((t) => !distance || t.distance === distance)
    .slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.created || 0) - (b.created || 0)));
}

export function bestTest(distance, key) {
  const list = testsSorted(distance).filter((t) => !key || comparableKey(t) === key);
  return list.reduce((best, t) => (!best || t.time < best.time ? t : best), null);
}

// Преобладающие условия измерения для дистанции — по ним строится график
export function mainConditions(distance) {
  const counts = {};
  testsSorted(distance).forEach((t) => { const k = comparableKey(t); counts[k] = (counts[k] || 0) + 1; });
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}

function lastNDays(n) {
  const today = new Date();
  return { from: isoDate(addDays(today, -n + 1)), to: isoDate(today) };
}

export function insights() {
  const st = getState();
  const out = [];
  const sessions = st.sessions;

  // 1. Контрольные результаты (только сопоставимые условия)
  [50, 25, 100].forEach((dist) => {
    const list = testsSorted(dist);
    if (list.length < 2) return;
    const last = list[list.length - 1];
    const prev = [...list].slice(0, -1).reverse().find((t) => comparableKey(t) === comparableKey(last));
    if (!prev) {
      if (dist === 50) out.push({ kind: 'info', text: `Последний заплыв на ${dist} м проведён в других условиях (старт или бассейн), чем предыдущие. Для сравнения нужен заплыв в сопоставимых условиях.`, basis: 'Контрольные тесты' });
      return;
    }
    const diff = last.time - prev.time;
    if (diff < 0) {
      out.push({ kind: 'positive', text: `Твой результат на ${dist} м улучшился относительно предыдущего контрольного заплыва: ${fmtSwim(last.time)} против ${fmtSwim(prev.time)} (−${Math.abs(diff).toFixed(2)} с) в сопоставимых условиях.`, basis: `Тесты от ${last.date} и ${prev.date}` });
    } else if (diff > 0) {
      out.push({ kind: 'info', text: `Последний результат на ${dist} м (${fmtSwim(last.time)}) медленнее предыдущего (${fmtSwim(prev.time)}). Отдельный заплыв зависит от сна, усталости и условий — обсуди это с тренером, не делай выводов по одному замеру.`, basis: `Тесты от ${last.date} и ${prev.date}` });
    } else {
      out.push({ kind: 'info', text: `Результат на ${dist} м повторил предыдущий: ${fmtSwim(last.time)}.`, basis: 'Контрольные тесты' });
    }
  });

  if (!st.tests.some((t) => t.distance === 50)) {
    out.push({ kind: 'info', text: 'Пока нет записанных контрольных заплывов на 50 м. Стартовый тест поможет отслеживать реальный прогресс — запиши его в Performance Analytics.', basis: 'Контрольные тесты' });
  }

  // 2. Регулярность тренировок: 14 дней против предыдущих 14
  const a = lastNDays(14);
  const b = { from: isoDate(addDays(new Date(), -27)), to: isoDate(addDays(new Date(), -14)) };
  const inRange = (r) => sessions.filter((s) => s.date >= r.from && s.date <= r.to).length;
  const cur = inRange(a), prev = inRange(b);
  if (prev >= 2 && cur < prev) {
    out.push({ kind: 'attention', text: `За последние две недели количество выполненных тренировок снизилось: ${cur} против ${prev} в предыдущие две недели.`, basis: 'Журнал тренировок' });
  } else if (cur > 0 && cur >= prev && prev > 0) {
    out.push({ kind: 'positive', text: `За последние две недели — ${cur} тренировок, регулярность сохраняется.`, basis: 'Журнал тренировок' });
  }

  // 3. Усталость
  const recent = sessions.slice(-6);
  const highFatigue = recent.filter((s) => s.fatigue === 'high').length;
  const recDays = Object.entries(st.recovery).filter(([d]) => d >= isoDate(addDays(new Date(), -10)));
  const recHigh = recDays.filter(([, r]) => r.fatigue === 'high').length;
  if (highFatigue >= 2 || recHigh >= 2) {
    out.push({ kind: 'attention', text: 'Ты отмечал повышенную усталость в нескольких записях. Обсуди нагрузку с тренером — тренировка через выраженную усталость не ускоряет прогресс.', basis: 'Отметки после тренировок и в Recovery' });
  }

  // 4. Боль
  const painRecent = recDays.some(([, r]) => r.pain) || sessions.filter((s) => s.date >= isoDate(addDays(new Date(), -10))).some((s) => s.pain);
  if (painRecent) {
    out.push({ kind: 'attention', text: 'За последние дни была отметка о боли. Сообщи тренеру или врачу и не продолжай нагрузку, которая её вызывает. Приложение не оценивает причину боли.', basis: 'Recovery и отметки после тренировок' });
  }

  // 5. Сон
  const sleeps = recDays.map(([, r]) => Number(r.sleep)).filter((v) => v > 0);
  if (sleeps.length >= 3) {
    const avg = sleeps.reduce((s, v) => s + v, 0) / sleeps.length;
    if (avg < 8) out.push({ kind: 'info', text: `Средний сон по последним записям — ${fmtNum(avg, 1)} ч. Подросткам обычно рекомендуют 8–10 часов; сон — важная часть восстановления.`, basis: `${sleeps.length} записей в Recovery` });
  }

  // 6. Соблюдение программы
  const pp = programProgress();
  if (pp.plannedToDate >= 4 && pp.adherence != null) {
    const pct = Math.round(pp.adherence * 100);
    out.push({ kind: pct >= 75 ? 'positive' : 'info', text: `Выполнено ${pp.doneToDate} из ${pp.plannedToDate} запланированных на сегодня занятий (${pct}%).`, basis: 'План на 20 недель' });
  }

  // 7. Контрольная неделя
  if (programStatus() === 'active') {
    const w = currentWeek();
    if (isTestWeek(w)) {
      const dates = weekDates(w).map(isoDate);
      const has = st.tests.some((t) => dates.includes(t.date));
      if (!has) out.push({ kind: 'info', text: `Неделя ${w} — контрольная. Если самочувствие хорошее, проведи тест на 50 м (и по желанию 25 и 100 м) в тех же условиях, что и раньше.`, basis: 'План контрольных тестов' });
    }
  }
  return out;
}

export const INSIGHT_NOTE = 'Автоматические наблюдения по твоим записям. Это не прогноз результата и не медицинское заключение.';

export function sessionWeekKey(iso) {
  const d = parseISO(iso);
  const wd = (d.getDay() + 6) % 7;
  return isoDate(addDays(d, -wd));
}
