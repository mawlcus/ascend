// Nutrition center: daily meals, weekly plan, recipes, grocery list, hydration, acne-and-food evidence.
import * as db from './db.js';
import { h, today, addDays, fmtDate } from './util.js';
import { card, modal, toast, kpi, chip, pbar } from './ui.js';
import { planDay, mealsFor, nutritionTargets } from './eng-planner.js';
import { MEALS, MEAL, HYDRATION_TIPS, ACNE_NUTRITION } from './data-meals.js';
import { barChart } from './charts.js';
import { go } from './app.js';

export async function render(root, [tab = 'today']) {
  root.append(h('div.topbar', h('div.grow', h('h1', 'Nutrition'), h('div.sub', 'Whole-food meals that fuel growth, muscle and basketball — varied every day'))));
  root.append(h('div.tabs', [['today', 'Today'], ['week', 'Week plan'], ['grocery', 'Grocery list'], ['recipes', 'Recipes'], ['science', 'Hydration & skin']].map(([k, l]) => h(`button${tab === k ? '.on' : ''}`, { onclick: () => go(`fuel/${k}`) }, l))));
  ({ today: todayTab, week, grocery, recipes, science }[tab] || todayTab)(root);
}

const mealCard = (slot, m, date, span = 'span-4') => h(`div.card.${span}`, h('div.row.between', chip(slot), h('span.faint', `${m.mins} min · ~${m.kcal} kcal · ${m.protein} g protein`)), h('h3', { style: { margin: '8px 0' } }, m.name),
  h('div.muted', { style: { fontSize: '13px' } }, m.ingredients.map((i) => i[0]).join(', ')),
  h('div.row', { style: { marginTop: '10px' } }, h('button.btn.sm', { onclick: () => recipe(m) }, 'Recipe'), date ? h('button.btn.sm', { onclick: () => swap(date, slot) }, '⇄ Swap') : null, m.tags.includes('lowGI') ? chip('lower-GI') : null));

function todayTab(root) {
  const d = today(); const p = planDay(d); const t = p.nutrition;
  const water = db.kv('water', {})[d] || 0;
  root.append(h('div.kpis', { style: { marginBottom: '14px' } }, kpi('Protein target', t.protein), kpi('Water', `${water}/${t.water} cups`), kpi('Day type', p.training ? 'Training' : 'Rest'), kpi('Est. kcal (plan)', Object.values(p.meals).reduce((s, m) => s + m.kcal, 0))));
  root.append(h('div.card', { style: { marginBottom: '14px' } }, h('p', '🥗 ', t.note), h('p.faint', { style: { fontSize: '12.5px' } }, 'Energy estimates are rough guides, not targets to hit exactly. A growing 6\'2" athlete usually needs a lot of food — if you\'re hungry, eat more of the same foods.'),
    h('div.row', h('span', '💧'), h('div.grow', pbar((water / t.water) * 100)), h('button.btn.sm', { onclick: () => db.setKV('water', { ...db.kv('water', {}), [d]: Math.max(0, water - 1) }) }, '−'), h('button.btn.sm.primary', { onclick: () => db.setKV('water', { ...db.kv('water', {}), [d]: water + 1 }) }, '+ cup'))));
  root.append(h('div.grid', Object.entries(p.meals).map(([slot, m]) => mealCard(slot, m, d))));
}

function swap(date, slot) {
  const base = slot === 'pre' || slot === 'post' ? slot : slot;
  const opts = MEALS.filter((m) => m.slot === base);
  const close = modal(`Swap ${slot}`, h('div.list', opts.map((m) => h('div.li', h('div.grow', h('b', m.name), h('div.faint', `${m.protein} g protein · ${m.mins} min`)), h('button.btn.sm', { onclick: async () => { await db.setKV('mealSwaps', { ...db.kv('mealSwaps', {}), [`${date}:${slot}`]: m.id }); close(); } }, 'Choose')))));
}

export function recipe(m) {
  modal(m.name, h('div.stack', h('div.chips', chip(`${m.mins} min`), chip(`~${m.kcal} kcal`), chip(`${m.protein} g protein`), ...m.tags.map((t) => chip(t))),
    h('h3', 'Ingredients'), h('ul', m.ingredients.map(([n, q]) => h('li', `${q ? q + ' ' : ''}${n}`))),
    h('h3', 'Steps'), h('ol.steps', m.steps.map((s) => h('li', s))),
    m.swaps.length ? [h('h3', 'Substitutions'), h('ul.muted', m.swaps.map((s) => h('li', s)))] : null));
}

function week(root) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), i));
  root.append(h('div.stack', days.map((d) => { const p = planDay(d, { deep: false }); const m = mealsFor(d, p.training); return h('div.card', h('div.row.between', h('b', fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' })), chip(p.training ? 'training day' : 'rest day')), h('div.list', Object.entries(m).map(([slot, meal]) => h('div.li', chip(slot), h('span.grow', { style: { cursor: 'pointer' }, onclick: () => recipe(meal) }, meal.name), h('button.btn.xs', { onclick: () => swap(d, slot) }, '⇄'))))); })));
}

function grocery(root) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(today(), i));
  const agg = {};
  days.forEach((d) => { const p = planDay(d, { deep: false }); Object.values(mealsFor(d, p.training)).forEach((m) => m.ingredients.forEach(([n, q, aisle]) => { const k = n.toLowerCase(); agg[k] ||= { name: n, aisle, uses: [] }; agg[k].uses.push(q || '✓'); })); });
  const checked = db.kv('groceryChecked', {});
  const byAisle = {}; Object.values(agg).forEach((i) => (byAisle[i.aisle] ||= []).push(i));
  const extra = db.kv('groceryExtra', []);
  root.append(h('div.row', { style: { marginBottom: '12px' } }, h('span.muted.grow', `Next 7 days of planned meals · ${Object.keys(agg).length} items`), h('button.btn.sm', { onclick: () => { const txt = Object.entries(byAisle).map(([a, l]) => `${a}:\n${l.map((i) => `- ${i.name} (${i.uses.length}x)`).join('\n')}`).join('\n\n') + (extra.length ? `\n\nOther:\n${extra.map((x) => '- ' + x).join('\n')}` : ''); navigator.clipboard?.writeText(txt).then(() => toast('Copied — paste into Notes or Reminders', { icon: '📋' })); } }, '📋 Copy list'), h('button.btn.sm', { onclick: () => db.setKV('groceryChecked', {}) }, 'Uncheck all')));
  root.append(h('div.grid', ...Object.entries(byAisle).sort().map(([a, list]) => card(a, '🛒', h('div.list', list.map((i) => { const k = i.name.toLowerCase(); return h('div.li', h(`button.check${checked[k] ? '.on' : ''}`, { 'aria-label': `Got ${i.name}`, onclick: () => db.setKV('groceryChecked', { ...checked, [k]: !checked[k] }) }, '✓'), h('span.grow', { style: checked[k] ? { textDecoration: 'line-through', color: 'var(--faint)' } : {} }, i.name), h('span.faint', `${i.uses.length}×`)); })), { span: 'span-4', collapsible: false })),
    card('Other items', '➕', h('div.stack', h('div.list', extra.map((x, i) => h('div.li', h('span.grow', x), h('button.icon-btn.sm', { 'aria-label': 'Remove', onclick: () => db.setKV('groceryExtra', extra.filter((_, j) => j !== i)) }, '✕')))), h('input', { placeholder: 'Add item + Enter', onkeydown: (e) => { if (e.key === 'Enter' && e.target.value) { db.setKV('groceryExtra', [...extra, e.target.value]); e.target.value = ''; } } })), { span: 'span-4', collapsible: false })));
}

function recipes(root) {
  const slots = ['breakfast', 'lunch', 'dinner', 'snack', 'pre', 'post'];
  root.append(...slots.map((s) => h('div', { style: { marginBottom: '16px' } }, h('h2', { style: { margin: '6px 0 10px', textTransform: 'capitalize' } }, s === 'pre' ? 'Pre-workout' : s === 'post' ? 'Post-workout' : s), h('div.grid', MEALS.filter((m) => m.slot === s).map((m) => mealCard(s, m, null))))));
}

function science(root) {
  const d = today(); const w = db.kv('water', {});
  const bars = Array.from({ length: 14 }, (_, i) => { const dd = addDays(d, -13 + i); return { label: fmtDate(dd, { month: 'numeric', day: 'numeric' }), value: w[dd] || 0, tip: `${w[dd] || 0} cups` }; });
  root.append(h('div.grid', h('div.card.span-6', barChart({ title: 'Water (cups/day)', bars, slot: 2 })),
    card('Hydration', '💧', h('ul.muted', HYDRATION_TIPS.map((x) => h('li', x))), { span: 'span-6', collapsible: false }),
    card('Food & acne — what the evidence says', '🔬', h('div.stack', h('ul.muted', ACNE_NUTRITION.map((x) => h('li', x))), h('a', { href: 'https://www.aad.org/public/diseases/acne/causes/diet', target: '_blank', rel: 'noopener' }, 'AAD: Can the right diet get rid of acne? ↗')), { span: 'span-6', collapsible: false }),
    card('Fueling a growing athlete', '⚡', h('ul.muted', h('li', 'Eat 3 meals + 2–3 snacks. Skipping meals hurts training, growth and focus.'), h('li', 'Protein at every meal (eggs, dairy, meat, fish, beans, tofu). Food first; supplements aren\'t needed.'), h('li', 'Carbs are your main fuel for basketball — rice, oats, potatoes, fruit, bread.'), h('li', 'No extreme diets, cutting, or "dry scooping." If you want to change body weight, talk to a doctor or sports dietitian.')), { span: 'span-6', collapsible: false })));
}
