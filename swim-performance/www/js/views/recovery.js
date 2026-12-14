// RECOVERY — ежедневный контроль восстановления. Без диагнозов и медицинских заключений.
import { getState, update } from '../store.js';
import { esc, isoDate, fmtDate, addDays, fmtNum } from '../util.js';
import { icon, toast } from '../ui.js';
import { lineChart, dataTable } from '../charts.js';
import { header, segmented, FEEL, FATIGUE, STATUS, formData } from './shared.js';
import { RECOVERY_TIPS } from '../data/education.js';

function alertCard(r, date) {
  if (!r || !(r.pain || r.fatigue === 'high' || r.status === 'coach')) return '';
  const p = getState().profile;
  return `<section class="banner bad" role="alert">${icon('alert')}<div>
    <b>Сообщи тренеру${r.pain ? ' или врачу' : ''}.</b>
    <p>${r.pain ? 'Отмечена боль. Не продолжай нагрузку, которая её вызывает или усиливает. ' : ''}${r.fatigue === 'high' ? 'Высокая усталость — повод обсудить нагрузку. ' : ''}Приложение не ставит диагнозов и не оценивает причину.</p>
    <div class="row gap wrap"><button class="btn ghost sm" data-act="shareCoach" data-date="${date}">${icon('upload')} Отправить сообщение тренеру</button>
    ${p.coachContact ? `<span class="muted small">Контакт тренера: ${esc(p.coachContact)}</span>` : '<a class="link small" href="#/profile">Добавить контакт тренера</a>'}</div>
  </div></section>`;
}

export function render(params, query) {
  const st = getState();
  const date = query.date || isoDate();
  const r = st.recovery[date] || {};
  const days = Array.from({ length: 14 }, (_, i) => isoDate(addDays(new Date(), -13 + i)));
  const hist = Object.entries(st.recovery).sort((a, b) => (a[0] < b[0] ? 1 : -1)).slice(0, 30);
  return `${header('Recovery', 'Сон, самочувствие и готовность к тренировке')}
  ${alertCard(st.recovery[date], date)}
  <div class="grid-2">
    <form class="card form" id="rec-form" data-submit="save">
      <div class="row between"><h3>Отметка за день</h3><input type="date" name="date" value="${date}" max="${isoDate()}" data-change="pickDate" aria-label="Дата"></div>
      <label class="field"><span>Сон, часов</span><div class="row gap"><input type="number" name="sleep" min="0" max="16" step="0.5" inputmode="decimal" value="${r.sleep ?? ''}" class="inline-num" placeholder="8"><span class="muted small">Подросткам обычно рекомендуют 8–10 часов</span></div></label>
      <label class="field"><span>Самочувствие</span>${segmented('feeling', Object.entries(FEEL), r.feeling || '')}</label>
      <label class="field"><span>Усталость</span>${segmented('fatigue', Object.entries(FATIGUE), r.fatigue || '')}</label>
      <label class="field"><span>Боль</span>${segmented('pain', [['no', 'Нет'], ['yes', 'Есть']], r.pain ? 'yes' : r.pain === false ? 'no' : '')}</label>
      <label class="field"><span>Где и когда болит (необязательно)</span><input name="painNote" value="${esc(r.painNote || '')}" placeholder="Например: правое колено при работе ногами"></label>
      <label class="field"><span>Общее состояние</span>${segmented('status', Object.entries(STATUS), r.status || '')}</label>
      <label class="field"><span>Заметка</span><textarea name="note" rows="2">${esc(r.note || '')}</textarea></label>
      <button class="btn primary">${icon('check')} Сохранить</button>
      ${r.post?.length ? `<p class="muted small">После тренировки: ${r.post.map((x) => `самочувствие — ${FEEL[x.feeling] || '—'}, усталость — ${FATIGUE[x.fatigue] || '—'}${x.pain ? ', боль' : ''}`).join('; ')}</p>` : ''}
    </form>
    <div class="stack">
      <section class="card"><h3>Сон за 2 недели</h3>
        ${lineChart({ series: [{ name: 'Сон', points: days.map((d) => ({ x: fmtDate(d, { short: true }), y: st.recovery[d]?.sleep ? Number(st.recovery[d].sleep) : null, tip: `${fmtDate(d, { short: true })}: ${st.recovery[d]?.sleep || '—'} ч` })) }], yFmt: (v) => fmtNum(v, 1), height: 160, refLine: { y: 8, label: '8 ч' }, empty: 'Нет отметок сна за 2 недели.' })}
      </section>
      <section class="card"><h3>Рекомендации по восстановлению</h3><ul class="tips">${RECOVERY_TIPS.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></section>
    </div>
  </div>
  <section class="card"><h3>История восстановления</h3>
    ${hist.length ? `<div class="rec-hist">${hist.map(([d, x]) => `<a href="#/recovery?date=${d}" class="rec-row ${x.pain || x.fatigue === 'high' || x.status === 'coach' ? 'flag' : ''}">
      <b>${esc(fmtDate(d, { short: true }))}</b><span>${x.sleep ? `${x.sleep} ч` : '—'}</span><span>${FEEL[x.feeling] || '—'}</span><span>${x.fatigue ? `усталость: ${FATIGUE[x.fatigue].toLowerCase()}` : '—'}</span><span>${x.pain ? 'боль' : ''}</span><span class="muted">${STATUS[x.status] || ''}</span></a>`).join('')}</div>
      ${dataTable(['Дата', 'Сон', 'Самочувствие', 'Усталость', 'Боль', 'Состояние'], hist.map(([d, x]) => [d, x.sleep || '', FEEL[x.feeling] || '', FATIGUE[x.fatigue] || '', x.pain ? 'есть' : 'нет', STATUS[x.status] || '']))}`
      : '<p class="muted">Пока нет отметок. Начни с сегодняшнего дня.</p>'}
  </section>`;
}

export const actions = {
  pickDate: (el) => { location.hash = `#/recovery?date=${el.value}`; },
  save: (form) => {
    const f = formData(form);
    const date = f.date || isoDate();
    update((s) => {
      const prev = s.recovery[date] || {};
      s.recovery[date] = {
        ...prev, date, sleep: f.sleep === '' ? null : Number(f.sleep), feeling: f.feeling || null, fatigue: f.fatigue || null,
        pain: f.pain === 'yes' ? true : f.pain === 'no' ? false : null, painNote: f.painNote || '', status: f.status || null, note: f.note || '', updated: Date.now(),
      };
    });
    const r = getState().recovery[date];
    toast(r.pain || r.fatigue === 'high' || r.status === 'coach' ? 'Сохранено. Сообщи тренеру о своём состоянии.' : 'Отметка сохранена');
  },
  shareCoach: async (el) => {
    const st = getState();
    const r = st.recovery[el.dataset.date] || {};
    const text = `${st.profile.name || 'Спортсмен'}, ${fmtDate(el.dataset.date)}: сон ${r.sleep ?? '—'} ч, самочувствие — ${FEEL[r.feeling] || '—'}, усталость — ${FATIGUE[r.fatigue] || '—'}${r.pain ? `, есть боль${r.painNote ? ` (${r.painNote})` : ''}` : ''}. ${STATUS[r.status] || ''}`.trim();
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
    } catch (e) { return; }
    try { await navigator.clipboard.writeText(text); toast('Сообщение скопировано — отправь его тренеру'); } catch (e) { toast(text); }
  },
};
