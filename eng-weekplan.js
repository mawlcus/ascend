// Week-by-week plan: every Monday gets NEW goals built from your latest numbers, plus "what should be
// happening by now" for muscle, skin, face and basketball — written for that exact week of the program.
// Only three things are measured: lifts (bench/squat/deadlift + other big lifts), vertical, body weight.
import * as db from './db.js';
import * as st from './store.js';
import { today, addDays, weekStart, diffDays, round, fmtDate } from './util.js';
import * as M from './eng-metrics.js';
import { EX } from './data-exercises.js';
import { phaseFor } from './eng-strength.js';
import { hoopsPhase } from './eng-hoops.js';

export const BIG3 = ['bench', 'back-squat', 'deadlift'];
export const MAJOR = ['bench', 'back-squat', 'deadlift', 'ohp', 'bb-row', 'pullup'];
export const liftName = (id) => (EX[id]?.name || id).replace(/ \(.*\)/, '').replace('Barbell ', '').replace('Back Squat', 'Squat');

export function programStart() { return db.kv('progStart') || weekStart(today()); }
export async function ensureProgramStart() { if (!db.kv('progStart')) { await db.setKV('progStart', weekStart(today())); await db.setKV('progStartDay', today()); } }
export const weekNo = (ws = weekStart(today())) => Math.max(1, Math.floor(diffDays(programStart(), ws) / 7) + 1);
export function stageOf(ws) { const s = st.settings(); const ph = phaseFor(addDays(ws, 2), s); return { i: (ph.week - 1) % 4, phase: ph }; }
const STAGE_NAMES = ['🧱 Build week', '📈 Push week', '🏆 PR week', '🌊 Deload week'];
const STAGE_WORDS = ['build week', 'push week', 'PR week', 'deload week'];
const startDay = () => db.kv('progStartDay') || programStart();

// measured this week (data only)
const inWeek = (ws) => (x) => x.date >= ws && x.date <= addDays(ws, 6);
export const WEEK_METRICS = {
  lifts_done: (ws) => db.all('workout', (w) => w.kind === 'strength' && inWeek(ws)(w)).length,
  court_done: (ws) => { let n = 0; for (let i = 0; i < 7; i++) { const d = addDays(ws, i); if (st.status(d, 'hoops')?.state === 'done' || db.all('hoops', (x) => x.date === d).length) n++; } return n; },
  weigh: (ws) => { const w = db.byDate('weigh').filter(inWeek(ws)).pop(); return w ? +w.lb : null; },
  vertical: (ws) => { const t = db.byDate('test').filter((x) => x.metric === 'vertical' && inWeek(ws)(x)); return t.length ? Math.max(...t.map((x) => +x.value)) : null; },
  e1rm: (ws, id) => { const h = M.exerciseHistory(id).filter((x) => x.date <= addDays(ws, 6)); return h.length ? round(Math.max(...h.map((x) => Math.max(...x.sets.map((z) => M.e1rm(+z.load, +z.reps))))), 1) : null; },
};

// ---------- goals ----------
export function buildWeekGoals(ws, planDay = null) {
  const s = st.settings(); const { i: stage } = stageOf(ws); const tw = M.trainingWeeks();
  const goals = [];
  const G = (key, icon, title, target, extra = {}) => goals.push({ key, icon, title, target, ...extra });
  const from = startDay() > ws ? startDay() : ws;
  const liftN = s.strengthDays.filter((d) => { for (let i = 0; i < 7; i++) { const x = addDays(ws, i); if (x >= from && new Date(x + 'T12:00').getDay() === d) return true; } return false; }).length;
  if (liftN) G('lifts_done', '🏋️', `Lift ${liftN}× (${STAGE_WORDS[stage]})`, liftN);
  const prs = M.prs();
  const pct = [[0.015, 0.025, 0.035], [0.01, 0.015, 0.025], [0.005, 0.01, 0.015]][tw < 12 ? 0 : tw < 30 ? 1 : 2];
  for (const id of liftN ? MAJOR : []) {
    const pr = prs[id];
    if (!pr) { if (BIG3.includes(id)) G(`e1rm:${id}`, '🎯', `${liftName(id)}: log your first set (sets your starting max)`, 1, { lift: id, baseline: 0, first: true }); continue; }
    if (!BIG3.includes(id) && goals.filter((g) => g.lift && !g.first).length >= 4) continue;
    if (stage === 3) continue;
    const b = pr.e1rm; const inc = Math.max(2.5, b * pct[stage]);
    G(`e1rm:${id}`, stage === 2 ? '🏆' : '📈', `${liftName(id)} est. max ${Math.round(b)} → ${Math.ceil(b + inc)} lb`, Math.ceil(b + inc), { lift: id, baseline: round(b, 1) });
  }
  if (stage === 3 && liftN) G('deload', '🌊', 'Deload: every lift light & fast — no max attempts', null, { info: true });
  const w = db.byDate('weigh'); const last = w.length ? +w[w.length - 1].lb : null;
  if (last == null) G('weigh', '⚖️', 'Weigh in once (pop-up on Sunday) — sets your starting weight', 1, { anyValue: true });
  else {
    const four = w.filter((x) => x.date >= addDays(ws, -28));
    const rate = four.length >= 2 ? (+four[four.length - 1].lb - +four[0].lb) / Math.max(1, diffDays(four[0].date, four[four.length - 1].date) / 7) : null;
    if (rate != null && rate > 0.9) G('weigh', '⚖️', `Weight: hold ≤ ${round(last + 0.2, 1)} lb (you gained ${round(rate, 1)} lb/wk — too fast, face gets softer)`, round(last + 0.2, 1), { lower: true, baseline: last });
    else G('weigh', '⚖️', `Weight: ${round(last, 1)} → ${round(last + 0.4, 1)}+ lb (lean gain ≈ 0.25–0.5 lb/wk)`, round(last + 0.4, 1), { baseline: last });
  }
  const best = M.bestTest('vertical');
  if (!best) G('vertical', '📏', 'Vertical test: jump 3×, log your best (pop-up after Saturday hoops)', 0.1, { anyValue: true });
  else if (stage === 2) G('vertical', '📏', `Vertical: beat ${best.value}" → ${round(+best.value + 0.5, 1)}"`, round(+best.value + 0.5, 1), { baseline: +best.value });
  const courtN = countCourtDays(ws, planDay);
  if (courtN) G('court_done', '🏀', `Basketball: ${Math.max(1, courtN - 1)} of ${courtN} court sessions`, Math.max(1, courtN - 1));
  return goals;
}
function countCourtDays(ws, P) {
  if (!P) return 5;
  let n = 0; for (let i = 0; i < 7; i++) { if (addDays(ws, i) < startDay()) continue; try { if (P(addDays(ws, i), { deep: false }).blocks.some((b) => b.key === 'hoops' && !b.optional)) n++; } catch {} }
  return n;
}
export function goalValue(g, ws) {
  if (g.info) return null;
  if (g.lift) return WEEK_METRICS.e1rm(ws, g.lift);
  return WEEK_METRICS[g.key]?.(ws) ?? null;
}
export function goalState(g, ws) {
  if (g.info) return { value: null, pct: 0, done: false, info: true };
  const v = goalValue(g, ws);
  if (v == null) return { value: null, pct: 0, done: false };
  if (g.anyValue || g.first) return { value: v, pct: 100, done: true };
  if (g.lower) return { value: v, pct: v <= g.target ? 100 : 50, done: v <= g.target };
  const base = g.baseline ?? 0; const pct = g.target === base ? 100 : Math.round(((v - base) / (g.target - base)) * 100);
  return { value: v, pct: Math.max(0, Math.min(100, pct)), done: v >= g.target };
}

// ---------- what should be happening by now ----------
const HOOPS_FOCUS = [
  ['Weak-hand finishing', 'End every session with 10 left-hand layups in a row (both sides of the rim).'],
  ['Free-throw routine', 'Same 3-step routine every shot. Finish sessions with 10 in a row before you leave.'],
  ['Catch-and-shoot footwork', 'Hop into every catch, feet set before the ball arrives. Make 5 from each spot.'],
  ['Pull-up jumper', '1–2 dribble pull-ups going both ways. Stop on balance, shoot straight up.'],
  ['On-ball defense', 'Slides, closeouts, no crossing feet. 3 × 30 s defensive slides every session.'],
  ['Hesitation & change of pace', 'Slow-fast moves: hesi into drive. Game speed or it doesn\'t count.'],
  ['Floaters & touch', 'Floaters from 6–10 ft off one foot. Aim for soft, high arc.'],
  ['Passing on the move', 'One-hand push passes and pocket passes off the dribble, both hands.'],
];
export function expectations(ws) {
  const N = weekNo(ws); const { i: stage, phase } = stageOf(ws); const hp = hoopsPhase(addDays(ws, 2));
  const out = [];
  // muscle & strength
  let m;
  if (stage === 3) m = 'Deload: strength may feel flat — that\'s planned. Muscle rebuilds this week; you come back stronger next week.';
  else if (N <= 4) m = 'Early weeks: your numbers jump fast because your body is learning the lifts. Visible muscle comes later — trust it.';
  else if (N <= 8) m = 'Around now, shirts start fitting tighter in the chest and shoulders. Strength keeps climbing almost every week.';
  else if (N <= 16) m = 'Real muscle is showing: arms, shoulders and upper chest fill out first. Progress slows a bit — still go up most weeks.';
  else if (N <= 30) m = 'Gains come in smaller steps now (a few lb a month on the big lifts). Consistency beats intensity.';
  else m = 'Late-program: you should look clearly bigger than in week 1 photos. Each block adds a little more.';
  out.push({ icon: '💪', area: 'Muscle', text: `${m} (${phase.name} phase)` });
  // skin (weeks since program start ≈ weeks on the routine)
  const sk = N <= 2 ? 'Starting the routine: some dryness or a few new pimples ("purging") is normal. Keep going, moisturize, SPF every morning.'
    : N <= 4 ? 'Still adjusting. Don\'t add new products or pick. If it stings, do the treatment every other night.'
      : N <= 8 ? 'Fewer NEW breakouts should start showing — most acne treatments need 6–8 weeks to kick in.'
        : N <= 12 ? 'This is when retinoids (adapalene) show their real results (~12 weeks). Old red/dark marks fade slower — months.'
          : N <= 14 ? 'Checkpoint: skin should be clearly better than week 1. If not, see a dermatologist — prescription options work and are normal.'
            : ['Maintenance: keep the routine even when clear — stopping brings breakouts back.', 'Clear skin + SPF = marks keep fading month by month.', 'Sweat after basketball? Rinse face within an hour, then moisturizer.', 'Wash pillowcase this week — small thing, helps.'][N % 4];
  out.push({ icon: '🧴', area: 'Skin', text: sk });
  // face / jawline — honest: lean + posture + sleep is what changes it
  const fc = N <= 4 ? 'No visible jaw change yet — this month builds the habits: chin tucks daily, tongue resting on the roof of your mouth (gentle), 8.5 h sleep, fewer salty late snacks.'
    : N <= 8 ? 'Less morning puffiness from steady sleep + water usually shows first. With better posture you look taller and your jaw/neck line looks sharper in photos.'
      : N <= 16 ? 'Neck and traps are thickening from lifting, which frames the jaw. Keep your weight gain slow (≤0.5 lb/wk) so your face stays lean.'
        : N <= 30 ? 'Face definition now = staying lean while you add muscle. If your weight is climbing fast, slow it — that\'s the lever.'
          : 'Your bone structure keeps maturing into your early 20s on its own; staying lean is what lets it show.';
  out.push({ icon: '🗿', area: 'Face & jawline', text: fc + (N % 4 === 0 ? ' Haircut week — fresh cut + tidy brows is the fastest visible upgrade.' : '') });
  // basketball
  const [f, how] = HOOPS_FOCUS[(N - 1) % HOOPS_FOCUS.length];
  out.push({ icon: '🏀', area: `Basketball · ${f}`, text: `${how} (${hp.name}: ${hp.focus.toLowerCase()})` });
  // vertical
  const vt = stage === 2 ? 'Test week: jump after your Saturday warm-up — you\'ll get a pop-up.' : hp.id === 'summer' ? 'Summer is vertical season: plyos + lifting add the most inches now.' : 'Vertical grows slowly (≈0.5–1 in a month at best). Squats + plyos + staying light are what move it.';
  out.push({ icon: '📏', area: 'Vertical', text: vt });
  return out;
}

// ---------- create / store / review ----------
export async function ensureWeekPlan() {
  await ensureProgramStart();
  const ws = weekStart(today()); const id = `wplan:${ws}`;
  if (db.get(id)) return db.get(id);
  // close out last week
  const prev = db.get(`wplan:${addDays(ws, -7)}`);
  if (prev && !prev.closed) { prev.results = prev.goals.map((g) => ({ ...g, ...goalState(g, prev.ws) })); prev.closed = true; await db.put(prev); }
  const { planDay } = await import('./eng-planner.js');
  const rec = { id, type: 'wplan', ws, N: weekNo(ws), stage: stageOf(ws).i, goals: buildWeekGoals(ws, planDay), expect: expectations(ws) };
  await db.put(rec);
  return rec;
}
export const currentPlan = () => db.get(`wplan:${weekStart(today())}`);
export const pastPlans = () => db.all('wplan').filter((x) => x.ws < weekStart(today())).sort((a, b) => b.ws.localeCompare(a.ws));
export const weekLabel = (ws) => `${fmtDate(ws, { month: 'short', day: 'numeric' })}–${fmtDate(addDays(ws, 6), { month: 'short', day: 'numeric' })}`;
export { STAGE_NAMES, STAGE_WORDS };
