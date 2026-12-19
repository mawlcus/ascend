// Strength training: today's session logger, 3D anatomy explorer, exercise library, history & PRs.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, uid, round } from './util.js';
import { card, seg, modal, toast, kpi, chip, field, confirmBox } from './ui.js';
import { planDay } from './eng-planner.js';
import { buildSession, phaseFor, PHASES, loadTarget } from './eng-strength.js';
import * as M from './eng-metrics.js';
import { EXERCISES, EX, MUSCLES, POOLS, demoLink } from './data-exercises.js';
import { lineChart, barChart } from './charts.js';
import { unlock } from './eng-goals.js';
import { go } from './app.js';

export async function render(root, [tab = 'session', date = today()]) {
  const s = st.settings();
  const ph = phaseFor(date, s);
  root.append(h('div.topbar', h('div.grow', h('h1', 'Strength'), h('div.sub', `${ph.name} · week ${ph.week}${ph.deload ? ' (deload)' : ''} — ${ph.focus}`))));
  root.append(h('div.tabs', [['session', 'Workout'], ['anatomy', '3D Anatomy'], ['library', 'Exercise library'], ['history', 'History & PRs'], ['plan', 'Program']].map(([k, l]) => h(`button${tab === k ? '.on' : ''}`, { onclick: () => go(`train/${k}${k === 'session' ? '/' + date : ''}`) }, l))));
  if (tab === 'anatomy') return anatomy(root);
  if (tab === 'library') return library(root);
  if (tab === 'history') return history(root);
  if (tab === 'plan') return program(root, s);
  return session(root, date, s);
}

// ---------- session logger ----------
function session(root, date, s) {
  const p = planDay(date);
  const existing = db.all('workout', (w) => w.date === date && (w.kind === 'strength' || w.kind === 'recovery'))[0];
  let sess = p.session;
  let freeform = false;
  if (!sess) { sess = buildSession(date, s); freeform = true; }
  const log = existing ? structuredClone(existing) : { type: 'workout', kind: sess.recovery ? 'recovery' : 'strength', date, name: sess.name, phase: sess.phase?.id, exercises: sess.slots.map((x) => ({ exId: x.exId, sets: Array.from({ length: x.sets }, () => ({ reps: '', load: x.target?.load ?? '' })) })), durationMin: sess.estMin, rpe: 7 };
  root.append(h('div.row', { style: { marginBottom: '12px' } }, h('input', { type: 'date', value: date, style: { width: 'auto' }, onchange: (e) => go(`train/session/${e.target.value}`) }),
    freeform ? chip('Not a scheduled strength day — this is your next session in the rotation') : chip(`${sess.name}${sess.tplCount ? ` · session ${sess.tplIndex + 1} of ${sess.tplCount}` : ''}`), existing ? chip('✓ logged', 'verified') : null));
  if (sess.notes?.length) root.append(h('div.card', { style: { marginBottom: '12px' } }, sess.notes.map((n) => h('p', '🧭 ', n))));
  const list = h('div.stack');
  const draw = () => list.replaceChildren(...log.exercises.map((ex, i) => exCard(ex, i)));
  const slotOf = (exId) => sess.slots.find((x) => x.exId === exId);
  const exCard = (ex, i) => {
    const e = EX[ex.exId] || { name: ex.exId, primary: [], cues: [], mistakes: [] };
    const sl = slotOf(ex.exId); const tgt = sl?.target || loadTarget(ex.exId, sl?.reps || [8, 12]);
    const rows = ex.sets.map((st_, j) => h('div.set-row', h('b.faint', `${j + 1}`),
      h('input', { type: 'number', inputmode: 'decimal', placeholder: 'lb', value: st_.load, 'aria-label': `Set ${j + 1} weight`, oninput: (x) => (st_.load = x.target.value) }),
      h('input', { type: 'number', inputmode: 'numeric', placeholder: sl ? `${sl.reps[0]}–${sl.reps[1]} reps` : 'reps', value: st_.reps, 'aria-label': `Set ${j + 1} reps`, oninput: (x) => (st_.reps = x.target.value) }),
      h('button.icon-btn.sm', { 'aria-label': 'Remove set', onclick: () => { ex.sets.splice(j, 1); draw(); } }, '✕')));
    return h('div.card', h('div.card-head', h('h3', h('span.chip-ico', i + 1), e.name), h('button.btn.xs', { onclick: () => swapEx(ex, sl, draw) }, '⇄ Swap'), h('button.btn.xs', { onclick: () => exInfo(e) }, 'ℹ︎ Form')),
      h('div.muted', { style: { fontSize: '13px', marginBottom: '8px' } }, `${sl ? `${sl.sets} × ${sl.reps[0]}–${sl.reps[1]} · rest ${sl.rest}s · ` : ''}${e.primary.map((m) => MUSCLES[m]).join(', ')}`),
      h('div.muted', { style: { fontSize: '13px', marginBottom: '8px', color: 'var(--text)' } }, '🎯 ', tgt.text),
      h('div.set-row.faint', { style: { fontSize: '12px' } }, h('span'), h('span', 'Weight (lb)'), h('span', 'Reps'), h('span')), ...rows,
      h('div.row', { style: { marginTop: '6px' } }, h('button.btn.xs', { onclick: () => { ex.sets.push({ ...ex.sets[ex.sets.length - 1] || { reps: '', load: '' } }); draw(); } }, '+ Set'), sl ? h('button.btn.xs', { onclick: () => restTimer(sl.rest) }, `⏱ Rest ${sl.rest}s`) : null, h('button.btn.xs.ghost', { onclick: () => { log.exercises.splice(i, 1); draw(); } }, 'Remove exercise')));
  };
  draw();
  root.append(list);
  root.append(h('div.card', { style: { marginTop: '12px' } }, h('div.form-grid',
    field('Duration (min)', h('input', { type: 'number', value: log.durationMin, oninput: (e) => (log.durationMin = +e.target.value) })),
    field('Session effort RPE (1–10)', h('input', { type: 'number', min: 1, max: 10, value: log.rpe, oninput: (e) => (log.rpe = +e.target.value) })),
    field('Add exercise', h('select', { onchange: (e) => { if (e.target.value) { log.exercises.push({ exId: e.target.value, sets: [{ reps: '', load: '' }] }); draw(); e.target.value = ''; } } }, h('option', { value: '' }, 'Choose…'), EXERCISES.map((x) => h('option', { value: x.id }, x.name))))),
  field('Notes', h('textarea', { value: log.notes || '', oninput: (e) => (log.notes = e.target.value) })),
  h('div.row', { style: { marginTop: '12px' } }, h('button.btn.primary', { onclick: save }, existing ? 'Update log' : '✓ Finish & log workout'), existing ? h('button.btn.danger', { onclick: async () => { if (await confirmBox('Delete this workout log?', 'This removes the logged sets for this day.', 'Delete', true)) { await db.del(existing.id); await st.setStatus(date, 'strength', null); } } }, 'Delete log') : null)));

  async function save() {
    const before = M.prs();
    log.exercises.forEach((x) => (x.sets = x.sets.filter((z) => z.reps !== '' && +z.reps > 0).map((z) => ({ reps: +z.reps, load: +z.load || 0 }))));
    log.exercises = log.exercises.filter((x) => x.sets.length);
    if (!log.exercises.length) return toast('Log at least one set.', { icon: '✏️' });
    await db.put(log);
    await st.setStatus(date, log.kind === 'recovery' ? 'recovery' : 'strength', 'done');
    const after = M.prs(); const newPR = Object.values(after).filter((x) => x.date === date && (!before[x.exId] || x.e1rm > before[x.exId].e1rm) && before[x.exId]);
    for (const pr of newPR) await unlock(`pr:${pr.exId}:${pr.e1rm}`, `PR: ${EX[pr.exId]?.name} ~${pr.e1rm} lb est. 1RM`, '🏆');
    toast(newPR.length ? `Logged with ${newPR.length} personal record${newPR.length > 1 ? 's' : ''}! 🔥` : 'Workout logged. The coach will set next targets from this.', { icon: '💪' });
  }
}

function swapEx(ex, sl, redraw) {
  const pattern = sl?.pattern || EX[ex.exId]?.pattern;
  const opts = EXERCISES.filter((e) => e.pattern === pattern || (POOLS[pattern] && Object.values(POOLS[pattern]).flat().includes(e.id)));
  const close = modal('Swap exercise', h('div.list', opts.map((e) => h('div.li', h('div.grow', h('b', e.name), h('div.faint', e.equip.join(' · '))), h('button.btn.sm', { onclick: () => { ex.exId = e.id; close(); redraw(); toast('Swapped for this workout.', { icon: '⇄' }); } }, 'Use')))));
}

let timerInt;
function restTimer(sec) {
  let left = sec; const t = h('div.timer', `${sec}`);
  clearInterval(timerInt);
  const close = modal('Rest', h('div.stack', t, h('p.muted', { style: { textAlign: 'center' } }, 'Breathe. Next set when the timer ends.')), { onClose: () => clearInterval(timerInt), foot: [h('button.btn', { onclick: () => (left += 30) }, '+30s'), h('button.btn.primary', { onclick: () => close() }, 'Skip')] });
  timerInt = setInterval(() => { left--; t.textContent = left; if (left <= 0) { clearInterval(timerInt); navigator.vibrate?.(300); t.textContent = 'Go!'; setTimeout(() => close(), 1200); } }, 1000);
}

export function exInfo(e) {
  const hist = M.exerciseHistory(e.id);
  modal(e.name, h('div.stack',
    h('div.chips', e.primary.map((m) => chip(MUSCLES[m], 'on')), e.secondary.map((m) => chip(MUSCLES[m]))),
    h('h3', 'Technique'), h('ol.steps', e.cues.map((c) => h('li', c))),
    h('h3', 'Common mistakes'), h('ul', e.mistakes.map((c) => h('li', c))),
    h('a.btn', { href: demoLink(e), target: '_blank', rel: 'noopener' }, '▶ Watch demonstrations (opens YouTube, needs internet)'),
    hist.length ? lineChart({ title: 'Best set — estimated 1RM (lb)', unit: ' lb', series: [{ name: e.name, points: hist.map((x) => ({ x: x.date, y: round(Math.max(...x.sets.map((s) => M.e1rm(+s.load, +s.reps))), 1) })).filter((p) => p.y > 0) }] }) : h('div.empty', 'No history yet for this exercise.')), { wide: true });
}

// ---------- 3D anatomy ----------
function anatomy(root) {
  const host = h('div.canvas-host', h('div.views', h('div.seg', ['front', 'back', 'left', 'right'].map((v) => h('button', { onclick: () => api?.view(v) }, v))), h('span.chip', 'drag · pinch · tap a muscle')));
  const side = h('div.card', h('div.empty', 'Tap a muscle group on the model (or pick one below) to see exercises and your training history.'));
  const vol = M.muscleVolume(addDays(today(), -6), today(), EX);
  const pickList = h('div.muscle-list', Object.entries(MUSCLES).map(([k, l]) => h('button.chip', { onclick: () => { api?.select(k); show(k); } }, `${l}${vol[k] ? ` · ${round(vol[k], 1)}` : ''}`)));
  root.append(h('div.anatomy-wrap', h('div', host, pickList, h('p.faint', { style: { fontSize: '12.5px' } }, 'Color intensity = working sets in the last 7 days (brighter = more trained).')), side));
  let api;
  const show = (g) => {
    if (!g) return;
    const exs = EXERCISES.filter((e) => e.primary.includes(g));
    const sec = EXERCISES.filter((e) => e.secondary.includes(g));
    const v30 = M.muscleVolume(addDays(today(), -29), today(), EX)[g] || 0;
    const weekly = Array.from({ length: 8 }, (_, i) => { const ws = addDays(today(), -7 * (7 - i) - 6); return { label: fmtDate(ws, { month: 'numeric', day: 'numeric' }), value: round(M.muscleVolume(ws, addDays(ws, 6), EX)[g] || 0, 1) }; });
    side.replaceChildren(h('div.card-head', h('h3', MUSCLES[g])), h('div.kpis', kpi('Sets (7 days)', round(vol[g] || 0, 1)), kpi('Sets (30 days)', round(v30, 1))),
      h('p.faint', { style: { fontSize: '12.5px' } }, 'Rough target for growth: ~10–20 hard sets per muscle per week, built up gradually.'),
      barChart({ title: 'Weekly sets (last 8 weeks)', bars: weekly, empty: 'No sets logged for this muscle yet.' }),
      h('h3', { style: { margin: '12px 0 6px' } }, 'Primary exercises'), h('div.list', exs.map((e) => exLine(e))),
      sec.length ? h('details.acc', { style: { marginTop: '8px' } }, h('summary', `Also trained by (${sec.length})`), h('div.list', sec.map((e) => exLine(e)))) : null);
  };
  import('./three-scenes.js').then(({ mountAnatomy, webglOK }) => {
    if (!webglOK()) { host.append(h('div.empty', 'WebGL is not available on this device — use the muscle list below.')); return; }
    api = mountAnatomy(host, { onSelect: show, heat: vol });
  }).catch((e) => host.append(h('div.empty', `3D failed to load: ${e.message}`)));
  return () => api?.dispose();
}
const exLine = (e) => { const b = M.bestE1RM(e.id); return h('div.li', { style: { cursor: 'pointer' }, onclick: () => exInfo(e) }, h('div.grow', h('b', e.name), h('div.faint', { style: { fontSize: '12px' } }, `${e.equip.join(' · ')}${b ? ` · best est. 1RM ${b} lb` : ''}`)), h('span.faint', '›')); };

// ---------- library ----------
function library(root) {
  let q = '', m = '';
  const list = h('div.grid');
  const draw = () => list.replaceChildren(...EXERCISES.filter((e) => (!q || e.name.toLowerCase().includes(q)) && (!m || e.primary.includes(m) || e.secondary.includes(m))).map((e) => h('div.card.span-4', { style: { cursor: 'pointer' }, onclick: () => exInfo(e) },
    h('div.row.between', h('h3', e.name), e.injuryPrevention ? chip('injury prevention', 'verified') : e.plyo ? chip('power') : e.posture ? chip('posture') : null),
    h('div.chips', { style: { margin: '6px 0' } }, e.primary.map((x) => chip(MUSCLES[x], 'on'))), h('p.muted', { style: { fontSize: '13px' } }, e.cues[0]))));
  root.append(h('div.row', { style: { marginBottom: '12px' } }, h('input', { placeholder: 'Search exercises…', style: { maxWidth: '280px' }, oninput: (e) => { q = e.target.value.toLowerCase(); draw(); } }),
    h('select', { style: { maxWidth: '220px' }, onchange: (e) => { m = e.target.value; draw(); } }, h('option', { value: '' }, 'All muscles'), Object.entries(MUSCLES).map(([k, l]) => h('option', { value: k }, l)))), list);
  draw();
}

// ---------- history ----------
function history(root) {
  const ws = db.byDate('workout', true);
  const prs = Object.values(M.prs()).sort((a, b) => b.e1rm - a.e1rm);
  const mainLifts = Object.keys(M.prs()).filter((k) => EX[k]?.big || ['db-bench', 'goblet-squat', 'rdl', 'pullup'].includes(k)).slice(0, 3);
  const freq = Array.from({ length: 12 }, (_, i) => { const s = addDays(today(), -7 * (11 - i) - 6); return { label: fmtDate(s, { month: 'numeric', day: 'numeric' }), value: M.workoutsBetween(s, addDays(s, 6)).length }; });
  root.append(h('div.grid',
    h('div.card.span-8', lineChart({ title: 'Strength progression — estimated 1RM (lb)', unit: ' lb', series: mainLifts.map((k, i) => ({ name: EX[k].name, slot: i, points: M.exerciseHistory(k).map((x) => ({ x: x.date, y: round(Math.max(...x.sets.map((s) => M.e1rm(+s.load, +s.reps))), 1) })).filter((p) => p.y > 0) })), empty: 'Log a few weighted workouts to see strength curves.' })),
    h('div.card.span-4', barChart({ title: 'Training frequency (sessions/week)', bars: freq })),
    card('Personal records', '🏆', prs.length ? h('table.data-table', h('thead', h('tr', h('th', 'Exercise'), h('th.num', 'Best set'), h('th.num', 'Est. 1RM'), h('th', 'Date'))), h('tbody', prs.map((p) => h('tr', h('td', EX[p.exId]?.name), h('td.num', `${p.load}×${p.reps}`), h('td.num', `${p.e1rm}`), h('td', fmtDate(p.date)))))) : h('div.empty', 'PRs appear automatically when you log sets.'), { span: 'span-6', collapsible: false }),
    card('Workout log', '📒', ws.length ? h('div.list', ws.slice(0, 30).map((w) => h('div.li', { style: { cursor: 'pointer' }, onclick: () => go(`train/session/${w.date}`) }, h('div.grow', h('b', w.name), h('div.faint', { style: { fontSize: '12px' } }, `${fmtDate(w.date)} · ${w.exercises.length} exercises · ${w.durationMin || '?'} min · RPE ${w.rpe || '?'}`)), h('span.faint', '›')))) : h('div.empty', 'No workouts yet.'), { span: 'span-6', collapsible: false })));
}

// ---------- program overview ----------
function program(root, s) {
  const now = today();
  root.append(h('div.card', h('h3', 'Training phases to Oct 31, 2027'), h('p.muted', 'Phases change rep ranges, volume and exercise selection. Every 4th week is a deload. Exercises rotate each 4-week block so training stays fresh. If you join the school team, in-season weeks switch to 2 short maintenance sessions automatically.'),
    h('div.list', PHASES.map((p) => h('div.li', { style: now >= p.from && now <= p.to ? { background: 'var(--raise)', borderRadius: '10px', padding: '10px' } : {} }, h('div.grow', h('b', p.name), h('div.faint', `${fmtDate(p.from)} – ${fmtDate(p.to)} · ${p.reps[0]}–${p.reps[1]} reps`), h('div.muted', { style: { fontSize: '13px' } }, p.focus)), now >= p.from && now <= p.to ? chip('now', 'on') : now > p.to ? chip('done') : null)))),
  h('div.card', { style: { marginTop: '12px' } }, h('h3', 'Your weekly setup'), h('p.muted', `Strength days: ${s.strengthDays.map((d) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d]).join(', ')} · equipment: ${{ gym: 'full gym', db: 'dumbbells', bw: 'bodyweight' }[s.equipment]}. Change in Settings.`),
    h('p.muted', 'Neck isometrics (2×10 s each direction, ~50% effort) are recommended at the end of 2 sessions per week for contact resilience.')));
}
