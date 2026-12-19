// Progress analytics: only real recorded data, in weekly / monthly / quarterly / lifetime ranges.
import * as db from './db.js';
import { h, today, addDays, fmtDate, weekStart, round } from './util.js';
import { card, seg, kpi } from './ui.js';
import * as M from './eng-metrics.js';
import { EX } from './data-exercises.js';
import { lineChart, barChart, heatmap } from './charts.js';
import { goalProgress } from './eng-goals.js';
import { go } from './app.js';
import { seasonSection } from './view-season.js';

const RANGES = { week: 7, month: 30, quarter: 91, life: null };

export async function render(root, [range = db.kv('progRange', 'month')]) {
  const d = today();
  const allDates = [...db.all('workout'), ...db.all('shot'), ...db.all('checkin'), ...db.all('skin'), ...db.all('grade'), ...db.all('test')].map((x) => x.date).filter(Boolean).sort();
  const from = RANGES[range] ? addDays(d, -(RANGES[range] - 1)) : (allDates[0] || addDays(d, -29));
  const inR = (x) => x.date >= from && x.date <= d;
  root.append(h('div.topbar', h('div.grow', h('h1', 'Progress'), h('div.sub', 'Your season: level, quests, and everything you logged.')), seg([['week', 'Week'], ['month', 'Month'], ['quarter', 'Quarter'], ['life', 'Lifetime']], range, (v) => { db.setKV('progRange', v); go(`progress/${v}`); })));

  seasonSection(root);
  root.append(h('div.sec-title', { style: { marginTop: '6px' } }, 'All your stats'));
  const ft = M.shootPct('ft', from, d); const sl = M.sleepAvg(from, d); const skin = M.skinConsistency(from, d); const sessions = M.workoutsBetween(from, d).length + db.all('hoops', inR).length;
  root.append(h('div.kpis', { style: { marginBottom: '14px' } }, kpi('Training sessions', sessions), kpi('FT%', ft.att ? `${ft.pct}%` : '–', { text: `${ft.made}/${ft.att}` }), kpi('Avg sleep', sl ? `${sl} h` : '–'), kpi('Skincare', skin != null ? `${skin}%` : '–'), kpi('Study', `${M.studyMinutes(from, d)} min`), kpi('Goals done', db.all('goal', (g) => g.doneDate >= from).length)));

  // bucket helper: weekly buckets for long ranges, daily for week
  const daily = range === 'week';
  const buckets = []; if (daily) for (let i = 0; i < 7; i++) buckets.push([addDays(from, i), addDays(from, i)]); else { for (let s = weekStart(from); s <= d; s = addDays(s, 7)) buckets.push([s, addDays(s, 6)]); }
  const lbl = (b) => fmtDate(b[0], daily ? { weekday: 'short' } : { month: 'numeric', day: 'numeric' });

  const trackedL = db.kv('trackedLifts', ['bench', 'back-squat', 'deadlift', 'ohp']); const lifts = Object.keys(M.prs()).sort((a, b) => (trackedL.includes(b) - trackedL.includes(a)) || (M.exerciseHistory(b).length - M.exerciseHistory(a).length)).slice(0, 4);
  const vert = db.byDate('test').filter((t) => t.metric === 'vertical' && inR(t)).map((t) => ({ x: t.date, y: +t.value }));
  const shootS = (kind) => buckets.map((b) => { const r = M.shootPct(kind, b[0], b[1]); return r.att >= 5 ? { x: b[1] > d ? d : b[1], y: r.pct } : null; }).filter(Boolean);
  const sleepPts = db.byDate('checkin').filter((c) => inR(c) && c.sleepH != null).map((c) => ({ x: c.date, y: +c.sleepH }));
  const readyPts = db.byDate('checkin').filter(inR).map((c) => ({ x: c.date, y: M.readiness(c.date) })).filter((p) => p.y != null);
  const classes = db.all('class').slice(0, 3);
  const skinDays = []; for (let x = from; x <= d; x = addDays(x, 1)) { const r = db.get(`skin:${x}`); skinDays.push({ date: x, value: r ? ((r.am ? 1 : 0) + (r.pm ? 1 : 0)) / 2 : null, tip: r ? `${(r.am ? 1 : 0) + (r.pm ? 1 : 0)}/2` : 'no log' }); }
  const consist = []; for (let x = from; x <= d; x = addDays(x, 1)) { const l = M.dayLoad(x); const sts = db.all('status', (s) => s.date === x); const done = sts.filter((s) => s.state === 'done').length; consist.push({ date: x, value: sts.length || l ? Math.min(1, done / Math.max(4, sts.length) + (l ? 0.25 : 0)) : null, tip: `${done} done${l ? ', trained' : ''}` }); }

  root.append(h('div.grid',
    h('div.card.span-8', { style: { cursor: 'pointer' }, onclick: () => go('train') }, lineChart({ title: 'Your lifts — estimated max (lb) · tap for all lifts', unit: ' lb', series: lifts.map((k, i) => ({ name: EX[k]?.name, slot: i, points: M.exerciseHistory(k).filter(inR).map((x) => ({ x: x.date, y: round(Math.max(...x.sets.map((s) => M.e1rm(+s.load, +s.reps))), 1) })).filter((p) => p.y > 0) })).filter((s) => s.points.length) })),
    h('div.card.span-4', lineChart({ title: 'Vertical jump (in)', unit: '"', series: [{ name: 'Vertical', points: vert }], empty: 'Log a vertical test in Hoops → Vertical & speed.' })),
    h('div.card.span-6', lineChart({ title: `Shooting % (${daily ? 'daily' : 'weekly'}, 5+ attempts)`, unit: '%', series: [{ name: 'Free throws', points: shootS('ft') }, { name: '3-pointers', slot: 1, points: shootS('three') }, { name: 'Midrange', slot: 2, points: shootS('mid') }].filter((s) => s.points.length) })),
    h('div.card.span-6', lineChart({ title: 'Sleep (h) & readiness trend', series: [{ name: 'Sleep hours', points: sleepPts }].filter((s) => s.points.length), goal: 8, unit: ' h', empty: 'Morning check-ins build this chart.' })),
    h('div.card.span-6', lineChart({ title: 'Readiness score', series: [{ name: 'Readiness', points: readyPts, slot: 2 }], empty: 'Morning check-ins build this chart.' })),
    h('div.card.span-6', barChart({ title: `Training sessions per ${daily ? 'day' : 'week'}`, bars: buckets.map((b) => ({ label: lbl(b), value: M.workoutsBetween(b[0], b[1]).length + db.all('hoops', (x) => x.date >= b[0] && x.date <= b[1]).length })) })),
    h('div.card.span-6', lineChart({ title: 'Grade trends (%)', unit: '%', series: classes.map((c, i) => { const run = []; return { name: c.name, slot: i, points: db.byDate('grade').filter((g) => g.classId === c.id && inR(g)).map((g) => { run.push(g); return { x: g.date, y: round((run.reduce((t, z) => t + +z.score, 0) / run.reduce((t, z) => t + +z.max, 0)) * 100, 1) }; }) }; }).filter((s) => s.points.length) })),
    h('div.card.span-6', barChart({ title: 'Study minutes', unit: ' min', slot: 0, bars: buckets.map((b) => ({ label: lbl(b), value: M.studyMinutes(b[0], b[1]) })) })),
    h('div.card.span-6', heatmap({ title: 'Overall plan consistency', days: consist })),
    card('Goal completion', '🎯', h('div.list', db.all('goal', (g) => g.status === 'active' && g.level !== 'weekly').map((g) => { const p = goalProgress(g); return h('div.li', h('span.grow', g.title), h('b', p.noData ? 'no data' : `${p.pct}%`)); })), { span: 'span-6', collapsible: false })));
}
