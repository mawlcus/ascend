// Goal system: weekly / monthly / long-term goals with criteria, progress graphs, timelines and achievements.
import * as db from './db.js';
import { h, today, addDays, fmtDate, diffDays } from './util.js';
import { card, modal, toast, chip, field, pbar, confirmBox } from './ui.js';
import { METRICS, goalProgress, metricDef, ACHIEVEMENTS, TARGET_DATE } from './eng-goals.js';
import { EX } from './data-exercises.js';
import { lineChart } from './charts.js';
import { go } from './app.js';

const NEXT = {
  ft_pct: 'Shoot 50 FTs per hoops session in sets of 10; log every one.', three_pct: 'Catch-and-shoot from 5 spots; move to off-dribble at 35%.', vertical: 'Keep squats/RDLs progressing; jump series 2x/week while fresh; re-test every 4–6 weeks.',
  sprint: 'Acceleration sprints 1–2x/week with full rest.', agility: '5-10-5 reps in hoops athletic days.', workouts_week: 'Put sessions on your calendar like class.', skin_month: 'Keep products next to your toothbrush (habit stacking).',
  skin_week: 'Do PM skincare before you get on your phone in bed.', sleep_week: 'Set wind-down 30 min earlier; phone charges outside your room.', gpa: 'Clear missing work first; use spaced review before tests.',
  study_week: 'Use the focus timer for 2 × 25 min each school night.', confidence: 'Write one win in every evening review.', checkins_month: 'Check in right after brushing your teeth.', ft_att_week: 'Finish every hoops session with 20 FTs.',
};

export async function render(root, [tab = 'goals']) {
  root.append(h('div.topbar', h('div.grow', h('h1', 'Goals'), h('div.sub', `Weekly goals → monthly milestones → long-term goals for Oct 31, 2027 (${diffDays(today(), TARGET_DATE)} days)`)), h('button.btn.primary', { onclick: () => goalEditor() }, '+ Goal')));
  root.append(h('div.tabs', [['goals', 'Goals'], ['timeline', 'Timeline'], ['achievements', 'Achievements']].map(([k, l]) => h(`button${tab === k ? '.on' : ''}`, { onclick: () => go(`goals/${k}`) }, l))));
  if (tab === 'achievements') return achievements(root);
  if (tab === 'timeline') return timeline(root);
  const proposed = db.all('goal', (g) => g.status === 'proposed');
  if (proposed.length) root.append(card('New goals proposed by your coaches', '✨', h('div.stack', proposed.map((g) => h('div.adj.pending', h('b', g.title), h('div.muted', g.why), h('div.row', h('button.btn.sm.primary', { onclick: async () => { g.status = 'active'; await db.put(g); } }, 'Accept'), h('button.btn.sm', { onclick: () => goalEditor(g, true) }, 'Edit first'), h('button.btn.sm.ghost', { onclick: async () => { g.status = 'dismissed'; await db.put(g); } }, 'Not now'))))), { collapsible: false, span: '' }));
  for (const [lvl, label] of [['weekly', 'This week'], ['monthly', 'Monthly milestones'], ['long', 'Long-term (Oct 31, 2027)']]) {
    const gs = db.all('goal', (g) => g.level === lvl && g.status === 'active');
    root.append(h('h2', { style: { margin: '18px 0 10px' } }, label), gs.length ? h('div.grid', gs.map(goalCard)) : h('div.empty', 'No active goals here.'));
  }
  const done = db.all('goal', (g) => g.status === 'done').sort((a, b) => (b.doneDate || '').localeCompare(a.doneDate || ''));
  if (done.length) root.append(h('details.acc', { style: { marginTop: '16px' } }, h('summary', `Completed goals (${done.length})`), h('div.list', done.map((g) => h('div.li', h('span.grow', `✅ ${g.title}`), h('span.faint', fmtDate(g.doneDate)))))));
}

function goalCard(g) {
  const pr = goalProgress(g); const def = metricDef(g.metric);
  const pts = (g.history || []).map(([x, y]) => ({ x, y }));
  return h('div.card.span-6', h('div.row.between', h('div', chip(g.area || g.level), ' ', g.auto ? chip('coach') : null), h('button.icon-btn.sm', { 'aria-label': 'Edit goal', onclick: () => goalEditor(g) }, '✎')),
    h('h3', { style: { margin: '8px 0' } }, g.title),
    h('div.muted', { style: { fontSize: '13px' } }, `Done when: ${def ? def.label : 'manual'} ${def?.lower ? '≤' : '≥'} ${g.target ?? '?'}${def?.unit || g.unit || ''} · by ${fmtDate(g.due)}`),
    h('div.row', { style: { margin: '8px 0' } }, h('div.grow', pbar(pr.pct)), h('b', pr.noData ? 'no data' : `${pr.value}${def?.unit || ''} · ${pr.pct}%`)),
    pts.length > 1 ? lineChart({ title: 'Progress', series: [{ name: g.title, points: pts }], goal: g.target, height: 130, unit: def?.unit || '' }) : null,
    h('p.faint', { style: { fontSize: '12.5px' } }, '➡️ Next step: ', NEXT[g.metric] || (g.metric?.startsWith('e1rm') ? 'Follow the Strength Coach\'s load targets each session.' : 'Break it into a weekly action and schedule it.')),
    g.metric === 'manual' && !g.counter ? h('div.row', h('button.btn.xs', { onclick: async () => { g.current = (g.current || 0) + 1; await db.put(g); } }, '+1'), h('button.btn.xs', { onclick: async () => { g.status = 'done'; g.doneDate = today(); await db.put(g); toast('Goal complete! 🎯', { icon: '🏆' }); } }, 'Mark complete')) : null);
}

function goalEditor(g = {}, propose = false) {
  const v = { level: 'monthly', area: 'General', title: '', metric: 'manual', target: 10, current: 0, due: addDays(today(), 30), status: 'active', ...g };
  const metrics = [['manual', 'Manual (count it yourself)'], ...Object.entries(METRICS).map(([k, m]) => [k, m.label]), ...Object.keys(EX).filter((k) => EX[k].big || ['db-bench', 'goblet-squat', 'pullup'].includes(k)).map((k) => [`e1rm:${k}`, `${EX[k].name} est. 1RM`])];
  const close = modal(g.id ? 'Edit goal' : 'New goal', h('div.stack',
    field('Goal', h('input', { value: v.title, placeholder: 'e.g. Bench 185 lb', oninput: (e) => (v.title = e.target.value) })),
    h('div.form-grid', field('Level', h('select', { onchange: (e) => (v.level = e.target.value) }, [['weekly', 'Weekly'], ['monthly', 'Monthly milestone'], ['long', 'Long-term']].map(([k, l]) => h('option', { value: k, selected: k === v.level }, l)))),
      field('Area', h('input', { value: v.area, oninput: (e) => (v.area = e.target.value) })),
      field('Measured by', h('select', { onchange: (e) => (v.metric = e.target.value) }, metrics.map(([k, l]) => h('option', { value: k, selected: k === v.metric }, l)))),
      field('Target (completion criteria)', h('input', { type: 'number', step: 'any', value: v.target ?? '', oninput: (e) => (v.target = +e.target.value) })),
      field('Target date', h('input', { type: 'date', value: v.due, oninput: (e) => (v.due = e.target.value) })))), {
    foot: [g.id ? h('button.btn.danger', { onclick: async () => { if (await confirmBox('Delete goal?', g.title, 'Delete', true)) { await db.del(g.id); close(); } } }, 'Delete') : null, h('button.btn.primary', { onclick: async () => { if (!v.title) return; if (propose) v.status = 'active'; await db.put({ ...v, type: 'goal' }); close(); } }, 'Save')].filter(Boolean) });
}

function timeline(root) {
  const goals = db.all('goal', (g) => ['active', 'done'].includes(g.status) && g.level !== 'weekly').sort((a, b) => a.due.localeCompare(b.due));
  const start = '2026-12-01', end = TARGET_DATE; const span = diffDays(start, end);
  const pos = (d) => `${Math.max(0, Math.min(100, (diffDays(start, d) / span) * 100))}%`;
  const months = []; for (let d = start; d <= end; d = addDays(d, 32)) months.push(d.slice(0, 7) + '-01');
  root.append(h('div.card', h('h3', 'Goal timeline to Oct 31, 2027'), h('p.muted', 'Tap a goal to edit. Purple line = today.'),
    h('div', { style: { position: 'relative', marginTop: '14px', paddingTop: '22px' } },
      h('div', { style: { position: 'absolute', top: 0, left: 0, right: 0, height: '18px' } }, months.map((m) => h('span.faint', { style: { position: 'absolute', left: pos(m), fontSize: '11px' } }, fmtDate(m, { month: 'short' })))),
      h('div', { style: { position: 'absolute', top: '18px', bottom: 0, left: pos(today()), width: '2px', background: 'var(--accent)' } }),
      ...goals.map((g) => { const pr = goalProgress(g); const st_ = g.created ? new Date(g.created).toISOString().slice(0, 10) : start; return h('div', { style: { position: 'relative', height: '38px', margin: '6px 0', cursor: 'pointer' }, onclick: () => goalEditor(g) },
        h('div', { style: { position: 'absolute', left: pos(st_ < start ? start : st_), right: `calc(100% - ${pos(g.due)})`, top: '4px', height: '28px', borderRadius: '8px', background: 'var(--raise)', border: '1px solid var(--line2)', overflow: 'hidden' } },
          h('div', { style: { width: `${g.status === 'done' ? 100 : pr.pct}%`, height: '100%', background: 'linear-gradient(90deg, color-mix(in srgb, var(--accent) 50%, transparent), color-mix(in srgb, var(--accent2) 50%, transparent))' } })),
        h('div', { style: { position: 'absolute', left: `calc(${pos(st_ < start ? start : st_)} + 8px)`, top: '10px', fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap' } }, `${g.status === 'done' ? '✅ ' : ''}${g.title}`)); }))));
}

function achievements(root) {
  const got = Object.fromEntries(db.all('ach').map((a) => [a.key, a]));
  const extra = db.all('ach').filter((a) => !ACHIEVEMENTS.find((x) => x.key === a.key)).sort((a, b) => b.created - a.created);
  root.append(h('div.grid', ACHIEVEMENTS.map((a) => h('div.card.span-3', { style: { opacity: got[a.key] ? 1 : 0.45, textAlign: 'center' } }, h('div', { style: { fontSize: '34px' } }, a.icon), h('b', a.name), h('div.faint', { style: { fontSize: '12.5px' } }, a.desc), got[a.key] ? chip(fmtDate(got[a.key].date), 'verified') : chip('locked')))));
  if (extra.length) root.append(h('h2', { style: { margin: '18px 0 10px' } }, 'Personal records & completed goals'), h('div.list', extra.map((a) => h('div.li', h('span', a.icon), h('span.grow', a.name), h('span.faint', fmtDate(a.date))))));
  root.append(h('p.faint', { style: { marginTop: '14px' } }, 'There are no streak-breaking penalties here. Missed days don\'t erase anything you\'ve earned.'));
}
