// TECHNICAL LAB — библиотека техники плавания и силовых упражнений.
import { getState, update } from '../store.js';
import { esc, uid, fmtDate, isoDate } from '../util.js';
import { icon, toast, confirmDialog, openModal } from '../ui.js';
import { header, tabs, APPROVAL, select } from './shared.js';
import { TECHNIQUE, LAB_CATEGORIES, LEVELS, techById } from '../data/technique.js';
import { GYM_EXERCISES } from '../data/workouts.js';
import { putFile, deleteFile, fileUrl } from '../media.js';

const coach = () => getState().settings.coachMode;

function list(query) {
  const cat = query.tab || 'freestyle';
  const q = (query.q || '').toLowerCase();
  const tabItems = [...LAB_CATEGORIES.map((c) => [c.id, c.name]), ['gym', 'Gym Exercises'], ['compare', 'Correct vs Mistakes']];
  let body;
  if (cat === 'gym') {
    const st = getState();
    body = `<div class="lib-grid">${Object.entries(GYM_EXERCISES).map(([id, ex]) => {
      const ap = APPROVAL[st.approvals[id]?.status || 'pending'];
      return `<a class="lib-card" href="#/lab/gym/${id}"><small class="muted">${esc(ex.group)}</small><b>${esc(ex.name)}</b><p>${esc(ex.purpose)}</p><span class="chip ${ap.cls}">${ap.label}</span></a>`;
    }).join('')}</div>`;
  } else if (cat === 'compare') {
    body = `<p class="muted">Правильное выполнение рядом с типичными ошибками — для каждого элемента техники.</p>
      <div class="compare-list">${TECHNIQUE.filter((t) => !q || t.name.toLowerCase().includes(q)).map((t) => compareBlock(t, true)).join('')}</div>`;
  } else {
    const c = LAB_CATEGORIES.find((x) => x.id === cat);
    body = `<p class="muted">${esc(c?.ru || '')}</p><div class="lib-grid">${TECHNIQUE.filter((t) => t.cat === cat).map((t) => {
      const vids = (getState().media[t.id] || []).length + (getState().links[t.id] || []).length;
      return `<a class="lib-card" href="#/lab/item/${t.id}"><div class="row between"><span class="level l${t.level}">${LEVELS[t.level]}</span>${vids ? `<span class="muted small">${icon('video')} ${vids}</span>` : ''}</div><b>${esc(t.name)}</b><p>${esc(t.short)}</p></a>`;
    }).join('')}</div>`;
  }
  return `${header('Technical Lab', 'Как правильно выполнять каждое упражнение')}
    ${tabs(tabItems, cat, '#/lab')}${body}`;
}

function compareBlock(t, withTitle = false) {
  return `<section class="compare">${withTitle ? `<h3><a class="link" href="#/lab/item/${t.id}">${esc(t.name)}</a></h3>` : ''}
    <div class="cmp-cols">
      <div class="cmp ok"><h4>${icon('check')} Правильно</h4><ul>${t.body.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>
      <div class="cmp bad"><h4>${icon('x')} Частые ошибки → как исправить</h4><ul>${t.mistakes.map((m) => `<li><b>${esc(m.m)}</b><span>${esc(m.fix)}</span></li>`).join('')}</ul></div>
    </div></section>`;
}

function mediaBlock(key) {
  const st = getState();
  const files = st.media[key] || [];
  const links = st.links[key] || [];
  const edit = coach();
  return `<section class="card media">
    <div class="row between"><h3>${icon('video')} Видеодемонстрация</h3></div>
    ${files.length || links.length ? `<div class="videos">${files.map((f) => `<figure><video controls preload="metadata" playsinline data-media="${f.id}"></video><figcaption>${esc(f.name)} <small class="muted">${esc(fmtDate(f.added, { short: true }))}</small>${edit ? `<button class="icon-btn danger" data-act="delMedia" data-key="${key}" data-id="${f.id}" aria-label="Удалить видео">${icon('trash')}</button>` : ''}</figcaption></figure>`).join('')}
      ${links.map((l) => `<div class="vlink">${icon('video')}<a class="link" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title || l.url)}</a><small class="muted">ссылка тренера, нужен интернет</small>${edit ? `<button class="icon-btn danger" data-act="delLink" data-key="${key}" data-id="${l.id}" aria-label="Удалить ссылку">${icon('trash')}</button>` : ''}</div>`).join('')}</div>`
      : `<p class="muted">Проверенной видеодемонстрации пока нет — используйте пошаговую инструкцию ниже. Тренер может загрузить собственное видео или добавить ссылку на проверенный обучающий материал.</p>`}
    ${edit ? `<div class="row gap wrap"><label class="btn ghost sm file-btn">${icon('upload')} Загрузить видео<input type="file" accept="video/*" data-change="uploadVideo" data-key="${key}" hidden></label>
      <button class="btn ghost sm" data-act="addLink" data-key="${key}">${icon('plus')} Ссылка на видео</button></div>
      <p class="muted small">Видео хранится на этом устройстве и доступно офлайн.</p>` : '<p class="muted small">Загрузка видео доступна в режиме тренера (Профиль).</p>'}
  </section>`;
}

function item(id) {
  const t = techById(id);
  if (!t) return `${header('Не найдено')}<a class="link" href="#/lab">Назад</a>`;
  const cat = LAB_CATEGORIES.find((c) => c.id === t.cat);
  return `${header(t.name, `${cat.name} · ${cat.ru}`)}
  <a class="link small back" href="#/lab?tab=${t.cat}">${icon('back')} ${esc(cat.name)}</a>
  <div class="grid-2">
    <section class="card">
      <span class="level l${t.level}">Сложность: ${LEVELS[t.level]}</span>
      <p class="lead">${esc(t.short)}</p>
      <h3>Для чего</h3><p>${esc(t.purpose)}</p>
      <h3>Правильное положение тела</h3><ul class="tips">${t.body.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>
      ${t.caution ? `<p class="limit">${icon('shield')} ${esc(t.caution)}</p>` : ''}
    </section>
    <section class="card">
      <h3>Пошаговая инструкция</h3>
      <ol class="steps">${t.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
    </section>
  </div>
  <section class="card"><h3>Correct technique vs common mistakes</h3>${compareBlock(t)}</section>
  ${mediaBlock(t.id)}
  <section class="card"><h3>Связанные упражнения</h3><div class="related">${t.related.map(techById).filter(Boolean).map((r) => `<a class="lib-card mini" href="#/lab/item/${r.id}"><b>${esc(r.name)}</b><small class="muted">${LEVELS[r.level]}</small></a>`).join('')}</div></section>`;
}

function gymItem(id) {
  const ex = GYM_EXERCISES[id];
  if (!ex) return `${header('Не найдено')}<a class="link" href="#/lab?tab=gym">Назад</a>`;
  const st = getState();
  const ap = st.approvals[id] || { status: 'pending' };
  const edit = coach();
  return `${header(ex.name, `Зал · ${ex.group}`)}
  <a class="link small back" href="#/lab?tab=gym">${icon('back')} Силовые упражнения</a>
  <section class="card approval ${APPROVAL[ap.status].cls}">
    <div class="row between wrap"><h3>${icon('shield')} Медицинское согласование</h3><span class="chip ${APPROVAL[ap.status].cls}">${APPROVAL[ap.status].label}</span></div>
    ${ap.by || ap.date ? `<p class="muted small">${ap.by ? `Специалист: ${esc(ap.by)}` : ''}${ap.date ? ` · ${esc(fmtDate(ap.date, { year: true }))}` : ''}</p>` : ''}
    ${ap.note ? `<p>${esc(ap.note)}</p>` : ''}
    ${edit ? `<form class="form" data-submit="saveApproval" data-id="${id}">
        <div class="grid-2 tight">
          <label class="field"><span>Статус</span>${select('status', Object.entries(APPROVAL).map(([k, v]) => [k, v.label]), ap.status)}</label>
          <label class="field"><span>Кто согласовал</span><input name="by" value="${esc(ap.by || '')}" placeholder="ФИО, специализация"></label>
          <label class="field"><span>Дата</span><input type="date" name="date" value="${esc(ap.date || '')}"></label>
          <label class="check"><input type="checkbox" name="allowWeight" ${ap.allowWeight ? 'checked' : ''}> Разрешить запись рабочего веса</label>
        </div>
        <label class="field"><span>Условия, ограничения, индивидуальная программа</span><textarea name="note" rows="3">${esc(ap.note || '')}</textarea></label>
        <button class="btn primary sm">Сохранить согласование</button>
      </form>` : '<p class="muted small">Статус меняет тренер в режиме тренера по решению врача или физиотерапевта. Приложение не даёт медицинских разрешений.</p>'}
  </section>
  <div class="grid-2">
    <section class="card">
      <h3>Для чего</h3><p>${esc(ex.purpose)}</p>
      <h3>Рабочие мышцы</h3><div class="chips">${ex.muscles.map((m) => `<span class="chip">${esc(m)}</span>`).join('')}</div>
      <h3>Отдых</h3><p>${esc(ex.rest)}</p>
      <h3>Возможные ограничения</h3><p class="limit">${icon('shield')} ${esc(ex.limits)}</p>
      ${ex.knee ? `<p class="limit">${icon('alert')} Упражнение нагружает коленный сустав — учитывайте ранее отмеченные проблемы с коленями.</p>` : ''}
      ${ex.shoulder ? `<p class="limit">${icon('alert')} После зала — бассейн: следите за нагрузкой на плечи.</p>` : ''}
    </section>
    <section class="card">
      <h3>Пошаговая техника</h3><ol class="steps">${ex.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol>
      <h3>Основные ошибки</h3><ul class="mistakes">${ex.errors.map((e) => `<li><b>${esc(e.m)}</b><span>${esc(e.fix)}</span></li>`).join('')}</ul>
      <h3>Альтернативы</h3><ul class="tips">${ex.alternatives.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
    </section>
  </div>
  ${mediaBlock(id)}`;
}

export function render(params, query) {
  if (params[0] === 'item') return item(params[1]);
  if (params[0] === 'gym') return gymItem(params[1]);
  return list(query);
}

export async function mount(root) {
  for (const v of root.querySelectorAll('video[data-media]')) {
    const url = await fileUrl(v.dataset.media);
    if (url) v.src = url; else v.replaceWith(Object.assign(document.createElement('p'), { className: 'muted small', textContent: 'Файл видео не найден на устройстве.' }));
  }
}

export const actions = {
  uploadVideo: async (el) => {
    const file = el.files?.[0];
    if (!file) return;
    if (file.size > 300 * 1024 * 1024) { toast('Файл больше 300 МБ — выберите видео короче'); return; }
    const id = `v_${uid()}`;
    try {
      await putFile(id, file);
      update((s) => { const k = el.dataset.key; s.media[k] = [...(s.media[k] || []), { id, name: file.name, type: file.type, size: file.size, added: isoDate() }]; });
      toast('Видео добавлено');
    } catch (e) { toast('Не удалось сохранить видео: недостаточно места'); }
  },
  delMedia: async (el) => {
    if (!(await confirmDialog('Удалить видео?', 'Видео будет удалено с устройства.', 'Удалить', true))) return;
    await deleteFile(el.dataset.id);
    update((s) => { s.media[el.dataset.key] = (s.media[el.dataset.key] || []).filter((f) => f.id !== el.dataset.id); });
  },
  addLink: (el) => {
    openModal(`<h3>Ссылка на обучающее видео</h3><p class="muted small">Добавляйте только проверенные материалы (например, от федерации плавания или вашего тренера).</p>
      <label class="field"><span>Название</span><input id="lk-t"></label><label class="field"><span>Адрес (https://…)</span><input id="lk-u" type="url" inputmode="url"></label>
      <div class="row end gap"><button class="btn ghost" data-mact="__close">Отмена</button><button class="btn primary" data-mact="ok">Добавить</button></div>`, {
      ok: (_, __, close) => {
        const url = document.getElementById('lk-u').value.trim();
        if (!/^https:\/\/\S+$/.test(url)) { toast('Введите адрес, начинающийся с https://'); return; }
        const title = document.getElementById('lk-t').value.trim();
        update((s) => { const k = el.dataset.key; s.links[k] = [...(s.links[k] || []), { id: uid(), title, url }]; });
        close();
      },
    });
  },
  delLink: (el) => update((s) => { s.links[el.dataset.key] = (s.links[el.dataset.key] || []).filter((l) => l.id !== el.dataset.id); }),
  saveApproval: (form) => {
    const fd = new FormData(form);
    update((s) => {
      s.approvals[form.dataset.id] = { status: fd.get('status'), by: fd.get('by'), date: fd.get('date'), note: fd.get('note'), allowWeight: fd.get('allowWeight') === 'on' };
    });
    toast('Согласование сохранено');
  },
};
