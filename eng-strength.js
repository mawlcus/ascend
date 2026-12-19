// Strength Coach: periodized phases, template rotation, exercise variation, double-progression load targets.
import * as db from './db.js';
import { EX, POOLS } from './data-exercises.js';
import { diffDays, parse, round } from './util.js';
import { exerciseHistory, trainingWeeks } from './eng-metrics.js';

// Macrocycle for the 2026-27 cycle; afterwards phases repeat by season.
const CYCLE = [
  { id: 'foundation', name: 'Foundation', from: '2026-12-01', to: '2027-02-07', reps: [8, 12], sets: 3, focus: 'Technique, routine, and a muscle-building base.' },
  { id: 'strength', name: 'Strength Base', from: '2027-02-08', to: '2027-04-04', reps: [5, 8], sets: 3, focus: 'Get measurably stronger on the main lifts.' },
  { id: 'build', name: 'Off-season Build', from: '2027-04-05', to: '2027-05-30', reps: [8, 12], sets: 4, focus: 'Muscle growth and physique: more volume, more accessories.' },
  { id: 'power', name: 'Summer Strength & Power', from: '2027-05-31', to: '2027-07-25', reps: [4, 6], sets: 4, focus: 'Heavier lifts and a real jump-training block for your vertical.' },
  { id: 'athletic', name: 'Athletic Power', from: '2027-07-26', to: '2027-09-19', reps: [3, 6], sets: 4, focus: 'Explosiveness, speed, and change of direction.' },
  { id: 'peak', name: 'Pre-season Peak', from: '2027-09-20', to: '2027-11-14', reps: [4, 6], sets: 3, focus: 'Sharpen and stay fresh for tryouts and the season.' },
];
const SEASONAL = { 11: 'maintain', 12: 'maintain', 1: 'maintain', 2: 'maintain', 3: 'maintain', 4: 'build', 5: 'build', 6: 'power', 7: 'power', 8: 'athletic', 9: 'athletic', 10: 'peak' };
const MAINTAIN = { id: 'maintain', name: 'In-season Maintain', reps: [4, 8], sets: 2, focus: 'Keep strength through the season with short, sharp sessions.' };

export function inSeason(date, s) {
  if (!s.onTeam) return false;
  const md = date.slice(5);
  return md >= '11-16' || md <= '03-13';
}

export function phaseFor(date, s) {
  let p = CYCLE.find((x) => date >= x.from && date <= x.to);
  if (!p) {
    const m = parse(date).getMonth() + 1; const id = SEASONAL[m];
    p = id === 'maintain' ? MAINTAIN : { ...CYCLE.find((x) => x.id === id) };
    const y = parse(date).getFullYear();
    const startMonth = { maintain: 11, build: 4, power: 6, athletic: 8, peak: 10 }[id];
    const sy = id === 'maintain' && m < 11 ? y - 1 : y;
    p = { ...p, from: `${sy}-${String(startMonth).padStart(2, '0')}-01` };
  }
  if (inSeason(date, s) && p.id !== 'maintain') p = { ...MAINTAIN, from: p.from, overlay: p.name };
  const week = Math.max(0, Math.floor(diffDays(p.from, date) / 7));
  const deload = week % 4 === 3;
  return { ...p, week: week + 1, block: Math.floor(week / 4), deload, index: CYCLE.findIndex((x) => x.id === p.id) };
}
export const PHASES = CYCLE;

// ---------- Workout TYPES (v2): the plan says what kind of day it is, you pick the lifts ----------
// Split logic (evidence: training each muscle ~2×/week beats 1×/week for growth — Schoenfeld et al. 2016;
// in-season high-school players: 1–2 short total-body sessions/week — NSCA, Strength Training for Basketball).
export const STYLES = {
  heavy: { label: 'Heavy', icon: '🔥', guide: (ph) => (ph.id === 'foundation' ? '4 sets × 5–8 reps on your main lifts · rest 2 min · stop 2 reps before failure (still learning form — no grinders)' : '4–5 sets × 3–6 reps on your main lifts · rest 2–3 min · stop 1–2 reps before failure'), min: 55 },
  hyper: { label: 'Hypertrophy', icon: '💪', guide: () => '3–4 sets × 8–12 reps · rest 60–90 s · last set close to failure · add arms/shoulders at the end', min: 55 },
  power: { label: 'Power + Plyo', icon: '⚡', guide: () => 'Jumps first: 4–5 sets × 3–5 max-effort jumps, full rest. Then 3 sets × 3–5 fast reps at moderate weight. Quality over fatigue.', min: 50 },
  maintain: { label: 'In-season', icon: '🏀', guide: () => '2–3 sets × 4–8 reps · no max attempts · 30–45 min total · keep strength, stay fresh for games', min: 40 },
};
// Each 4-week block runs Build → Push → Peak (PR week) → Deload, so no two weeks are the same.
export const STAGES = [
  { key: 'build', label: 'Build week', icon: '🧱', note: 'Settle in: smooth reps, weights you own.' },
  { key: 'push', label: 'Push week', icon: '📈', note: 'Add weight or a rep vs last week on every main lift.' },
  { key: 'peak', label: 'PR week', icon: '🏆', note: 'Heaviest week of the block — go for new personal records.' },
  { key: 'deload', label: 'Deload week', icon: '🌊', note: 'Light week so your body catches up. Progress shows next block.' },
];
const RX = {
  heavy: [(f) => (f ? '3 × 8 on your main lifts · rest 2 min · finish each set with 2 reps left' : '4 × 6 · rest 2–3 min · 2 reps left in the tank'),
    (f) => (f ? '4 × 6 · add 5 lb to last week · rest 2 min' : '5 × 5 · add 5 lb (upper) / 10 lb (lower) to last week · rest 2–3 min'),
    (f) => (f ? '4 × 5 · beat your best set from this block · perfect form only' : 'Work up to a heavy set of 3 (PR attempt, solid form), then 2 × 5 at −15%'),
    () => '3 × 5 at ~70% of your top weight · easy and fast'],
  hyper: [() => '3 × 12 · rest 60–90 s · last set 1–2 reps from failure', () => '4 × 10 · rest 75 s · go a little heavier than last week',
    () => '4 × 8 + 1 drop set on the last exercise · last set to failure', () => '2 × 10 · light, focus on the squeeze'],
  power: [() => 'Jumps 4 × 5, then lifts 3 × 5 fast at ~60%', () => 'Jumps 5 × 4, then lifts 4 × 4 fast at ~65%',
    () => 'Test day: measure your vertical, then 6 × 3 max-height jumps and 4 × 3 fast at ~70%', () => 'Jumps 3 × 3 easy, lifts 2 × 3 light'],
  maintain: [() => '3 × 6 · no max attempts', () => '3 × 5 · a bit heavier than last week', () => '2 × 4 heavy-ish (not a max) · stay sharp for games', () => '2 × 5 light · fresh legs'],
};
// A new twist every 4-week block keeps the program fresh across the year.
export const TWISTS = [
  'Twist: pause 1 second at the bottom of your first lift.',
  'Twist: slow 3-second lowering on every rep of your first two lifts.',
  'Twist: swap your main lift for a variation (incline for flat bench, front squat for back squat, trap-bar for deadlift).',
  'Twist: add one single-arm or single-leg lift to every workout.',
  'Twist: finish with a 2-round superset (arms on upper days, calves + core on lower days).',
  'Twist: after your last heavy set, do one back-off set at −20% for max reps (log it — it counts for PRs).',
  'Twist: cluster sets on your first lift — 20 s rest in the middle of each set so you can go heavier.',
];
const PLYO = { foundation: 'pogo hops + broad jumps (low impact)', strength: 'box jumps + broad jumps', build: 'box jumps + lateral bounds', power: 'approach jumps + low depth jumps', athletic: 'approach jumps + reactive hops + lateral bounds', peak: 'approach jumps + quick reactive hops', maintain: 'a few approach jumps' };
export const blockIndex = (date) => Math.max(0, Math.floor(diffDays('2026-12-01', date) / 28));

const REGION = { upper: 'Upper', lower: 'Lower', full: 'Full Body', push: 'Push', pull: 'Pull', legs: 'Legs' };
// Suggested main lifts for each region (just suggestions — log whatever you actually do).
export const REGION_LIFTS = {
  upper: ['bench', 'ohp', 'bb-row', 'pullup', 'db-curl'], push: ['bench', 'ohp', 'incline-db', 'dips'], pull: ['bb-row', 'pullup', 'lat-pulldown', 'db-curl'],
  lower: ['back-squat', 'deadlift', 'rdl', 'split-squat'], legs: ['back-squat', 'deadlift', 'rdl', 'split-squat'], full: ['back-squat', 'bench', 'deadlift', 'pullup'],
};
function split(phase, days) {
  if (phase.id === 'maintain') return [['full', 'maintain'], ['full', 'maintain']];
  if (days <= 2) return [['full', 'heavy'], ['full', 'power', true]];
  if (days === 3) return [['lower', 'heavy', true], ['upper', 'heavy'], ['full', 'hyper']];
  if (days === 4) return [['upper', 'heavy'], ['lower', 'heavy', true], ['upper', 'hyper'], ['lower', 'power', true]];
  return [['push', 'heavy'], ['pull', 'heavy'], ['legs', 'heavy', true], ['upper', 'hyper'], ['lower', 'power', true]];
}
// phase emphasis: power/athletic phases turn one heavy lower day into power; build phase favours hypertrophy
function tweak(day, phase) {
  const [region, style, plyo] = day;
  if (['power', 'athletic', 'peak'].includes(phase.id) && style === 'hyper' && region !== 'upper') return [region, 'power', true];
  if (phase.id === 'build' && style === 'power') return [region, 'hyper', plyo];
  return day;
}

const S = (p, sets, reps, rest = 90, note = '') => ({ p, sets, reps, rest, note });
function templates(phase, daysPerWeek) {
  const r = phase.reps, n = phase.sets;
  const acc = [10, 15];
  if (phase.id === 'maintain' || daysPerWeek <= 2) return [
    { name: 'Full Body A', slots: [S('power', 3, [3, 3], 90, 'Max intent, full rest'), S('squat', n + 1, r, 150), S('h-push', n + 1, r, 120), S('h-pull', n + 1, [6, 10]), S('core', 2, acc, 60), S('calves', 2, acc, 60)] },
    { name: 'Full Body B', slots: [S('hinge', n + 1, r, 150), S('single-leg', 2, [6, 10]), S('v-pull', n + 1, [6, 10]), S('v-push', 2, [6, 10]), S('hamstring', 2, [4, 8], 90, 'Injury prevention'), S('rear-delt', 2, acc, 60)] },
  ];
  if (daysPerWeek >= 4) return [
    { name: 'Upper A', slots: [S('h-push', n, r, 120), S('h-pull', n, r), S('v-push', n - 1, [8, 12]), S('v-pull', n - 1, [8, 12]), S('arms', 3, acc, 60), S('rear-delt', 2, acc, 60)] },
    { name: 'Lower A', slots: [...(phase.id !== 'foundation' ? [S('power', 3, [3, 5], 90)] : []), S('squat', n, r, 150), S('hinge', n - 1, r, 120), S('single-leg', 2, [8, 12]), S('calves', 3, acc, 60), S('core', 2, acc, 60)] },
    { name: 'Upper B', slots: [S('v-push', n, r, 120), S('v-pull', n, r), S('h-push', n - 1, [8, 12]), S('h-pull', n - 1, [8, 12]), S('carry', 2, [30, 40], 60, 'Meters'), S('core', 2, acc, 60)] },
    { name: 'Lower B', slots: [...(phase.id !== 'foundation' ? [S('power', 3, [3, 5], 90)] : []), S('hinge', n, r, 150), S('single-leg', n - 1, [6, 10]), S('hamstring', 2, [4, 8]), S('calves', 3, acc, 60), S('core', 2, acc, 60)] },
  ];
  const power = ['power', 'athletic', 'peak', 'strength'].includes(phase.id) ? [S('power', 3, phase.id === 'strength' ? [3, 3] : [3, 5], 90, 'Max intent, full rest')] : [];
  const extra = phase.id === 'build' ? [S('arms', 3, acc, 60)] : [];
  return [
    { name: 'Full Body A', slots: [...power, S('squat', n, r, 150), S('h-push', n, r, 120), S('h-pull', n, r), S('hamstring', 2, [4, 8]), S('core', 2, acc, 60), ...extra] },
    { name: 'Full Body B', slots: [...power, S('hinge', n, r, 150), S('v-push', n, r, 120), S('v-pull', n, r), S('single-leg', 2, [8, 12]), S('rear-delt', 2, acc, 60), S('calves', 2, acc, 60)] },
    { name: 'Full Body C', slots: [S('single-leg', n, r, 120), S('h-push', n, [8, 12]), S('h-pull', n, [8, 12]), S('hinge', 2, [8, 12]), S('carry', 2, [30, 40], 60, 'Meters'), ...extra, S('core', 2, acc, 60)] },
  ];
}

function chooseExercise(pattern, equip, ordinal, phase, tw) {
  const pool = (POOLS[pattern]?.[equip] || POOLS[pattern]?.gym || []).filter((id) => {
    const e = EX[id]; if (!e) return false;
    if (e.advanced && tw < 20) return false;
    if (e.big && tw < 6) return false;
    return true;
  });
  if (!pool.length) return POOLS[pattern]?.bw?.[0];
  return pool[(ordinal + phase.block + Math.max(0, phase.index)) % pool.length];
}

export function loadTarget(exId, repRange) {
  const ex = EX[exId]; const hist = exerciseHistory(exId);
  const [lo, hi] = repRange;
  if (!hist.length) return { text: `First time: choose a weight you could do ~4 more reps with (easy). Log it and the coach will progress you.`, load: null, reps: hi };
  const last = hist[hist.length - 1]; const prev = hist[hist.length - 2];
  const work = last.sets.filter((s) => +s.reps > 0);
  const top = Math.max(...work.map((s) => +s.load || 0));
  const bw = !top;
  const allTop = work.length && work.every((s) => +s.reps >= hi);
  const miss = work.some((s) => +s.reps < lo);
  const prevMiss = prev && prev.sets.some((s) => +s.reps > 0 && +s.reps < lo);
  const inc = ex?.big && ex.lower ? 10 : ex?.lower ? 5 : 5;
  if (bw) {
    if (allTop) return { text: `You hit ${hi}+ reps on every set last time → add 1–2 reps, slow the lowering, or add load (backpack/vest).`, load: 0, reps: hi + 2, progress: true };
    return { text: `Bodyweight: beat last time's reps (${work.map((s) => s.reps).join('/')}).`, load: 0, reps: hi };
  }
  if (allTop) return { text: `All sets hit ${hi} reps at ${top} lb on ${last.date} → increase to ${top + inc} lb and aim for ${lo}+ reps.`, load: top + inc, reps: lo, progress: true };
  if (miss && prevMiss) { const d = Math.round((top * 0.9) / 5) * 5; return { text: `Missed the rep range two sessions in a row → reset to ${d} lb (−10%) and build back up. That is normal, not failure.`, load: d, reps: hi }; }
  if (miss) return { text: `Stay at ${top} lb and try to get every set to ${lo}+ reps.`, load: top, reps: lo };
  return { text: `Stay at ${top} lb and add a rep to at least one set (last: ${work.map((s) => s.reps).join('/')}).`, load: top, reps: Math.min(hi, Math.max(...work.map((s) => +s.reps)) + 1) };
}

// Builds the next strength session. Rotation is by completed sessions, so missed days never skip a workout.
export function buildSession(date, s, opts = {}) {
  const phase = phaseFor(date, s);
  const days = inSeason(date, s) ? Math.min(2, s.strengthDays.length) : s.strengthDays.length;
  const rot = split(phase, days);
  const done = db.all('workout', (w) => w.date >= phase.from && w.date < date && w.kind === 'strength').length;
  // Fixed weekday → workout type (Mon = slot 1, Tue = slot 2 …) so you always know what's coming; make-up/moved days use the next one in line.
  const wdI = inSeason(date, s) ? -1 : s.strengthDays.indexOf(new Date(date + 'T12:00').getDay());
  const idx = wdI >= 0 && wdI < rot.length ? wdI : done % rot.length;
  let [region, style, plyo] = tweak(rot[idx], phase);
  const notes = [];
  if (opts.upperOnly && region !== 'upper' && region !== 'push' && region !== 'pull') { region = 'upper'; plyo = false; if (style === 'power') style = 'hyper'; notes.push('Upper body only today (legs need to recover).'); }
  if (opts.noLowerPlyo && (plyo || style === 'power')) { plyo = false; if (style === 'power') style = 'hyper'; notes.push('No jumps today — legs are tired from skiing/games or low readiness.'); }
  if (opts.volumeCut) notes.push(`Go lighter today: one set less per lift, nothing to failure (${opts.volumeCut}).`);
  const st = STYLES[style];
  const stageI = (phase.week - 1) % 4; const stage = STAGES[stageI];
  const bi = blockIndex(date); const twist = stageI === 3 ? null : TWISTS[bi % TWISTS.length];
  const name = `${REGION[region]} · ${st.label}${plyo && style !== 'power' ? ' + Plyo' : ''}`;
  let guide = RX[style][stageI](phase.id === 'foundation');
  const jumps = PLYO[phase.id] || PLYO.strength;
  if (style === 'power') guide = `${guide} · jumps: ${jumps}`;
  else if (plyo) guide = `Jumps first: 3–4 × 3–5 ${jumps}, full rest. Then ${guide}`;
  if (stageI === 2 && style !== 'maintain' && !opts.volumeCut) notes.push('🏆 PR week: log your top sets — new records earn bonus XP.');
  const estMin = Math.max(30, st.min - (opts.volumeCut || stageI === 3 ? 10 : 0));
  return { name, region, style, icon: st.icon, plyo: !!plyo, guide, stage, stageI, twist, block: bi + 1, lifts: REGION_LIFTS[region], phase, slots: [], estMin, notes, tplIndex: idx, tplCount: rot.length, rotation: rot.map((d) => { const [r, sy, pl] = tweak(d, phase); return `${REGION[r]} · ${STYLES[sy].label}${pl && sy !== 'power' ? ' + Plyo' : ''}`; }) };
}

// Old exercise-by-exercise builder (kept for reference/compat; no longer used by the planner).
export function buildSessionDetailed(date, s, opts = {}) {
  const phase = phaseFor(date, s);
  const days = inSeason(date, s) ? Math.min(2, s.strengthDays.length) : s.strengthDays.length;
  const tpls = templates(phase, days);
  const done = db.all('workout', (w) => w.date >= phase.from && w.date < date && w.kind === 'strength').length;
  const tpl = tpls[done % tpls.length];
  const tw = trainingWeeks();
  const notes = [];
  if (phase.deload) notes.push('Deload week (every 4th week): one less set per exercise so your body can absorb the training.');
  let slots = tpl.slots.map((sl, i) => {
    const swap = db.kv('swaps', {})[`${phase.id}:${tpl.name}:${i}`];
    const exId = swap || chooseExercise(sl.p, s.equipment, i, phase, tw);
    let sets = sl.sets - (phase.deload ? 1 : 0);
    return { i, pattern: sl.p, exId, sets: Math.max(1, sets), reps: sl.reps, rest: sl.rest, note: sl.note, target: loadTarget(exId, sl.reps) };
  });
  if (tw < 4) slots = slots.filter((x) => x.pattern !== 'power' || EX[x.exId]?.id === 'pogo' || EX[x.exId]?.id === 'broad-jump');
  // adjustments from the planner (readiness, skiing, games)
  if (opts.noLowerPlyo) { const before = slots.length; slots = slots.filter((x) => x.pattern !== 'power'); if (slots.length < before) notes.push('Jump work removed (leg fatigue from skiing/game).'); }
  if (opts.upperOnly) { slots = slots.filter((x) => !EX[x.exId]?.lower); notes.push('Lower-body work removed today; upper body and core only.'); }
  if (opts.volumeCut) { slots.forEach((x) => (x.sets = Math.max(1, x.sets - 1))); notes.push(`Volume reduced: ${opts.volumeCut}`); }
  const est = Math.round(10 + slots.reduce((t, x) => t + x.sets * (0.75 + x.rest / 60), 0));
  return { name: tpl.name, phase, slots, estMin: Math.min(75, est), notes, tplIndex: done % tpls.length, tplCount: tpls.length };
}

export function recoverySession() {
  return { name: 'Recovery & Mobility', recovery: true, slots: ['ninety-ninety', 'thoracic-rot', 'couch-stretch', 'ankle-mob', 'dead-bug', 'chin-tuck'].map((exId, i) => ({ i, exId, sets: 2, reps: [8, 10], rest: 30, target: { text: 'Easy, controlled, breathe.' } })), estMin: 20, notes: ['Light movement, walking, or an easy bike ride helps you recover more than lying around all day.'] };
}

export const newExercisesThisBlock = () => [];

// Simple next-target suggestion for a tracked lift, from its last logged session.
export function liftSuggestion(exId) {
  const hist = exerciseHistory(exId); if (!hist.length) return null;
  const last = hist[hist.length - 1]; const sets = last.sets.filter((x) => +x.reps > 0);
  if (!sets.length) return null;
  const top = sets.reduce((a, b) => (M_e1rm(+b.load, +b.reps) > M_e1rm(+a.load, +a.reps) ? b : a));
  const inc = EX[exId]?.lower ? 10 : 5;
  if (!+top.load) return `Last: ${sets.map((x) => x.reps).join('/')} reps → beat it by 1 rep`;
  return `Last: ${top.load} × ${top.reps} → try ${top.load} × ${+top.reps + 1} or ${+top.load + inc} × ${top.reps}`;
}
const M_e1rm = (l, r) => (l > 0 && r > 0 ? l * (1 + Math.min(r, 12) / 30) : r);
export { round };
