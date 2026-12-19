// Game layer: XP, levels, ranks, streaks, weekly quests' rewards, and week report cards.
// XP is always RECOMPUTED from what you actually logged (never stored as a counter), so it can't drift or be double-counted.
import * as db from './db.js';
import * as st from './store.js';
import { today, addDays, weekStart, round, diffDays } from './util.js';
import { goalState } from './eng-weekplan.js';
import * as M from './eng-metrics.js';
import { EX } from './data-exercises.js';

export const XP = { workout: 100, recovery: 40, pr: 75, hoops: 60, shots10: 1, task: 10, checkin: 15, evening: 15, quest: 150, perfectWeek: 300, weekCheck: 100, monthly: 400, long: 1000, ach: 50 };
export const RANKS = [
  [1, 'Rookie', '🥉'], [3, 'Walk-on', '👟'], [5, 'Rotation Player', '🔁'], [8, 'Starter', '⭐'], [11, 'Captain', '🎖️'],
  [14, 'All-Conference', '🏅'], [17, 'All-State', '🏆'], [20, 'All-American', '🦅'], [24, 'Legend', '👑'],
];
const STEP = 400; // level n → n+1 costs 400·n XP (gets harder as you grow)

export function levelFor(xp) {
  let lv = 1, rem = xp, need = STEP;
  while (rem >= need) { rem -= need; lv++; need = STEP * lv; }
  const r = [...RANKS].reverse().find((x) => lv >= x[0]);
  const nextR = RANKS.find((x) => x[0] > lv);
  return { level: lv, into: rem, need, pct: Math.round((rem / need) * 100), rank: r[1], icon: r[2], nextRank: nextR ? { level: nextR[0], name: nextR[1], icon: nextR[2] } : null };
}

// Every PR you set (each time a lift's estimated max goes above its previous best, after the first session).
export function prEvents() {
  const best = {}; const out = [];
  for (const w of db.byDate('workout')) for (const e of w.exercises || []) {
    const v = Math.max(0, ...(e.sets || []).map((s) => M.e1rm(+s.load, +s.reps)));
    if (!v) continue;
    if (best[e.exId] != null && v > best[e.exId] + 0.01) out.push({ date: w.date, exId: e.exId, from: round(best[e.exId], 1), to: round(v, 1) });
    if (best[e.exId] == null || v > best[e.exId]) best[e.exId] = v;
  }
  return out;
}

const inR = (from, to) => (x) => x.date >= from && x.date <= to;
export function xpBetween(from = '0000-00-00', to = '9999-12-31') {
  const r = inR(from, to); const parts = {};
  const add = (k, n) => { if (n) parts[k] = (parts[k] || 0) + n; };
  const ws = db.all('workout', r);
  add('Workouts', ws.filter((w) => w.kind === 'strength').length * XP.workout + ws.filter((w) => w.kind === 'recovery').length * XP.recovery);
  add('Personal records', prEvents().filter(r).length * XP.pr);
  add('Basketball', db.all('hoops', r).length * XP.hoops + Math.floor(M.shootPct(null, from, to).att / 10) * XP.shots10);
  add('Daily plan', db.all('status', (s) => r(s) && s.state === 'done' && !['strength', 'recovery', 'hoops'].includes(s.key)).length * XP.task);
  const cis = db.all('checkin', r); add('Check-ins', cis.length * XP.checkin + cis.filter((c) => c.evening).length * XP.evening);
  const gd = db.all('goal', (g) => g.status === 'done' && g.doneDate >= from && g.doneDate <= to);
  add('Quests & goals', gd.reduce((t, g) => t + (g.level === 'weekly' ? g.xp || XP.quest : g.level === 'monthly' ? XP.monthly : XP.long), 0));
  for (const w of db.all('wplan', (x) => x.ws >= from && x.ws <= to)) { const res = w.closed && w.results ? w.results : w.goals.map((g) => ({ ...g, ...goalState(g, w.ws) })); const real = res.filter((r) => !r.info); add('Weekly goals', real.filter((r) => r.done).length * XP.quest); if (w.closed && real.length && real.every((r) => r.done)) add('Perfect weeks', XP.perfectWeek); }
  add('Perfect weeks', db.all('week', (w) => w.perfect && w.ws >= from && w.ws <= to).length * XP.perfectWeek);
  add('Weekly check-ins', db.all('week', (w) => w.checked && w.ws >= from && w.ws <= to).length * XP.weekCheck);
  add('Achievements', db.all('ach', r).length * XP.ach);
  return { total: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}
export const totalXP = () => xpBetween().total;
export const player = () => { const xp = totalXP(); return { xp, ...levelFor(xp) }; };

// Week streak: consecutive weeks (ending last week, plus this week once it's met) where you hit your lifting target.
// Forgiving on purpose: missing one planned session still keeps the streak.
export function streak() {
  const s = st.settings(); const need = Math.max(1, s.strengthDays.length - 1);
  const hit = (ws) => M.workoutsBetween(ws, addDays(ws, 6)).filter((w) => w.kind === 'strength').length >= need;
  let n = 0; let ws = weekStart(today());
  if (hit(ws)) n++;
  ws = addDays(ws, -7);
  while (hit(ws) && n < 200) { n++; ws = addDays(ws, -7); }
  return n;
}

// Week report card (used at the weekly check-in and in the week log).
export function weekReport(ws) {
  const we = addDays(ws, 6);
  const quests = db.all('goal', (g) => g.level === 'weekly' && g.week === ws);
  const prs = prEvents().filter(inR(ws, we));
  const rec = db.get(`week:${ws}`); const prev = db.get(`week:${addDays(ws, -7)}`);
  const weights = db.byDate('weigh');
  const wNow = weights.filter((x) => x.date <= we).pop(); const wPrev = weights.filter((x) => x.date < ws).pop();
  return {
    ws, we, quests, prs, rec, xp: xpBetween(ws, we),
    workouts: M.workoutsBetween(ws, we).filter((w) => w.kind === 'strength').length,
    weight: wNow ? { now: +wNow.lb, change: wPrev ? round(+wNow.lb - +wPrev.lb, 1) : null } : null,
    skin: rec?.skin ? { now: rec.skin, change: prev?.skin ? rec.skin - prev.skin : null } : null,
    done: quests.filter((q) => q.status === 'done').length,
  };
}
export const weighIns = () => db.byDate('weigh');
export const latestWeight = () => { const w = weighIns(); return w.length ? +w[w.length - 1].lb : null; };
export const SKIN_SCALE = [[1, '😣', 'Bad breakout'], [2, '😕', 'Some breakouts'], [3, '😐', 'Okay'], [4, '🙂', 'Mostly clear'], [5, '😎', 'Clear']];
