import { getState, update, replaceState, resetState, flush } from '../store.js';
import { esc, isoDate, mondayOf, parseISO, DAY_NAMES } from '../util.js';
import { icon, toast, confirmDialog, openModal } from '../ui.js';
import { header, formData, select } from './shared.js';
import { DEFAULT_SCHEDULE } from '../data/workouts.js';
import { currentWeek, programStatus, TOTAL_WEEKS } from '../plan.js';

function input(name, value, attrs = '') { return `<input name="${name}" value="${esc(value ?? '')}" ${attrs}>`; }

export function render() {
  const st = getState();
  const p = st.profile;
  const s = st.settings;
  const tpls = Object.values(st.templates);
  return `${header('Profile', 'Спортивный профиль и настройки')}
  <form class="card form" data-submit="saveProfile">
    <h3>Профиль спортсмена</h3>
    <div class="grid-3 tight">
      <label class="field"><span>Имя</span>${input('name', p.name, 'placeholder="Как к тебе обращаться"')}</label>
      <label class="field"><span>Возраст</span>${input('age', p.age, 'type="number" min="8" max="80"')}</label>
      <label class="field"><span>Рост, см</span>${input('height', p.height, 'type="number" min="100" max="230"')}</label>
      <label class="field"><span>Вес, кг</span>${input('weight', p.weight, 'type="number" min="20" max="200" step="0.1"')}</label>
      <label class="field"><span>Основной стиль</span>${input('mainStroke', p.mainStroke)}</label>
      <label class="field"><span>Дополнительный стиль</span>${input('secondStroke', p.secondStroke)}</label>
      <label class="field"><span>Текущий результат 50 м, с</span>${input('current50', p.current50, 'type="number" step="0.01" min="15" max="120"')}</label>
      <label class="field"><span>Цель от, с</span>${input('targetMin', p.targetMin, 'type="number" step="0.1" min="15" max="120"')}</label>
      <label class="field"><span>Цель до, с</span>${input('targetMax', p.targetMax, 'type="number" step="0.1" min="15" max="120"')}</label>
      <label class="field"><span>Длина бассейна, м</span>${select('poolLength', [[25, '25 м'], [50, '50 м']], p.poolLength)}</label>
      <label class="field"><span>Обычный объём, м</span>${input('usualVolume', p.usualVolume, 'type="number" step="100" min="0"')}</label>
      <label class="field"><span>Бассейн, мин</span>${input('poolDuration', p.poolDuration, 'type="number" min="10" max="240"')}</label>
      <label class="field"><span>Зал, мин</span>${input('gymDuration', p.gymDuration)}</label>
    </div>
    <p class="muted small">«Текущий результат» из профиля используется, пока нет записанных контрольных заплывов. Вес в приложении — справочный параметр профиля: приложение не ставит целей по изменению веса.</p>
    <h3>Здоровье и специалисты</h3>
    <div class="grid-2 tight">
      <label class="check"><input type="checkbox" name="knees" ${p.knees ? 'checked' : ''}> Ранее сообщалось о проблемах с коленями</label>
      <label class="check"><input type="checkbox" name="scoliosis" ${p.scoliosis ? 'checked' : ''}> Ранее сообщалось о сколиозе</label>
    </div>
    <label class="field"><span>Особенности и рекомендации специалистов</span><textarea name="healthNotes" rows="3">${esc(p.healthNotes)}</textarea></label>
    <div class="grid-2 tight">
      <label class="field"><span>Тренер</span>${input('coachName', p.coachName)}</label>
      <label class="field"><span>Контакт тренера</span>${input('coachContact', p.coachContact, 'placeholder="Телефон или мессенджер"')}</label>
      <label class="field"><span>Врач / физиотерапевт</span>${input('doctorName', p.doctorName)}</label>
      <label class="field"><span>Контакт специалиста</span>${input('doctorContact', p.doctorContact)}</label>
    </div>
    <button class="btn primary">${icon('check')} Сохранить профиль</button>
  </form>

  <div class="banner warn">${icon('shield')}<div><b>Медицинский контроль</b><p>Все упражнения — предварительные варианты. Тяжёлые приседания, становая тяга и упражнения с высокой осевой нагрузкой автоматически не назначаются, сопротивление не увеличивается. Приложение не ставит диагнозы и не даёт медицинских разрешений: согласование упражнений — со спортивным врачом или физиотерапевтом (статусы в Technical Lab → Gym Exercises).</p></div></div>

  <section class="card form">
    <h3>Программа и расписание</h3>
    <label class="field"><span>Начало программы (понедельник 1-й недели)</span><input type="date" value="${s.programStart}" data-change="programStart"></label>
    <p class="muted small">${programStatus() === 'active' ? `Сейчас неделя ${currentWeek()} из ${TOTAL_WEEKS}.` : programStatus() === 'before' ? 'Программа ещё не началась.' : 'Программа завершена.'}</p>
    <div class="sched-edit">${[1, 2, 3, 4, 5, 6, 7].map((d) => `<div class="sched-day"><b>${DAY_NAMES[d]}</b><div class="chips">${tpls.map((t) => `<label class="chip-check"><input type="checkbox" data-change="sched" data-day="${d}" value="${t.id}" ${(st.schedule[d] || []).includes(t.id) ? 'checked' : ''}><span>${t.kind === 'gym' ? icon('dumbbell') : icon('wave')} ${esc(t.subtitle)}</span></label>`).join('')}</div></div>`).join('')}</div>
    <p class="muted small">Если в день выбраны зал и бассейн, сначала идёт зал. Пустой день — восстановление.</p>
    <button class="btn ghost sm" data-act="resetSchedule">Вернуть исходное расписание</button>
  </section>

  <section class="card form">
    <h3>Режим тренера</h3>
    <p class="muted small">Открывает редактирование шаблонов тренировок, статусов согласования упражнений, разрешения записи веса и загрузку видео.</p>
    <label class="switch"><input type="checkbox" data-change="coachMode" ${s.coachMode ? 'checked' : ''}><span>Режим тренера ${s.coachMode ? 'включён' : 'выключен'}</span></label>
    <label class="field"><span>PIN тренера (необязательно)</span><div class="row gap"><input type="password" inputmode="numeric" id="pin" placeholder="${s.coachPin ? 'PIN установлен' : '4–6 цифр'}" class="inline-num wide"><button class="btn ghost sm" data-act="setPin">${s.coachPin ? 'Изменить' : 'Установить'}</button>${s.coachPin ? '<button class="btn ghost sm" data-act="clearPin">Убрать</button>' : ''}</div></label>
  </section>

  <section class="card form">
    <h3>Настройки</h3>
    <label class="switch"><input type="checkbox" data-change="setting" data-key="sound" ${s.sound ? 'checked' : ''}><span>Звуковой сигнал таймера</span></label>
    <label class="switch"><input type="checkbox" data-change="setting" data-key="vibration" ${s.vibration ? 'checked' : ''}><span>Вибрация (если доступна)</span></label>
    <label class="switch"><input type="checkbox" data-change="setting" data-key="keepAwake" ${s.keepAwake ? 'checked' : ''}><span>Не выключать экран во время тренировки</span></label>
    <label class="switch"><input type="checkbox" data-change="setting" data-key="hideUnapproved" ${s.hideUnapproved ? 'checked' : ''}><span>Показывать в зале только согласованные упражнения</span></label>
  </section>

  <section class="card form">
    <h3>Данные</h3>
    <p class="muted small">Все данные хранятся на этом устройстве в единой базе и работают без интернета. Сделайте резервную копию, чтобы перенести их на другое устройство.</p>
    <div class="row gap wrap">
      <button class="btn ghost sm" data-act="export">${icon('download')} Резервная копия</button>
      <label class="btn ghost sm file-btn">${icon('upload')} Восстановить из копии<input type="file" accept="application/json,.json" data-change="import" hidden></label>
      <button class="btn ghost sm danger" data-act="reset">${icon('trash')} Удалить все данные</button>
    </div>
  </section>
  <p class="muted small about">SWIM PERFORMANCE 1.0 · Цель 50 м — ориентир, а не гарантированный результат. Пищевая ценность — ориентировочная. Приложение не заменяет тренера, врача и диетолога.</p>`;
}

function askPin() {
  return new Promise((resolve) => {
    openModal(`<h3>PIN тренера</h3><input type="password" inputmode="numeric" id="pin-in" autocomplete="off"><div class="row end gap"><button class="btn ghost" data-mact="__close">Отмена</button><button class="btn primary" data-mact="ok">Войти</button></div>`, {
      ok: (_, __, close) => { const v = document.getElementById('pin-in').value; close(); resolve(v === getState().settings.coachPin); },
    }, { onClose: () => resolve(false) });
  });
}

export const actions = {
  saveProfile: (form) => {
    const f = formData(form);
    const nums = ['age', 'height', 'weight', 'current50', 'targetMin', 'targetMax', 'poolLength', 'usualVolume', 'poolDuration'];
    if (Number(f.targetMin) > Number(f.targetMax)) { toast('«Цель от» должна быть меньше или равна «Цель до»'); return; }
    update((s) => {
      Object.entries(f).forEach(([k, v]) => { s.profile[k] = nums.includes(k) ? Number(v) : v; });
      s.profile.knees = !!f.knees;
      s.profile.scoliosis = !!f.scoliosis;
    });
    toast('Профиль сохранён');
  },
  programStart: (el) => {
    if (!el.value) return;
    const monday = isoDate(mondayOf(parseISO(el.value)));
    update((s) => { s.settings.programStart = monday; });
    toast(monday !== el.value ? 'Начало перенесено на понедельник этой недели' : 'Дата начала обновлена');
  },
  sched: (el) => update((s) => {
    const d = el.dataset.day;
    let list = (s.schedule[d] || []).filter((x) => x !== el.value);
    if (el.checked) list.push(el.value);
    list = list.sort((a, b) => (s.templates[a].kind === 'gym' ? 0 : 1) - (s.templates[b].kind === 'gym' ? 0 : 1));
    s.schedule[d] = list;
  }),
  resetSchedule: () => { update((s) => { s.schedule = JSON.parse(JSON.stringify(DEFAULT_SCHEDULE)); }); toast('Расписание восстановлено'); },
  coachMode: async (el) => {
    const on = el.checked;
    if (on && getState().settings.coachPin && !(await askPin())) { el.checked = false; toast('Неверный PIN'); return; }
    update((s) => { s.settings.coachMode = on; });
  },
  setPin: () => {
    const v = document.getElementById('pin').value.trim();
    if (!/^\d{4,6}$/.test(v)) { toast('PIN — от 4 до 6 цифр'); return; }
    update((s) => { s.settings.coachPin = v; });
    toast('PIN установлен');
  },
  clearPin: async () => {
    if (getState().settings.coachPin && !(await askPin())) { toast('Неверный PIN'); return; }
    update((s) => { s.settings.coachPin = ''; });
  },
  setting: (el) => update((s) => { s.settings[el.dataset.key] = el.checked; }),
  export: async () => {
    flush();
    const data = JSON.stringify({ ...getState(), live: null, exportedAt: new Date().toISOString() }, null, 1);
    const name = `swim-performance-${isoDate()}.json`;
    try {
      const file = new File([data], name, { type: 'application/json' });
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: name }); return; }
    } catch (e) { /* переходим к другому способу */ }
    if (!window.Capacitor) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
      a.download = name;
      a.click();
      return;
    }
    openModal(`<h3>Резервная копия</h3><p class="muted small">Скопируйте текст и сохраните его в заметках или файле. Видео тренера в копию не входят.</p><textarea rows="10" readonly id="exp">${esc(data)}</textarea><div class="row end"><button class="btn primary" data-mact="copy">Скопировать</button></div>`, {
      copy: async () => { try { await navigator.clipboard.writeText(data); toast('Скопировано'); } catch (e) { document.getElementById('exp').select(); } },
    });
  },
  import: async (el) => {
    const file = el.files?.[0];
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      if (!data.profile || !data.settings) throw new Error('bad');
      if (!(await confirmDialog('Восстановить данные?', 'Текущие данные на устройстве будут заменены данными из копии.', 'Восстановить', true))) return;
      replaceState({ ...data, live: null });
      toast('Данные восстановлены');
    } catch (e) { toast('Файл не похож на резервную копию SWIM PERFORMANCE'); }
  },
  reset: async () => {
    if (!(await confirmDialog('Удалить все данные?', 'Тренировки, тесты, питание и настройки будут удалены без возможности восстановления.', 'Удалить всё', true))) return;
    resetState();
    toast('Данные удалены');
  },
};
