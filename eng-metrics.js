// Derived metrics computed only from recorded data. Nothing here invents numbers: missing data returns null.
import * as db from './db.js';
import { addDays, avg, sum, pct, round, today, diffDays } from './util.js';

export const e1rm = (load, reps) => (load > 0 && reps > 0 ? load * (1 + Math.min(reps, 12) / 30) : 0);

export function checkin(date) { return db.get(`ci:${date}`); }
export function readiness(date) {
  const c = checkin(date);
  if (!c || c.sleepH == null) return null;
  const sleep = Math.min(c.sleepH / 9, 1) * 30;
  const q = ((c.sleepQ ?? 3) - 1) / 4 * 15;
  const en = ((c.energy ?? 3) - 1) / 4 * 20;
  const so = (5 - (c.soreness ?? 2)) / 4 * 20;
  const st = (5 - (c.stress ?? 2)) / 4 * 15;
  return Math.round(sleep + q + en + so + st);
}

// Session load (sRPE = RPE × minutes) across strength, hoops and ski.
export function dayLoad(date) {
  let l = 0;
  db.all('workout', (w) => w.date === date).forEach((w) => (l += (w.rpe || 6) * (w.durationMin || 45)));
  db.all('hoops', (w) => w.date === date).forEach((w) => (l += (w.rpe || 6) * (w.minutes || 45)));
  db.all('activity', (w) => w.date === date).forEach((w) => (l += (w.rpe || 5) * (w.minutes || 60)));
  return l;
}
export function loadRatio(date) {
  let a = 0, c = 0;
  for (let i = 0; i < 28; i++) { const l = dayLoad(addDays(date, -i)); if (i < 7) a += l; c += l; }
  if (c < 600) return null; // not enough history to judge
  return round(a / (c / 4), 2);
}
export function consecutiveTrainingDays(date) {
  let n = 0;
  for (let i = 1; i < 10; i++) { if (dayLoad(addDays(date, -i)) > 0) n++; else break; }
  return n;
}

// ---- strength ----
export function exerciseHistory(exId) {
  const out = [];
  db.byDate('workout').forEach((w) => (w.exercises || []).forEach((e) => { if (e.exId === exId && e.sets?.length) out.push({ date: w.date, sets: e.sets, workoutId: w.id }); }));
  return out;
}
export function bestE1RM(exId, until = '9999') {
  let best = 0;
  exerciseHistory(exId).forEach((h) => { if (h.date <= until) h.sets.forEach((s) => (best = Math.max(best, e1rm(+s.load, +s.reps)))); });
  return round(best, 1);
}
export function prs() {
  const map = {};
  db.byDate('workout').forEach((w) => (w.exercises || []).forEach((e) => (e.sets || []).forEach((s) => {
    const v = e1rm(+s.load, +s.reps);
    if (v && (!map[e.exId] || v > map[e.exId].e1rm)) map[e.exId] = { exId: e.exId, e1rm: round(v, 1), load: +s.load, reps: +s.reps, date: w.date };
  })));
  return map;
}
export function muscleVolume(from, to, MAP) {
  const vol = {};
  db.all('workout', (w) => w.date >= from && w.date <= to).forEach((w) => (w.exercises || []).forEach((e) => {
    const ex = MAP[e.exId]; if (!ex) return;
    const n = (e.sets || []).filter((s) => +s.reps > 0).length;
    ex.primary.forEach((m) => (vol[m] = (vol[m] || 0) + n));
    ex.secondary.forEach((m) => (vol[m] = (vol[m] || 0) + n * 0.5));
  }));
  return vol;
}
export const workoutsBetween = (a, b) => db.all('workout', (w) => w.date >= a && w.date <= b);
export const trainingWeeks = () => { const w = db.byDate('workout'); return w.length ? Math.floor(diffDays(w[0].date, today()) / 7) : 0; };

// ---- shooting ----
export function shots(kind, from = '0000', to = '9999') {
  return db.all('shot', (s) => (!kind || s.kind === kind) && s.date >= from && s.date <= to);
}
export function shootPct(kind, from, to) {
  const s = shots(kind, from, to); const m = sum(s.map((x) => x.made)), a = sum(s.map((x) => x.att));
  return { made: m, att: a, pct: pct(m, a) };
}
export function recentPct(kind, n = 100) {
  const s = db.byDate('shot', true).filter((x) => x.kind === kind);
  let m = 0, a = 0;
  for (const x of s) { if (a >= n) break; m += +x.made; a += +x.att; }
  return { made: m, att: a, pct: pct(m, a) };
}
export function latestTest(metric) { const t = db.byDate('test', true).filter((x) => x.metric === metric); return t[0] || null; }
export function bestTest(metric, lowerBetter = false) {
  const t = db.all('test', (x) => x.metric === metric); if (!t.length) return null;
  return t.reduce((b, x) => ((lowerBetter ? +x.value < +b.value : +x.value > +b.value) ? x : b));
}
export function firstTest(metric) { const t = db.byDate('test').filter((x) => x.metric === metric); return t[0] || null; }

// ---- care ----
export function skinConsistency(from, to) {
  let done = 0, total = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const s = db.get(`skin:${d}`);
    total += 2; if (s?.am) done++; if (s?.pm) done++;
  }
  return total ? Math.round((done / total) * 100) : null;
}
export function recentIrritation(date, days = 5) {
  const v = []; for (let i = 0; i < days; i++) { const s = db.get(`skin:${addDays(date, -i)}`); if (s?.irritation != null) v.push(+s.irritation); }
  return v.length ? Math.max(...v) : 0;
}

// ---- sleep ----
export function sleepAvg(from, to) {
  const v = db.all('checkin', (c) => c.date >= from && c.date <= to && c.sleepH != null).map((c) => +c.sleepH);
  return v.length ? round(avg(v), 1) : null;
}

// ---- academics ----
export function classGrade(classId) {
  const g = db.all('grade', (x) => x.classId === classId);
  if (!g.length) return null;
  const cls = db.get(classId); const weights = cls?.weights || null;
  if (weights && Object.keys(weights).length) {
    let tot = 0, wsum = 0;
    for (const [cat, w] of Object.entries(weights)) {
      const gs = g.filter((x) => (x.cat || 'Other') === cat); if (!gs.length) continue;
      tot += (sum(gs.map((x) => +x.score)) / sum(gs.map((x) => +x.max))) * w; wsum += +w;
    }
    return wsum ? round((tot / wsum) * 100, 1) : null;
  }
  return round((sum(g.map((x) => +x.score)) / sum(g.map((x) => +x.max))) * 100, 1);
}
export const letter = (p) => (p == null ? '–' : p >= 90 ? 'A' : p >= 80 ? 'B' : p >= 70 ? 'C' : p >= 60 ? 'D' : 'F');
export function gpa() {
  const cls = db.all('class'); const pts = [];
  cls.forEach((c) => { const g = classGrade(c.id); if (g != null) { const base = { A: 4, B: 3, C: 2, D: 1, F: 0 }[letter(g)]; pts.push(base + (c.weighted && base > 0 ? 1 : 0)); } });
  return pts.length ? round(avg(pts), 2) : null;
}
export function studyMinutes(from, to) { return sum(db.all('study', (s) => s.date >= from && s.date <= to).map((s) => s.minutes)); }
export const missing = () => db.all('assignment', (a) => !a.done && a.due < today()).sort((a, b) => a.due.localeCompare(b.due));
export const upcomingTests = (from, days) => db.all('assignment', (a) => !a.done && ['test', 'exam', 'quiz'].includes(a.kind) && a.due >= from && a.due <= addDays(from, days));

// ---- completion ----
export function completionRate(from, to, filter = () => true) {
  const s = db.all('status', (x) => x.date >= from && x.date <= to && filter(x));
  const done = s.filter((x) => x.state === 'done').length;
  return { done, skipped: s.filter((x) => x.state === 'skipped').length, total: s.length };
}
