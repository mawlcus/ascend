// Main dashboard.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, fmtTime, diffDays, weekStart, nowMin, DAYS_LONG, dow } from './util.js';
import { card, modal, pbar, chip, kpi, toast } from './ui.js';
import { planDay, coachBriefing } from './eng-planner.js';
import * as M from './eng-metrics.js';
import { goalProgress, TARGET_DATE, weeklyReview } from './eng-goals.js';
import { EX } from './data-exercises.js';
import { blockRow, coachMsg, adjCard, morningCheckin, eveningReview, eventEditor } from './view-shared.js';
import { go } from './app.js';
import { ring as ringChart } from './charts.js';

const WIDGETS = {
  schedule: 'Today\'s schedule', coach: 'Coach briefing', workout: 'Today\'s workout', hoops: 'Basketball training', study: 'Assignments & study',
  meals: 'Meal suggestions', care: 'Skincare & grooming', recovery: 'Recovery', goals: 'Current goals', free: 'Free time', week: 'Weekly progress',
  achievements: 'Recent achievements', events: 'Upcoming events',
};

export async function render(root) {
  const s = st.settings();
  const d = today();
  const p = planDay(d);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const days = diffDays(d, TARGET_DATE);
  const ci = M.checkin(d);

  // ---- top bar ----
  root.append(h('div.topbar',
    h('div.grow', h('h1', `${greet}${s.name ? ', ' + s.name : ''}`), h('div.sub', `${DAYS_LONG[dow(d)]}, ${fmtDate(d, { month: 'long', day: 'numeric', year: 'numeric' })} · ${p.phase.name} phase, week ${p.phase.week}`)),
    h('button.btn', { onclick: () => morningCheckin(d) }, ci?.sleepH != null ? '🌅 Edit check-in' : '🌅 Morning check-in'),
    h('button.btn', { onclick: () => eveningReview(d) }, '🌙 Evening review')));

  if (!s.onboarded) root.append(onboardingCard(s));

  // ---- hero ----
  const hub = h('div.hero-3d', h('div.overlay', h('span', 'Drag to rotate · tap a node'), h('span', '3D HQ')));
  const r = p.readiness;
  const hero = h('div.hero', hub, h('div.card.hero-main',
    h('div.row.between', h('div.countdown', h('b', days > 0 ? `${days} days` : 'Target reached'), h('div', `to Oct 31, 2027`)), h('button.mode-pill', { onclick: () => modePicker(d, p) }, st.MODES[p.mode].icon, ' ', st.MODES[p.mode].label, ' ▾')),
    h('div.readiness', ringChart(r ?? 0, { size: 78, stroke: 8, label: r == null ? '–' : String(r), color: r == null ? 'var(--line2)' : r >= 75 ? 'var(--good)' : r >= 55 ? 'var(--warn)' : 'var(--bad)' }),
      h('div.grow', h('b', 'Readiness'), h('div.muted', r == null ? 'Check in to personalize today.' : r >= 75 ? 'Recovered. Full plan.' : r >= 55 ? 'Moderate. Plan as written, listen to your body.' : 'Low. The plan has been lightened.'), r == null ? h('button.btn.sm.primary', { style: { marginTop: '6px' }, onclick: () => morningCheckin(d) }, 'Check in (30 s)') : null)),
    h('div.kpis', kpi('Planned items', `${p.blocks.filter((b) => b.status === 'done').length}/${p.blocks.filter((b) => !b.passive && !b.free).length}`), kpi('Free time', `${Math.round(p.freeMin / 6) / 10} h`), kpi('Study', `${p.study.minutes} min`))));
  root.append(hero);
  mountHub(hub, s);

  // ---- adjustments ----
  const pend = p.adjustments;
  if (pend.length) root.append(h('div.card', { style: { marginBottom: '14px' } }, h('div.card-head', h('h3', h('span.chip-ico', '⚙️'), 'Automatic adjustments'), h('span.faint', { style: { fontSize: '12px' } }, s.autoApply ? 'Auto-apply on' : 'Needs approval')), h('div.stack', pend.map((a) => adjCard(d, a)))));

  // ---- widgets ----
  const grid = h('div.grid');
  const order = s.widgets.filter((w) => WIDGETS[w] && !s.hiddenWidgets.includes(w));
  for (const w of order) { const el = widget(w, d, p, s); if (el) grid.append(el); }
  root.append(grid, h('div.row', { style: { justifyContent: 'center', marginTop: '18px' } }, h('button.btn.ghost', { onclick: () => customize(s) }, '⚙️ Customize widgets')));
  return () => hub._dispose?.();
}

async function mountHub(el, s) {
  const { webglOK } = await import('./three-scenes.js').catch(() => ({ webglOK: () => false }));
  if (!webglOK()) { el.append(h('div.empty', { style: { position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' } }, '3D needs WebGL.')); return; }
  const d = today();
  const wk = weekStart(d);
  const areas = [
    { key: 'train', label: 'Strength', pct: Math.min(100, (M.workoutsBetween(wk, d).filter((w) => w.kind === 'strength').length / Math.max(1, s.strengthDays.length)) * 100), color: '#eb6263' },
    { key: 'hoops', label: 'Hoops', pct: Math.min(100, (db.all('hoops', (x) => x.date >= wk).length / Math.max(1, s.hoopsDays.length)) * 100), color: '#e76624' },
    { key: 'study', label: 'Study', pct: Math.min(100, (M.studyMinutes(wk, d) / 300) * 100), color: '#338ced' },
    { key: 'care', label: 'Care', pct: M.skinConsistency(addDays(d, -6), d) || 0, color: '#e24d8b' },
    { key: 'fuel', label: 'Fuel', pct: Math.min(100, (db.kv('water', {})[d] || 0) / 10 * 100), color: '#0aac23' },
    { key: 'coaches', label: 'Recovery', pct: Math.min(100, ((M.sleepAvg(addDays(d, -6), d) || 0) / 9) * 100), color: '#00a888' },
  ];
  const { mountHub: mh } = await import('./three-scenes.js');
  try { const api = mh(el, { areas, onPick: (k) => go(k), reduced: s.reducedMotion || matchMedia('(prefers-reduced-motion: reduce)').matches }); el._dispose = api.dispose; } catch (e) { console.warn(e); }
}

function widget(w, d, p, s) {
  const opt = { id: `w-${w}` };
  switch (w) {
    case 'schedule': {
      const tl = h('div.timeline', p.blocks.map((b) => blockRow(d, b)));
      return card('Today\'s schedule', '🗓', [h('div.row', { style: { marginBottom: '8px' } }, h('span.muted', `${p.autoWhy}`), p.bell ? chip(p.bell.name) : null), tl, ...p.notes.filter((n) => n.coach === 'master').map((n) => h('p.faint', { style: { fontSize: '13px' } }, n.text))], { ...opt, span: 'span-7', actions: [h('button.btn.sm', { onclick: () => eventEditor({}, d) }, '+ Event'), h('button.btn.sm', { onclick: () => go(`calendar/day/${d}`) }, 'Day view')] });
    }
    case 'coach': return card('Coach briefing', '🧭', h('div', coachBriefing(d).slice(0, 8).map(coachMsg)), { ...opt, span: 'span-5', actions: [h('button.btn.sm', { onclick: () => go('coaches') }, 'All coaches')] });
    case 'workout': {
      const ss = p.session; const b = p.blocks.find((x) => x.key === 'strength' || x.key === 'recovery');
      if (!ss) return card('Today\'s workout', '🏋️', h('div.empty', p.mode === 'ski' ? 'Ski day — that\'s your training. 🎿' : 'No strength session today. Rest, play, or do the posture routine.'), { ...opt, span: 'span-4' });
      return card(`Workout · ${ss.name}`, '🏋️', [h('div.muted', `${b ? fmtTime(b.start) : ''} · ~${ss.estMin} min${ss.phase ? ` · ${ss.phase.name} wk ${ss.phase.week}` : ''}`), h('div.list', ss.slots.map((x) => h('div.li', h('div.grow', h('b', EX[x.exId]?.name), h('div.faint', { style: { fontSize: '12.5px' } }, `${x.sets} × ${x.reps[0]}–${x.reps[1]} · ${x.target?.load ? x.target.load + ' lb' : x.target?.text?.slice(0, 60) || ''}`))))), ss.notes.length ? h('p.faint', { style: { fontSize: '12.5px' } }, ss.notes.join(' ')) : null, h('button.btn.primary', { style: { width: '100%', marginTop: '8px' }, onclick: () => go(`train/session/${d}`) }, b?.status === 'done' ? 'View / edit log' : 'Start workout')], { ...opt, span: 'span-4' });
    }
    case 'hoops': {
      const hs = p.hoops;
      const ft = M.recentPct('ft', 100);
      return card('Basketball', '🏀', [hs ? h('div', h('b', `Focus: ${hs.label}`), h('div.muted', `${hs.minutes} min · ${hs.blocks.map((b) => b.name).join(' → ')}`)) : h('div.muted', p.blocks.some((b) => b.cat === 'hoops' || b.key === 'practice') ? 'Team practice/game today.' : 'No hoops session planned. Pickup games for fun always count.'),
        h('div.kpis', { style: { marginTop: '10px' } }, kpi('FT% (last 100)', ft.att ? `${ft.pct}%` : '–'), kpi('Vertical (best)', M.bestTest('vertical') ? `${M.bestTest('vertical').value}"` : '–')),
        h('div.row', { style: { marginTop: '8px' } }, hs ? h('button.btn.primary.sm', { onclick: () => go(`hoops/session/${d}`) }, 'Open session') : null, h('button.btn.sm', { onclick: () => go('hoops') }, 'Log shots'))], { ...opt, span: 'span-4' });
    }
    case 'study': {
      const up = db.all('assignment', (a) => !a.done && a.due >= d).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
      const miss = M.missing();
      return card('Assignments & study', '📘', [
        miss.length ? h('div.chip', { style: { color: 'var(--bad)' } }, `${miss.length} missing`) : null,
        up.length ? h('div.list', up.map((a) => h('div.li', h('div.grow', h('b', a.title), h('div.faint', { style: { fontSize: '12.5px' } }, `${db.get(a.classId)?.name || ''} · ${a.kind} · due ${fmtDate(a.due)}`)), chip(diffDays(d, a.due) === 0 ? 'today' : `${diffDays(d, a.due)}d`)))) : h('div.empty', 'No upcoming assignments. Add them in Study and the Academic Coach schedules sessions.'),
        p.study.tasks.length ? h('p.muted', `Planned today: ${p.study.tasks.map((t) => `${t.title} (${t.minutes}m)`).join(', ')}`) : null,
        h('button.btn.sm', { onclick: () => go('study') }, 'Open Study')], { ...opt, span: 'span-4' });
    }
    case 'meals': {
      const m = p.meals;
      return card('Meal suggestions', '🥗', [h('div.list', Object.entries(m).map(([slot, meal]) => h('div.li', h('span.chip', slot), h('div.grow', meal.name), h('span.faint', `${meal.protein}g P`)))), h('p.faint', { style: { fontSize: '12.5px' } }, `${p.nutrition.note} Water ~${p.nutrition.water} cups.`), waterRow(d, p.nutrition.water)], { ...opt, span: 'span-4', actions: [h('button.btn.sm', { onclick: () => go('fuel') }, 'Recipes')] });
    }
    case 'care': {
      const sk = db.get(`skin:${d}`) || {};
      const tog = async (k) => { const rec = db.get(`skin:${d}`) || { id: `skin:${d}`, type: 'skin', date: d }; rec[k] = !rec[k]; await db.put(rec); await st.setStatus(d, k === 'am' ? 'am-care' : 'pm-care', rec[k] ? 'done' : null); };
      return card('Skincare & grooming', '🧴', [h('div.row', h(`button.btn${sk.am ? '.primary' : ''}`, { onclick: () => tog('am') }, sk.am ? '✓ AM done' : 'AM routine'), h(`button.btn${sk.pm ? '.primary' : ''}`, { onclick: () => tog('pm') }, sk.pm ? '✓ PM done' : 'PM routine')),
        h('p.muted', { style: { fontSize: '13px' } }, p.care.adapalene.every ? `Tonight: ${p.care.useTonight ? 'adapalene night' : 'no adapalene (rest night)'} · ${p.care.adapalene.freq}` : 'Set your acne-treatment start date in Care to get a ramp-up schedule.'),
        h('div.faint', { style: { fontSize: '12.5px' } }, `7-day consistency: ${M.skinConsistency(addDays(d, -6), d)}%`)], { ...opt, span: 'span-4', actions: [h('button.btn.sm', { onclick: () => go('care') }, 'Care')] });
    }
    case 'recovery': {
      const sl = M.sleepAvg(addDays(d, -6), d); const lr = M.loadRatio(d);
      return card('Recovery', '🌙', [h('div.kpis', kpi('Sleep avg (7d)', sl != null ? `${sl} h` : '–'), kpi('Load ratio', lr ?? '–'), kpi('Train streak', `${M.consecutiveTrainingDays(d)} d`)),
        h('p.muted', { style: { fontSize: '13px' } }, sl == null ? 'Check in each morning to track sleep.' : sl < 8 ? 'Below the 8–10 h teens need. Tonight\'s wind-down is your highest-value habit.' : 'Sleep is on point. 💤'),
        h('p.faint', { style: { fontSize: '12.5px' } }, `Bedtime tonight: ${fmtTime(p.blocks.find((b) => b.key === 'sleep')?.start % 1440)}`)], { ...opt, span: 'span-4' });
    }
    case 'goals': {
      const gs = db.all('goal', (g) => g.status === 'active').sort((a, b) => ({ weekly: 0, monthly: 1, long: 2 }[a.level] - { weekly: 0, monthly: 1, long: 2 }[b.level])).slice(0, 6);
      return card('Current goals', '🎯', h('div.stack', gs.map((g) => { const pr = goalProgress(g); return h('div', h('div.row.between', h('span', h('span.chip', g.level), ' ', g.title), h('b', pr.noData ? '–' : `${pr.pct}%`)), pbar(pr.pct)); })), { ...opt, span: 'span-4', actions: [h('button.btn.sm', { onclick: () => go('goals') }, 'Goals')] });
    }
    case 'free': {
      const f = p.blocks.filter((b) => b.free);
      return card('Available free time', '🎮', [h('div.muted', `${Math.round(p.freeMin / 6) / 10} h protected today (minimum for ${st.MODES[p.mode].label.toLowerCase()}: ${p.protectMin / 60} h).`), h('div.list', f.map((b) => h('div.li', h('b', `${fmtTime(b.start)}–${fmtTime(b.end)}`), h('span.muted.grow', b.detail.replace('Protected: ', ''))))), h('button.btn.sm', { onclick: () => eventEditor({ cat: 'friends', title: '' }, d) }, '+ Plan something fun')], { ...opt, span: 'span-4' });
    }
    case 'week': {
      const rv = weeklyReview(weekStart(d)); const x = rv.stats;
      return card('This week', '📊', [h('div.kpis', kpi('Lifts', x.strength), kpi('Hoops', x.hoops), kpi('FT%', x.ft.att ? `${x.ft.pct}%` : '–'), kpi('Skin', `${x.skin ?? 0}%`), kpi('Sleep', x.sleep ? `${x.sleep}h` : '–'), kpi('Study', `${x.study}m`))], { ...opt, span: 'span-8', actions: [h('button.btn.sm', { onclick: () => go('progress') }, 'Analytics')] });
    }
    case 'achievements': {
      const a = db.all('ach').sort((x, y) => y.created - x.created).slice(0, 6);
      return card('Recent achievements', '🏆', a.length ? h('div.chips', a.map((x) => h('span.chip.on', `${x.icon} ${x.name}`))) : h('div.empty', 'Achievements appear as you log. No pressure.'), { ...opt, span: 'span-4', actions: [h('button.btn.sm', { onclick: () => go('goals/achievements') }, 'All')] });
    }
    case 'events': {
      const list = [];
      for (let i = 0; i < 14; i++) { const dd = addDays(d, i); st.eventsOn(dd).forEach((e) => list.push([dd, e.title, e.cat, e.start])); st.schoolItems(dd).forEach((e) => list.push([dd, e.label, 'school', null, e.status])); }
      return card('Upcoming events (14 days)', '📅', list.length ? h('div.list', list.slice(0, 8).map(([dd, t, c, time, status]) => h('div.li', h('span.chip', fmtDate(dd)), h('div.grow', t, time ? h('span.faint', ` · ${fmtTime(time)}`) : null), status ? h(`span.chip.${status}`, status === 'verified' ? '✓' : '?') : null))) : h('div.empty', 'Nothing scheduled. Add practices, ski trips, or hangouts in Calendar.'), { ...opt, span: 'span-4', actions: [h('button.btn.sm', { onclick: () => go('calendar') }, 'Calendar')] });
    }
  }
}

function waterRow(d, target) {
  const n = db.kv('water', {})[d] || 0;
  const set = (v) => db.setKV('water', { ...db.kv('water', {}), [d]: Math.max(0, v) });
  return h('div.row', h('span', '💧'), h('b', `${n}/${target} cups`), h('div.grow', pbar((n / target) * 100)), h('button.icon-btn.sm', { 'aria-label': 'Remove a cup', onclick: () => set(n - 1) }, '−'), h('button.icon-btn.sm', { 'aria-label': 'Add a cup', onclick: () => set(n + 1) }, '+'));
}

export function modePicker(d, p) {
  const close = modal(`Scheduling mode · ${fmtDate(d)}`, h('div.stack',
    h('p.muted', `Auto-detected: ${st.MODES[p.autoMode].label} (${p.autoWhy}). Pick a mode and the whole day re-plans instantly.`),
    h('div.more-grid', Object.entries(st.MODES).map(([k, m]) => h('a', { href: 'javascript:void 0', style: k === p.mode ? { borderColor: 'var(--accent)' } : {}, onclick: async () => { await st.setMode(d, k === p.autoMode ? null : k); close(); toast(`${m.label} — schedule rebuilt.`, { icon: m.icon }); } }, h('span.ico', m.icon), m.label))),
    p.override ? h('button.btn', { onclick: async () => { await st.setMode(d, null); close(); } }, '↺ Back to automatic') : null));
}

function customize(s) {
  let list = [...s.widgets]; let hidden = [...s.hiddenWidgets];
  const box = h('div.list');
  const draw = () => box.replaceChildren(...list.map((w, i) => h('div.li', h('input.toggle', { type: 'checkbox', checked: !hidden.includes(w), onchange: (e) => { hidden = e.target.checked ? hidden.filter((x) => x !== w) : [...hidden, w]; } }), h('span.grow', WIDGETS[w]), h('button.icon-btn.sm', { 'aria-label': 'Move up', disabled: !i, onclick: () => { [list[i - 1], list[i]] = [list[i], list[i - 1]]; draw(); } }, '↑'), h('button.icon-btn.sm', { 'aria-label': 'Move down', disabled: i === list.length - 1, onclick: () => { [list[i + 1], list[i]] = [list[i], list[i + 1]]; draw(); } }, '↓'))));
  draw();
  const close = modal('Customize dashboard', h('div.stack', h('p.muted', 'Show, hide and reorder widgets. Each widget can also be collapsed with ⌄.'), box), { foot: [h('button.btn', { onclick: async () => { await st.saveSettings({ widgets: Object.keys(WIDGETS), hiddenWidgets: [] }); close(); } }, 'Reset'), h('button.btn.primary', { onclick: async () => { await st.saveSettings({ widgets: list, hiddenWidgets: hidden }); close(); } }, 'Save')] });
}

export function onboardingCard(s) {
  const p = { name: s.name, weightLb: s.weightLb || '', equipment: s.equipment, onTeam: s.onTeam };
  return h('div.card', { style: { marginBottom: '14px', borderColor: 'var(--accent)' } },
    h('div.card-head', h('h3', h('span.chip-ico', '👋'), 'Welcome to your HQ — 4 quick questions')),
    h('p.muted', 'Everything stays on this device. You can change these any time in Settings.'),
    h('div.form-grid',
      h('label.field', 'First name', h('input', { value: p.name, oninput: (e) => (p.name = e.target.value) })),
      h('label.field', 'Body weight (lb, optional)', h('input', { type: 'number', value: p.weightLb, oninput: (e) => (p.weightLb = +e.target.value || null) })),
      h('label.field', 'Equipment', h('select', { onchange: (e) => (p.equipment = e.target.value) }, [['gym', 'Full gym'], ['db', 'Dumbbells + bench'], ['bw', 'Bodyweight / bands']].map(([v, l]) => h('option', { value: v, selected: v === p.equipment }, l)))),
      h('label.field', 'On the school basketball team?', h('select', { onchange: (e) => (p.onTeam = e.target.value === 'yes') }, h('option', { value: 'no', selected: !p.onTeam }, 'No — rec / pickup / training'), h('option', { value: 'yes', selected: p.onTeam }, 'Yes (season Nov–Mar)')))),
    h('div.row', { style: { marginTop: '12px' } }, h('button.btn.primary', { onclick: async () => { await st.saveSettings({ ...p, onboarded: true }); toast('All set. Your plan is built around this.', { icon: '🚀' }); } }, 'Build my plan'), h('button.btn.ghost', { onclick: () => go('settings') }, 'More settings')));
}
