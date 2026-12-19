// Personal care & appearance center: skincare, products, treatment response, grooming, posture, hair, outfits, photos.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, diffDays, uid } from './util.js';
import { card, modal, toast, kpi, chip, field, scale, confirmBox, pbar } from './ui.js';
import { careFor, periodicDue } from './eng-planner.js';
import * as M from './eng-metrics.js';
import { SKIN_AM, SKIN_PM, SKIN_RULES, PERIODIC, POSTURE_ROUTINE, NECK_ROUTINE, HAIRSTYLES, HAIR_CARE, OUTFIT_TIPS, LOOKS } from './data-care.js';
import { EX } from './data-exercises.js';
import { lineChart, heatmap } from './charts.js';
import { exInfo } from './view-train.js';
import { go } from './app.js';

export async function render(root, [tab = 'skin']) {
  root.append(h('div.topbar', h('div.grow', h('h1', 'Personal care'), h('div.sub', 'Skin, grooming, posture, style — healthy and practical. No face scores, ever.'))));
  root.append(h('div.tabs', [['skin', 'Skincare'], ['grooming', 'Grooming'], ['posture', 'Posture & face'], ['hair', 'Hair'], ['style', 'Outfits'], ['photos', 'Private photos']].map(([k, l]) => h(`button${tab === k ? '.on' : ''}`, { onclick: () => go(`care/${k}`) }, l))));
  return ({ skin, grooming, posture, hair, style, photos }[tab] || skin)(root);
}

function skin(root) {
  const d = today(); const s = st.settings(); const cf = careFor(d);
  const rec = db.get(`skin:${d}`) || { id: `skin:${d}`, type: 'skin', date: d, steps: {} };
  rec.steps ||= {};
  const save = () => db.put(rec);
  const routine = (title, list, key) => h('div.card.span-6', h('div.card-head', h('h3', title), rec[key] ? chip('✓ done', 'verified') : null),
    h('div.list', list.filter((x) => !(x.id === 'bp' && !s.usesBP)).map((x) => { const k = `${key}:${x.id}`; const ck = h(`button.check${rec.steps[k] ? '.on' : ''}`, { 'aria-label': x.label, onclick: () => { rec.steps[k] = !rec.steps[k]; ck.classList.toggle('on'); } }, '✓'); return h('div.li', ck, h('span.grow', x.label, x.id === 'adapalene' ? h('div.faint', { style: { fontSize: '12px' } }, cf.adapalene.every ? `${cf.useTonight ? 'Tonight: YES' : 'Tonight: skip (rest night)'} · ${cf.adapalene.freq}` : 'Set a start date below') : null)); })),
    h('button.btn.primary', { style: { marginTop: '8px' }, onclick: async () => { rec[key] = true; await save(); await st.setStatus(d, key === 'am' ? 'am-care' : 'pm-care', 'done'); toast(`${title} done ✨`, { icon: '🧴' }); } }, `Complete ${key.toUpperCase()} routine`));
  const days = Array.from({ length: 84 }, (_, i) => { const dd = addDays(d, -83 + i); const r = db.get(`skin:${dd}`); return { date: dd, value: r ? ((r.am ? 1 : 0) + (r.pm ? 1 : 0)) / 2 : null, tip: r ? `${r.am ? 'AM ✓' : 'AM –'} ${r.pm ? 'PM ✓' : 'PM –'}` : 'no log' }; });
  const logs = db.byDate('skin').filter((x) => x.breakouts != null || x.irritation != null);
  const prods = db.all('product');
  root.append(h('div.grid',
    routine('Morning routine', SKIN_AM, 'am'), routine('Evening routine', SKIN_PM, 'pm'),
    card('Today\'s skin log', '📝', h('div.stack',
      field('Breakouts today (0 clear – 5 bad)', scale(rec.breakouts ?? '', (v) => { rec.breakouts = v; save(); }, { min: 0, max: 5 })),
      field('Irritation / dryness (0 none – 5 burning)', scale(rec.irritation ?? '', (v) => { rec.irritation = v; save(); }, { min: 0, max: 5 })),
      field('Notes', h('input', { value: rec.notes || '', placeholder: 'new product, stress, sweaty practice…', onchange: (e) => { rec.notes = e.target.value; save(); } })),
      h('p.faint', { style: { fontSize: '12.5px' } }, 'Irritation ≥ 3 automatically slows your retinoid schedule.')), { span: 'span-6', collapsible: false }),
    card('Treatment plan', '💊', h('div.stack',
      field('Adapalene (Differin) start date', h('input', { type: 'date', value: s.adapaleneStart || '', onchange: (e) => st.saveSettings({ adapaleneStart: e.target.value || null }) }), 'OTC retinoid, first-line for acne (AAD). Leave blank if you are not using it.'),
      h('label.row', h('input.toggle', { type: 'checkbox', checked: s.usesBP, onchange: (e) => st.saveSettings({ usesBP: e.target.checked }) }), 'Using benzoyl peroxide (bleaches towels/pillowcases — use white ones)'),
      h('div.adj', h('b', `Schedule: ${cf.adapalene.freq}`), h('div.muted', cf.adapalene.note)),
      s.adapaleneStart ? treatmentCheck(s.adapaleneStart) : null), { span: 'span-6', collapsible: false }),
    h('div.card.span-12', heatmap({ title: 'Routine consistency — last 12 weeks', days })),
    h('div.card.span-8', lineChart({ title: 'Treatment response (your logs)', series: [{ name: 'Breakouts', points: logs.filter((x) => x.breakouts != null).map((x) => ({ x: x.date, y: +x.breakouts })) }, { name: 'Irritation', slot: 1, points: logs.filter((x) => x.irritation != null).map((x) => ({ x: x.date, y: +x.irritation })) }].filter((x) => x.points.length), empty: 'Log breakouts/irritation a few times a week to see how your skin responds.' })),
    card('Products', '🧴', h('div.stack', prods.length ? h('div.list', prods.map((p) => h('div.li', h('div.grow', h('b', p.name), h('div.faint', { style: { fontSize: '12px' } }, `${p.kind} · started ${fmtDate(p.started)}${p.stopped ? ` · stopped ${fmtDate(p.stopped)}` : ` · ${diffDays(p.started, today())} days`}`)), h('button.icon-btn.sm', { 'aria-label': 'Edit product', onclick: () => productEditor(p) }, '✎')))) : h('div.empty', 'Track each product so you can tell what helps.'), h('button.btn.sm', { onclick: () => productEditor() }, '+ Product')), { span: 'span-4', collapsible: false }),
    card('Rules that matter', '✅', h('ul.muted', SKIN_RULES.map((r) => h('li', r))), { span: 'span-12', id: 'skinrules' })));
}
function treatmentCheck(start) {
  const n = diffDays(start, today()); if (n < 0) return null;
  const before = M.skinConsistency(start, addDays(start, 13));
  const logs = db.byDate('skin').filter((x) => x.breakouts != null);
  const first = logs.filter((x) => x.date < addDays(start, 14)).map((x) => +x.breakouts); const recent = logs.filter((x) => x.date >= addDays(today(), -13)).map((x) => +x.breakouts);
  const avg = (a) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);
  const a0 = avg(first), a1 = avg(recent);
  return h('div.stack', h('div.row', h('b', `Day ${n}`), h('div.grow', pbar(Math.min(100, (n / 84) * 100))), h('span.faint', '12-week check')),
    h('p.muted', { style: { fontSize: '13px' } }, n < 56 ? 'Weeks 1–8: skin often looks the same or briefly worse ("purging"). Consistency is what counts.' : a0 != null && a1 != null ? (a1 < a0 ? `Breakouts averaging ${a1} vs ${a0} at the start — it\'s working. Keep going.` : `Breakouts ${a1} vs ${a0} at the start. If no improvement by week 12, see a dermatologist — prescription options work very well.`) : 'Log breakouts to let the coach judge treatment response.'));
}
function productEditor(p = {}) {
  const v = { name: '', kind: 'cleanser', active: '', started: today(), stopped: '', notes: '', ...p };
  const close = modal(p.id ? 'Edit product' : 'Add product', h('div.form-grid', field('Name', h('input', { value: v.name, oninput: (e) => (v.name = e.target.value) })), field('Type', h('select', { onchange: (e) => (v.kind = e.target.value) }, ['cleanser', 'treatment', 'moisturizer', 'sunscreen', 'hair', 'other'].map((k) => h('option', { selected: k === v.kind }, k)))), field('Active ingredient', h('input', { value: v.active, placeholder: 'adapalene 0.1%', oninput: (e) => (v.active = e.target.value) })), field('Started', h('input', { type: 'date', value: v.started, oninput: (e) => (v.started = e.target.value) })), field('Stopped', h('input', { type: 'date', value: v.stopped, oninput: (e) => (v.stopped = e.target.value) })), field('Notes / reaction', h('input', { value: v.notes, oninput: (e) => (v.notes = e.target.value) }))),
    { foot: [p.id ? h('button.btn.danger', { onclick: async () => { await db.del(p.id); close(); } }, 'Delete') : null, h('button.btn.primary', { onclick: async () => { if (!v.name) return; await db.put({ ...v, type: 'product' }); close(); } }, 'Save')].filter(Boolean) });
}

function grooming(root) {
  const last = db.kv('periodic', {}); const due = periodicDue(today()).map((p) => p.id);
  root.append(h('div.grid', card('Grooming schedule', '💈', h('div.list', PERIODIC.map((p) => { const l = last[p.id]; const next = l ? addDays(l, p.everyDays) : today(); return h('div.li', h('div.grow', h('b', p.label), h('div.faint', { style: { fontSize: '12.5px' } }, `${l ? `Last: ${fmtDate(l)} · ` : ''}every ${p.everyDays} days · ${p.tip}`)), due.includes(p.id) ? chip('due', 'likely') : chip(`next ${fmtDate(next)}`), h('button.btn.sm', { onclick: async () => { await db.setKV('periodic', { ...db.kv('periodic', {}), [p.id]: today() }); toast(`${p.label} logged`, { icon: '✅' }); } }, 'Done today')); })), { span: 'span-8', collapsible: false }),
    card('Daily basics', '🪥', h('ul.muted', h('li', 'Brush 2 min, twice a day, fluoride toothpaste; floss or use picks once a day (ADA).'), h('li', 'Shower after training; deodorant daily; clean socks/athletic gear after every use.'), h('li', 'Keep nails short and clean.'), h('li', 'Lip balm with SPF on ski days.')), { span: 'span-4', collapsible: false }),
    card('Eyebrows', '✨', h('ul.muted', h('li', 'Brush brows upward; tweeze only clear strays between the brows and a few underneath.'), h('li', 'Never thin the top line or change your natural shape — over-plucked hairs may not fully grow back.'), h('li', 'Every ~2 weeks is plenty. Unsure? Ask your barber to tidy them.')), { span: 'span-6', collapsible: false }),
    card('Under-eyes', '👁', h('ul.muted', h('li', 'Biggest levers: 8–10 h sleep, treating allergies (don\'t rub itchy eyes), sunscreen/sunglasses.'), h('li', 'Puffy morning? 2-min cool compress (cool spoon/cloth, not ice directly).'), h('li', 'Some darkness is genetic/structural and normal. One-sided swelling or sudden changes → see a doctor.')), { span: 'span-6', collapsible: false })));
}

function posture(root) {
  root.append(h('div.grid',
    card('Daily posture & neck routine (~8 min)', '🧍', h('div.stack', h('p.muted', 'Scheduled daily by the Personal Care Coach. Tap an exercise for technique.'), h('div.list', POSTURE_ROUTINE.map((p) => h('div.li', { style: { cursor: 'pointer' }, onclick: () => exInfo(EX[p.ex]) }, h('b.grow', EX[p.ex].name), chip(p.dose)))),
      h('div.adj', h('b', NECK_ROUTINE.label), h('div.muted', NECK_ROUTINE.dose), h('div.faint', { style: { fontSize: '12.5px' } }, NECK_ROUTINE.note))), { span: 'span-6', collapsible: false }),
    card('Appearance techniques: what the evidence says', '🔬', h('div.stack', h('p.muted', 'Popular "looksmaxxing" techniques, rated by evidence. Only low-risk, supported activities are ever scheduled; anything that could harm your eyes, teeth, jaw, joints, or facial bones is research-only.'),
      h('div.list', LOOKS.map((l) => h('div.li', h('span.grow', l.name), h(`span.pill-rating.r-${l.rating}`, l.rating.replace('-', ' ')), l.scheduled ? chip('in your plan', 'verified') : chip('not scheduled')))), h('button.btn', { onclick: () => go('library/looks') }, 'Read full breakdown →')), { span: 'span-6', collapsible: false })));
}

function hair(root) {
  root.append(h('div.grid', card('Hairstyle inspiration', '💇', h('div.grid', HAIRSTYLES.map((x) => h('div.card.span-6', h('h3', x.name), h('div.faint', { style: { fontSize: '12.5px' } }, `Best for: ${x.fits} · ${x.upkeep}`), h('p.muted', { style: { fontSize: '13px' } }, h('b', 'Ask your barber: '), x.ask), h('a', { href: `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(x.name + ' men haircut')}`, target: '_blank', rel: 'noopener' }, 'See photos ↗')))), { span: 'span-8', collapsible: false }),
    card('Hair care', '🧴', h('div.stack', h('ul.muted', HAIR_CARE.map((x) => h('li', x))), h('button.btn', { onclick: () => go('care/grooming') }, 'Haircut schedule →')), { span: 'span-4', collapsible: false })));
}

function style(root) {
  const outfits = db.all('outfit');
  root.append(h('div.grid', card('Outfits', '👕', h('div.stack', outfits.length ? h('div.list', outfits.map((o) => h('div.li', h('div.grow', h('b', o.name), h('div.faint', { style: { fontSize: '12.5px' } }, `${o.occasion} · ${o.items}`), o.planned ? h('div.faint', { style: { fontSize: '12.5px' } }, `Planned for ${fmtDate(o.planned)}`) : null), h('button.icon-btn.sm', { 'aria-label': 'Edit outfit', onclick: () => outfitEditor(o) }, '✎')))) : h('div.empty', 'Save go-to outfits for school, games, dates, events.'), h('button.btn.sm', { onclick: () => outfitEditor() }, '+ Outfit')), { span: 'span-7', collapsible: false }),
    card('Style principles', '🧥', h('ul.muted', OUTFIT_TIPS.map((x) => h('li', x))), { span: 'span-5', collapsible: false })));
}
function outfitEditor(o = {}) {
  const v = { name: '', occasion: 'school', items: '', planned: '', ...o };
  const close = modal(o.id ? 'Edit outfit' : 'New outfit', h('div.stack', field('Name', h('input', { value: v.name, oninput: (e) => (v.name = e.target.value) })), field('Occasion', h('select', { onchange: (e) => (v.occasion = e.target.value) }, ['school', 'game day', 'going out', 'event / dance', 'ski', 'family'].map((x) => h('option', { selected: x === v.occasion }, x)))), field('Items', h('textarea', { value: v.items, placeholder: 'navy crewneck, light jeans, white sneakers', oninput: (e) => (v.items = e.target.value) })), field('Plan for a date (optional)', h('input', { type: 'date', value: v.planned, oninput: (e) => (v.planned = e.target.value) }))),
    { foot: [o.id ? h('button.btn.danger', { onclick: async () => { await db.del(o.id); close(); } }, 'Delete') : null, h('button.btn.primary', { onclick: async () => { if (!v.name) return; await db.put({ ...v, type: 'outfit' }); close(); } }, 'Save')].filter(Boolean) });
}

// ---------- private photos ----------
function photos(root) {
  const list = db.byDate('photo', true);
  const urls = [];
  const grid = h('div.photo-grid');
  const sel = [];
  const cmp = h('div.compare');
  const drawCompare = async () => { cmp.replaceChildren(...await Promise.all(sel.map(async (p) => { const b = await db.getBlob(p.id); const u = URL.createObjectURL(b); urls.push(u); return h('div', h('img', { src: u, alt: `Progress photo ${p.date}` }), h('div.faint', { style: { textAlign: 'center', fontSize: '12px' } }, `${fmtDate(p.date)} · ${p.tag}`)); }))); };
  list.forEach(async (p) => {
    const b = await db.getBlob(p.id); if (!b) return; const u = URL.createObjectURL(b); urls.push(u);
    const el = h('div', { style: { position: 'relative', cursor: 'pointer' }, onclick: () => { const i = sel.indexOf(p); if (i >= 0) sel.splice(i, 1); else { sel.push(p); if (sel.length > 2) sel.shift(); } [...grid.children].forEach((c) => (c.style.outline = '')); sel.forEach((s) => (grid.querySelector(`[data-id="${s.id}"]`).style.outline = '3px solid var(--accent)')); drawCompare(); }, 'data-id': p.id },
      h('img', { src: u, alt: `Progress photo ${p.date}`, loading: 'lazy' }), h('div.faint', { style: { fontSize: '11px', textAlign: 'center' } }, `${fmtDate(p.date)} · ${p.tag}`));
    grid.append(el);
  });
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'user', style: { display: 'none' }, onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return; const tag = db.kv('photoTag', 'front');
    const blob = await shrink(f); const rec = await db.put({ type: 'photo', date: today(), tag });
    await db.putBlob(rec.id, blob); toast('Saved privately on this device', { icon: '🔒' });
  } });
  root.append(h('div.card', { style: { marginBottom: '12px' } }, h('div.row', h('b.grow', '🔒 Optional & private'), h('select', { style: { width: 'auto' }, onchange: (e) => db.setKV('photoTag', e.target.value) }, ['front', 'side', 'back', 'face (skin)'].map((t) => h('option', { selected: t === db.kv('photoTag', 'front') }, t))), h('button.btn.primary', { onclick: () => file.click() }, '📸 Add photo'), file),
    h('p.muted', { style: { fontSize: '13px' } }, 'Photos never leave this device (stored in the app\'s local database; included in backups only if you choose). Use the same lighting, distance and time of day every 4 weeks. Tap two photos to compare side by side. The app does not analyze or score your appearance.')),
    h('div.card', { style: { marginBottom: '12px' } }, h('h3', { style: { marginBottom: '8px' } }, 'Side-by-side'), cmp, sel.length ? null : h('div.faint', 'Select two photos below.')),
    list.length ? grid : h('div.empty', 'No photos yet.'),
    list.length ? h('button.btn.danger.sm', { style: { marginTop: '12px' }, onclick: async () => { if (!sel.length) return toast('Select a photo first', { icon: '☝️' }); if (await confirmBox('Delete selected photo(s)?', 'This permanently removes them from this device.', 'Delete', true)) for (const p of sel) { await db.delBlob(p.id); await db.del(p.id); } } }, 'Delete selected') : null);
  return () => urls.forEach((u) => URL.revokeObjectURL(u));
}
async function shrink(file, max = 1280) {
  try {
    const bmp = await createImageBitmap(file); const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.85));
  } catch { return file; }
}
