// Workouts: today's workout TYPE, a simple main-lift tracker (PRs + charts), and the logger.
// Advanced tools (3D muscle map, exercise library, full history) stay one tap away under "More".
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, uid, round, diffDays } from './util.js';
import { card, seg, modal, toast, kpi, chip, field, confirmBox } from './ui.js';
import { planDay } from './eng-planner.js';
import { buildSession, phaseFor, PHASES, loadTarget, liftSuggestion, STYLES } from './eng-strength.js';
import * as M from './eng-metrics.js';
import { EXERCISES, EX, MUSCLES, POOLS, demoLink } from './data-exercises.js';
import { lineChart, barChart } from './charts.js';
import { unlock } from './eng-goals.js';
import { go } from './app.js';

export const DEFAULT_LIFTS = ['bench', 'back-squat', 'deadlift', 'ohp', 'bb-row', 'pullup', 'db-curl', 'incline-db', 'rdl', 'dips'];
export const tracked = () => db.kv('trackedLifts', DEFAULT_LIFTS).filter((id) => EX[id]);
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export async function render(root, [tab = 'lifts', date = today()]) {
  const s = st.settings();
  const ph = phaseFor(date, s);
  root.append(h('div.topbar', h('div.grow', h('h1', 'Workouts'), h('div.sub', `${ph.name} phase · week ${ph.week}${ph.deload ? ' · light week' : ''}`))));
  if (tab === 'session') return session(root, date, s);
  if (tab === 'anatomy' || tab === 'library' || tab === 'history') {
    root.append(h('div.tabs', [['anatomy', 'Muscle map'], ['library', 'Exercise library'], ['history', 'Full history']].map(([k, l]) => h(`button${tab === k ? '.on' : ''}`, { onclick: () => go(`train/${k}`) }, l))));
    if (tab === 'anatomy') return anatomy(root);
    if (tab === 'library') return library(root);
    return history(root);
  }
  if (tab === 'plan') return program(root, s);
  return lifts(root, s);
}

// ---------- home: today + lifts ----------
function lifts(root, s) {
  const d = today(); const p = planDay(d);
  const sess = p.session;
  const blk = p.blocks.find((b) => b.key === 'strength' || b.key === 'recovery');
  // today
  if (sess && !sess.recovery) {
    root.append(h('div.now-card.cat-training',
      h('div.now-label', h('span.dot'), blk?.status === 'done' ? 'DONE TODAY ✓' : 'TODAY\'S WORKOUT'),
      h('div.now-title', h('span.now-ico', sess.icon), sess.name),
      h('div.chips', { style: { marginBottom: '8px' } }, chip(`${sess.stage.icon} ${sess.stage.label}`, 'on'), chip(`Block ${sess.block} · week ${sess.stageI + 1}/4`)),
      h('div.now-sub', h('b', sess.guide)),
      h('div.now-sub', sess.stage.note),
      sess.twist ? h('div.now-sub', '🔀 ', sess.twist) : null,
      sess.notes.length ? h('div.now-sub', '🧭 ', sess.notes.join(' ')) : null,
      h('div.now-sub', h('b', 'Good lifts for today: '), sess.lifts.map((id) => EX[id]?.name.replace(/ \(.*\)/, '')).join(', '), h('span.faint', ' — or anything similar you like.')),
      h('div.now-actions', h('button.btn.primary.big', { onclick: () => go(`train/session/${d}`) }, blk?.status === 'done' ? 'View / edit log' : 'Log workout'))));
  } else {
    let next = null;
    for (let i = 1; i <= 7 && !next; i++) { const nd = addDays(d, i); const np = planDay(nd); if (np.session && !np.session.recovery) next = [nd, np.session]; }
    root.append(h('div.now-card.cat-recovery', h('div.now-label', h('span.dot'), sess?.recovery ? 'RECOVERY DAY' : 'NO LIFTING TODAY'),
      h('div.now-title', h('span.now-ico', sess?.recovery ? '🧘' : '😌'), sess?.recovery ? 'Recovery & mobility' : 'Rest from the weights'),
      h('div.now-sub', sess?.recovery ? '15–20 min easy mobility and a walk or easy bike. No lifting.' : 'Play, shoot, ski, hang out. Muscles grow while you rest.'),
      next ? h('div.now-next', h('span.faint', 'Next workout'), h('b', ` ${DOW[new Date(next[0] + 'T12:00').getDay()]} · ${next[1].icon} ${next[1].name}`)) : null,
      h('div.now-actions', { style: { marginTop: '12px' } }, h('button.btn.big', { onclick: () => go(`train/session/${d}`) }, '+ Log an extra workout'))));
  }
  // week
  const ws = addDays(d, -((new Date(d + 'T12:00').getDay() + 6) % 7));
  const doneWk = M.workoutsBetween(ws, addDays(ws, 6)).filter((w) => w.kind === 'strength').length;
  root.append(h('div.row', { style: { margin: '0 0 14px', fontSize: '14px' } }, h('b', `${doneWk} of ${s.strengthDays.length} workouts this week`), h('div.grow'), h('a', { href: '#/train/plan', style: { fontSize: '13px' } }, `Lifting ${s.strengthDays.length}×/week · change ›`)));

  // lifts
  const prs = M.prs();
  root.append(h('div.sec-title', 'Your lifts'));
  root.append(h('div.lift-grid', tracked().map((id) => liftCard(id, prs[id])), h('button.lift-card.add', { onclick: () => pickLift((id) => { db.setKV('trackedLifts', [...tracked(), id]); }, tracked()) }, h('span', '＋'), 'Track another lift')));
  root.append(h('div.more-row', h('span.faint', 'More: '), h('a', { href: '#/train/anatomy' }, 'Muscle map'), ' · ', h('a', { href: '#/train/library' }, 'Exercise library'), ' · ', h('a', { href: '#/train/history' }, 'Full history')));
}

function series(id) { return M.exerciseHistory(id).map((x) => ({ x: x.date, y: round(Math.max(...x.sets.map((z) => M.e1rm(+z.load, +z.reps))), 1) })).filter((p) => p.y > 0); }
function spark(pts) {
  if (pts.length < 2) return h('div.spark-empty');
  const ys = pts.map((p) => p.y); const lo = Math.min(...ys), hi = Math.max(...ys), rng = hi - lo || 1;
  const d = pts.map((p, i) => `${(i / (pts.length - 1)) * 100},${28 - ((p.y - lo) / rng) * 24}`).join(' ');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 100 30'); svg.setAttribute('preserveAspectRatio', 'none'); svg.classList.add('spark');
  svg.innerHTML = `<polyline points="${d}" fill="none" stroke="currentColor" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>`;
  return svg;
}
function liftCard(id, pr) {
  const e = EX[id]; const pts = series(id); const hist = M.exerciseHistory(id); const last = hist[hist.length - 1];
  const first = pts[0]?.y, best = pr?.e1rm;
  return h('button.lift-card', { onclick: () => liftDetail(id) },
    h('div.lc-name', e.name.replace(/ \(.*\)/, '')),
    best ? h('div.lc-big', `${Math.round(best)}`, h('span', ' lb')) : h('div.lc-big.none', '—'),
    h('div.lc-sub', best ? `est. max · best ${pr.load}×${pr.reps}` : 'not logged yet'),
    spark(pts),
    h('div.lc-sub', last ? `${fmtDate(last.date, { month: 'short', day: 'numeric' })}${first && best > first ? ` · +${Math.round(best - first)} lb` : ''}` : ''));
}
function liftDetail(id) {
  const e = EX[id]; const hist = M.exerciseHistory(id).slice().reverse(); const pr = M.prs()[id]; const sug = liftSuggestion(id);
  const close = modal(e.name, h('div.stack',
    h('div.kpis', kpi('Est. 1-rep max', pr ? `${Math.round(pr.e1rm)} lb` : null), kpi('Best set', pr ? `${pr.load} × ${pr.reps}` : null), kpi('Sessions', hist.length)),
    sug ? h('div.goal-link', h('span', '🎯'), h('span.grow', sug)) : null,
    lineChart({ title: 'Estimated 1-rep max (lb)', unit: ' lb', series: [{ name: e.name, points: series(id) }], empty: 'Log this lift a couple of times to see your progress line.' }),
    hist.length ? h('div.list', hist.slice(0, 8).map((x) => h('div.li', h('span.chip', fmtDate(x.date, { month: 'short', day: 'numeric' })), h('div.grow', x.sets.map((z) => (+z.load ? `${z.load}×${z.reps}` : `${z.reps} reps`)).join(' · '))))) : null,
    h('div.row', h('button.btn.primary', { onclick: () => { close(); go(`train/session/${today()}`); sessionStorage.setItem('addLift', id); } }, '+ Log it today'), h('button.btn', { onclick: () => exInfo(e) }, 'Form tips'), h('button.btn.ghost.danger', { onclick: async () => { await db.setKV('trackedLifts', tracked().filter((x) => x !== id)); close(); toast('Removed from your lifts (history kept).', { icon: '🗂' }); } }, 'Stop tracking'))), { wide: true });
}
function pickLift(onPick, exclude = []) {
  let q = '';
  const list = h('div.list');
  const draw = () => list.replaceChildren(...EXERCISES.filter((x) => !exclude.includes(x.id) && x.pattern !== 'mobility' && (!q || x.name.toLowerCase().includes(q))).map((x) => h('div.li', { style: { cursor: 'pointer' }, onclick: () => { close(); onPick(x.id); } }, h('div.grow', h('b', x.name), h('div.faint', { style: { fontSize: '12px' } }, x.primary.map((m) => MUSCLES[m]).join(', '))), h('span.faint', '＋'))));
  const close = modal('Choose a lift', h('div.stack', h('input', { placeholder: 'Search… (bench, curl, squat)', oninput: (ev) => { q = ev.target.value.toLowerCase(); draw(); } }), list));
  draw();
}

// ---------- logger ----------
function session(root, date, s) {
  const p = planDay(date);
  const existing = db.all('workout', (w) => w.date === date && (w.kind === 'strength' || w.kind === 'recovery'))[0];
  const sess = p.session || buildSession(date, s);
  const planned = !!p.session;
  if (sess.recovery) {
    root.append(h('div.card', h('h3', '🧘 Recovery & mobility · ~20 min'), h('p.muted', 'Easy and slow. 2 rounds:'), h('ul', sess.slots.map((x) => h('li', EX[x.exId]?.name || x.exId))), h('p.muted', sess.notes.join(' ')),
      h('button.btn.primary', { onclick: async () => { await st.setStatus(date, 'recovery', 'done'); toast('Recovery done ✓', { icon: '🧘' }); go('today'); } }, '✓ Done')));
    return;
  }
  const log = existing ? structuredClone(existing) : { type: 'workout', kind: 'strength', date, name: sess.name, phase: sess.phase?.id, exercises: [], durationMin: sess.estMin, rpe: 7 };
  const pending = sessionStorage.getItem('addLift'); if (pending) { sessionStorage.removeItem('addLift'); if (!log.exercises.some((x) => x.exId === pending)) log.exercises.push({ exId: pending, sets: [{ load: '', reps: '' }] }); }
  root.append(h('div.card', { style: { marginBottom: '12px' } },
    h('div.row', h('h3.grow', `${sess.icon} ${planned ? sess.name : 'Extra workout'}`), h('input', { type: 'date', value: date, style: { width: 'auto' }, onchange: (e) => go(`train/session/${e.target.value}`) })),
    h('p.muted', { style: { fontSize: '13.5px', margin: '6px 0 0' } }, planned ? `${sess.stage.icon} ${sess.stage.label} · ${sess.guide}` : 'Not a planned lifting day — log whatever you did.'),
    planned && sess.twist ? h('p.faint', { style: { fontSize: '13px', margin: '4px 0 0' } }, '🔀 ', sess.twist) : null,
    sess.notes?.length && planned ? h('p.faint', { style: { fontSize: '13px' } }, sess.notes.join(' ')) : null));

  const list = h('div.stack');
  const quick = h('div.chips', { style: { marginBottom: '10px' } });
  const add = (id) => { if (!log.exercises.some((x) => x.exId === id)) log.exercises.push({ exId: id, sets: [{ load: '', reps: '' }] }); draw(); };
  const draw = () => {
    const have = log.exercises.map((x) => x.exId);
    const sugg = [...new Set([...(planned ? sess.lifts : []), ...tracked()])].filter((id) => !have.includes(id)).slice(0, 8);
    quick.replaceChildren(...sugg.map((id) => h('button.chip.add-chip', { onclick: () => add(id) }, '+ ', EX[id].name.replace(/ \(.*\)/, ''))), h('button.chip.add-chip', { onclick: () => pickLift(add, have) }, '+ Other…'));
    list.replaceChildren(...(log.exercises.length ? log.exercises.map((ex, i) => exCard(ex, i)) : [h('div.empty', 'Tap a lift above to add it, then enter weight × reps for each set.')]));
  };
  const exCard = (ex, i) => {
    const e = EX[ex.exId] || { name: ex.exId }; const sug = liftSuggestion(ex.exId); const pr = M.prs()[ex.exId];
    const rows = ex.sets.map((z, j) => h('div.set-row', h('b.faint', `${j + 1}`),
      h('input', { type: 'number', inputmode: 'decimal', placeholder: 'lb', value: z.load, 'aria-label': `Set ${j + 1} weight`, oninput: (x) => (z.load = x.target.value) }),
      h('input', { type: 'number', inputmode: 'numeric', placeholder: 'reps', value: z.reps, 'aria-label': `Set ${j + 1} reps`, oninput: (x) => (z.reps = x.target.value) }),
      h('button.icon-btn.sm', { 'aria-label': 'Remove set', onclick: () => { ex.sets.splice(j, 1); if (!ex.sets.length) log.exercises.splice(i, 1); draw(); } }, '✕')));
    return h('div.card', h('div.row', h('b.grow', e.name), pr ? h('span.faint', { style: { fontSize: '12.5px' } }, `PR ${pr.load}×${pr.reps}`) : null),
      sug ? h('div.faint', { style: { fontSize: '12.5px', margin: '4px 0 8px' } }, '🎯 ', sug) : h('div', { style: { height: '6px' } }),
      h('div.set-row.faint', { style: { fontSize: '12px' } }, h('span'), h('span', 'Weight (lb)'), h('span', 'Reps'), h('span')), ...rows,
      h('div.row', { style: { marginTop: '6px' } }, h('button.btn.xs', { onclick: () => { ex.sets.push({ ...(ex.sets[ex.sets.length - 1] || { reps: '', load: '' }) }); draw(); } }, '+ Set (copy last)'), h('button.btn.xs', { onclick: () => restTimer(EX[ex.exId]?.big ? 150 : 90) }, '⏱ Rest')));
  };
  root.append(quick, list);
  draw();
  root.append(h('div.row', { style: { marginTop: '14px' } },
    h('button.btn.primary.big', { onclick: save }, existing ? 'Update log' : '✓ Finish workout'),
    !existing ? h('button.btn.big.ghost', { onclick: async () => { await st.setStatus(date, 'strength', 'done'); toast('Marked done.', { icon: '✅' }); go('today'); } }, 'Done (didn\'t log lifts)') : h('button.btn.danger', { onclick: async () => { if (await confirmBox('Delete this workout log?', 'This removes the logged sets for this day.', 'Delete', true)) { await db.del(existing.id); await st.setStatus(date, 'strength', null); go('train'); } } }, 'Delete log')));

  async function save() {
    const before = M.prs();
    log.exercises.forEach((x) => (x.sets = x.sets.filter((z) => z.reps !== '' && +z.reps > 0).map((z) => ({ reps: +z.reps, load: +z.load || 0 }))));
    log.exercises = log.exercises.filter((x) => x.sets.length);
    if (!log.exercises.length) return toast('Enter reps for at least one set (or tap "Done").', { icon: '✏️' });
    await db.put(log);
    await st.setStatus(date, 'strength', 'done');
    const after = M.prs(); const newPR = Object.values(after).filter((x) => x.date === date && before[x.exId] && x.e1rm > before[x.exId].e1rm);
    for (const pr of newPR) await unlock(`pr:${pr.exId}:${pr.e1rm}`, `PR: ${EX[pr.exId]?.name} ~${pr.e1rm} lb est. max`, '🏆');
    toast(newPR.length ? `New PR${newPR.length > 1 ? 's' : ''}: ${newPR.map((x) => EX[x.exId]?.name.replace(/ \(.*\)/, '')).join(', ')} 🔥` : 'Workout logged 💪', { icon: '💪' });
    go('train');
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


// ---------- pick your lifting days (any 2–6 days) ----------
export function liftDaysPicker(s) {
  const order = [1, 2, 3, 4, 5, 6, 0]; let sel = [...s.strengthDays];
  const wrap = h('div');
  const draw = () => wrap.replaceChildren(
    h('div.row', { style: { gap: '6px', flexWrap: 'wrap', margin: '8px 0' } }, order.map((d) => h(`button.btn.sm${sel.includes(d) ? '.primary' : ''}`, { style: { minWidth: '46px' }, onclick: async () => {
      const next = sel.includes(d) ? sel.filter((x) => x !== d) : [...sel, d];
      if (next.length < 2) return toast('Pick at least 2 days.', { icon: '🏋️' });
      if (next.length > 6) return toast('Keep at least 1 rest day a week.', { icon: '🌙' });
      sel = order.filter((x) => next.includes(x));
      await st.saveSettings({ strengthDays: sel });
      toast(`Lifting ${sel.length}×/week: ${sel.map((x) => DOW[x]).join(', ')}`, { icon: '🏋️' }); draw();
    } }, DOW[d].slice(0, 3)))),
    h('div.faint', { style: { fontSize: '12.5px' } }, `${sel.length} days a week · ${sel.map((x) => DOW[x].slice(0, 3)).join(' / ')}`));
  draw(); return wrap;
}

// ---------- your split ----------
function program(root, s) {
  const d = today(); const sess = buildSession(d, s); const ph = phaseFor(d, s);
  root.append(h('div.card', h('h3', 'Your split'), h('p.muted', `${s.strengthDays.length} lifting days a week (${s.strengthDays.map((x) => DOW[x]).join(', ')}). The days rotate in this order, so a missed day never skips a workout:`),
    h('div.list', sess.rotation.map((n, i) => h('div.li', h('span.chip', `${i + 1}`), h('div.grow', h('b', n)), i === sess.tplIndex ? chip('next', 'on') : null))),
    h('p.faint', { style: { fontSize: '13px' } }, 'Tap the days you lift. 2 days = full body, 3 = Lower/Upper/Full, 4 = Upper/Lower twice, 5 = Push/Pull/Legs + Upper/Lower. On the school team in season it drops to 2 short full-body days automatically.'),
    liftDaysPicker(s)));
  root.append(h('div.card', { style: { marginTop: '12px' } }, h('h3', 'What the workout types mean'),
    h('div.list', Object.values(STYLES).map((x) => h('div.li', h('span', x.icon), h('div.grow', h('b', x.label), h('div.muted', { style: { fontSize: '13px' } }, x.guide(ph))))))));
  root.append(h('div.card', { style: { marginTop: '12px' } }, h('h3', 'Why this split'), h('ul.muted', { style: { fontSize: '13.5px' } },
    h('li', 'Training each muscle about twice a week builds more muscle than once a week (Schoenfeld et al., 2016 meta-analysis). Upper/Lower hits everything twice.'),
    h('li', 'Heavy days build max strength; hypertrophy days build size; plyo/power days build your vertical and first step — what matters most on the court.'),
    h('li', 'In season, NSCA guidance for high-school players is 1–2 total-body sessions of 30–45 min a week, so you keep strength without dead legs for games.'),
    h('li', 'Every 4th week is lighter so your body can catch up — that\'s when a lot of progress actually shows.')),
    h('h3', { style: { marginTop: '10px' } }, 'Phases to Oct 31, 2027'),
    h('div.list', PHASES.map((p) => h('div.li', h('div.grow', h('b', p.name), h('div.faint', `${fmtDate(p.from)} – ${fmtDate(p.to)}`), h('div.muted', { style: { fontSize: '13px' } }, p.focus)), d >= p.from && d <= p.to ? chip('now', 'on') : d > p.to ? chip('done') : null)))));
}
