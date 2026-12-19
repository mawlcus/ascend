// Shared view components: schedule blocks, reschedule dialog, check-ins, coach messages, event editor.
import * as db from './db.js';
import * as st from './store.js';
import { h, fmtTime, fmtDate, today, addDays, nowMin, toMin, uid, DAYS } from './util.js';
import { modal, toast, scale, field, seg, confirmBox } from './ui.js';
import { COACHES, planDay, setAdjust } from './eng-planner.js';
import { exportBlock, exportEvent, googleBlock, googleEvent } from './ics.js';
import { readiness } from './eng-metrics.js';
import { go } from './app.js';

export function coachMsg(m) {
  const c = COACHES[m.coach] || COACHES.master;
  return h('div.coach-msg', { style: { '--cc': c.color } }, h('div.avatar', c.icon), h('div', h('div.who', c.name), h('div', m.text)));
}

export function adjCard(date, a) {
  const c = COACHES[a.coach];
  return h(`div.adj.${a.state}`, { style: { '--cc': c.color } },
    h('div.row.nowrap', h('div.avatar', c.icon), h('div.grow', h('b', a.title), h('div.faint', { style: { fontSize: '12px' } }, `${c.name} · ${a.state === 'pending' ? (a.applied ? 'auto-applied — approve or override' : 'waiting for your approval') : a.state}`))),
    h('div.muted', { style: { fontSize: '13.5px' } }, a.detail),
    h('div.row', a.state !== 'accepted' ? h('button.btn.sm.primary', { onclick: () => setAdjust(date, a.id, 'accepted') }, 'Approve') : null,
      a.state !== 'overridden' ? h('button.btn.sm', { onclick: () => setAdjust(date, a.id, 'overridden') }, 'Override') : null,
      a.state !== 'pending' ? h('button.btn.sm.ghost', { onclick: () => setAdjust(date, a.id, null) }, 'Reset') : null));
}

export function rescheduleModal(date, b) {
  let to = addDays(date, 1);
  const inp = h('input', { type: 'date', value: to, min: today(), onchange: (e) => (to = e.target.value) });
  const close = modal(`Reschedule: ${b.title}`, h('div.stack',
    h('p.muted', 'Moves this item to another day. The planner fits it into that day\'s free slots automatically.'),
    h('div.row', ...[1, 2, 7].map((n) => h('button.btn.sm', { onclick: () => { inp.value = to = addDays(date, n); } }, n === 1 ? 'Tomorrow' : n === 7 ? 'Next week' : `In ${n} days`))),
    field('Move to', inp)), {
    foot: [h('button.btn', { onclick: () => close() }, 'Cancel'), h('button.btn.primary', { onclick: async () => {
      if (b.event) { const e = db.get(b.event.id); if (e.recur && e.recur.freq !== 'none') { e.exceptions = [...(e.exceptions || []), date]; await db.put(e); await db.put({ ...e, id: uid('event'), date: to, recur: null, exceptions: [] }); } else { e.date = to; await db.put(e); } }
      else await st.setStatus(date, b.key, 'moved', { to, snapshot: { title: b.title, cat: b.cat, dur: b.end - b.start, coach: b.coach, detail: b.detail } });
      close(); toast(`Moved to ${fmtDate(to)}`, { icon: '📅' });
    } }, 'Move')],
  });
}

export function blockRow(date, b, { compact = false } = {}) {
  const isNow = date === today() && nowMin() >= b.start && nowMin() < b.end;
  const checkable = !b.passive && !b.free;
  const el = h(`div.blk.cat-${b.cat}${b.status ? '.' + b.status : ''}${isNow ? '.now' : ''}${b.passive ? '.passive' : ''}${b.free ? '.free' : ''}`);
  const open = () => {
    if (b.key === 'strength' || b.key === 'recovery') go(`train/session/${date}`);
    else if (b.key === 'hoops') go(`hoops/session/${date}`);
    else if (b.key.startsWith('study')) go('study');
    else if (b.checklist) go('care');
    else if (b.cat === 'meal') go('fuel');
    else if (b.key === 'review') go('coaches');
  };
  const check = checkable ? h(`button.check${b.status === 'done' ? '.on' : ''}`, { 'aria-label': b.status === 'done' ? 'Mark not done' : 'Mark done', onclick: async (e) => { e.stopPropagation(); await st.setStatus(date, b.key, b.status === 'done' ? null : 'done'); if (b.periodic && b.status !== 'done') await db.setKV('periodic', { ...db.kv('periodic', {}), [b.periodic]: date }); if (b.checklist && b.status !== 'done') { const k = `skin:${date}`; const s = db.get(k) || { id: k, type: 'skin', date }; s[b.checklist === 'skin-am' ? 'am' : 'pm'] = true; await db.put(s); } } }, '✓') : null;
  const menu = !compact && !b.free && b.key !== 'sleep' && b.cat !== 'school' && b.cat !== 'travel' ? h('button.icon-btn.sm', { 'aria-label': 'More actions', onclick: (e) => { e.stopPropagation(); blockMenu(date, b); } }, '⋯') : null;
  el.append(h('div.t', fmtTime(b.start), h('br'), h('span.faint', fmtTime(b.end))), h('div.bar'),
    h('div', { style: { cursor: 'pointer', minWidth: 0 }, onclick: open },
      h('div.ttl', b.title, b.optional ? h('span.chip', 'optional') : null, b.status === 'skipped' ? h('span.chip', 'skipped') : null, b.status === 'moved' ? h('span.chip', `moved → ${fmtDate(b.movedTo)}`) : null, b.bell ? h('span.chip.likely', { title: 'Bell times verified; day rotation assumed' }, b.bell.confirmed === 'verified' ? '✓' : 'rotation: likely') : null),
      !compact && b.detail ? h('div.det', b.detail) : null,
      !compact && b.session?.slots ? h('div.det', b.session.slots.map((s) => s.exId.replace(/-/g, ' ')).join(' · ')) : null,
      !compact && b.session?.blocks ? h('div.det', b.session.blocks.map((s) => s.name).join(' · ')) : null),
    h('div.blk-actions', check, menu));
  return el;
}

function blockMenu(date, b) {
  const act = (label, fn) => h('button.btn', { style: { justifyContent: 'flex-start' }, onclick: async () => { close(); await fn(); } }, label);
  const close = modal(b.title, h('div.stack',
    h('div.muted', `${fmtDate(date)} · ${fmtTime(b.start)}–${fmtTime(b.end)}`),
    b.detail ? h('p', b.detail) : null,
    act(b.status === 'done' ? '↺ Mark not done' : '✓ Mark complete', () => st.setStatus(date, b.key, b.status === 'done' ? null : 'done')),
    act(b.status === 'skipped' ? '↺ Un-skip' : '⤼ Skip (no penalty)', () => st.setStatus(date, b.key, b.status === 'skipped' ? null : 'skipped')),
    act('📅 Reschedule to another day', () => rescheduleModal(date, b)),
    act('⬇️ Add to Apple Calendar (.ics with alert)', () => (b.event ? exportEvent(db.get(b.event.id)) : exportBlock(date, b))),
    act('📅 Add to Google Calendar', () => (b.event ? googleEvent(db.get(b.event.id)) : googleBlock(date, b))),
    b.event ? act('✏️ Edit event', () => eventEditor(db.get(b.event.id))) : null,
    b.status === 'moved' ? act('↺ Undo move', () => st.setStatus(date, b.key, null)) : null));
}

// ---------- check-ins ----------
export function morningCheckin(date = today(), after) {
  const prev = db.get(`ci:${date}`) || {};
  const c = { sleepH: prev.sleepH ?? 8, sleepQ: prev.sleepQ ?? 3, energy: prev.energy ?? 3, soreness: prev.soreness ?? 2, stress: prev.stress ?? 2, mood: prev.mood ?? 3, soreAreas: prev.soreAreas || [] };
  const sl = h('b', `${c.sleepH} h`);
  const areas = ['legs', 'upper', 'back', 'none'];
  const body = h('div.stack',
    h('p.muted', '30 seconds. The Recovery Coach uses this to adjust today\'s training.'),
    field('Hours slept', h('div.range-row', h('input', { type: 'range', min: 3, max: 12, step: 0.25, value: c.sleepH, oninput: (e) => { c.sleepH = +e.target.value; sl.textContent = `${c.sleepH} h`; } }), sl)),
    field('Sleep quality (1 poor – 5 great)', scale(c.sleepQ, (v) => (c.sleepQ = v))),
    field('Energy (1 drained – 5 charged)', scale(c.energy, (v) => (c.energy = v))),
    field('Muscle soreness (1 none – 5 very sore)', scale(c.soreness, (v) => (c.soreness = v))),
    field('Where are you sore?', h('div.chips', areas.map((a) => { const ch = h(`button.chip${c.soreAreas.includes(a) ? '.on' : ''}`, { type: 'button', onclick: () => { c.soreAreas = c.soreAreas.includes(a) ? c.soreAreas.filter((x) => x !== a) : [...c.soreAreas, a]; ch.classList.toggle('on'); } }, a); return ch; }))),
    field('Stress (1 calm – 5 very stressed)', scale(c.stress, (v) => (c.stress = v))),
    field('Mood (1 low – 5 great)', scale(c.mood, (v) => (c.mood = v))));
  const close = modal('Morning check-in', body, { foot: [h('button.btn.primary', { onclick: async () => {
    await db.put({ ...prev, id: `ci:${date}`, type: 'checkin', date, ...c });
    close(); const r = readiness(date);
    toast(`Readiness ${r}/100 — ${r >= 75 ? 'green light today.' : r >= 55 ? 'train as planned, listen to your body.' : 'plan lightened for recovery.'}`, { icon: '🌅' });
    after?.();
  } }, 'Save check-in')] });
}

export function eveningReview(date = today()) {
  const prev = db.get(`ci:${date}`) || { id: `ci:${date}`, type: 'checkin', date };
  const e = { rating: prev.evening?.rating ?? 3, win: prev.evening?.win || '', tomorrow: prev.evening?.tomorrow || '', grateful: prev.evening?.grateful || '', confidence: prev.confidence ?? 3 };
  const p = planDay(date); const actionable = p.blocks.filter((b) => !b.passive && !b.free);
  const done = actionable.filter((b) => b.status === 'done').length;
  const body = h('div.stack',
    h('p.muted', `You completed ${done} of ${actionable.length} planned items today. Whatever the number — it's data, not a grade.`),
    field('How was today overall?', scale(e.rating, (v) => (e.rating = v))),
    field('Confidence today (1 low – 5 high)', scale(e.confidence, (v) => (e.confidence = v))),
    field('One win from today', h('input', { value: e.win, placeholder: 'e.g. hit 8/10 FTs, finished chem lab', oninput: (x) => (e.win = x.target.value) })),
    field('Grateful for', h('input', { value: e.grateful, oninput: (x) => (e.grateful = x.target.value) })),
    field('Tomorrow\'s #1 priority', h('input', { value: e.tomorrow, oninput: (x) => (e.tomorrow = x.target.value) })));
  const close = modal('Evening review', body, { foot: [h('button.btn.primary', { onclick: async () => { await db.put({ ...prev, confidence: e.confidence, evening: { rating: e.rating, win: e.win, tomorrow: e.tomorrow, grateful: e.grateful } }); close(); toast('Saved. Sleep well 🌙', { icon: '📝' }); } }, 'Save review')] });
}

// ---------- event editor ----------
export const EVENT_CATS = [['practice', '🏀 Team practice'], ['game', '🏀 Game'], ['ski', '🎿 Ski trip'], ['friends', '🧑‍🤝‍🧑 Friends'], ['family', '🏠 Family'], ['gaming', '🎮 Gaming'], ['free', '🛋️ Free-time block'], ['school', '🏫 School event'], ['appointment', '🩺 Appointment'], ['grooming', '💈 Haircut / grooming'], ['vacation', '✈️ Vacation'], ['other', '📌 Other']];
export function eventEditor(ev = {}, date = today()) {
  const e = { title: '', cat: 'friends', date, start: '16:00', end: '17:00', allDay: false, recur: { freq: 'none', days: [], until: '' }, alarm: null, notes: '', ...structuredClone(ev) };
  e.recur ||= { freq: 'none', days: [], until: '' };
  const daysBox = h('div.chips', DAYS.map((d, i) => { const c = h(`button.chip${e.recur.days?.includes(i) ? '.on' : ''}`, { type: 'button', onclick: () => { e.recur.days = e.recur.days.includes(i) ? e.recur.days.filter((x) => x !== i) : [...e.recur.days, i]; c.classList.toggle('on'); } }, d); return c; }));
  daysBox.style.display = e.recur.freq === 'weekly' ? '' : 'none';
  const times = h('div.form-grid', field('Start', h('input', { type: 'time', value: e.start || '', oninput: (x) => (e.start = x.target.value) })), field('End', h('input', { type: 'time', value: e.end || '', oninput: (x) => (e.end = x.target.value) })));
  const body = h('div.stack',
    field('Title', h('input', { value: e.title, placeholder: 'e.g. Ski trip to Winter Park', oninput: (x) => (e.title = x.target.value) })),
    field('Type', h('select', { onchange: (x) => (e.cat = x.target.value) }, EVENT_CATS.map(([v, l]) => h('option', { value: v, selected: v === e.cat }, l)))),
    h('div.form-grid', field('Date', h('input', { type: 'date', value: e.date, oninput: (x) => (e.date = x.target.value) })),
      field('All day', h('input.toggle', { type: 'checkbox', checked: !e.start, onchange: (x) => { times.style.display = x.target.checked ? 'none' : ''; if (x.target.checked) { e.start = ''; e.end = ''; } else { e.start = '16:00'; e.end = '17:00'; } } }))),
    times,
    field('Repeats', h('select', { onchange: (x) => { e.recur.freq = x.target.value; daysBox.style.display = x.target.value === 'weekly' ? '' : 'none'; } }, [['none', 'Does not repeat'], ['daily', 'Daily'], ['weekly', 'Weekly on…'], ['biweekly', 'Every 2 weeks'], ['monthly', 'Monthly']].map(([v, l]) => h('option', { value: v, selected: v === e.recur.freq }, l)))),
    daysBox,
    field('Repeat until (optional)', h('input', { type: 'date', value: e.recur.until || '', oninput: (x) => (e.recur.until = x.target.value) })),
    field('Reminder', h('select', { onchange: (x) => (e.alarm = x.target.value === '' ? null : +x.target.value) }, [['', 'Default (Settings)'], ['0', 'At start'], ['10', '10 min before'], ['30', '30 min before'], ['60', '1 hour before'], ['120', '2 hours before'], ['1440', '1 day before']].map(([v, l]) => h('option', { value: v, selected: String(e.alarm ?? '') === v }, l)))),
    field('Notes', h('textarea', { value: e.notes, oninput: (x) => (e.notes = x.target.value) })));
  if (!e.start) times.style.display = 'none';
  const close = modal(ev.id ? 'Edit event' : 'New event', body, { foot: [
    ev.id ? h('button.btn.danger', { onclick: async () => { if (await confirmBox('Delete event?', `"${e.title}" will be removed${e.recur?.freq !== 'none' ? ' (all repeats)' : ''}.`, 'Delete', true)) { await db.del(ev.id); close(); } } }, 'Delete') : null,
    ev.id ? h('button.btn', { onclick: () => exportEvent(e) }, '⬇️ .ics') : null,
    ev.id ? h('button.btn', { onclick: () => googleEvent(e) }, '📅 Google') : null,
    h('button.btn.primary', { onclick: async () => { if (!e.title.trim()) return toast('Add a title', { icon: '✏️' }); if (e.recur.freq === 'none') e.recur = null; await db.put({ ...e, type: 'event', source: 'user' }); close(); toast('Saved — the planner will work around it.', { icon: '📅' }); } }, 'Save')].filter(Boolean) });
}
