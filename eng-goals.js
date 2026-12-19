// Goal system (weekly / monthly / long-term), achievements, and weekly reviews.
import * as db from './db.js';
import * as st from './store.js';
import { today, addDays, weekStart, diffDays, round, fmtDate, sum } from './util.js';
import * as M from './eng-metrics.js';
import { EX } from './data-exercises.js';
import { phaseFor } from './eng-strength.js';

export const TARGET_DATE = '2027-10-31';

// Metric registry: every metric is computed from recorded data only.
export const METRICS = {
  ft_pct: { label: 'Free-throw % (last 100)', unit: '%', get: () => { const r = M.recentPct('ft', 100); return r.att >= 20 ? r.pct : null; } },
  three_pct: { label: '3-point % (last 150)', unit: '%', get: () => { const r = M.recentPct('three', 150); return r.att >= 30 ? r.pct : null; } },
  vertical: { label: 'Vertical jump (best)', unit: 'in', get: () => M.bestTest('vertical')?.value ?? null },
  sprint: { label: 'Sprint 20 yd (best)', unit: 's', lower: true, get: () => M.bestTest('sprint20', true)?.value ?? null },
  agility: { label: '5-10-5 pro agility (best)', unit: 's', lower: true, get: () => M.bestTest('proAgility', true)?.value ?? null },
  workouts_week: { label: 'Strength sessions this week', unit: '', get: () => M.workoutsBetween(weekStart(today()), today()).filter((w) => w.kind === 'strength').length },
  hoops_week: { label: 'Basketball sessions this week', unit: '', get: () => db.all('hoops', (h) => h.date >= weekStart(today())).length },
  ft_att_week: { label: 'Free throws logged this week', unit: '', get: () => M.shootPct('ft', weekStart(today()), today()).att },
  skin_week: { label: 'Skincare consistency (7 days)', unit: '%', get: () => M.skinConsistency(addDays(today(), -6), today()) },
  skin_month: { label: 'Skincare consistency (30 days)', unit: '%', get: () => M.skinConsistency(addDays(today(), -29), today()) },
  sleep_week: { label: 'Average sleep (7 days)', unit: 'h', get: () => M.sleepAvg(addDays(today(), -6), today()) },
  study_week: { label: 'Study minutes this week', unit: 'min', get: () => M.studyMinutes(weekStart(today()), today()) },
  gpa: { label: 'Estimated GPA', unit: '', get: () => M.gpa() },
  missing: { label: 'Missing assignments', unit: '', lower: true, get: () => M.missing().length },
  checkins_month: { label: 'Check-ins (30 days)', unit: '', get: () => db.all('checkin', (c) => c.date >= addDays(today(), -29)).length },
  weekcheck: { label: 'Weekly check-in done', unit: '', get: () => (db.get(`week:${weekStart(today())}`)?.checked ? 1 : 0) },
  baseline_lifts: { label: 'Main lifts with a starting max', unit: '', get: () => ['bench', 'back-squat', 'deadlift'].filter((id) => M.bestE1RM(id)).length },
  bodyweight: { label: 'Body weight (latest weigh-in)', unit: ' lb', get: () => { const w = db.byDate('weigh').pop(); return w ? +w.lb : null; } },
  glow_week: { label: 'Glow-up routine (last 7 days)', unit: '%', get: () => { let n = 0; for (let i = 0; i < 7; i++) if (st.status(addDays(today(), -i), 'posture')?.state === 'done') n++; return Math.round((n / 7) * 100); } },
  glow_month: { label: 'Glow-up routine (last 30 days)', unit: '%', get: () => { let n = 0; for (let i = 0; i < 30; i++) if (st.status(addDays(today(), -i), 'posture')?.state === 'done') n++; return Math.round((n / 30) * 100); } },
  skin_rating: { label: 'Skin rating (avg of last 4 weekly checks)', unit: '/5', get: () => { const w = db.byDate('week').filter((x) => x.skin).slice(-4); return w.length ? round(sum(w.map((x) => x.skin)) / w.length, 1) : null; } },
  waist: { label: 'Waist (latest)', unit: ' in', lower: true, get: () => { const m = db.byDate('measure').filter((x) => x.waist).pop(); return m ? +m.waist : null; } },
  neck: { label: 'Neck (latest)', unit: ' in', get: () => { const m = db.byDate('measure').filter((x) => x.neck).pop(); return m ? +m.neck : null; } },
  arm: { label: 'Flexed arm (latest)', unit: ' in', get: () => { const m = db.byDate('measure').filter((x) => x.arm).pop(); return m ? +m.arm : null; } },
  confidence: { label: 'Confidence (avg self-rating, 14 days)', unit: '/5', get: () => { const v = db.all('checkin', (c) => c.date >= addDays(today(), -13) && c.confidence).map((c) => +c.confidence); return v.length ? round(sum(v) / v.length, 1) : null; } },
};
// Averages can't be "achieved" from one or two entries: require enough history before a goal counts as done.
const firstLog = (type) => db.all(type).map((x) => x.date).filter(Boolean).sort()[0];
const spanDays = (type) => { const f = firstLog(type); return f ? diffDays(f, today()) + 1 : 0; };
METRICS.sleep_week.ready = () => db.all('checkin', (c) => c.date >= addDays(today(), -6) && c.sleepH != null).length >= 5;
METRICS.skin_week.ready = () => spanDays('skin') >= 7;
METRICS.skin_month.ready = () => spanDays('skin') >= 30;
METRICS.skin_rating.ready = () => db.all('week', (x) => x.skin).length >= 4;
METRICS.glow_month.ready = () => spanDays('status') >= 30;
METRICS.confidence.ready = () => db.all('checkin', (c) => c.date >= addDays(today(), -13) && c.confidence).length >= 5;
export const liftMetric = (exId) => ({ label: `${EX[exId]?.name} est. 1RM`, unit: 'lb', get: () => M.bestE1RM(exId) || null });
export function metricDef(key) { return key?.startsWith('e1rm:') ? liftMetric(key.slice(5)) : METRICS[key]; }

export function goalProgress(g) {
  if (g.target == null) return { value: null, pct: 0, noData: true };
  if (g.metric === 'manual' || !g.metric) return { value: g.current ?? 0, pct: g.target ? Math.min(100, Math.round(((g.current || 0) / g.target) * 100)) : 0 };
  const def = metricDef(g.metric); if (!def) return { value: null, pct: 0 };
  const v = def.get();
  if (v == null) return { value: null, pct: 0, noData: true };
  const start = g.baseline ?? (def.lower ? v * 1.2 : 0);
  let p;
  if (def.lower) p = start === g.target ? 100 : ((start - v) / (start - g.target)) * 100;
  else p = g.target === start ? 100 : ((v - start) / (g.target - start)) * 100;
  return { value: v, pct: Math.max(0, Math.min(100, Math.round(p))) };
}
export const goalDone = (g) => { const def = metricDef(g.metric); const p = goalProgress(g); if (p.value == null || (def?.ready && !def.ready())) return false; return def?.lower ? p.value <= g.target : p.value >= g.target; };

// Snapshot metric values daily for goal progress graphs.
export async function snapshotGoals() {
  const d = today();
  for (const g of db.all('goal', (x) => x.status === 'active')) {
    const p = goalProgress(g);
    if (p.value == null) continue;
    const hist = g.history || [];
    const last = hist[hist.length - 1];
    let changed = false;
    if (last && last[0] === d) { if (last[1] !== p.value) { last[1] = p.value; changed = true; } } else { hist.push([d, p.value]); changed = true; }
    g.history = hist;
    if (goalDone(g)) { g.status = 'done'; g.doneDate = d; changed = true; await unlock(`goal:${g.id}`, `Goal complete: ${g.title}`, '🎯'); await proposeNext(g); }
    if (changed) await db.put(g);
  }
}

// When a goal finishes, the relevant coach proposes a harder follow-up goal.
async function proposeNext(g) {
  const def = metricDef(g.metric); if (!def || g.metric === 'manual') return;
  const step = { bodyweight: 1.5, ft_pct: 5, three_pct: 3, vertical: 1.5, sprint: -0.1, agility: -0.1, skin_month: 5, sleep_week: 0.3, gpa: 0.1 }[g.metric] ?? (g.metric.startsWith('e1rm:') ? Math.max(5, Math.round(g.target * 0.07 / 5) * 5) : null);
  if (step == null || g.level === 'weekly') return;
  let target = round(g.target + step, 2);
  if (g.metric === 'ft_pct') target = Math.min(target, 90);
  if (g.metric === 'skin_month') target = Math.min(target, 95);
  await db.put({ type: 'goal', level: g.level, area: g.area, title: `${def.label}: ${target}${def.unit}`, metric: g.metric, target, baseline: g.target, due: g.due > today() ? g.due : addDays(today(), g.level === 'monthly' ? 30 : 120), status: 'proposed', auto: true, why: `Generated after you completed "${g.title}" on ${fmtDate(today())}.` });
}

export function seedGoals() {
  return []; // v3: goals are generated weekly + long-term lift/weight/vertical goals
  if (db.all('goal').length) return [];
  const d = today(), mo = addDays(d, 30);
  const G = (level, area, title, metric, target, due, extra = {}) => ({ type: 'goal', level, area, title, metric, target, due, status: 'active', auto: true, ...extra });
  return [
    G('long', 'Basketball', 'Free-throw % at 75+ (last 100)', 'ft_pct', 75, TARGET_DATE, { why: 'Shooting is the most trainable skill in basketball.' }),
    G('long', 'Athletic', 'Add 3+ inches to your vertical', 'vertical', null, TARGET_DATE, { needsBaseline: 3, why: 'Set once you log your first vertical test.' }),
    G('long', 'Strength', 'Train 2–4x/week consistently', 'manual', 120, TARGET_DATE, { current: 0, unit: 'sessions', counter: 'workouts', why: '~120 sessions by Oct 31 2027 = consistent progress with room for breaks.' }),
    G('long', 'School', 'GPA 3.5+', 'gpa', 3.5, '2027-05-27'),
    G('monthly', 'Habits', '20 check-ins this month', 'checkins_month', 20, mo),
    G('monthly', 'Sleep', 'Average 8+ hours of sleep', 'sleep_week', 8, mo),
  ];
}

// ---------- weekly quests: real targets built from YOUR numbers, a little harder each week ----------
const MAIN = ['bench', 'back-squat', 'deadlift', 'ohp', 'bb-row', 'pullup'];
export function weeklyGoalsFor(ws) {
  const s = st.settings(); const due = addDays(ws, 6);
  const Q = (area, title, metric, target, xp, extra = {}) => ({ type: 'goal', level: 'weekly', week: ws, area, title, metric, target, due, status: 'active', auto: true, xp, ...extra });
  const phaseWeek = (phaseFor(addDays(ws, 2), s).week - 1) % 4; // 0 build · 1 push · 2 PR week · 3 deload (same clock as the workouts)
  const out = [Q('Strength', `Complete ${s.strengthDays.length} workouts`, 'workouts_week', s.strengthDays.length, 150)];
  // lift quests
  const prs = M.prs(); const tw = M.trainingWeeks();
  const withData = MAIN.filter((id) => prs[id]);
  if (withData.length < 3) {
    out.push(Q('Strength', 'Set your starting maxes: log bench, squat & deadlift', 'baseline_lifts', 3, 200, { baseline: 0 }));
  } else if (phaseWeek !== 3) {
    const wkIdx = Math.floor(diffDays('2026-12-01', ws) / 7);
    const picks = [withData[wkIdx % withData.length], withData[(wkIdx + 1) % withData.length]];
    for (const id of [...new Set(picks)]) {
      const b = prs[id].e1rm; const pct = tw < 12 ? 0.025 : tw < 30 ? 0.015 : 0.01;
      const inc = Math.max(2.5, b * pct) * (phaseWeek === 2 ? 1.5 : 1);
      const target = Math.ceil(b + inc);
      out.push(Q('Strength', `${(EX[id]?.name || id).replace(/ \(.*\)/, '').replace('Barbell ', '')}: est. max ${Math.round(b)} → ${target} lb${phaseWeek === 2 ? ' (PR week)' : ''}`, `e1rm:${id}`, target, phaseWeek === 2 ? 250 : 200, { baseline: round(b, 1) }));
    }
  } else out.push(Q('Recovery', 'Deload week: do every workout light — no PR attempts', 'workouts_week', Math.max(1, s.strengthDays.length - 1), 150));
  // basketball: free throws, growing when you hit last week's number
  const lastFT = db.all('goal', (g) => g.level === 'weekly' && g.metric === 'ft_att_week' && g.week === addDays(ws, -7))[0];
  const ftT = lastFT ? (lastFT.status === 'done' ? Math.min(300, lastFT.target + 25) : Math.max(75, lastFT.target - 25)) : 100;
  out.push(Q('Basketball', `Shoot & log ${ftT} free throws`, 'ft_att_week', ftT, 100));
  const courtN = Math.max(2, s.hoopsDays.length - 1);
  out.push(Q('Basketball', `Log ${courtN} court sessions (1 miss allowed)`, 'hoops_week', courtN, 150));
  out.push(Q('Skin', 'Skincare AM + PM on 6 of 7 days', 'skin_week', 85, 100));
  out.push(Q('Glow-up', 'Glow-up routine on 6 of 7 days', 'glow_week', 85, 100));
  if (db.all('class').length) out.push(Q('School', 'Log 150 focused study minutes', 'study_week', 150, 100));
  out.push(Q('Check-in', 'Weekly check-in: weigh-in + skin check', 'weekcheck', 1, 100));
  return out;
}
export async function ensureWeekly() {
  if (!db.kv('retiredLooks')) { for (const g of db.all('goal', (x) => x.status === 'active' && ['skin_month', 'confidence'].includes(x.metric))) { g.status = 'archived'; await db.put(g); } await db.setKV('retiredLooks', true); }
  const ws = weekStart(today());
  // v2.2 quests replace old weekly goals for the current week once
  const cur = db.all('goal', (g) => g.level === 'weekly' && g.week === ws);
  // v3: weekly goals now come from engine/weekplan.js (wplan records). Old-style quests for this week are retired.
  for (const g of cur.filter((x) => x.status === 'active')) { g.status = 'archived'; await db.put(g); }
  await bodyGoal();
}
async function newWeek(ws) {
  for (const g of db.all('goal', (g) => g.level === 'weekly' && g.status === 'active' && g.week < ws)) { g.status = goalDone(g) ? 'done' : 'expired'; if (g.status === 'done') g.doneDate = g.due; await db.put(g); }
  // close out last week: perfect-week bonus if every quest was completed
  const pws = addDays(ws, -7); const pq = db.all('goal', (g) => g.level === 'weekly' && g.week === pws && g.xp);
  if (pq.length) { const rec = db.get(`week:${pws}`) || { id: `week:${pws}`, type: 'week', ws: pws }; const perfect = pq.every((g) => g.status === 'done'); if (rec.perfect !== perfect || !rec.closed) { rec.perfect = perfect; rec.closed = true; await db.put(rec); } }
  await db.putMany(weeklyGoalsFor(ws));
}
async function longGoals() {
  return; // v3: no skin/routine tracking goals
  if (db.kv('glowGoals')) return;
  const D = TARGET_DATE; const G = (area, title, metric, target, extra = {}) => ({ type: 'goal', level: 'long', area, title, metric, target, due: D, status: 'active', auto: true, ...extra });
  await db.putMany([
    G('Glow-up', 'Glow-up routine 80%+ of days (30-day avg)', 'glow_month', 80, { why: 'Posture, neck and the daily routine only work if they are daily.' }),
    G('Skin', 'Clear skin: weekly skin rating averages 4.5+ (mostly clear → clear)', 'skin_rating', 4.5, { why: 'Rated by you in the mirror at each weekly check-in.' }),
  ]);
  await db.setKV('glowGoals', true);
}
async function liftGoals() {
  const prs = M.prs();
  for (const id of ['bench', 'back-squat', 'deadlift']) {
    if (!prs[id] || db.all('goal', (g) => g.level === 'long' && g.metric === `e1rm:${id}` && ['active', 'proposed', 'done'].includes(g.status)).length) continue;
    const b = prs[id].e1rm; const target = Math.round((b * 1.3) / 5) * 5;
    await db.put({ type: 'goal', level: 'long', area: 'Strength', title: `${(EX[id]?.name || id).replace(/ \(.*\)/, '').replace('Barbell ', '')}: ${Math.round(b)} → ${target} lb est. max by Oct 31`, metric: `e1rm:${id}`, baseline: round(b, 1), target, due: TARGET_DATE, status: 'active', auto: true, why: 'About 30% stronger in 10 months is a big but realistic jump for a teen lifting 4×/week.' });
  }
  const lw = db.byDate('weigh').pop();
  if (lw && !db.all('goal', (g) => g.level === 'long' && g.metric === 'bodyweight').length) await db.put({ type: 'goal', level: 'long', area: 'Body', title: `Lean gain to ${Math.round(+lw.lb + 12)} lb by Oct 31`, metric: 'bodyweight', baseline: +lw.lb, target: Math.round(+lw.lb + 12), due: TARGET_DATE, status: 'active', auto: true, why: '~1 lb a month of mostly muscle while you\'re still growing. Watch your waist measurement so it\'s muscle, not fat.' });
}
async function bodyGoal() {
  await longGoals(); await liftGoals();
  // monthly body-weight milestone once you've weighed in
  const lw = db.byDate('weigh').pop();
  if (lw && !db.all('goal', (g) => g.metric === 'bodyweight' && ['active', 'proposed'].includes(g.status)).length) {
    await db.put({ type: 'goal', level: 'monthly', area: 'Body', title: `Lean gain: ${round(+lw.lb + 1.5, 1)} lb by ${fmtDate(addDays(today(), 30))}`, metric: 'bodyweight', baseline: +lw.lb, target: round(+lw.lb + 1.5, 1), due: addDays(today(), 30), status: 'active', auto: true, why: 'About 1–2 lb a month is a lean rate for a growing athlete: mostly muscle, little fat. Eat your planned meals and keep lifting.' });
  }
}export async function updateCounters() {
  for (const g of db.all('goal', (x) => x.counter && x.status === 'active')) {
    const c = g.counter === 'workouts' ? db.all('workout', (w) => w.kind === 'strength' && w.date >= (g.startDate || '2026-12-01')).length : g.current;
    if (c !== g.current) { g.current = c; await db.put(g); }
  }
  for (const g of db.all('goal', (x) => x.needsBaseline && x.target == null)) {
    const f = M.firstTest('vertical'); if (f) { g.baseline = +f.value; g.target = round(+f.value + g.needsBaseline, 1); g.title = `Vertical jump ${g.target} in (from ${f.value})`; await db.put(g); }
  }
}

// ---------- achievements ----------
export const ACHIEVEMENTS = [
  { key: 'first-checkin', icon: '🌅', name: 'Morning person', desc: 'First morning check-in', test: () => db.all('checkin').length >= 1 },
  { key: 'checkin-30', icon: '📈', name: 'Self-aware', desc: '30 check-ins', test: () => db.all('checkin').length >= 30 },
  { key: 'first-lift', icon: '🏋️', name: 'Under the bar', desc: 'Log your first workout', test: () => db.all('workout').length >= 1 },
  { key: 'lifts-25', icon: '💪', name: 'Quarter century', desc: '25 strength sessions', test: () => db.all('workout', (w) => w.kind === 'strength').length >= 25 },
  { key: 'lifts-100', icon: '🦾', name: 'Iron habit', desc: '100 strength sessions', test: () => db.all('workout', (w) => w.kind === 'strength').length >= 100 },
  { key: 'first-pr', icon: '🏆', name: 'Personal record', desc: 'Set a PR on any lift', test: () => Object.keys(M.prs()).length > 0 && db.all('workout').length > 1 },
  { key: 'ft-500', icon: '🎯', name: 'Gym rat', desc: '500 free throws logged', test: () => M.shootPct('ft').att >= 500 },
  { key: 'ft-2000', icon: '🔥', name: 'Muscle memory', desc: '2,000 free throws logged', test: () => M.shootPct('ft').att >= 2000 },
  { key: 'ft-70', icon: '✅', name: 'Reliable at the line', desc: 'FT 70%+ over last 100', test: () => { const r = M.recentPct('ft', 100); return r.att >= 100 && r.pct >= 70; } },
  { key: 'ft-80', icon: '🌟', name: 'Automatic', desc: 'FT 80%+ over last 100', test: () => { const r = M.recentPct('ft', 100); return r.att >= 100 && r.pct >= 80; } },
  { key: 'challenge', icon: '🧩', name: 'Challenge accepted', desc: 'Pass a basketball challenge', test: () => db.all('challenge', (c) => c.passed).length >= 1 },
  { key: 'vert-test', icon: '🚀', name: 'Measured', desc: 'Log a vertical jump test', test: () => db.all('test', (t) => t.metric === 'vertical').length >= 1 },
  { key: 'skin-7', icon: '🧴', name: 'Routine locked', desc: 'Skincare AM+PM 7 days straight', test: () => { for (let i = 0; i < 7; i++) { const s = db.get(`skin:${addDays(today(), -i)}`); if (!s?.am || !s?.pm) return false; } return true; } },
  { key: 'skin-56', icon: '✨', name: 'Eight weeks in', desc: '56 days of skincare logged', test: () => db.all('skin', (s) => s.am || s.pm).length >= 56 },
  { key: 'study-600', icon: '📚', name: 'Ten hours deep', desc: '600 study minutes logged', test: () => M.studyMinutes('0000', '9999') >= 600 },
  { key: 'cards-100', icon: '🃏', name: 'Recall machine', desc: '100 flashcard reviews', test: () => db.kv('cardReviews', 0) >= 100 },
  { key: 'sleep-week', icon: '🌙', name: 'Well rested', desc: '7-day sleep average 8.5 h+', test: () => (M.sleepAvg(addDays(today(), -6), today()) || 0) >= 8.5 },
  { key: 'evening-10', icon: '📝', name: 'Reflective', desc: '10 evening reviews', test: () => db.all('checkin', (c) => c.evening).length >= 10 },
  { key: 'goal-1', icon: '🎯', name: 'Goal getter', desc: 'Complete a goal', test: () => db.all('goal', (g) => g.status === 'done').length >= 1 },
  { key: 'fun', icon: '🎮', name: 'Balanced', desc: 'Log a friends, gaming or ski event', test: () => db.all('event', (e) => ['friends', 'gaming', 'ski', 'family'].includes(e.cat)).length >= 1 },
  { key: 'backup', icon: '💾', name: 'Safe & sound', desc: 'Export a backup', test: () => !!db.kv('lastBackup') },
  { key: 'photo', icon: '📸', name: 'Day one', desc: 'Add a private progress photo', test: () => db.all('photo').length >= 1 },
];
export async function unlock(key, name, icon = '🏅') {
  if (db.get(`ach:${key}`)) return false;
  await db.put({ id: `ach:${key}`, type: 'ach', key, name, icon, date: today() });
  window.dispatchEvent(new CustomEvent('achievement', { detail: { name, icon } }));
  return true;
}
export async function checkAchievements() {
  for (const a of ACHIEVEMENTS) if (!db.get(`ach:${a.key}`)) { try { if (a.test()) await unlock(a.key, a.name, a.icon); } catch (e) { console.warn(a.key, e); } }
}

// ---------- weekly review ----------
export function weeklyReview(ws) {
  const we = addDays(ws, 6);
  const w = M.workoutsBetween(ws, we);
  const strength = w.filter((x) => x.kind === 'strength');
  const hoops = db.all('hoops', (h) => h.date >= ws && h.date <= we);
  const ft = M.shootPct('ft', ws, we);
  const prevFt = M.shootPct('ft', addDays(ws, -28), addDays(ws, -1));
  const comp = M.completionRate(ws, we);
  const sleep = M.sleepAvg(ws, we);
  const skin = M.skinConsistency(ws, we);
  const study = M.studyMinutes(ws, we);
  const goals = db.all('goal', (g) => g.doneDate >= ws && g.doneDate <= we);
  const prsWeek = Object.values(M.prs()).filter((p) => p.date >= ws && p.date <= we);
  const lines = [];
  lines.push({ coach: 'strength', text: strength.length ? `${strength.length} strength session${strength.length > 1 ? 's' : ''}${prsWeek.length ? `, ${prsWeek.length} PR${prsWeek.length > 1 ? 's' : ''} (${prsWeek.map((p) => EX[p.exId]?.name).join(', ')})` : ''}.` : 'No strength sessions logged. That\'s okay — next week starts fresh, and the program picks up exactly where you left off.' });
  lines.push({ coach: 'hoops', text: ft.att ? `${hoops.length} hoops session(s); FT ${ft.pct}% on ${ft.att} attempts${prevFt.att >= 30 ? ` (prior 4 weeks: ${prevFt.pct}%)` : ''}.` : `${hoops.length} hoops session(s). Log free throws to track shooting.` });
  lines.push({ coach: 'recovery', text: sleep != null ? `Average sleep ${sleep} h${sleep < 8 ? ' — below the 8–10 h teens need. Bedtime reminders will nudge earlier.' : ' — great.'}` : 'No sleep data this week. Morning check-ins unlock recovery tracking.' });
  lines.push({ coach: 'care', text: `Skincare consistency ${skin ?? 0}%.${skin != null && skin < 70 ? ' Tip: keep products next to your toothbrush (habit stacking).' : ''}` });
  lines.push({ coach: 'academic', text: `${study} study minutes logged; ${M.missing().length} missing assignment(s).` });
  if (goals.length) lines.push({ coach: 'master', text: `Goals completed: ${goals.map((g) => g.title).join(', ')}.` });
  lines.push({ coach: 'master', text: comp.total ? `Planned items completed: ${comp.done}/${comp.total}. Skips are normal — the plan adapts.` : 'Mark items done/skip on Today so the planner can learn your rhythm.' });
  return { ws, we, lines, stats: { strength: strength.length, hoops: hoops.length, ft, sleep, skin, study, comp } };
}
