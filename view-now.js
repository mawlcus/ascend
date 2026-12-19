// NOW — the heart of the app. One screen that runs your day: what to do right now, for how long,
// what's next, what's done, what's left, and how each thing feeds your goals.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, fmtTime, nowMin } from './util.js';
import { modal, toast, pbar } from './ui.js';
import { COACHES, planDay } from './eng-planner.js';
import { liveDay, persistMoves, pushLater, complete, goalLink, actionable, clearRetime, QUICK } from './eng-live.js';
import { morningCheckin, eveningReview, rescheduleModal, adjCard, eventEditor } from './view-shared.js';
import { modePicker, onboardingCard } from './view-today.js';
import { exportBlock, exportEvent, googleBlock, googleEvent } from './ics.js';
import { EX } from './data-exercises.js';
import { levelChip, checkinDue, weeklyCheckin } from './view-season.js';
import { go, refresh } from './app.js';
import { currentPlan, goalState, STAGE_NAMES, weekLabel } from './eng-weekplan.js';
import { runPopups } from './view-popups.js';

const ICON = { training: '🏋️', hoops: '🏀', study: '📘', care: '🧴', meal: '🍽️', recovery: '🌙', school: '🏫', travel: '🚗', free: '🎮', review: '🧭', sleep: '😴', ski: '🎿', practice: '🏀', game: '🏀', friends: '🧑‍🤝‍🧑', family: '🏠', gaming: '🎮', appointment: '🩺', grooming: '💈', vacation: '✈️' };
const ico = (b) => ICON[b.cat] || '📌';
const dur = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

// What the big button does for each kind of block (one tap into the right tool).
function primary(date, b, p) {
  if (b.key === 'strength') return ['Log workout', () => go(`train/session/${date}`)];
  if (b.key === 'recovery') return ['Open mobility', () => go(`train/session/${date}`)];
  if (b.key === 'hoops') return ['Open drills', () => go(`hoops/session/${date}`)];
  if (b.key === 'posture') return ['Open routine', () => go('glow')];
  if (b.key?.startsWith('study')) return ['Start focus timer', () => go('study/timer')];
  if (b.cat === 'meal' && p.meals[b.key]) return ['See recipe', async () => (await import('./view-fuel.js')).recipe(p.meals[b.key])];
  if (b.key === 'review') return ['Open weekly review', () => go('coaches')];
  if (b.event) return ['Details', () => eventEditor(db.get(b.event.id))];
  return null;
}
function subtitle(b, p) {
  if (b.cat === 'meal' && p.meals[b.key]) return p.meals[b.key].name;
  if (b.session?.slots) return b.session.slots.map((s) => EX[s.exId]?.name || s.exId.replace(/-/g, ' ')).slice(0, 4).join(' · ');
  if (b.session?.blocks) return b.session.blocks.map((s) => s.name).slice(0, 3).join(' · ');
  return b.detail || '';
}
function goalLine(b) {
  const g = goalLink(b); if (!g) return null;
  return h('div.goal-link', h('span', '🎯'), h('span.grow', g.label), g.pct != null ? h('span.gl-pct', `${g.pct}%`) : null);
}

export async function render(root) {
  const d = today(); const s = st.settings();
  const ld = liveDay(d);
  persistMoves(ld); // keeps re-timed items stable as the clock moves
  const p = ld.plan; const now = ld.now;
  const hr = new Date().getHours();
  const greet = hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening';

  // ---- header ----
  const pct = ld.totalAct ? Math.round((ld.doneCount / ld.totalAct) * 100) : 0;
  root.append(h('div.now-head',
    h('div.grow', h('h1', `${greet}${s.name ? `, ${s.name}` : ''}`), h('div.sub', fmtDate(d, { weekday: 'long', month: 'long', day: 'numeric' }))),
    h('button.mode-pill', { onclick: () => modePicker(d, p), 'aria-label': 'Change day type' }, `${st.MODES[p.mode].icon} ${st.MODES[p.mode].label}`)));
  root.append(h('div.day-progress', h('div.row', h('b', `${ld.doneCount} of ${ld.totalAct} done`), h('span.faint', ld.minsLeft ? ` · ${dur(ld.minsLeft)} of tasks left` : ' · nothing left 🎉'), h('div.grow'), waterBtn(d, p.nutrition.water)), pbar(pct)));

  root.append(levelChip());
  if (!s.onboarded) root.append(onboardingCard(s));
  // ---- this week's goals (auto-generated every Monday from your numbers) ----
  if (s.onboarded) setTimeout(runPopups, 700);

  // ---- NOW ----
  const cur = ld.current;
  if (cur) root.append(nowCard(d, cur, p, now, ld.next));
  else if (ld.next && ld.next.start > now) root.append(waitCard(d, ld.next, p, now));
  else if (!ld.todo.length) root.append(dayDoneCard(d, ld));
  if (s.onboarded) { const wp = currentPlan(); if (wp) root.append(weekCard(wp)); }

  // ---- things that need one tap: missed fixed items, items that no longer fit ----

  if (ld.unfit.length) root.append(section('No room left today', 'The rest of your day is full — pick one:', ld.unfit.map((b) => h('div.mini', h('span', ico(b)), h('div.grow', h('b', b.title)),
    h('button.btn.sm.primary', { onclick: async () => { await st.setStatus(d, b.key, 'moved', { to: addDays(d, 1), snapshot: { title: b.title, cat: b.cat, dur: b.end - b.start, coach: b.coach, detail: b.detail } }); toast('Moved to tomorrow', { icon: '📅' }); } }, 'Tomorrow'), h('button.btn.sm', { onclick: () => complete(d, b, 'skipped') }, 'Skip')))));

  // ---- what changed (auto-adjustments, explained) ----
  const changes = [
    ...ld.timeline.filter((b) => b.retimed && !b.status).map((b) => ({ coach: 'master', text: `${b.title}: ${b.retimed}.` })),
    ...p.adjustments.filter((a) => a.applied).map((a) => ({ coach: a.coach, text: `${a.title}. ${a.detail}`, adj: a })),
    ...p.notes.filter((n) => !/Study cap/.test(n.text) || true),
  ];
  if (changes.length) {
    const det = h('details.changes', h('summary', h('span', '✨'), h('b', `Your plan adapted · ${changes.length}`), h('span.faint', ' — tap to see why')),
      h('div.stack', changes.map((c) => c.adj ? adjCard(d, c.adj) : h('div.change', h('span', COACHES[c.coach]?.icon || '🧭'), h('div', c.text)))));
    root.append(det);
  }

  // ---- rest of today ----
  const rest = ld.upcoming.filter((b) => b !== ld.next || cur);
  const list = (cur ? ld.upcoming : ld.upcoming.slice(1)).filter((b) => b.key !== 'sleep');
  if (list.length) root.append(h('div.rest', h('div.sec-title', 'Rest of today'), ...list.map((b) => row(d, b, p))));
  // bedtime line
  root.append(h('div.bedline', '😴 ', h('b', `Lights out ${fmtTime(ld.bed % 1440)}`), h('span.faint', ` · ${p.blocks.find((b) => b.key === 'sleep')?.detail?.split('. ')[1] || ''}`)));

  // ---- done today ----
  if (ld.done.length) root.append(h('details.done-list', h('summary', `✓ Done today · ${ld.doneCount} · ${dur(ld.minsDone)}`), ...ld.done.map((b) => h('div.mini.done', h('span', ico(b)), h('div.grow', b.title), h('button.btn.xs.ghost', { onclick: () => st.setStatus(d, b.key, null) }, 'Undo')))));


  // tick every 30 s so "now" stays current
  let last = nowMin();
  const iv = setInterval(() => { if (nowMin() !== last) { last = nowMin(); refresh(); } }, 30000);
  return () => clearInterval(iv);
}

function nowCard(d, b, p, now, next) {
  const total = b.end - b.start; const left = Math.max(0, b.end - now); const pct = Math.min(100, ((now - b.start) / total) * 100);
  const isTask = actionable(b);
  const pr = isTask ? primary(d, b, p) : null;
  const sub = subtitle(b, p);
  return h(`div.now-card.cat-${b.cat}`,
    h('div.now-label', h('span.dot'), b.free ? 'FREE TIME' : 'RIGHT NOW'),
    h('div.now-title', h('span.now-ico', ico(b)), b.title),
    h('div.now-time', h('b', `${dur(left)} left`), h('span.faint', ` · until ${fmtTime(b.end)}`)),
    h('div.now-bar', h('i', { style: { width: `${pct}%` } })),
    sub ? h('div.now-sub', sub) : null,
    b.free ? h('div.now-sub', 'Friends, gaming, family, rest — this time is protected on purpose.') : null,
    isTask ? goalLine(b) : null,
    isTask ? h('div.now-actions',
      pr ? h('button.btn.primary.big', { onclick: pr[1] }, pr[0]) : null,
      h(`button.btn.big${pr ? '' : '.primary'}`, { onclick: async () => { await complete(d, b); toast(`${b.title} ✓`, { icon: '✅' }); } }, '✓ Done'),
      h('button.btn.big.ghost', { onclick: () => later(d, b) }, 'Later')) : null,
    next ? h('div.now-next', { onclick: () => sheet(d, next, p) }, h('span.faint', 'Next'), h('b', ` ${fmtTime(next.start)} · ${next.title}`), h('span.faint', ` · ${dur(next.end - next.start)}`)) : null);
}
function waitCard(d, b, p, now) {
  const mins = b.start - now;
  return h(`div.now-card.cat-${b.cat}`,
    h('div.now-label', h('span.dot'), mins > 30 ? 'NOTHING SCHEDULED RIGHT NOW' : 'UP NEXT'),
    h('div.now-title', h('span.now-ico', ico(b)), b.title),
    h('div.now-time', h('b', `in ${dur(mins)}`), h('span.faint', ` · ${fmtTime(b.start)}–${fmtTime(b.end)} (${dur(b.end - b.start)})`)),
    subtitle(b, p) ? h('div.now-sub', subtitle(b, p)) : null,
    actionable(b) ? goalLine(b) : null,
    actionable(b) ? h('div.now-actions', h('button.btn.primary.big', { onclick: async () => { const pr = primary(d, b, p); if (pr) pr[1](); else { await complete(d, b); toast(`${b.title} ✓`, { icon: '✅' }); } } }, primary(d, b, p)?.[0] || '✓ Do it now'), h('button.btn.big.ghost', { onclick: () => sheet(d, b, p) }, 'Options')) : null);
}
function dayDoneCard(d, ld) {
  const t = planDay(addDays(d, 1)); const first = t.blocks.find((b) => actionable(b));
  return h('div.now-card.cat-recovery', h('div.now-label', h('span.dot'), 'ALL DONE'),
    h('div.now-title', h('span.now-ico', '🎉'), ld.doneCount ? `${ld.doneCount} things done today` : 'Day complete'),
    h('div.now-sub', 'Nothing left on the plan. Enjoy the rest of your day.'),
    first ? h('div.now-next', h('span.faint', 'Tomorrow'), h('b', ` ${fmtTime(first.start)} · ${first.title}`)) : null);
}
function section(title, hint, kids) { return h('div.card.sec', h('div.sec-title', title), h('div.faint', { style: { fontSize: '13px', marginBottom: '8px' } }, hint), ...kids); }

function row(d, b, p) {
  if (b.free) return h('div.r-row.free', h('div.r-t', fmtTime(b.start)), h('div.r-bar'), h('div.grow', h('span', '🎮 Free time'), h('span.faint', ` · ${dur(b.end - b.start)}`)));
  const g = actionable(b) ? goalLink(b) : null;
  return h(`div.r-row.cat-${b.cat}${b.passive ? '.passive' : ''}`, { onclick: () => sheet(d, b, p) },
    h('div.r-t', fmtTime(b.start)), h('div.r-bar'),
    h('div.grow', h('div.r-title', ico(b), ' ', b.title, b.optional ? h('span.chip', 'optional') : null, b.retimed ? h('span.chip.likely', 'moved') : null),
      h('div.faint.r-sub', dur(b.end - b.start), g ? ` · 🎯 ${g.label}` : '')),
    actionable(b) ? h('button.check', { 'aria-label': `Mark ${b.title} done`, onclick: async (e) => { e.stopPropagation(); await complete(d, b); toast(`${b.title} ✓`, { icon: '✅' }); } }, '✓') : null);
}

// One sheet with every action for an item — replaces the old ⋯ menus.
function sheet(d, b, p) {
  const pr = actionable(b) ? primary(d, b, p) : null;
  const act = (label, fn, cls = '') => h(`button.btn.sheet-btn${cls}`, { onclick: async () => { close(); await fn(); } }, label);
  const close = modal(`${ico(b)} ${b.title}`, h('div.stack',
    h('div.muted', `${fmtTime(b.start)}–${fmtTime(b.end)} · ${dur(b.end - b.start)}${b.retimed ? ` · ${b.retimed}` : ''}`),
    subtitle(b, p) ? h('p', subtitle(b, p)) : null,
    b.detail && b.detail !== subtitle(b, p) ? h('p.muted', b.detail) : null,
    actionable(b) ? goalLine(b) : null,
    pr ? act(pr[0], pr[1], '.primary') : null,
    actionable(b) ? act('✓ Mark done', () => complete(d, b)) : null,
    actionable(b) ? act('⏭ Later today', () => later(d, b)) : null,
    actionable(b) ? act('📅 Another day', () => rescheduleModal(d, b)) : null,
    actionable(b) ? act('⤼ Skip today (no penalty)', () => complete(d, b, 'skipped')) : null,
    b.retimed?.startsWith('You pushed') ? act('↺ Back to original time', () => clearRetime(d, b.key)) : null,
    act('🔔 Add to Apple Calendar', () => (b.event ? exportEvent(db.get(b.event.id)) : exportBlock(d, b)), '.ghost'),
    act('📅 Add to Google Calendar', () => (b.event ? googleEvent(db.get(b.event.id)) : googleBlock(d, b)), '.ghost')));
}

// Builds the "To log" list from the plan + what's already recorded. Items appear on their own when they're due
// and disappear the moment they're logged — nothing to remember, nothing to search for.
export function toLog(d, ld, p, now = nowMin(), hr = new Date().getHours()) {
  const out = [];
  const add = (ico, title, sub, fn, extra = {}) => out.push({ ico, title, sub, fn, ...extra });
  const wkDue = checkinDue();
  if (wkDue) add('⚖️', 'Weekly check-in + report card', '1 min: weigh-in, skin check, see your XP and quests (+100 XP)', () => weeklyCheckin(wkDue), { hot: true });
  if (!p.checkin?.sleepH && p.checkin?.sleepH !== 0 && hr < 20) add('🌅', hr < 12 ? 'Morning check-in' : 'Quick check-in (still counts)', '30 sec: sleep, energy, soreness — today\'s training adjusts to it', () => morningCheckin(d));
  const blk = (key) => ld.timeline.find((b) => b.key === key) || p.blocks.find((b) => b.key === key);
  const finished = (b) => b && (b.status === 'done' || st.status(d, b.key) === 'done' || now >= b.end);
  const skipped = (b) => b && ['skipped', 'moved'].includes(st.status(d, b.key));
  const lift = blk('strength');
  if (lift && finished(lift) && !skipped(lift) && !db.all('workout', (w) => w.date === d && w.kind === 'strength').length) add('🏋️', 'Log your lifts', `${lift.title.replace(/^\S+\s/, '')} — weight × reps for each lift (PRs + XP)`, () => go(`train/session/${d}`), { dismiss: () => st.setStatus(d, 'strength', 'skipped'), dismissLabel: 'Didn\'t do it' });
  const court = blk('hoops');
  if (court && !court.optional && finished(court) && !skipped(court) && !db.all('hoops', (x) => x.date === d).length) add('🏀', 'Log basketball', 'Minutes + free throws made — tracks your shooting %', () => go(`hoops/session/${d}`), { dismiss: () => st.setStatus(d, 'hoops', 'skipped'), dismissLabel: 'Didn\'t do it' });
  const lastTest = db.byDate('test').filter((x) => ['vertical', 'sprint20'].includes(x.metric)).map((x) => x.date).sort().pop();
  const testAge = lastTest ? (new Date(d) - new Date(lastTest)) / 864e5 : 999;
  const dw = new Date(d + 'T12:00').getDay();
  if (testAge >= 28 && !db.kv('testSnooze', {})[d] && (dw === 6 || !p.bell) && court && !['ski', 'vacation', 'holiday', 'recovery'].includes(p.mode)) add('📏', lastTest ? 'Monthly test day: vertical + sprint' : 'First test: vertical jump + 20-yd sprint', 'After your warm-up. Shows how much your bounce is growing', () => go('hoops/athletic'), { dismiss: () => db.setKV('testSnooze', { ...db.kv('testSnooze', {}), [d]: true }), dismissLabel: 'Not today' });
  const asked = db.kv('hwAsked', {});
  if (p.bell && now >= toMinS(p.bell.end) + 30 && !asked[d] && hr < 21) add('📝', 'Any new homework or tests?', 'Add them and study time gets planned around them', async () => { (await import('./view-study.js')).assignmentEditor(); db.setKV('hwAsked', { ...asked, [d]: true }); }, { dismiss: () => db.setKV('hwAsked', { ...asked, [d]: true }), dismissLabel: 'None' });
  if (hr >= 19 && !p.checkin?.evening) add('🌙', 'Evening review', '1 min: one win + tomorrow\'s priority', () => eveningReview(d));
  return out;
}
const toMinS = (t) => { const [a, b] = t.split(':').map(Number); return a * 60 + b; };
function toLogCard(items) {
  return h('div.card.tolog', h('div.tolog-head', h('b', `📋 To log · ${items.length}`), h('span.faint', ' — tap one, it disappears when done')),
    ...items.map((it) => h('div.tolog-row' + (it.hot ? '.hot' : ''),
      h('button.tolog-main', { onclick: it.fn }, h('span.tolog-ico', it.ico), h('div.grow', h('b', it.title), h('div.faint', it.sub)), h('span.chev', '›')),
      it.dismiss ? h('button.btn.sm.ghost', { onclick: it.dismiss }, it.dismissLabel || 'Skip') : null)));
}
function weekCard(wp) {
  const rows = wp.goals.filter((g) => !g.info).map((g) => { const s = goalState(g, wp.ws); return h('div.wk-row', h('span', s.done ? '✅' : g.icon), h('div.grow', h('div.wk-t', g.title), h('div.wk-bar', h('i', { style: { width: `${s.done ? 100 : s.pct}%` } })))); });
  const done = wp.goals.filter((g) => !g.info && goalState(g, wp.ws).done).length; const tot = wp.goals.filter((g) => !g.info).length;
  return h('a.card.wk-card', { href: '#/progress' }, h('div.row', h('b.grow', `Week ${wp.N} goals · ${STAGE_NAMES[wp.stage]}`), h('span.faint', `${done}/${tot} ›`)), ...rows);
}
async function later(d, b) {
  const t = await pushLater(d, b);
  if (t === false) { rescheduleModal(d, b); toast('No room left today — pick another day.', { icon: '📅' }); }
  else toast(`Moved to ${fmtTime(t)}, the next open slot.`, { icon: '⏭' });
}

function waterBtn(d, target) {
  const n = db.kv('water', {})[d] || 0;
  return h('button.water', { 'aria-label': 'Add a cup of water', onclick: () => db.setKV('water', { ...db.kv('water', {}), [d]: n + 1 }), oncontextmenu: (e) => { e.preventDefault(); db.setKV('water', { ...db.kv('water', {}), [d]: Math.max(0, n - 1) }); } }, `💧 ${n}/${target}`);
}
