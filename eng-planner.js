// Master Planning Coach + Recovery, Nutrition, Academic and Personal Care coaches.
// planDay(date) is deterministic for a given data state, so block keys stay stable for completion tracking.
import * as db from './db.js';
import * as st from './store.js';
import { addDays, dow, toMin, toTime, diffDays, fmtTime, fmtDate, clamp, today } from './util.js';
import { FINALS, HOLIDAYS } from './data-school.js';
import { MEALS, MEAL } from './data-meals.js';
import { PERIODIC, adapaleneSchedule, POSTURE_ROUTINE } from './data-care.js';
import { EX } from './data-exercises.js';
import { GLOW_AM, GLOW_PM, whitenActive, glowRoutine } from './data-glow.js';
import * as M from './eng-metrics.js';
import { buildSession, recoverySession, phaseFor, inSeason } from './eng-strength.js';
import { buildCourtSession, morningHandles, WEEK_TEMPLATE } from './eng-hoops.js';

export const COACHES = {
  master: { name: 'Master Planner', icon: '🧭', color: 'var(--c-master)' },
  strength: { name: 'Strength Coach', icon: '🏋️', color: 'var(--c-strength)' },
  hoops: { name: 'Basketball Coach', icon: '🏀', color: 'var(--c-hoops)' },
  care: { name: 'Personal Care Coach', icon: '🧴', color: 'var(--c-care)' },
  nutrition: { name: 'Nutrition Coach', icon: '🥗', color: 'var(--c-nutrition)' },
  academic: { name: 'Academic Coach', icon: '📘', color: 'var(--c-academic)' },
  recovery: { name: 'Recovery Coach', icon: '🌙', color: 'var(--c-recovery)' },
};
const PROTECTED = { school: 45, exam: 45, weekend: 180, break: 240, ski: 60, gameday: 90, recovery: 180, vacation: 300, holiday: 400 };

let version = 0; const cache = new Map();
db.onChange(() => { version++; cache.clear(); });

// ---------- Academic Coach ----------
export function studyFor(date, cap) {
  const items = db.all('assignment', (a) => !a.done && a.due > date);
  const tasks = [];
  for (const a of items) {
    const left = diffDays(date, a.due);
    const cls = a.classId ? db.get(a.classId) : null;
    const label = `${cls ? cls.name + ': ' : ''}${a.title}`;
    if (['test', 'exam', 'quiz'].includes(a.kind)) {
      const offs = { exam: [7, 5, 3, 2, 1], test: [5, 3, 1], quiz: [2, 1] }[a.kind];
      const mins = { exam: 45, test: 35, quiz: 25 }[a.kind];
      if (offs.includes(left)) tasks.push({ aid: a.id, title: `Study · ${label}`, minutes: mins + (a.priority === 'high' ? 10 : 0), kind: 'review', due: a.due, method: left <= 1 ? 'Practice test under timed conditions, then review only what you missed.' : 'Retrieval practice: close notes, write/say everything you remember, then check gaps. Mix problem types.' });
    } else {
      const logged = M.studyMinutes('0000', '9999') && db.all('study', (s) => s.aid === a.id).reduce((t, s) => t + (+s.minutes || 0), 0);
      const remaining = Math.max(0, (+a.estMin || 30) - (logged || 0));
      if (remaining > 0) {
        const per = clamp(Math.ceil(remaining / Math.max(1, left) / 5) * 5, Math.min(15, remaining), 90);
        tasks.push({ aid: a.id, title: `${a.kind === 'project' ? 'Project' : 'Homework'} · ${label}`, minutes: per, kind: 'work', due: a.due, method: 'Phone in another room; 25-min focus + 5-min break.' });
      }
    }
  }
  const due = db.all('card', (c) => (c.due || '0000') <= date).length;
  if (due) tasks.push({ aid: 'cards', title: `Flashcard review (${due} due)`, minutes: clamp(Math.ceil(due / 3), 10, 25), kind: 'cards', due: date, method: 'Spaced repetition: answer before flipping.' });
  tasks.sort((a, b) => a.due.localeCompare(b.due) || (b.kind === 'review') - (a.kind === 'review'));
  let used = 0; const keep = [], overflow = [];
  for (const t of tasks) { if (used + t.minutes <= cap || !keep.length) { keep.push(t); used += t.minutes; } else overflow.push(t); }
  return { tasks: keep, overflow, minutes: used };
}

// ---------- Nutrition Coach ----------
export function mealsFor(date, training) {
  const n = diffDays('2026-01-01', date);
  const swaps = db.kv('mealSwaps', {});
  const pickSlot = (slot, k) => { const list = MEALS.filter((m) => m.slot === slot); return MEAL[swaps[`${date}:${slot}`]] || list[(n * k + 3) % list.length]; };
  const out = { breakfast: pickSlot('breakfast', 5), lunch: pickSlot('lunch', 3), dinner: pickSlot('dinner', 4), snack: pickSlot('snack', 7) };
  if (training) { out.pre = pickSlot('pre', 1); out.post = pickSlot('post', 1); }
  return out;
}
export function nutritionTargets(date, training) {
  const s = st.settings();
  const kg = s.weightLb ? s.weightLb / 2.2046 : null;
  return {
    protein: kg ? `${Math.round(kg * 1.4)}–${Math.round(kg * 1.8)} g` : '~25–40 g per meal (add body weight in Settings for a daily range)',
    water: 8 + (training ? 3 : 0) + (st.hasCat(date, 'ski') ? 2 : 0),
    note: training ? 'Training day: eat a carb-rich snack 60–90 min before and carbs + protein within ~1 h after.' : 'Rest day: same balanced meals — growth and recovery still need fuel. Don\'t under-eat.',
  };
}

// ---------- Personal Care Coach ----------
export function periodicDue(date) {
  const last = db.kv('periodic', {});
  return PERIODIC.filter((p) => !last[p.id] || diffDays(last[p.id], date) >= p.everyDays).map((p) => ({ ...p, last: last[p.id] || null }));
}
export function careFor(date) {
  const s = st.settings();
  const days = s.adapaleneStart ? diffDays(s.adapaleneStart, date) : null;
  const irr = M.recentIrritation(date);
  const ad = adapaleneSchedule(days != null && days >= 0 ? days : null, irr);
  const useTonight = ad.every ? (days % ad.every === 0) : false;
  return { adapalene: ad, useTonight, irritation: irr };
}

// ---------- adjustments ----------
const adjState = (date, id) => db.kv('adjust', {})[`${date}:${id}`];
export async function setAdjust(date, id, state) { const a = { ...db.kv('adjust', {}) }; if (state) a[`${date}:${id}`] = state; else delete a[`${date}:${id}`]; await db.setKV('adjust', a); }

function autoMode(date, events) {
  if (events.some((e) => e.cat === 'vacation')) return ['vacation', 'Vacation event on your calendar'];
  if (events.some((e) => e.cat === 'ski')) return ['ski', 'Ski trip on your calendar'];
  if (events.some((e) => e.cat === 'game')) return ['gameday', 'Game on your calendar'];
  if (HOLIDAYS[date]) return ['holiday', `${HOLIDAYS[date]} — family day, no training planned`];
  if (st.isSchoolDay(date)) {
    if (FINALS.some((f) => f >= date && diffDays(date, f) <= 4)) return ['exam', 'Finals within 5 days (RVHS calendar)'];
    // heavy test weeks are handled as an approvable "exam-focus" adjustment in planDay
    return ['school', 'School day (Jeffco/RVHS calendar)'];
  }
  const ns = st.noSchoolEntry(date);
  if (ns && (ns.kind === 'break' || ns.kind === 'summer')) return ['break', ns.label];
  return ['weekend', ns ? ns.label : 'No school'];
}

// ---------- Master planner ----------
export function planDay(date, opts = {}) {
  const deep = opts.deep !== false;
  const ck = `${date}|${deep}`;
  if (cache.has(ck)) return cache.get(ck);
  const s = st.settings();
  const events = st.eventsOn(date);
  const [auto, autoWhy] = autoMode(date, events);
  const ov = st.modeOverride(date);
  let mode = ov || auto;
  const readiness = M.readiness(date);
  const ci = M.checkin(date);
  const bell = (mode === 'school' || mode === 'exam' || mode === 'gameday') ? st.bellFor(date) : null;
  const tomorrowSchool = st.isSchoolDay(addDays(date, 1));
  const phase = phaseFor(date, s);
  const season = inSeason(date, s);
  const adjustments = [];
  const notes = [];
  const add = (a) => { const state = adjState(date, a.id); a.state = state || 'pending'; a.applied = state === 'accepted' || (!state && s.autoApply); adjustments.push(a); return a.applied; };

  // --- Recovery Coach ---
  let volumeCut = null, noJumps = false, upperOnly = false, bedShift = 0;
  if (readiness != null && readiness < 45 && mode !== 'recovery') {
    if (add({ id: 'recovery-day', coach: 'recovery', title: 'Switch to a recovery day', detail: `Readiness ${readiness}/100 (sleep ${ci.sleepH} h, soreness ${ci.soreness}/5, energy ${ci.energy}/5). Hard training on a day like this adds fatigue without adding much fitness. Strength becomes 20-min mobility; hoops becomes optional light shooting.` })) mode = 'recovery';
  } else if (readiness != null && readiness < 62) {
    if (add({ id: 'reduce', coach: 'recovery', title: 'Lighter training today', detail: `Readiness ${readiness}/100. One set less per lift, cap effort at ~RPE 7, no max jumps, hoops session 15 min shorter.` })) { volumeCut = `readiness ${readiness}/100`; noJumps = true; }
  }
  if (ci?.soreAreas?.includes('legs') && (ci.soreness ?? 0) >= 4) { if (add({ id: 'upper-only', coach: 'strength', title: 'Upper-body only', detail: 'You reported very sore legs, so lower-body lifts are removed from today\'s session.' })) upperOnly = true; }
  const ratio = deep ? M.loadRatio(date) : null;
  if (ratio && ratio > 1.5) { if (add({ id: 'load-spike', coach: 'recovery', title: 'Training load spike', detail: `Your last 7 days were ${ratio}× your 4-week average. Sudden spikes are linked to higher injury risk, so volume is trimmed today.` })) volumeCut = volumeCut || `load ratio ${ratio}`; }
  const yEvents = st.eventsOn(addDays(date, -1)); const tEvents = st.eventsOn(addDays(date, 1));
  if (yEvents.some((e) => e.cat === 'ski' || e.cat === 'game')) { if (add({ id: 'post-ski', coach: 'recovery', title: 'Legs recovering from yesterday', detail: `Yesterday: ${yEvents.filter((e) => e.cat === 'ski' || e.cat === 'game').map((e) => e.title).join(', ')}. No jump training today.` })) noJumps = true; }
  const gameTomorrow = tEvents.some((e) => e.cat === 'game');
  if (gameTomorrow && mode !== 'gameday') { if (add({ id: 'pre-game', coach: 'hoops', title: 'Game tomorrow', detail: 'Keeping legs fresh: no heavy lower-body lifting or jumps today; short shooting session; in bed on time.' })) { upperOnly = true; noJumps = true; } }
  if (ci && ci.sleepH != null && ci.sleepH < 7) { if (add({ id: 'early-bed', coach: 'recovery', title: 'Earlier bedtime tonight', detail: `You slept ${ci.sleepH} h. Teens need 8–10 h; moving wind-down 30 min earlier.` })) bedShift = -30; }
  const streak = deep ? M.consecutiveTrainingDays(date) : 0;
  if (streak >= 7) add({ id: 'rest-soon', coach: 'recovery', title: `${streak} training days in a row`, detail: 'You skipped your rest day. Take today easy — basketball is optional and light.' });

  // --- Academic Coach pressure check ---
  const tests7 = M.upcomingTests(date, 7);
  if (mode === 'school' && tests7.filter((a) => a.kind !== 'quiz').length >= 2 && tests7.length >= 3) {
    if (add({ id: 'exam-focus', coach: 'academic', title: 'Heavy test week ahead', detail: `${tests7.length} tests/quizzes in 7 days: ${tests7.map((t) => t.title).join(', ')}. Study time gets priority; optional training is shortened (strength stays, but as a maintenance session).` })) mode = 'exam';
  }

  // --- time frame ---
  const off = !bell;
  let wake = toMin(off ? s.wakeOff : s.wakeSchool);
  let bed = toMin(tomorrowSchool ? s.bedSchool : s.bedOff) + bedShift;
  if (bed < 12 * 60) bed += 1440;
  const fixed = []; const flex = [];
  const B = (key, title, cat, start, end, coach, detail = '', extra = {}) => ({ key, title, cat, start, end, coach, detail, ...extra });

  // morning
  const ade = careFor(date);
  fixed.push(B('am-care', 'Morning routine', 'care', wake + 5, wake + 20, 'care', `Skincare: cleanse → ${s.usesBP ? 'benzoyl peroxide → ' : ''}moisturizer → SPF 30+. ${GLOW_AM}.${ci?.sleepH != null && ci.sleepH < 7 ? ' Puffy eyes? 2-min cool compress (optional).' : ''}`, { checklist: 'skin-am' }));
  fixed.push(B('breakfast', 'Breakfast', 'meal', wake + 20, wake + 40, 'nutrition'));
  if (bell) {
    const sStart = toMin(bell.start), sEnd = toMin(bell.end);
    fixed.push(B('commute-am', 'Commute', 'travel', sStart - s.commuteMin - 10, sStart, 'master', '', { passive: true }));
    fixed.push(B('school', `School · ${bell.name}`, 'school', sStart, sEnd, 'master', bell.confirmed === 'verified' ? 'Times from RVHS bell schedule.' : 'Bell times verified from RVHS; Silver/White/Blue rotation is the usual weekday pattern — set the exact day type in Calendar if it differs.', { passive: true, bell }));
    fixed.push(B('commute-pm', 'Commute home', 'travel', sEnd, sEnd + s.commuteMin, 'master', '', { passive: true }));
    fixed.push(B('snack', 'After-school snack', 'meal', sEnd + s.commuteMin, sEnd + s.commuteMin + 15, 'nutrition'));
  } else if (mode !== 'ski') {
    fixed.push(B('lunch', 'Lunch', 'meal', 12 * 60 + 30, 13 * 60, 'nutrition'));
  }
  fixed.push(B('dinner', 'Dinner', 'meal', 18 * 60 + 30, 19 * 60, 'nutrition'));
  fixed.push(B('pm-care', 'Evening care', 'care', bed - 35, bed - 20, 'care', `Cleanse → ${ade.useTonight ? 'adapalene (pea-size) → ' : ''}moisturizer. ${GLOW_PM}.${ade.adapalene.every ? ` Adapalene: ${ade.adapalene.freq}.` : ''}`, { checklist: 'skin-pm' }));
  if (whitenActive(date) && mode !== 'vacation') { const wc = whitenActive(date); fixed.push(B('whiten', 'Whitening strip 😁', 'care', bed - 65, bed - 35, 'care', `Night ${diffDays(wc[0], date) + 1} of 14. Strip on dry teeth for the time on the box (usually 30 min) — homework or chill meanwhile. Brush after. Teeth sensitive? Skip a night or stop; tell your dentist.`, { passive: false })); }
  fixed.push(B('wind-down', 'Wind down · screens off', 'recovery', bed - 20, bed, 'recovery', 'Dim lights, phone across the room. Consistent bedtime = better sleep, mood, and shooting.'));

  // user events & team practice
  events.forEach((e) => {
    if (!e.start) return;
    const a = toMin(e.start), b = e.end ? toMin(e.end) : a + 60;
    fixed.push(B(`ev:${e.id}`, e.title, e.cat || 'event', a, b, e.cat === 'practice' || e.cat === 'game' ? 'hoops' : 'master', e.notes || '', { event: e }));
  });
  const practice = season && bell && s.teamPractice.days.includes(dow(date)) && !events.some((e) => e.cat === 'practice' || e.cat === 'game');
  if (practice) fixed.push(B('practice', 'Team practice', 'hoops', toMin(s.teamPractice.start), toMin(s.teamPractice.end), 'hoops', 'Bring water + a post-practice snack.'));
  if (mode === 'ski' && !events.some((e) => e.cat === 'ski' && e.start)) fixed.push(B('ski', 'Ski day 🎿', 'ski', 8 * 60, 15 * 60 + 30, 'master', 'Sunscreen on face & ears (high-altitude UV), helmet, water + snacks in pocket.'));
  const game = events.find((e) => e.cat === 'game' && e.start);
  if (game) {
    const g = toMin(game.start);
    fixed.push(B('pre-game-meal', 'Pre-game meal', 'meal', g - 210, g - 180, 'nutrition', 'Carbs + lean protein, low fat/fiber: pasta with chicken, rice bowl, or a turkey sandwich + fruit.'));
  }
  const hasTeamHoops = practice || events.some((e) => e.cat === 'practice' || e.cat === 'game');

  // --- flexible tasks ---
  const isStrDay = s.strengthDays.includes(dow(date));
  const moved = db.all('status', (x) => x.state === 'moved' && x.to === date);
  const movedStrength = moved.some((m) => m.key === 'strength');
  let makeup = false;
  if (deep && date === today() && !isStrDay && !movedStrength && !['recovery', 'gameday', 'ski', 'vacation', 'exam'].includes(mode) && !gameTomorrow) {
    const y = addDays(date, -1); const yp = planDay(y, { deep: false });
    const yb = yp.blocks.find((b) => b.key === 'strength');
    if (yb && !st.status(y, 'strength') && !db.all('workout', (w) => w.date === y && w.kind === 'strength').length && (readiness == null || readiness >= 55)) {
      makeup = add({ id: 'makeup-strength', coach: 'strength', title: 'Make up yesterday\'s workout', detail: 'Yesterday\'s strength session wasn\'t logged. Since today is open, the coach slotted it in. (Your program rotates by completed sessions, so nothing is skipped either way.)' });
    }
  }
  const strengthWanted = (isStrDay || movedStrength || makeup) && !['gameday', 'ski', 'vacation', 'holiday'].includes(mode) && !(season && hasTeamHoops && s.strengthDays.indexOf(dow(date)) >= 2);
  // ---- Training day: court session + lift, ordered and timed as one plan ----
  // School days: one chain right after the snack (≈4:15pm). Off days: court in the morning, lift after lunch.
  const deload = buildSession(date, s).stageI === 3;
  const chainStart = bell ? toMin(bell.end) + s.commuteMin + 25 : null;
  let session = null; let liftFirst = false;
  if (mode === 'recovery') {
    session = recoverySession();
    flex.push({ key: 'recovery', title: 'Recovery & mobility', cat: 'recovery', dur: 20, coach: 'recovery', win: [wake + 60, bed - 60], prefer: 'early', prio: 2, session });
  } else if (strengthWanted) {
    session = buildSession(date, s, { volumeCut: volumeCut || (mode === 'exam' ? 'exam week (maintenance session)' : null), noLowerPlyo: noJumps, upperOnly });
    liftFirst = ['lower', 'legs'].includes(session.region) || session.plyo;
  }
  let hoops = null;
  const dw = dow(date);
  const courtDay = s.hoopsDays.includes(dw) || moved.some((m) => m.key === 'hoops');
  let ctype = WEEK_TEMPLATE[dw] || (moved.some((m) => m.key === 'hoops') ? 'shoot' : null);
  let cmin = null, optionalCourt = false;
  if (mode === 'gameday') { ctype = null; notes.push({ coach: 'hoops', text: 'Game day: light shootaround only if you want it, eat 3–4 h before tip-off, hydrate, and trust your preparation.' }); }
  else if (['ski', 'vacation', 'holiday'].includes(mode)) ctype = null;
  else if (season && hasTeamHoops) { ctype = 'touch'; optionalCourt = true; }
  else if (!courtDay) ctype = dw === 0 ? 'touch' : null, optionalCourt = true;
  else if (mode === 'recovery') { ctype = 'touch'; optionalCourt = true; }
  else if (mode === 'exam') { ctype = 'shoot'; cmin = 45; }
  else if (gameTomorrow) { ctype = 'touch'; }
  if (ctype) {
    const offDay = !bell;
    if (!cmin) cmin = ctype === 'touch' ? 20 : ctype === 'long' ? 120 : ctype === 'compete' ? (offDay ? 120 : 90) : (offDay ? 90 : 60);
    hoops = buildCourtSession(date, s, { type: ctype, minutes: cmin, deload, noJumps: noJumps || upperOnly, speed: ctype === 'handle', extra: offDay && ['handle', 'shoot', 'score'].includes(ctype) ? 20 : 0, order: session && liftFirst && !offDay ? 'after' : 'before' });
    const courtWin = offDay ? [Math.max(wake + 90, 9 * 60 + 30), Math.min(bed - 90, 20 * 60)] : [chainStart, bed - 120];
    if (ctype === 'touch' && offDay) courtWin[0] = 16 * 60;
    flex.push({ key: 'hoops', title: `${hoops.icon} Basketball · ${hoops.label}`, detail: hoops.notes.join(' '), cat: 'hoops', dur: hoops.minutes, coach: 'hoops', win: courtWin, prefer: 'early', prio: session && liftFirst && !offDay ? 3.1 : 3, session: hoops, optional: optionalCourt || mode === 'exam' });
  }
  if (session && mode !== 'recovery') {
    const offDay = !bell;
    const liftWin = offDay ? [hoops ? 13 * 60 + 30 : Math.max(wake + 90, 10 * 60), bed - 120] : [chainStart, bed - 90];
    flex.push({ key: 'strength', title: `${session.icon} ${session.name}`, detail: `${session.stage.icon} ${session.stage.label} · ${session.guide}${session.twist ? ` · ${session.twist}` : ''}`, cat: 'training', dur: mode === 'exam' ? Math.min(40, session.estMin) : session.estMin, coach: 'strength', win: liftWin, prefer: 'early', prio: liftFirst || offDay ? 3 : 3.1, session, optional: false });
  }
  // morning ball-handling at home before school (school days that are court days)
  if (bell && courtDay && hoops && !optionalCourt && ['school', 'exam'].includes(mode)) {
    const mh = morningHandles(date);
    fixed.push(B('handles', `🏀 ${mh.label} · ${mh.minutes} min`, 'hoops', wake + 40, wake + 40 + mh.minutes, 'hoops', mh.how));
  }
  if (mode !== 'ski' && mode !== 'vacation') flex.push({ key: 'posture', title: '✨ Glow-up routine', cat: 'care', dur: isStrDay && session ? 15 : 10, coach: 'care', win: [wake + 30, bed - 40], prefer: 'late', prio: 5.5, detail: glowRoutine(isStrDay && !!session, date).map((p) => `${p.t}: ${p.d}`).join(' · ') });

  // study
  const capKey = mode === 'exam' ? 'exam' : mode === 'break' || mode === 'vacation' || mode === 'ski' ? 'break' : bell ? 'school' : 'weekend';
  const study = studyFor(date, mode === 'recovery' ? s.studyCap.school : s.studyCap[capKey]);
  study.tasks.forEach((t, i) => {
    let left = t.minutes, part = 0;
    while (left > 0) {
      const d = Math.min(left, 50); left -= d; part++;
      flex.push({ key: `study:${t.aid}:${part}`, title: t.title + (t.minutes > 50 ? ` (${part})` : ''), cat: 'study', dur: d, coach: 'academic', win: [bell ? toMin(bell.end) + s.commuteMin + 15 : wake + 60, bed - 45], prefer: 'late-ish', prio: 1 + i * 0.01, detail: t.method + (d >= 25 ? ' Every 20 min: look 20 ft away for 20 s (eye strain).' : ''), aid: t.aid });
    }
  });
  if (study.overflow.length) notes.push({ coach: 'academic', text: `Study cap reached (${s.studyCap[capKey]} min). Pushed to later days: ${study.overflow.map((t) => t.title).join(', ')}.` });
  if (dow(date) === 0) flex.push({ key: 'review', title: 'Weekly review & plan', cat: 'review', dur: 15, coach: 'master', win: [17 * 60, bed - 45], prefer: 'early', prio: 5, detail: 'Check your week in Progress → Weekly review, then glance at next week.' });
  if (off) periodicDue(date).filter((p) => p.everyDays <= 60).slice(0, 2).forEach((p) => flex.push({ key: `periodic:${p.id}`, title: p.id === 'haircut' ? 'Book / get a haircut' : p.label, cat: 'care', dur: p.id === 'haircut' ? 15 : 10, coach: 'care', win: [wake + 60, bed - 60], prefer: 'early', prio: 7, detail: p.tip, periodic: p.id }));
  moved.filter((m) => !['strength', 'hoops'].includes(m.key)).forEach((m) => flex.push({ key: `moved:${m.date}:${m.key}`, title: `${m.snapshot?.title || m.key} (moved from ${fmtDate(m.date)})`, cat: m.snapshot?.cat || 'task', dur: m.snapshot?.dur || 30, coach: m.snapshot?.coach || 'master', win: [wake + 60, bed - 45], prefer: 'early', prio: 2.5, detail: m.snapshot?.detail || '' }));

  // --- placement ---
  const placed = [...fixed].sort((a, b) => a.start - b.start);
  const day0 = wake, day1 = bed;
  const gaps = () => {
    const occ = placed.filter((b) => b.end > day0 && b.start < day1).sort((a, b) => a.start - b.start);
    const g = []; let t = day0;
    for (const b of occ) { if (b.start > t) g.push([t, b.start]); t = Math.max(t, b.end); }
    if (t < day1) g.push([t, day1]); return g;
  };
  const dropped = [];
  const queue = flex.sort((a, b) => a.prio - b.prio);
  for (const f of queue) {
    const buf = f.cat === 'training' || f.cat === 'hoops' ? 10 : 5;
    let cands = gaps().map(([a, b]) => [Math.max(a, f.win[0]), Math.min(b, f.win[1])]).filter(([a, b]) => b - a >= f.dur + buf);
    if (!cands.length) cands = gaps().map(([a, b]) => [Math.max(a, wake + 30), Math.min(b, bed - 35)]).filter(([a, b]) => b - a >= f.dur);
    if (!cands.length) { dropped.push(f); continue; }
    let start;
    if (f.prefer === 'late') { const c = cands[cands.length - 1]; start = c[1] - f.dur - buf; }
    else if (f.prefer === 'late-ish') { const after = cands.filter(([a]) => a >= 19 * 60); const c = after[0] || cands[cands.length - 1]; start = after[0] ? c[0] + 5 : c[1] - f.dur - buf; }
    else { const c = cands[0]; start = c[0] + (c[0] === f.win[0] ? 0 : 5); }
    start = Math.round(start / 5) * 5;
    placed.push({ ...f, start, end: start + f.dur, flex: true });
  }
  dropped.forEach((f) => notes.push({ coach: 'master', text: `No room for "${f.title}" today without crowding your evening, so it was left off. ${f.cat === 'study' ? 'The Academic Coach will spread it over the next days.' : ''}` }));

  // --- life balance: protect free time ---
  const freeOf = () => gaps().filter(([a, b]) => b - a >= 20).reduce((t, [a, b]) => t + (b - a), 0);
  const protect = PROTECTED[mode] || 90;
  let free = freeOf();
  const removable = () => placed.filter((b) => b.flex && b.optional && !st.status(date, b.key)); // core basketball & lifting are never auto-deleted
  while (free < protect && removable().length) {
    const r = removable().sort((a, b) => b.prio - a.prio)[0];
    placed.splice(placed.indexOf(r), 1);
    notes.push({ coach: 'master', text: `Removed "${r.title}" to protect at least ${Math.round(protect / 60 * 10) / 10} h of free time today (friends, gaming, family, rest). Life balance is part of the plan.` });
    free = freeOf();
  }
  const FUN = mode === 'ski' ? ['Hot chocolate & rest', 'Hang out'] : ['Friends', 'Gaming', 'Family time', 'Pickup hoops for fun', 'Relax / unplanned', 'Music, shows, chill'];
  let fi = 0;
  gaps().filter(([a, b]) => b - a >= 20).forEach(([a, b]) => placed.push(B(`free:${a}`, 'Free time', 'free', a, b, 'master', `Protected: ${FUN[(fi++ + diffDays('2026-01-01', date)) % FUN.length]} — or anything you want.`, { passive: true, free: true })));
  placed.push(B('sleep', `Sleep · target ${s.bedSchool && tomorrowSchool ? '8–9' : '9'} h`, 'sleep', bed, bed + 30, 'recovery', `Lights out ${fmtTime(bed % 1440)}. Wake ${fmtTime(toMin(tomorrowSchool ? s.wakeSchool : s.wakeOff))}.`, { passive: true }));

  const blocks = placed.sort((a, b) => a.start - b.start).map((b) => {
    const stt = st.status(date, b.key);
    return { ...b, startT: toTime(b.start), endT: toTime(b.end), status: stt?.state || null, movedTo: stt?.to };
  });
  const training = blocks.some((b) => ['training', 'hoops'].includes(b.cat)) || hasTeamHoops || mode === 'ski';
  const plan = {
    date, mode, autoMode: auto, autoWhy, override: !!ov, bell, phase, season, readiness, checkin: ci, blocks, adjustments, notes,
    session, hoops, study, meals: mealsFor(date, training), nutrition: nutritionTargets(date, training), care: ade,
    freeMin: free, protectMin: protect, training,
  };
  cache.set(ck, plan);
  return plan;
}

// Coach messages for the dashboard (each explains its reasoning).
export function coachBriefing(date) {
  const p = planDay(date); const s = st.settings(); const out = [];
  out.push({ coach: 'master', text: `${st.MODES[p.mode].icon} ${st.MODES[p.mode].label}${p.override ? ' (your choice)' : ` — ${p.autoWhy}`}. ${Math.round(p.freeMin / 6) / 10} h of protected free time.` });
  if (p.readiness != null) out.push({ coach: 'recovery', text: `Readiness ${p.readiness}/100 — ${p.readiness >= 75 ? 'green light, push the main lifts.' : p.readiness >= 55 ? 'solid; train as planned but listen to your body.' : 'take it easy today; the plan was lightened.'}` });
  else out.push({ coach: 'recovery', text: 'Do your morning check-in (30 s) so I can adjust training to how you actually feel.' });
  if (p.session && !p.session.recovery) out.push({ coach: 'strength', text: `${p.phase.name} phase, week ${p.phase.week}${p.phase.deload ? ' (deload)' : ''}: ${p.session.name}. ${p.phase.focus}` });
  if (p.hoops) out.push({ coach: 'hoops', text: `Today's focus: ${p.hoops.label}. ${p.hoops.notes[0] || ''}` });
  const miss = M.missing();
  if (miss.length) out.push({ coach: 'academic', text: `${miss.length} assignment${miss.length > 1 ? 's' : ''} past due: ${miss.slice(0, 3).map((a) => a.title).join(', ')}. Mark done or reschedule.` });
  else if (p.study.tasks.length) out.push({ coach: 'academic', text: `${p.study.minutes} min of study planned, spaced by due date.` });
  if (p.care.adapalene.every) out.push({ coach: 'care', text: `Adapalene ${p.care.adapalene.freq}. ${p.care.adapalene.note}` });
  out.push({ coach: 'nutrition', text: p.nutrition.note + ` Water: ~${p.nutrition.water} cups.` });
  p.notes.forEach((n) => out.push(n));
  return out;
}

export function freeTime(plan) { return plan.blocks.filter((b) => b.free); }
export const TODAY = () => today();