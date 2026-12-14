// Расчёт пищевой ценности. Калорийность — информационный показатель, а не цель.
import { getState } from './store.js';
import { FOODS } from './data/foods.js';

export function dishAsFood(d) {
  const st = getState();
  const ing = d.ingredients.map((i) => ({ ...i, food: foodById(i.foodId, st) })).filter((i) => i.food);
  const raw = ing.reduce((s, i) => s + Number(i.grams || 0), 0);
  const total = Number(d.totalWeight) || raw || 1;
  const sum = (k) => ing.reduce((s, i) => s + (i.food[k] == null ? 0 : (i.food[k] * i.grams) / 100), 0);
  const fiberKnown = ing.every((i) => i.food.fiber != null);
  return {
    id: d.id, name: d.name, cat: 'Мои блюда', dish: true,
    kcal: (sum('kcal') / total) * 100, p: (sum('p') / total) * 100, f: (sum('f') / total) * 100, c: (sum('c') / total) * 100,
    fiber: fiberKnown ? (sum('fiber') / total) * 100 : null,
    portion: total, portionLabel: `всё блюдо ${Math.round(total)} г`,
    source: 'Рассчитано из ингредиентов', approx: ing.some((i) => i.food.approx),
  };
}

export function allFoods() {
  const st = getState();
  return [
    ...FOODS,
    ...st.nutrition.customFoods.filter((f) => !f.archived),
    ...st.nutrition.dishes.filter((d) => !d.archived).map(dishAsFood),
  ];
}

export function foodById(id, st = getState()) {
  if (!id) return null;
  if (id.startsWith('dish_')) {
    const d = st.nutrition.dishes.find((x) => x.id === id);
    return d ? dishAsFood(d) : null;
  }
  return FOODS.find((f) => f.id === id) || st.nutrition.customFoods.find((f) => f.id === id) || null;
}

export function gramsOf(entry, food) {
  if (entry.unit === 'portion') return Number(entry.qty) * (food?.portion || 100);
  return Number(entry.qty) || 0; // г или мл (≈ г для большинства напитков)
}

export function macros(food, grams) {
  if (!food) return { kcal: 0, p: 0, f: 0, c: 0, fiber: null };
  const k = grams / 100;
  return {
    kcal: food.kcal * k, p: food.p * k, f: food.f * k, c: food.c * k,
    fiber: food.fiber == null ? null : food.fiber * k,
  };
}

export function entryMacros(entry) {
  const food = foodById(entry.foodId);
  return { food, grams: gramsOf(entry, food), ...macros(food, gramsOf(entry, food)) };
}

export function dayEntries(iso) { return getState().nutrition.diary[iso] || []; }

export function dayTotals(iso) {
  const t = { kcal: 0, p: 0, f: 0, c: 0, fiber: 0, fiberUnknown: false, count: 0, meals: new Set(), foods: new Set() };
  dayEntries(iso).forEach((e) => {
    const m = entryMacros(e);
    t.kcal += m.kcal; t.p += m.p; t.f += m.f; t.c += m.c;
    if (m.fiber == null) t.fiberUnknown = true; else t.fiber += m.fiber;
    t.count++;
    t.meals.add(e.meal);
    t.foods.add(e.foodId);
  });
  t.water = getState().nutrition.water[iso] || 0;
  return t;
}

export const r0 = (v) => Math.round(v || 0);
export const r1 = (v) => (v == null ? '—' : (Math.round(v * 10) / 10).toLocaleString('ru-RU'));
