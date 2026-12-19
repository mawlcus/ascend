// Automatic pop-ups: the app asks for what it needs, when it needs it. One at a time, never twice.
// Week goals (Monday) · weigh-in (Sunday) · lift numbers (after a lift) · vertical (test weeks) ·
// "did you do these?" (missed items) · "time for X" (when a block starts).
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, weekStart, nowMin, fmtTime, round } from './util.js';
import { modal, toast } from './ui.js';
import * as M from './eng-metrics.js';
import { planDay } from './eng-planner.js';
import { liveDay, complete, actionable } from './eng-live.js';
import { ensureWeekPlan, currentPlan, pastPlans, goalState, WEEK_METRICS, MAJOR, liftName, weekLabel, STAGE_NAMES } from './eng-weekplan.js';
import { go } from './app.js';

const pops = () => db.kv('pops', {});
const mark = (k, v = 'done') => db.setKV('pops', { ...pops(), [k]: v });
const open = (k) => { const v = pops()[k]; return !v || (typeof v === 'number' && Date.now() > v); };
const snooze = (k, min) => mark(k, Date.now() + min * 60000);
let busy = false;

export async function runPopups() {
  if (busy || document.querySelector('.scrim') || !st.settings().onboarded) return;
  if (!(location.hash || '#/today').startsWith('#/today')) return;
  busy = true;
  try { await ensureWeekPlan(); const next = pick(); if (next) next(); else busy = false; } catch (e) { console.warn(e); busy = false; }
}
const after = () => { busy = false; setTimeout(runPopups, 450); };

function pick() {
  const d = today(); const ws = weekStart(d); const dw = new Date(d + 'T12:00').getDay(); const now = nowMin();
  const plan = currentPlan(); const ld = liveDay(d); const p = ld.plan;
  // 1. Monday (or first open of the week): last week's results + this week's goals
  if (plan && open(`brief:${ws}`)) return () => weekBrief(plan);
  // 2. lift numbers: today's lift finished (or yesterday's never logged)
  const liftAsk = (date) => {
    const pl = date === d ? p : planDay(date, { deep: false }); const b = pl.blocks.find((x) => x.key === 'strength');
    if (!b || !pl.session || pl.session.recovery) return null;
    const stt = st.status(date, 'strength')?.state;
    if (['skipped', 'moved'].includes(stt) || db.all('workout', (w) => w.date === date && w.kind === 'strength').length || !open(`lift:${date}`)) return null;
    const blk = date === d ? (ld.timeline.find((x) => x.key === 'strength') || b) : b;
    if (date === d && stt !== 'done' && now < blk.end) return null;
    return () => liftLog(date, pl.session);
  };
  const la = liftAsk(d) || liftAsk(addDays(d, -1)); if (la) return la;
  // 3. weigh-in: Sunday, Monday if missed, or right away if you've never weighed in
  const weighs = db.byDate('weigh'); const lastW = weighs[weighs.length - 1];
  const weighDue = !weighs.length || ((dw === 0 || dw === 1) && (!lastW || lastW.date < addDays(d, -5)));
  if (weighDue && open(`weigh:${d}`) && now >= 7 * 60) return () => weighIn();
  // 4. vertical: after today's court session in a test week (or first test ever)
  const court = ld.timeline.find((x) => x.key === 'hoops' && !x.optional);
  const vgoal = plan?.goals.find((g) => g.key === 'vertical');
  if (vgoal && court && (now >= court.end || st.status(d, 'hoops')?.state === 'done') && WEEK_METRICS.vertical(ws) == null && open(`vert:${ws}`) && open(`vertday:${d}`) && (dw === 6 || !p.bell || !M.bestTest('vertical'))) return () => vertical();
  // 5. missed items earlier today
  const miss = ld.catchUp.filter((b) => b.key !== 'strength' && open(`catch:${d}:${b.key}`));
  if (miss.length) return () => catchUp(d, miss);
  // 6. something starts now
  const cur = ld.current;
  if (cur && !cur.free && actionable(cur) && open(`now:${d}:${cur.key}`) && now - cur.start <= Math.max(20, (cur.end - cur.start) / 2)) return () => nowStarting(d, cur, p);
  return null;
}

// ---------- the pop-ups ----------
function weekBrief(plan) {
  const prev = pastPlans()[0];
  const res = prev?.results || [];
  const doneN = res.filter((r) => r.done).length; const tot = res.filter((r) => !r.info).length;
  const body = h('div.stack.pop',
    prev ? h('div.pop-sec', h('div.pop-h', `Last week (Week ${prev.N}) · ${doneN}/${tot} goals`),
      ...res.filter((r) => !r.info).map((r) => h('div.pop-line', h('span', r.done ? '✅' : '▫️'), h('span.grow', r.title), r.value != null ? h('b', `${r.value}`) : h('span.faint', '–'))),
      tot && doneN === tot ? h('div.pop-win', '🔥 Perfect week — +300 XP') : tot ? h('div.faint', 'Missed ones roll into this week, adjusted to where you are. No penalty.') : null) : null,
    h('div.pop-sec', h('div.pop-h', `This week's goals · ${STAGE_NAMES[plan.stage]}`), ...plan.goals.map((g) => h('div.pop-line', h('span', g.icon), h('span.grow', g.title)))),
    h('div.pop-sec', h('div.pop-h', 'What should be happening by now'), ...plan.expect.map((e) => h('div.pop-exp', h('span', e.icon), h('div', h('b', e.area), h('div.faint', e.text))))),
    h('p.faint', 'Lifts, weight and vertical get asked for automatically — just answer the pop-ups.'));
  const close = modal(`Week ${plan.N} · ${weekLabel(plan.ws)}`, body, { onClose: () => { mark(`brief:${plan.ws}`); after(); }, foot: [h('button.btn.primary.big', { onclick: () => close() }, 'Let\'s go 💪')] });
}

function liftLog(date, sess) {
  const prs = M.prs();
  const lifts = [...new Set((sess.lifts || []).filter((id) => MAJOR.includes(id)))].slice(0, 4);
  if (!lifts.length) lifts.push(...(sess.region === 'lower' ? ['back-squat', 'deadlift'] : ['bench', 'ohp']));
  const rows = lifts.map((id) => {
    const hist = M.exerciseHistory(id); const last = hist[hist.length - 1];
    const top = last ? last.sets.reduce((a, b) => (M.e1rm(+b.load, +b.reps) > M.e1rm(+a.load, +a.reps) ? b : a)) : null;
    return { id, load: top ? +top.load : '', reps: top ? +top.reps : 5, had: !!top, pr: prs[id] };
  });
  const stepper = (r, key, step) => {
    const inp = h('input.pop-num', { type: 'number', inputmode: 'decimal', value: r[key], placeholder: key === 'load' ? 'lb' : 'reps', oninput: (e) => (r[key] = e.target.value) });
    return h('div.stepper', h('button.btn.sm', { onclick: () => { r[key] = Math.max(0, (+r[key] || 0) - step); inp.value = r[key]; } }, '−'), inp, h('button.btn.sm', { onclick: () => { r[key] = (+r[key] || 0) + step; inp.value = r[key]; } }, '+'));
  };
  const body = h('div.stack.pop',
    h('p.faint', `${sess.icon || '🏋️'} ${sess.name}${date === addDays(today(), -1) ? ' (yesterday)' : ''}. Enter your heaviest set for each lift — skip any you didn't do. Numbers start at your last best.`),
    ...rows.map((r) => h('div.lift-pop', h('div.row', h('b.grow', liftName(r.id)), r.pr ? h('span.faint', `max ~${Math.round(r.pr.e1rm)}`) : h('span.chip', 'first time')),
      h('div.row.nowrap', stepper(r, 'load', 5), h('span.faint', '×'), stepper(r, 'reps', 1)),
      h('label.row.faint', { style: { fontSize: '12.5px' } }, h('input', { type: 'checkbox', checked: true, onchange: (e) => (r.skip = !e.target.checked) }), ' did this lift'))));
  const save = async () => {
    const ex = rows.filter((r) => !r.skip && +r.reps > 0).map((r) => ({ exId: r.id, sets: [{ load: +r.load || 0, reps: +r.reps }] }));
    if (!ex.length) return toast('Enter at least one lift (or tap "Didn\'t lift").', { icon: '✏️' });
    const before = M.prs();
    await db.put({ type: 'workout', kind: 'strength', date, name: sess.name, exercises: ex, durationMin: sess.estMin, rpe: 7, quick: true });
    await st.setStatus(date, 'strength', 'done');
    const after2 = M.prs(); const newPR = ex.filter((x) => before[x.exId] && after2[x.exId].e1rm > before[x.exId].e1rm);
    toast(newPR.length ? `New PR: ${newPR.map((x) => liftName(x.exId)).join(', ')} 🔥 +75 XP` : 'Lifts saved 💪 +100 XP', { icon: '🏆' });
    close();
  };
  const close = modal('How did lifting go?', body, { onClose: () => { mark(`lift:${date}`, Date.now() + 90 * 60000); after(); }, foot: [
    h('button.btn.primary.big', { onclick: save }, 'Save'),
    h('button.btn.ghost', { onclick: async () => { await st.setStatus(date, 'strength', 'skipped'); mark(`lift:${date}`); close(); } }, 'Didn\'t lift')] });
}

function weighIn() {
  const last = db.byDate('weigh').pop(); let v = last ? +last.lb : (st.settings().weightLb || '');
  const inp = h('input.pop-num.big', { type: 'number', inputmode: 'decimal', step: '0.1', value: v, oninput: (e) => (v = e.target.value) });
  const bump = (n) => { v = round((+v || 0) + n, 1); inp.value = v; };
  const body = h('div.stack.pop', h('p.faint', 'Morning, after the bathroom, before eating — same time each week so the numbers are fair.'),
    h('div.stepper.big', h('button.btn', { onclick: () => bump(-0.2) }, '−'), inp, h('span', 'lb'), h('button.btn', { onclick: () => bump(0.2) }, '+')),
    last ? h('div.faint', `Last: ${last.lb} lb on ${last.date}`) : null);
  const close = modal('⚖️ Weekly weigh-in', body, { onClose: () => after(), foot: [
    h('button.btn.primary.big', { onclick: async () => { if (!(+v > 50)) return toast('Enter your weight in lb', { icon: '✏️' }); const d = today(); await db.put({ id: `weigh:${d}`, type: 'weigh', date: d, lb: +v }); await st.saveSettings({ weightLb: +v }); mark(`weigh:${d}`); toast(last ? `${round(+v - +last.lb, 1) >= 0 ? '+' : ''}${round(+v - +last.lb, 1)} lb since last time` : 'Starting weight saved', { icon: '⚖️' }); close(); } }, 'Save'),
    h('button.btn.ghost', { onclick: () => { snooze(`weigh:${today()}`, 180); close(); } }, 'Later')] });
}

function vertical() {
  const best = M.bestTest('vertical'); let v = best ? +best.value : '';
  const inp = h('input.pop-num.big', { type: 'number', inputmode: 'decimal', step: '0.5', value: v, oninput: (e) => (v = e.target.value) });
  const body = h('div.stack.pop', h('p.faint', 'Stand next to a wall, reach up and mark your reach. Jump 3 times from both feet (arm swing allowed) and mark the highest touch. Vertical = jump touch − reach.'),
    h('div.stepper.big', h('button.btn', { onclick: () => { v = Math.max(0, (+v || 0) - 0.5); inp.value = v; } }, '−'), inp, h('span', 'in'), h('button.btn', { onclick: () => { v = (+v || 0) + 0.5; inp.value = v; } }, '+')),
    best ? h('div.faint', `Best so far: ${best.value}" (${best.date})`) : h('div.faint', 'First test — this sets your starting number.'));
  const close = modal('📏 Vertical test', body, { onClose: () => after(), foot: [
    h('button.btn.primary.big', { onclick: async () => { if (!(+v > 0)) return; await db.put({ type: 'test', metric: 'vertical', value: +v, date: today() }); mark(`vert:${weekStart(today())}`); toast(best && +v > +best.value ? `New best vertical: ${v}" 🚀` : 'Vertical saved', { icon: '📏' }); close(); } }, 'Save'),
    h('button.btn.ghost', { onclick: () => { mark(`vertday:${today()}`); close(); } }, 'Not today')] });
}

function catchUp(d, items) {
  const pickd = new Set(items.map((b) => b.key));
  const body = h('div.stack.pop', h('p.faint', 'These were earlier today. Uncheck anything you didn\'t do — no penalty either way.'),
    ...items.map((b) => h('label.pop-line', h('input', { type: 'checkbox', checked: true, onchange: (e) => (e.target.checked ? pickd.add(b.key) : pickd.delete(b.key)) }), h('span.grow', b.title), h('span.faint', fmtTime(b.start)))));
  const finish = async () => { for (const b of items) { await complete(d, b, pickd.has(b.key) ? 'done' : 'skipped'); mark(`catch:${d}:${b.key}`); } close(); };
  const close = modal('Did you do these?', body, { onClose: () => { for (const b of items) if (open(`catch:${d}:${b.key}`)) snooze(`catch:${d}:${b.key}`, 120); after(); }, foot: [h('button.btn.primary.big', { onclick: finish }, 'Save')] });
}

function nowStarting(d, b, p) {
  const min = b.end - b.start; const left = b.end - nowMin();
  const target = b.key === 'strength' ? `train/session/${d}` : b.key === 'hoops' ? `hoops/session/${d}` : b.key === 'posture' ? 'glow' : b.key?.startsWith('study') ? 'study/timer' : null;
  const detail = b.session?.blocks ? b.session.blocks.map((x) => `${x.name} (${x.mins})`).join(' → ') : b.session?.guide || b.detail || '';
  const body = h('div.stack.pop', h('div.pop-now', h('b', b.title), h('div.faint', `${fmtTime(b.start)}–${fmtTime(b.end)} · ${min} min${left < min ? ` · ${left} min left` : ''}`)), detail ? h('p.faint', detail) : null);
  const close = modal('⏰ Time for this', body, { onClose: () => { mark(`now:${d}:${b.key}`); after(); }, foot: [
    target ? h('button.btn.primary.big', { onclick: () => { close(); go(target); } }, b.key === 'hoops' ? 'Open drills' : b.key === 'strength' ? 'See workout' : 'Open') : null,
    h('button.btn', { onclick: async () => { await complete(d, b); close(); } }, '✓ Already done'),
    h('button.btn.ghost', { onclick: () => close() }, 'OK')].filter(Boolean) });
}
export { weekBrief, liftLog, nowStarting };
export function manual(kind) { busy = true; if (kind === 'weigh') weighIn(); else vertical(); }
