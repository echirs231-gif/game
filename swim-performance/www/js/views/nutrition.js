// NUTRITION CENTER. Модуль не является инструментом похудения: нет целей по калориям,
// дефицитов и рекомендаций снижать вес. Калорийность — справочная информация о составе рациона.
import { getState, update } from '../store.js';
import { esc, isoDate, fmtDate, fmtNum, uid, addDays, parseISO, weekday, DAY_NAMES, DAY_SHORT } from '../util.js';
import { icon, toast, openModal, confirmDialog, closeModal } from '../ui.js';
import { lineChart, barChart, dataTable, SERIES } from '../charts.js';
import { header, tabs, select, nutritionHint } from './shared.js';
import { FOODS, FOOD_CATEGORIES, MEALS, UNITS, MEAL_IDEAS, SWAPS } from '../data/foods.js';
import { NUTRITION_TOPICS, SUPPLEMENTS } from '../data/education.js';
import { allFoods, foodById, macros, entryMacros, dayEntries, dayTotals, gramsOf, r0, r1 } from '../nutrition.js';
import { dayTemplates } from '../plan.js';

const TABS = [['today', 'Дневник'], ['foods', 'База продуктов'], ['calc', 'Калькулятор'], ['analytics', 'Аналитика'], ['planner', 'Планировщик'], ['learn', 'Обучение'], ['supplements', 'Добавки']];

// Калькулятор — временный набор продуктов (не сохраняется, пока не создано блюдо)
let calcItems = [];

function macroRow(m, { kcal = true } = {}) {
  return `<div class="macros">${kcal ? `<span><small>Энергия</small><b>${r0(m.kcal)}</b><i>ккал</i></span>` : ''}
    <span><small>Белки</small><b>${r1(m.p)}</b><i>г</i></span><span><small>Жиры</small><b>${r1(m.f)}</b><i>г</i></span>
    <span><small>Углеводы</small><b>${r1(m.c)}</b><i>г</i></span><span><small>Клетчатка</small><b>${m.fiber == null ? '—' : r1(m.fiber)}</b><i>${m.fiber == null ? 'нет данных' : 'г'}</i></span></div>`;
}

// ---------- Дневник ----------
function diary(query) {
  const iso = query.date || isoDate();
  const d = parseISO(iso);
  const t = dayTotals(iso);
  const tpls = dayTemplates(d);
  const hint = nutritionHint(tpls);
  const entries = dayEntries(iso);
  const isToday = iso === isoDate();
  const showMeals = MEALS.filter((m) => ['breakfast', 'lunch', 'dinner', 'snack'].includes(m.id) || tpls.length || entries.some((e) => e.meal === m.id));
  return `<div class="date-nav">
      <a class="btn ghost sm" href="#/nutrition?tab=today&date=${isoDate(addDays(d, -1))}" aria-label="Предыдущий день">${icon('back')}</a>
      <b>${isToday ? 'Сегодня, ' : ''}${esc(fmtDate(d))}<small>${esc(DAY_NAMES[weekday(d)])}</small></b>
      <a class="btn ghost sm ${isToday ? 'disabled' : ''}" href="#/nutrition?tab=today&date=${isoDate(addDays(d, 1))}" aria-label="Следующий день">${icon('chevron')}</a>
    </div>
    <section class="card todays-nutrition">
      <h2>${isToday ? "Today's Nutrition" : 'Питание за день'}</h2>
      ${macroRow(t)}
      ${t.fiberUnknown && t.count ? '<p class="muted small">Клетчатка: для части продуктов данные отсутствуют — сумма неполная.</p>' : ''}
      <div class="water">
        <span>${icon('drop')} Вода: <b>${fmtNum(t.water)} мл</b></span>
        <div class="row gap"><button class="btn ghost sm" data-act="water" data-d="-250" data-date="${iso}">−250</button><button class="btn ghost sm" data-act="water" data-d="250" data-date="${iso}">+250 мл</button><button class="btn ghost sm" data-act="water" data-d="500" data-date="${iso}">+500 мл</button></div>
      </div>
      <p class="disclaimer">Калорийность — справочный показатель состава рациона, а не цель. Значения из базы ориентировочные. Индивидуальные потребности определяются со спортивным диетологом или врачом.</p>
    </section>
    <section class="card hint"><h3>${icon('food')} ${esc(hint.title)}</h3><p>${esc(hint.text)}</p>
      ${tpls.length ? `<div class="ideas"><span class="muted small">До тренировки:</span>${MEAL_IDEAS.pre.map((i) => `<button class="chip-btn" data-act="addIdea" data-meal="pre" data-idea="${esc(i.name)}" data-date="${iso}">${esc(i.name)}</button>`).join('')}</div>
      <div class="ideas"><span class="muted small">После тренировки:</span>${MEAL_IDEAS.post.map((i) => `<button class="chip-btn" data-act="addIdea" data-meal="post" data-idea="${esc(i.name)}" data-date="${iso}">${esc(i.name)}</button>`).join('')}</div>` : ''}
      <a class="link small" href="#/nutrition?tab=learn&topic=${hint.topic}">Подробнее</a></section>
    <section class="meals">${showMeals.map((m) => {
      const list = entries.filter((e) => e.meal === m.id);
      const mt = list.reduce((a, e) => { const x = entryMacros(e); a.kcal += x.kcal; a.p += x.p; a.f += x.f; a.c += x.c; return a; }, { kcal: 0, p: 0, f: 0, c: 0 });
      return `<article class="card meal">
        <div class="row between"><h3>${esc(m.name)}</h3><button class="btn ghost sm" data-act="addEntry" data-meal="${m.id}" data-date="${iso}">${icon('plus')} Добавить</button></div>
        ${list.length ? `<ul class="food-list">${list.map((e) => {
          const x = entryMacros(e);
          return `<li><div><b>${esc(x.food?.name || 'Продукт удалён')}</b><small class="muted">${fmtNum(e.qty, e.unit === 'portion' ? 1 : 0)} ${esc(UNITS.find((u) => u.id === e.unit)?.name)}${e.unit === 'portion' ? ` (${r0(x.grams)} г)` : ''} · ${r0(x.kcal)} ккал · Б ${r1(x.p)} · Ж ${r1(x.f)} · У ${r1(x.c)}</small></div>
            <div class="row"><button class="icon-btn" data-act="editEntry" data-id="${e.id}" data-date="${iso}" aria-label="Изменить">${icon('edit')}</button><button class="icon-btn danger" data-act="delEntry" data-id="${e.id}" data-date="${iso}" aria-label="Удалить">${icon('trash')}</button></div></li>`;
        }).join('')}</ul><p class="muted small meal-sum">Итого: ${r0(mt.kcal)} ккал · Б ${r1(mt.p)} · Ж ${r1(mt.f)} · У ${r1(mt.c)}</p>` : '<p class="muted small">Нет записей.</p>'}
      </article>`;
    }).join('')}</section>
    ${history()}`;
}

function history() {
  const days = Object.keys(getState().nutrition.diary).filter((k) => getState().nutrition.diary[k].length).sort().reverse().slice(0, 10);
  if (!days.length) return '';
  return `<section class="card"><h3>История питания</h3><ul class="plain-list">${days.map((d) => { const t = dayTotals(d); return `<li><a class="link" href="#/nutrition?tab=today&date=${d}">${esc(fmtDate(d, { year: true }))}</a><span class="muted small">${t.count} зап. · ${r0(t.kcal)} ккал · Б ${r0(t.p)} · Ж ${r0(t.f)} · У ${r0(t.c)}</span></li>`; }).join('')}</ul></section>`;
}

function entryModal({ date, meal = 'breakfast', entry = null }) {
  let selected = entry ? foodById(entry.foodId) : null;
  const html = `<h3>${entry ? 'Изменить запись' : 'Добавить продукт'}</h3>
    <div class="form">
      <div id="pick-area" ${selected ? 'hidden' : ''}>
        <label class="field search"><span>Название продукта</span><input id="food-q" placeholder="Например, овсянка" autocomplete="off"></label>
        <div id="food-results" class="food-results"></div>
        <button class="link small" data-mact="newFood">${icon('plus')} Нет в базе? Создать продукт</button>
      </div>
      <div id="sel-area" ${selected ? '' : 'hidden'}>
        <div class="sel-food"><b id="sel-name">${esc(selected?.name || '')}</b><button class="link small" data-mact="change">Выбрать другой</button></div>
        <div class="grid-3 tight">
          <label class="field"><span>Количество</span><input id="qty" type="number" inputmode="decimal" min="0" step="any" value="${entry ? entry.qty : 100}"></label>
          <label class="field"><span>Единица</span>${select('unit', UNITS.map((u) => [u.id, u.name]), entry?.unit || 'g', 'id="unit"')}</label>
          <label class="field"><span>Приём пищи</span>${select('meal', MEALS.map((m) => [m.id, m.name]), entry?.meal || meal, 'id="meal"')}</label>
        </div>
        <div id="calc-out"></div>
        <p class="muted small" id="src"></p>
        <div class="row end gap"><button class="btn ghost" data-mact="__close">Отмена</button><button class="btn primary" data-mact="save">${entry ? 'Сохранить' : 'Добавить'}</button></div>
      </div>
    </div>`;
  const wrap = openModal(html, {
    pick: (el) => { selected = foodById(el.dataset.id); showSel(); },
    change: () => { selected = null; wrap.querySelector('#pick-area').hidden = false; wrap.querySelector('#sel-area').hidden = true; wrap.querySelector('#food-q').focus(); },
    newFood: () => { closeModal(); customFoodModal(); },
    save: (_, __, close) => {
      const qty = Number(wrap.querySelector('#qty').value);
      if (!selected || !(qty > 0)) { toast('Укажите количество'); return; }
      const rec = { id: entry?.id || uid(), foodId: selected.id, qty, unit: wrap.querySelector('#unit').value, meal: wrap.querySelector('#meal').value, time: entry?.time || Date.now() };
      update((s) => {
        const list = s.nutrition.diary[date] || (s.nutrition.diary[date] = []);
        const i = list.findIndex((x) => x.id === rec.id);
        if (i >= 0) list[i] = rec; else list.push(rec);
      });
      close();
      toast(entry ? 'Запись обновлена' : 'Добавлено в дневник');
    },
  });
  const q = wrap.querySelector('#food-q');
  const res = wrap.querySelector('#food-results');
  const renderResults = () => {
    const v = q.value.trim().toLowerCase();
    const list = allFoods().filter((f) => !v || f.name.toLowerCase().includes(v)).slice(0, 40);
    res.innerHTML = list.length ? list.map((f) => `<button class="food-pick" data-mact="pick" data-id="${f.id}"><span>${esc(f.name)}</span><small>${r0(f.kcal)} ккал · Б ${r1(f.p)} · Ж ${r1(f.f)} · У ${r1(f.c)} / 100 г</small></button>`).join('') : '<p class="muted small">Ничего не найдено. Создайте собственный продукт.</p>';
  };
  q.addEventListener('input', renderResults);
  renderResults();
  const recalc = () => {
    if (!selected) return;
    const e = { qty: Number(wrap.querySelector('#qty').value) || 0, unit: wrap.querySelector('#unit').value };
    const g = gramsOf(e, selected);
    wrap.querySelector('#calc-out').innerHTML = `${macroRow(macros(selected, g))}<p class="muted small">${r0(g)} г · порция: ${esc(selected.portionLabel || `${selected.portion} г`)}</p>`;
    wrap.querySelector('#src').textContent = `Источник: ${selected.source}${selected.approx ? ' (ориентировочно)' : ''}`;
  };
  const showSel = () => {
    wrap.querySelector('#pick-area').hidden = true;
    wrap.querySelector('#sel-area').hidden = false;
    wrap.querySelector('#sel-name').textContent = selected.name;
    if (!entry) { wrap.querySelector('#qty').value = 1; wrap.querySelector('#unit').value = 'portion'; }
    recalc();
  };
  ['qty', 'unit'].forEach((id) => wrap.querySelector(`#${id}`).addEventListener('input', recalc));
  wrap.querySelector('#unit').addEventListener('change', recalc);
  if (selected) recalc();
}

// ---------- База продуктов ----------
function foodsTab(query) {
  const q = (query.q || '').toLowerCase();
  const cat = query.cat || '';
  const st = getState();
  const list = allFoods().filter((f) => (!q || f.name.toLowerCase().includes(q)) && (!cat || f.cat === cat));
  const cats = [...FOOD_CATEGORIES, ...(st.nutrition.customFoods.some((f) => !f.archived) ? ['Мои продукты'] : []), ...(st.nutrition.dishes.some((d) => !d.archived) ? ['Мои блюда'] : [])];
  return `<section class="card">
    <div class="row gap wrap">
      <label class="field grow search"><span>Поиск</span><input value="${esc(query.q || '')}" data-change="foodSearch" data-live="true" placeholder="Название продукта" enterkeyhint="search"></label>
      <label class="field"><span>Категория</span>${select('cat', [['', 'Все'], ...cats.map((c) => [c, c])], cat, 'data-change="foodCat"')}</label>
    </div>
    <div class="row gap wrap">
      <button class="btn primary sm" data-act="newFood">${icon('plus')} Свой продукт</button>
      <button class="btn ghost sm" data-act="newDish">${icon('plus')} Своё блюдо</button>
      <button class="btn ghost sm" data-act="scan">${icon('scan')} Штрихкод</button>
    </div>
  </section>
  <section class="card">
    <div class="table-scroll"><table class="foods-table"><thead><tr><th>Продукт</th><th>ккал</th><th>Б</th><th>Ж</th><th>У</th><th>Кл.</th><th>Порция</th><th>Источник</th><th></th></tr></thead><tbody>
    ${list.map((f) => `<tr><td><b>${esc(f.name)}</b><br><small class="muted">${esc(f.cat)}</small></td><td>${r0(f.kcal)}</td><td>${r1(f.p)}</td><td>${r1(f.f)}</td><td>${r1(f.c)}</td><td>${f.fiber == null ? '—' : r1(f.fiber)}</td><td><small>${esc(f.portionLabel || `${f.portion} г`)}</small></td><td><small class="muted">${esc(f.source)}${f.approx ? ' · ориентировочно' : ''}</small></td>
      <td>${f.builtin ? '' : `<button class="icon-btn" data-act="${f.dish ? 'editDish' : 'editFood'}" data-id="${f.id}" aria-label="Изменить">${icon('edit')}</button><button class="icon-btn danger" data-act="delFood" data-id="${f.id}" aria-label="Удалить">${icon('trash')}</button>`}</td></tr>`).join('')}
    </tbody></table></div>
    <p class="muted small">Значения на 100 г (напитки — на 100 мл). «—» — данных нет. Для упакованных продуктов сверяйтесь с этикеткой.</p>
  </section>`;
}

function customFoodModal(food = null, prefill = null) {
  const f = food || prefill || {};
  openModal(`<h3>${food ? 'Изменить продукт' : 'Свой продукт'}</h3>
    <form id="cf" class="form">
      <label class="field"><span>Название</span><input name="name" required value="${esc(f.name || '')}"></label>
      <p class="muted small">Пищевая ценность на 100 г — по этикетке. Оставьте поле пустым, если данных нет.</p>
      <div class="grid-3 tight">
        <label class="field"><span>Энергия, ккал</span><input name="kcal" type="number" step="any" min="0" value="${f.kcal ?? ''}"></label>
        <label class="field"><span>Белки, г</span><input name="p" type="number" step="any" min="0" value="${f.p ?? ''}"></label>
        <label class="field"><span>Жиры, г</span><input name="f" type="number" step="any" min="0" value="${f.f ?? ''}"></label>
        <label class="field"><span>Углеводы, г</span><input name="c" type="number" step="any" min="0" value="${f.c ?? ''}"></label>
        <label class="field"><span>Клетчатка, г</span><input name="fiber" type="number" step="any" min="0" value="${f.fiber ?? ''}"></label>
        <label class="field"><span>Порция, г</span><input name="portion" type="number" step="any" min="1" value="${f.portion ?? 100}"></label>
      </div>
      <label class="field"><span>Источник данных</span><input name="source" value="${esc(f.source || 'Этикетка продукта')}"></label>
      ${f.barcode ? `<p class="muted small">Штрихкод: ${esc(f.barcode)}</p>` : ''}
      <p class="muted small" id="cf-err" role="alert"></p>
      <div class="row end gap"><button type="button" class="btn ghost" data-mact="__close">Отмена</button><button type="button" class="btn primary" data-mact="save">Сохранить</button></div>
    </form>`, {
    save: (_, __, close) => {
      const fd = Object.fromEntries(new FormData(document.getElementById('cf')));
      if (!fd.name.trim()) { document.getElementById('cf-err').textContent = 'Укажите название.'; return; }
      const num = (v) => (v === '' || v == null ? null : Number(v));
      const missing = ['kcal', 'p', 'f', 'c'].filter((k) => num(fd[k]) == null);
      const rec = {
        id: food?.id || `c_${uid()}`, name: fd.name.trim(), cat: 'Мои продукты', custom: true,
        kcal: num(fd.kcal) ?? 0, p: num(fd.p) ?? 0, f: num(fd.f) ?? 0, c: num(fd.c) ?? 0, fiber: num(fd.fiber),
        portion: Number(fd.portion) || 100, portionLabel: `порция ${Number(fd.portion) || 100} г`,
        source: fd.source || 'Пользователь', approx: missing.length > 0 || !!f.approx, missing, barcode: f.barcode || null,
      };
      update((s) => {
        const i = s.nutrition.customFoods.findIndex((x) => x.id === rec.id);
        if (i >= 0) s.nutrition.customFoods[i] = rec; else s.nutrition.customFoods.push(rec);
      });
      close();
      toast(missing.length ? 'Продукт сохранён. Часть значений отсутствует — отмечен как неполный.' : 'Продукт сохранён');
    },
  });
}

function dishModal(dish = null) {
  const items = dish ? dish.ingredients.map((x) => ({ ...x })) : [];
  const draw = (wrap) => {
    const total = items.reduce((s, i) => s + Number(i.grams || 0), 0);
    const sum = items.reduce((a, i) => { const m = macros(foodById(i.foodId), Number(i.grams)); a.kcal += m.kcal; a.p += m.p; a.f += m.f; a.c += m.c; return a; }, { kcal: 0, p: 0, f: 0, c: 0, fiber: null });
    wrap.querySelector('#dish-items').innerHTML = items.length ? `<ul class="food-list">${items.map((i, k) => `<li><span>${esc(foodById(i.foodId)?.name)}</span><div class="row gap"><input type="number" class="inline-num" min="0" value="${i.grams}" data-k="${k}" aria-label="Граммы"> г<button class="icon-btn danger" data-mact="rm" data-k="${k}" aria-label="Убрать">${icon('trash')}</button></div></li>`).join('')}</ul>${macroRow(sum)}<p class="muted small">Сумма ингредиентов: ${r0(total)} г</p>` : '<p class="muted small">Добавьте ингредиенты.</p>';
    wrap.querySelectorAll('#dish-items input[data-k]').forEach((inp) => inp.addEventListener('change', () => { items[Number(inp.dataset.k)].grams = Number(inp.value) || 0; draw(wrap); }));
  };
  const wrap = openModal(`<h3>${dish ? 'Изменить блюдо' : 'Своё блюдо'}</h3>
    <div class="form">
      <label class="field"><span>Название блюда</span><input id="dish-name" value="${esc(dish?.name || '')}" placeholder="Например, Овсянка с бананом"></label>
      <label class="field"><span>Добавить ингредиент</span>${select('ing', allFoods().filter((f) => !f.dish).map((f) => [f.id, f.name]), '', 'id="ing-sel"')}</label>
      <div class="row gap"><input id="ing-g" type="number" min="1" value="100" class="inline-num" aria-label="Граммы"> г <button class="btn ghost sm" data-mact="addIng">${icon('plus')} Добавить</button></div>
      <div id="dish-items"></div>
      <label class="field"><span>Вес готового блюда, г (необязательно)</span><input id="dish-total" type="number" min="0" value="${dish?.totalWeight || ''}" placeholder="Если вес изменился при варке"></label>
      <div class="row end gap"><button class="btn ghost" data-mact="__close">Отмена</button><button class="btn primary" data-mact="save">Сохранить блюдо</button></div>
    </div>`, {
    addIng: () => { items.push({ foodId: wrap.querySelector('#ing-sel').value, grams: Number(wrap.querySelector('#ing-g').value) || 100 }); draw(wrap); },
    rm: (el) => { items.splice(Number(el.dataset.k), 1); draw(wrap); },
    save: (_, __, close) => {
      const name = wrap.querySelector('#dish-name').value.trim();
      if (!name || !items.length) { toast('Укажите название и хотя бы один ингредиент'); return; }
      const rec = { id: dish?.id || `dish_${uid()}`, name, ingredients: items, totalWeight: Number(wrap.querySelector('#dish-total').value) || null };
      update((s) => {
        const i = s.nutrition.dishes.findIndex((x) => x.id === rec.id);
        if (i >= 0) s.nutrition.dishes[i] = rec; else s.nutrition.dishes.push(rec);
      });
      close();
      toast('Блюдо сохранено');
    },
  }, { wide: true });
  draw(wrap);
}

// ---------- Штрихкод (Open Food Facts) ----------
let scanStream = null;
function stopScan() { scanStream?.getTracks().forEach((t) => t.stop()); scanStream = null; }

async function lookupBarcode(code, wrap) {
  const out = wrap.querySelector('#scan-out');
  const existing = getState().nutrition.customFoods.find((f) => f.barcode === code && !f.archived);
  if (existing) { out.innerHTML = `<p>Продукт уже есть в вашей базе: <b>${esc(existing.name)}</b>.</p>`; return; }
  if (!navigator.onLine) { out.innerHTML = '<p class="muted">Нет подключения к интернету. Создайте продукт вручную по этикетке.</p>'; return; }
  out.innerHTML = '<p class="muted">Поиск в Open Food Facts…</p>';
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_ru,nutriments,serving_quantity`);
    const j = await r.json();
    if (j.status !== 1 || !j.product) { out.innerHTML = '<p class="muted">Продукт не найден в Open Food Facts. Внесите данные с этикетки вручную.</p><button class="btn ghost sm" data-mact="manual">Создать вручную</button>'; wrap._prefill = { barcode: code }; return; }
    const n = j.product.nutriments || {};
    const v = (k) => (n[k] == null || n[k] === '' ? null : Math.round(Number(n[k]) * 10) / 10);
    const pf = {
      name: j.product.product_name_ru || j.product.product_name || `Продукт ${code}`,
      kcal: v('energy-kcal_100g'), p: v('proteins_100g'), f: v('fat_100g'), c: v('carbohydrates_100g'), fiber: v('fiber_100g'),
      portion: Number(j.product.serving_quantity) || 100, source: 'Open Food Facts (данные сообщества, проверьте по этикетке)', approx: true, barcode: code,
    };
    wrap._prefill = pf;
    out.innerHTML = `<p><b>${esc(pf.name)}</b></p><p class="muted small">На 100 г: ${pf.kcal ?? '—'} ккал · Б ${pf.p ?? '—'} · Ж ${pf.f ?? '—'} · У ${pf.c ?? '—'} · клетчатка ${pf.fiber ?? '—'}</p><p class="muted small">Данные введены пользователями Open Food Facts и могут быть неточными. Отсутствующие значения отмечены «—».</p><button class="btn primary sm" data-mact="manual">Проверить и сохранить</button>`;
  } catch (e) {
    out.innerHTML = '<p class="muted">Не удалось получить данные. Проверьте подключение или внесите данные вручную.</p><button class="btn ghost sm" data-mact="manual">Создать вручную</button>';
    wrap._prefill = { barcode: code };
  }
}

function scanModal() {
  const hasDetector = 'BarcodeDetector' in window;
  const wrap = openModal(`<h3>Сканирование штрихкода</h3>
    <p class="muted small">Данные упакованных продуктов берутся из открытой базы Open Food Facts (нужен интернет).</p>
    ${hasDetector ? '<div class="scan-box"><video id="scan-video" playsinline muted></video><button class="btn ghost sm" data-mact="cam">Включить камеру</button></div>' : '<p class="muted small">Сканирование камерой не поддерживается на этом устройстве — введите номер штрихкода вручную.</p>'}
    <div class="row gap"><input id="scan-code" inputmode="numeric" placeholder="Номер штрихкода" class="grow"><button class="btn primary sm" data-mact="find">Найти</button></div>
    <div id="scan-out"></div>`, {
    find: () => { const c = wrap.querySelector('#scan-code').value.trim(); if (c) lookupBarcode(c, wrap); },
    manual: () => { const pf = wrap._prefill; stopScan(); closeModal(); customFoodModal(null, pf); },
    cam: async () => {
      try {
        scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        const video = wrap.querySelector('#scan-video');
        video.srcObject = scanStream;
        await video.play();
        const det = new window.BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] });
        const loop = async () => {
          if (!scanStream || !document.body.contains(video)) return;
          try {
            const codes = await det.detect(video);
            if (codes.length) { const c = codes[0].rawValue; wrap.querySelector('#scan-code').value = c; stopScan(); lookupBarcode(c, wrap); return; }
          } catch (e) { /* кадр не распознан */ }
          setTimeout(loop, 300);
        };
        loop();
      } catch (e) { toast('Нет доступа к камере. Введите штрихкод вручную.'); }
    },
  }, { onClose: stopScan });
}

// ---------- Калькулятор ----------
function calcTab() {
  const foods = allFoods();
  const sum = calcItems.reduce((a, i) => { const m = macros(foodById(i.foodId), i.grams); a.kcal += m.kcal; a.p += m.p; a.f += m.f; a.c += m.c; if (m.fiber == null) a.fu = true; else a.fiber += m.fiber; return a; }, { kcal: 0, p: 0, f: 0, c: 0, fiber: 0, fu: false });
  return `<section class="card">
    <h3>Калькулятор пищевой ценности</h3>
    <p class="muted small">Выберите продукт и количество — значения пересчитываются автоматически. Можно собрать блюдо из нескольких продуктов.</p>
    <div class="row gap wrap calc-add">
      <label class="field grow"><span>Продукт</span>${select('cfood', foods.map((f) => [f.id, f.name]), 'oats_dry', 'id="calc-food"')}</label>
      <label class="field"><span>Количество, г</span><input id="calc-g" type="number" min="1" value="100" inputmode="decimal"></label>
      <button class="btn primary" data-act="calcAdd">${icon('plus')} Добавить</button>
    </div>
  </section>
  <section class="card">
    ${calcItems.length ? `<ul class="food-list">${calcItems.map((i, k) => { const f = foodById(i.foodId); const m = macros(f, i.grams); return `<li><div><b>${esc(f?.name)}</b><small class="muted">${r0(m.kcal)} ккал · Б ${r1(m.p)} · Ж ${r1(m.f)} · У ${r1(m.c)}</small></div>
      <div class="row gap"><input type="number" class="inline-num" min="0" value="${i.grams}" data-change="calcGrams" data-k="${k}" aria-label="Граммы"> г<button class="icon-btn danger" data-act="calcRm" data-k="${k}" aria-label="Убрать">${icon('trash')}</button></div></li>`; }).join('')}</ul>
      <h4>Итого</h4>${macroRow({ ...sum, fiber: sum.fu ? null : sum.fiber })}${sum.fu ? '<p class="muted small">Клетчатка: для части продуктов данных нет.</p>' : ''}
      <div class="row gap wrap"><button class="btn ghost sm" data-act="calcSaveDish">Сохранить как блюдо</button><button class="btn ghost sm" data-act="calcToDiary">Добавить в дневник</button><button class="btn ghost sm" data-act="calcClear">Очистить</button></div>`
      : '<p class="muted">Добавьте продукт, чтобы увидеть расчёт. Пример: овсянка 100 г.</p>'}
  </section>`;
}

// ---------- Аналитика питания ----------
function nAnalytics(query) {
  const period = query.period === 'month' ? 30 : 7;
  const days = Array.from({ length: period }, (_, i) => isoDate(addDays(new Date(), -period + 1 + i)));
  const totals = days.map((d) => ({ d, t: dayTotals(d) }));
  const lbl = (d) => fmtDate(d, { short: true });
  const logged = totals.filter((x) => x.t.count);
  const foodsSet = new Set();
  logged.forEach((x) => x.t.foods.forEach((f) => foodsSet.add(f)));
  const avg = (k) => (logged.length ? logged.reduce((s, x) => s + x.t[k], 0) / logged.length : 0);
  const mainMeals = ['breakfast', 'lunch', 'dinner'];
  return `<div class="row gap"><a class="btn ${period === 7 ? 'primary' : 'ghost'} sm" href="#/nutrition?tab=analytics&period=week">Неделя</a><a class="btn ${period === 30 ? 'primary' : 'ghost'} sm" href="#/nutrition?tab=analytics&period=month">Месяц</a></div>
    <p class="disclaimer">Графики показывают состав рациона для понимания питания. Это не нормы и не цели — индивидуальные потребности определяются с диетологом или врачом.</p>
    <section class="stats">
      <div class="stat"><small>Дней с записями</small><b>${logged.length} / ${period}</b></div>
      <div class="stat"><small>Разных продуктов</small><b>${foodsSet.size}</b></div>
      <div class="stat"><small>В среднем белки</small><b>${r0(avg('p'))} г</b><span class="muted small">по дням с записями</span></div>
      <div class="stat"><small>В среднем углеводы</small><b>${r0(avg('c'))} г</b></div>
    </section>
    <section class="card"><h3>Питательная ценность по дням</h3>
      ${barChart({ bars: totals.map((x) => ({ x: lbl(x.d), y: x.t.kcal, tip: `${lbl(x.d)}: ${r0(x.t.kcal)} ккал` })), yFmt: (v) => fmtNum(v), empty: 'Нет записей за период.' })}
      ${dataTable(['Дата', 'ккал', 'Белки', 'Жиры', 'Углеводы', 'Вода, мл'], totals.map((x) => [lbl(x.d), r0(x.t.kcal), r0(x.t.p), r0(x.t.f), r0(x.t.c), x.t.water]))}</section>
    <section class="card"><h3>Белки, жиры и углеводы, г</h3>
      ${lineChart({ series: [
        { name: 'Белки', color: SERIES[0], points: totals.map((x) => ({ x: lbl(x.d), y: x.t.count ? x.t.p : null, tip: `${lbl(x.d)}: ${r0(x.t.p)} г` })) },
        { name: 'Жиры', color: SERIES[1], points: totals.map((x) => ({ x: lbl(x.d), y: x.t.count ? x.t.f : null, tip: `${lbl(x.d)}: ${r0(x.t.f)} г` })) },
        { name: 'Углеводы', color: SERIES[2], points: totals.map((x) => ({ x: lbl(x.d), y: x.t.count ? x.t.c : null, tip: `${lbl(x.d)}: ${r0(x.t.c)} г` })) },
      ], yFmt: (v) => fmtNum(v), empty: 'Нет записей за период.' })}</section>
    <section class="card"><h3>Регулярность приёмов пищи</h3>
      <div class="regularity">${totals.map((x) => `<div class="reg-day" title="${esc(lbl(x.d))}"><small>${esc(DAY_SHORT[weekday(parseISO(x.d))])}</small>${mainMeals.map((m) => `<i class="${x.t.meals.has(m) ? 'on' : ''}" aria-label="${esc(MEALS.find((y) => y.id === m).name)}: ${x.t.meals.has(m) ? 'есть запись' : 'нет записи'}"></i>`).join('')}<span>${x.t.meals.size}</span></div>`).join('')}</div>
      <p class="muted small">Квадраты — завтрак, обед, ужин; число — сколько разных приёмов пищи записано (включая перекусы и питание вокруг тренировки).</p></section>
    <section class="card"><h3>Разнообразие продуктов</h3>
      ${barChart({ bars: totals.map((x) => ({ x: lbl(x.d), y: x.t.foods.size, tip: `${lbl(x.d)}: ${x.t.foods.size} продуктов` })), yFmt: (v) => fmtNum(v), color: SERIES[2], empty: 'Нет записей за период.' })}</section>`;
}

// ---------- Планировщик ----------
function plannerTab() {
  const plan = getState().nutrition.plan;
  const meals = MEALS.filter((m) => ['breakfast', 'lunch', 'dinner', 'snack'].includes(m.id));
  return `<p class="muted">Недельный план — это идеи, а не обязательное меню. Нажмите на продукт, чтобы заменить его похожим.</p>
    <div class="meal-plan">${[1, 2, 3, 4, 5, 6, 7].map((d) => {
      const tpls = dayTemplates(addDays(new Date(), (d - weekday(new Date()) + 7) % 7));
      return `<article class="card mp-day"><h3>${DAY_NAMES[d]}<small class="muted">${tpls.length ? tpls.map((t) => (t.kind === 'gym' ? 'зал' : 'бассейн')).join(' + ') : 'отдых'}</small></h3>
      ${meals.map((m) => {
        const items = plan[d]?.[m.id] || [];
        return `<div class="mp-meal"><div class="row between"><b>${esc(m.name)}</b><button class="icon-btn" data-act="planAdd" data-d="${d}" data-meal="${m.id}" aria-label="Добавить">${icon('plus')}</button></div>
          ${items.length ? `<ul>${items.map((i, k) => `<li><button class="link" data-act="planSwap" data-d="${d}" data-meal="${m.id}" data-k="${k}">${esc(foodById(i.foodId)?.name || '—')}</button><small class="muted">${r0(i.grams)} г</small><button class="icon-btn danger" data-act="planRm" data-d="${d}" data-meal="${m.id}" data-k="${k}" aria-label="Убрать">${icon('x')}</button></li>`).join('')}</ul>` : '<p class="muted small">—</p>'}</div>`;
      }).join('')}
      ${d === weekday(new Date()) ? `<button class="btn ghost sm" data-act="planToDiary" data-d="${d}">Перенести в дневник сегодня</button>` : ''}
      </article>`;
    }).join('')}</div>
    <section class="card"><h3>Примеры полноценного питания для пловца</h3>
      <div class="ideas-grid">${Object.entries(MEAL_IDEAS).map(([meal, ideas]) => `<div><h4>${esc(MEALS.find((m) => m.id === meal).name)}</h4><ul class="plain-list">${ideas.map((i) => `<li><span>${esc(i.name)}</span></li>`).join('')}</ul></div>`).join('')}</div>
    </section>`;
}

function planAddModal(d, meal) {
  const ideas = MEAL_IDEAS[meal] || [];
  openModal(`<h3>${esc(DAY_NAMES[d])}: ${esc(MEALS.find((m) => m.id === meal).name)}</h3>
    <h4>Готовые идеи</h4><div class="pick-list">${ideas.map((i, k) => `<button class="pick" data-mact="idea" data-k="${k}"><span><b>${esc(i.name)}</b><small>${esc(i.foods.map(([f, g]) => `${foodById(f)?.name} ${g} г`).join(', '))}</small></span>${icon('plus')}</button>`).join('')}</div>
    <h4>Или продукт</h4><div class="row gap">${select('pf', allFoods().map((f) => [f.id, f.name]), '', 'id="pf-sel" class="grow"')}<input id="pf-g" type="number" class="inline-num" value="100" min="1" aria-label="Граммы"> г<button class="btn primary sm" data-mact="one">Добавить</button></div>`, {
    idea: (el, _, close) => { const idea = ideas[Number(el.dataset.k)]; update((s) => { const p = s.nutrition.plan; p[d] = p[d] || {}; p[d][meal] = [...(p[d][meal] || []), ...idea.foods.map(([foodId, grams]) => ({ foodId, grams }))]; }); close(); },
    one: (_, __, close) => { const foodId = document.getElementById('pf-sel').value; const grams = Number(document.getElementById('pf-g').value) || 100; update((s) => { const p = s.nutrition.plan; p[d] = p[d] || {}; p[d][meal] = [...(p[d][meal] || []), { foodId, grams }]; }); close(); },
  });
}

function swapModal(d, meal, k) {
  const cur = getState().nutrition.plan[d][meal][k];
  const opts = SWAPS[cur.foodId] || [];
  const curFood = foodById(cur.foodId);
  const alt = opts.length ? opts.map(foodById).filter(Boolean) : allFoods().filter((f) => f.cat === curFood?.cat && f.id !== cur.foodId).slice(0, 6);
  openModal(`<h3>Заменить: ${esc(curFood?.name || '')}</h3><p class="muted small">Похожие по роли в рационе продукты. Количество сохранится.</p>
    <div class="pick-list">${alt.length ? alt.map((f) => `<button class="pick" data-mact="swap" data-id="${f.id}"><span><b>${esc(f.name)}</b><small>${r0(f.kcal)} ккал · Б ${r1(f.p)} · Ж ${r1(f.f)} · У ${r1(f.c)} / 100 г</small></span>${icon('swap')}</button>`).join('') : '<p class="muted">Нет вариантов замены.</p>'}</div>`, {
    swap: (el, _, close) => { update((s) => { s.nutrition.plan[d][meal][k].foodId = el.dataset.id; }); close(); toast('Продукт заменён'); },
  });
}

// ---------- Обучение и добавки ----------
function learnTab(query) {
  const open = query.topic;
  return `<section class="topics">${NUTRITION_TOPICS.map((t, i) => `<details class="card topic" ${open === t.id ? 'open' : ''} id="topic-${t.id}"><summary><span class="topic-n">${i + 1}</span>${esc(t.title)}</summary>${t.body.map((p) => `<p>${esc(p)}</p>`).join('')}</details>`).join('')}</section>
    <p class="disclaimer">Общая образовательная информация. Персональные потребности в энергии и питательных веществах для несовершеннолетнего спортсмена определяются со спортивным диетологом или врачом с учётом роста и нагрузки.</p>`;
}

function supplementsTab() {
  return `<div class="banner info">${icon('shield')}<div><b>Supplement Information</b><p>Спортивные добавки не заменяют полноценное питание. Раздел носит образовательный характер: приложение не назначает дозировки, не рекомендует и не ранжирует добавки. Любой приём — только после обсуждения с врачом.</p></div></div>
    <section class="supp-grid">${SUPPLEMENTS.map((s) => `<article class="card supp">
      <h3>${esc(s.name)}</h3>
      <dl><dt>Что это</dt><dd>${esc(s.what)}</dd><dt>Для чего используется</dt><dd>${esc(s.use)}</dd><dt>Ограничения</dt><dd>${esc(s.limits)}</dd>
      <dt>Обсудить с врачом</dt><dd><ul>${s.ask.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></dd><dt>Возможные риски</dt><dd>${esc(s.risks)}</dd>
      <dt>Надёжность научных данных</dt><dd>${esc(s.evidence)}</dd></dl></article>`).join('')}</section>`;
}

export function render(params, query) {
  const tab = query.tab || 'today';
  const body = { today: diary, foods: foodsTab, calc: calcTab, analytics: nAnalytics, planner: plannerTab, learn: learnTab, supplements: supplementsTab }[tab] || diary;
  return `${header('Nutrition Center', 'Дневник питания, база продуктов и образование')}
    ${tabs(TABS, tab, '#/nutrition')}${body(query)}`;
}

export function mount(root, params, query) {
  if (query.topic) document.getElementById(`topic-${query.topic}`)?.scrollIntoView({ block: 'start' });
}

function addFoodsToDiary(date, meal, foods) {
  update((s) => {
    const list = s.nutrition.diary[date] || (s.nutrition.diary[date] = []);
    foods.forEach(([foodId, grams]) => list.push({ id: uid(), foodId, qty: grams, unit: 'g', meal, time: Date.now() }));
  });
}

export const actions = {
  water: (el) => update((s) => { const d = el.dataset.date; s.nutrition.water[d] = Math.max(0, (s.nutrition.water[d] || 0) + Number(el.dataset.d)); }),
  addEntry: (el) => entryModal({ date: el.dataset.date, meal: el.dataset.meal }),
  editEntry: (el) => entryModal({ date: el.dataset.date, entry: dayEntries(el.dataset.date).find((e) => e.id === el.dataset.id) }),
  delEntry: async (el) => {
    if (!(await confirmDialog('Удалить запись?', 'Запись будет удалена из дневника.', 'Удалить', true))) return;
    update((s) => { s.nutrition.diary[el.dataset.date] = (s.nutrition.diary[el.dataset.date] || []).filter((e) => e.id !== el.dataset.id); });
  },
  addIdea: (el) => {
    const idea = MEAL_IDEAS[el.dataset.meal].find((i) => i.name === el.dataset.idea);
    addFoodsToDiary(el.dataset.date, el.dataset.meal, idea.foods);
    toast('Добавлено в дневник — проверьте количество');
  },
  foodSearch: (el) => { location.hash = `#/nutrition?tab=foods&q=${encodeURIComponent(el.value)}`; },
  foodCat: (el) => { const q = new URLSearchParams(location.hash.split('?')[1]); q.set('cat', el.value); location.hash = `#/nutrition?${q}`; },
  newFood: () => customFoodModal(),
  editFood: (el) => customFoodModal(getState().nutrition.customFoods.find((f) => f.id === el.dataset.id)),
  newDish: () => dishModal(),
  editDish: (el) => dishModal(getState().nutrition.dishes.find((d) => d.id === el.dataset.id)),
  delFood: async (el) => {
    const id = el.dataset.id;
    if (!(await confirmDialog('Удалить?', 'Записи дневника с этим продуктом сохранятся.', 'Удалить', true))) return;
    update((s) => {
      // Не удаляем физически, чтобы записи дневника не потеряли данные
      const arr = id.startsWith('dish_') ? s.nutrition.dishes : s.nutrition.customFoods;
      const f = arr.find((x) => x.id === id);
      if (f) f.archived = true;
    });
  },
  scan: () => scanModal(),
  calcAdd: () => { calcItems.push({ foodId: document.getElementById('calc-food').value, grams: Number(document.getElementById('calc-g').value) || 100 }); update(() => {}); },
  calcGrams: (el) => { calcItems[Number(el.dataset.k)].grams = Number(el.value) || 0; update(() => {}); },
  calcRm: (el) => { calcItems.splice(Number(el.dataset.k), 1); update(() => {}); },
  calcClear: () => { calcItems = []; update(() => {}); },
  calcSaveDish: () => { dishModal({ id: null, name: '', ingredients: calcItems.map((i) => ({ ...i })), totalWeight: null }); },
  calcToDiary: () => {
    openModal(`<h3>Добавить в дневник</h3><label class="field"><span>Приём пищи</span>${select('meal', MEALS.map((m) => [m.id, m.name]), 'lunch', 'id="ctd-meal"')}</label><div class="row end gap"><button class="btn ghost" data-mact="__close">Отмена</button><button class="btn primary" data-mact="ok">Добавить</button></div>`, {
      ok: (_, __, close) => { addFoodsToDiary(isoDate(), document.getElementById('ctd-meal').value, calcItems.map((i) => [i.foodId, i.grams])); close(); toast('Добавлено в дневник'); },
    });
  },
  planAdd: (el) => planAddModal(Number(el.dataset.d), el.dataset.meal),
  planSwap: (el) => swapModal(Number(el.dataset.d), el.dataset.meal, Number(el.dataset.k)),
  planRm: (el) => update((s) => { s.nutrition.plan[el.dataset.d][el.dataset.meal].splice(Number(el.dataset.k), 1); }),
  planToDiary: (el) => {
    const p = getState().nutrition.plan[el.dataset.d] || {};
    Object.entries(p).forEach(([meal, items]) => addFoodsToDiary(isoDate(), meal, items.map((i) => [i.foodId, i.grams])));
    toast('План перенесён в дневник');
  },
};
