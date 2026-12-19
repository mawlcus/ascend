// Live day engine: turns the static plan into "what now / what next", and re-flows the rest of
// today when you wake up late, miss something, or push an item to later.
import * as db from './db.js';
import * as st from './store.js';
import { today, nowMin, toMin, fmtTime, addDays } from './util.js';
import { planDay } from './eng-planner.js';
import { goalProgress, metricDef } from './eng-goals.js';

const RETIME_KEY = (d) => `retime:${d}`;
// Items that can slide to later in the day if missed. Meals and fixed events don't slide: they get a one-tap "did you?" instead.
const SLIDES = (b) => b.flex || ['am-care', 'pm-care', 'wind-down'].includes(b.key) || b.cat === 'meal';
const LATEST = (b, bed) => (b.key === 'am-care' ? 12 * 60 : b.key === 'pm-care' || b.key === 'wind-down' ? bed + 60 : b.cat === 'meal' ? (b.origStart ?? b.start) + 120 : bed - 30);
// When time is short, some things can be done in a quicker version instead of being dropped.
const MIN_DUR = (b) => (b.key === 'am-care' ? 5 : b.key === 'pm-care' ? 8 : b.cat === 'meal' ? 10 : b.end - b.start);
export const QUICK = (b) => (b.key === 'am-care' ? 'Quick version: cleanser + SPF, brush teeth' : b.cat === 'meal' ? (b.key === 'breakfast' ? 'Grab-and-go: Greek yogurt + fruit, or a PB banana wrap' : 'Quick option: sandwich/wrap + fruit + milk') : '');
export const actionable = (b) => !b.passive && !b.free && b.key !== 'sleep';

export const retimes = (d) => db.kv(RETIME_KEY(d), {});
export async function retime(d, key, start, why) { await db.setKV(RETIME_KEY(d), { ...retimes(d), [key]: { start, why } }); }
export async function clearRetime(d, key) { const r = { ...retimes(d) }; delete r[key]; await db.setKV(RETIME_KEY(d), r); }

const round5 = (m) => Math.ceil(m / 5) * 5;

// Build the live view of a day. For today: re-flows overdue items into the remaining time.
export function liveDay(date = today(), now = nowMin()) {
  const p = planDay(date);
  const isToday = date === today();
  const rt = retimes(date);
  const bedBlk = p.blocks.find((b) => b.key === 'sleep');
  const bed = bedBlk ? bedBlk.start : 22 * 60 + 30;
  // apply saved re-times
  let items = p.blocks.filter((b) => !b.free).map((b) => {
    const r = rt[b.key];
    if (!r || b.status) return { ...b };
    const dur = b.end - b.start;
    if (r.start + dur > LATEST(b, bed) + 1) return { ...b }; // saved time no longer valid for this item
    return { ...b, origStart: b.start, start: r.start, end: r.start + dur, retimed: r.why };
  });
  const catchUp = [], unfit = [], autoMoves = [];
  if (isToday) {
    // anything actionable, not done/skipped/moved, whose time has fully passed
    const overdue = items.filter((b) => actionable(b) && !b.status && b.end <= now);
    const placed = [];
    const occupied = () => [...items.filter((b) => !b.status || b.status === 'done').filter((b) => b.end > now && !overdue.includes(b) && b.key !== 'sleep'), ...placed];
    const sorted = overdue.sort((a, b) => a.start - b.start); // keep the natural order of the day
    for (const b of sorted) {
      if (!SLIDES(b)) { catchUp.push(b); continue; }
      const full = b.end - b.start, minD = MIN_DUR(b);
      const limit = LATEST(b, bed);
      // first gap after now that fits the full item — or, failing that, its quick version
      const occ = occupied().sort((x, y) => x.start - y.start);
      const findSlot = (need, pad) => { let t = round5(now + 1); for (const o of occ) { if (o.start - t >= need + pad) return [t, o.start - t - pad]; t = Math.max(t, round5(o.end + 5)); } return limit - t >= need ? [t, limit - t] : null; };
      let hit = findSlot(full, 5); let dur = full;
      if ((!hit || hit[0] + full > limit) && minD < full) { hit = findSlot(minD, 0); if (hit) dur = Math.max(minD, Math.min(full, hit[1])); }
      const slot = hit?.[0];
      if (slot != null && slot + dur <= limit) {
        const quick = dur < full;
        const why = `Missed at ${fmtTime(b.origStart ?? b.start)} — moved to ${fmtTime(slot)}${quick ? ` (${dur} min quick version)` : ''}`;
        b.origStart ??= b.start; b.start = slot; b.end = slot + dur; b.retimed = why;
        if (quick) b.detail = QUICK(b) || b.detail;
        autoMoves.push({ key: b.key, start: slot, dur, why, title: b.title });
        placed.push(b);
      } else if (b.key === 'am-care' || b.key === 'pm-care' || b.key === 'wind-down' || b.cat === 'meal') catchUp.push(b); // routines & meals: just ask
      else unfit.push(b);
    }
    items = items.filter((b) => !catchUp.includes(b) && !unfit.includes(b));
  }
  items.sort((a, b) => a.start - b.start);

  // recompute free time between remaining items (from now for today, from wake otherwise)
  const from = isToday ? now : (items[0]?.start ?? 7 * 60);
  const live = items.filter((b) => b.key !== 'sleep');
  const free = []; let t = Math.max(from, live[0]?.start ?? from);
  if (isToday) t = now;
  for (const b of live.filter((b) => b.end > t && b.status !== 'skipped' && b.status !== 'moved').sort((a, x) => a.start - x.start)) { if (b.start - t >= 20) free.push({ key: `free:${t}`, title: 'Free time', cat: 'free', start: t, end: b.start, free: true, passive: true }); t = Math.max(t, b.end); }
  if (bed - t >= 20) free.push({ key: `free:${t}`, title: 'Free time', cat: 'free', start: t, end: bed, free: true, passive: true });

  const timeline = [...items, ...free].sort((a, b) => a.start - b.start || (a.free ? 1 : -1));
  const todo = timeline.filter((b) => actionable(b) && !b.status);
  const done = p.blocks.filter((b) => b.status === 'done');
  const current = isToday ? timeline.find((b) => b.start <= now && now < b.end && b.status !== 'done' && b.status !== 'skipped' && b.status !== 'moved' && !(b.free && timeline.some((x) => !x.free && x.start <= now && now < x.end))) : null;
  const upcoming = timeline.filter((b) => (isToday ? b.start > now || (b !== current && b.end > now && b.start <= now && actionable(b)) : true) && b !== current && !b.status && b.key !== 'sleep');
  const next = upcoming.find((b) => !b.free) || null;
  const totalAct = p.blocks.filter(actionable).filter((b) => b.status !== 'moved').length;
  const minsDone = done.reduce((s, b) => s + (b.end - b.start), 0);
  const minsLeft = todo.filter((b) => !isToday || b.end > now).reduce((s, b) => s + (b.end - b.start), 0);
  return { plan: p, date, now, bed, current, next, upcoming, timeline, todo, done, catchUp, unfit, autoMoves, totalAct, doneCount: done.length, minsDone, minsLeft };
}

// Save auto-moves so times don't keep sliding as the clock moves.
export async function persistMoves(ld) {
  if (!ld.autoMoves.length) return;
  const r = { ...retimes(ld.date) };
  let changed = false;
  for (const m of ld.autoMoves) if (r[m.key]?.start !== m.start) { r[m.key] = { start: m.start, why: m.why }; changed = true; }
  if (changed) await db.setKV(RETIME_KEY(ld.date), r);
}

// "Later": push an item behind whatever is next, into the first real gap.
export async function pushLater(date, b, minutes = null) {
  const ld = liveDay(date);
  const dur = b.end - b.start;
  // at least 30 min later than now / its current time, then the first open gap that fits
  let t = round5(Math.max(nowMin(), b.start) + (minutes ?? 30));
  const others = ld.timeline.filter((x) => !x.free &&x.key !== b.key && x.key !== 'sleep' && !['skipped', 'moved', 'done'].includes(x.status)).sort((x, y) => x.start - y.start);
  for (const o of others) { if (o.end <= t) continue; if (o.start - t >= dur + 5) break; t = Math.max(t, round5(o.end + 5)); }
  if (t + dur > ld.bed) return false;
  await retime(date, b.key, t, `You pushed it to ${fmtTime(t)}`);
  return t;
}

// Mark done — also feeds the trackers that depend on it.
export async function complete(date, b, state = 'done') {
  await st.setStatus(date, b.key, state);
  if (state !== 'done') return;
  if (b.periodic) await db.setKV('periodic', { ...db.kv('periodic', {}), [b.periodic]: date });
  if (b.checklist) { const k = `skin:${date}`; const s = db.get(k) || { id: k, type: 'skin', date }; s[b.checklist === 'skin-am' ? 'am' : 'pm'] = true; await db.put(s); }
}

// How a block connects to your goals: returns { label, pct } for the most relevant active goal.
const CAT_METRICS = {
  training: ['workouts_week', 'e1rm:'], hoops: ['ft_att_week', 'hoops_week', 'ft_pct', 'three_pct', 'vertical'], study: ['study_week', 'gpa', 'missing'],
  care: ['skin_week', 'skin_month'], recovery: ['sleep_week'], meal: [], review: ['checkins_month'],
};
export function goalLink(b) {
  const prefs = b.key === 'wind-down' ? ['sleep_week'] : b.key === 'posture' ? ['confidence'] : CAT_METRICS[b.cat] || [];
  if (!prefs.length) {
    if (b.cat === 'meal') return { label: 'Fuels growth, muscle & energy for training', pct: null };
    return null;
  }
  const goals = db.all('goal', (g) => g.status === 'active');
  for (const pref of prefs) {
    const g = goals.filter((x) => (pref.endsWith(':') ? x.metric?.startsWith(pref) : x.metric === pref)).sort((a, b) => ({ weekly: 0, monthly: 1, long: 2 }[a.level] - { weekly: 0, monthly: 1, long: 2 }[b.level]))[0];
    if (g) { const pr = goalProgress(g); const u = metricDef(g.metric)?.unit || ''; return { label: g.title, pct: pr.pct, value: pr.noData ? null : `${pr.value}${u}`, level: g.level }; }
  }
  return null;
}
