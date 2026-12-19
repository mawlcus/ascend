// Progress — only what matters: this week's goals, your lifts, vertical, weight, and every past week.
import * as db from './db.js';
import { h, today, round, fmtDate } from './util.js';
import { lineChart } from './charts.js';
import { toast } from './ui.js';
import * as M from './eng-metrics.js';
import * as G from './eng-game.js';
import { levelChip } from './view-season.js';
import { ensureWeekPlan, currentPlan, pastPlans, goalState, MAJOR, BIG3, liftName, weekLabel, STAGE_NAMES, STAGE_WORDS } from './eng-weekplan.js';
import { TARGET_DATE } from './eng-goals.js';

const liftSeries = (id) => M.exerciseHistory(id).map((x) => ({ x: x.date, y: round(Math.max(...x.sets.map((z) => M.e1rm(+z.load, +z.reps))), 1) }));

export async function render(root) {
  await ensureWeekPlan();
  const wp = currentPlan();
  root.append(h('div.now-head', h('div.grow', h('h1', 'Progress'), h('div.sub', `Lifts · vertical · weight — goals reset every Monday`))));
  root.append(levelChip());

  // ---- this week ----
  if (wp) {
    const real = wp.goals.filter((g) => !g.info);
    const done = real.filter((g) => goalState(g, wp.ws).done).length;
    root.append(h('div.card.wk-big',
      h('div.row', h('h3.grow', `Week ${wp.N} · ${weekLabel(wp.ws)}`), h('span.chip.on', STAGE_NAMES[wp.stage])),
      h('div.faint', { style: { margin: '2px 0 10px' } }, `${done} of ${real.length} done · each goal +150 XP, all of them +300 bonus`),
      ...wp.goals.map((g) => { const s = goalState(g, wp.ws); return h('div.wk-row', h('span', s.done ? '✅' : g.icon), h('div.grow', h('div.wk-t', g.title), g.info ? null : h('div.wk-bar', h('i', { style: { width: `${s.done ? 100 : s.pct}%` } })), s.value != null && !s.done && !g.anyValue ? h('div.faint', { style: { fontSize: '12px' } }, `now: ${s.value}`) : null)); }),
      h('details.wk-exp', h('summary', '🔮 What should be happening by now'), ...wp.expect.map((e) => h('div.pop-exp', h('span', e.icon), h('div', h('b', e.area), h('div.faint', e.text)))))));
  }

  // ---- lifts ----
  const prs = M.prs();
  const cards = MAJOR.filter((id) => prs[id] || BIG3.includes(id)).map((id) => {
    const pts = liftSeries(id); const pr = prs[id]; const first = pts[0]?.y;
    const goal = db.all('goal', (g) => g.metric === `e1rm:${id}` && g.level === 'long' && g.status === 'active')[0];
    return h('div.lift-tile', h('div.faint', liftName(id)), h('div.lift-big', pr ? `${Math.round(pr.e1rm)}` : '–', h('small', ' lb')),
      h('div.faint', { style: { fontSize: '12px' } }, pr ? (first && pr.e1rm > first ? `+${Math.round(pr.e1rm - first)} since start` : `best ${pr.load}×${pr.reps}`) : 'asked after your next lift'),
      goal ? h('div.faint', { style: { fontSize: '11.5px' } }, `Oct 31 goal: ${goal.target}`) : null);
  });
  root.append(h('div.sec-title', { style: { marginTop: '16px' } }, 'Estimated max (from your heaviest set)'), h('div.lift-grid', cards));
  const big = BIG3.filter((id) => prs[id]);
  root.append(h('div.card', lineChart({ title: 'Big 3 — estimated max (lb)', unit: ' lb', series: big.map((id, i) => ({ name: liftName(id), points: liftSeries(id), slot: i })), empty: 'Your first lift numbers show up here after the pop-up asks for them.' })));

  // ---- vertical + weight ----
  const vert = db.byDate('test').filter((t) => t.metric === 'vertical').map((t) => ({ x: t.date, y: +t.value }));
  const wt = db.byDate('weigh').map((w) => ({ x: w.date, y: +w.lb }));
  const vGoal = db.all('goal', (g) => g.metric === 'vertical' && g.status === 'active')[0];
  const wGoal = db.all('goal', (g) => g.metric === 'bodyweight' && g.level === 'long' && g.status === 'active')[0];
  root.append(h('div.grid',
    h('div.card.span-6', lineChart({ title: `Vertical jump (in)${vGoal?.target ? ` · goal ${vGoal.target}"` : ''}`, unit: '"', series: [{ name: 'Vertical', points: vert }], empty: 'Tested about once a month — a pop-up asks after Saturday basketball.' })),
    h('div.card.span-6', lineChart({ title: `Body weight (lb)${wGoal ? ` · goal ${wGoal.target} by ${fmtDate(TARGET_DATE, { month: 'short', day: 'numeric' })}` : ''}`, unit: ' lb', series: [{ name: 'Weight', points: wt }], empty: 'A pop-up asks every Sunday morning.' }))));

  // ---- past weeks ----
  const past = pastPlans();
  root.append(h('div.sec-title', { style: { marginTop: '16px' } }, 'Past weeks'));
  if (!past.length) root.append(h('div.card.faint', 'Every week you finish shows up here with its goals and results, so you can look back at how far you\'ve come.'));
  else root.append(h('div.stack', past.map((w) => {
    const res = (w.results || w.goals.map((g) => ({ ...g, ...goalState(g, w.ws) }))).filter((r) => !r.info);
    const d = res.filter((r) => r.done).length;
    return h('details.card.past-wk', h('summary', h('b', `Week ${w.N}`), h('span.faint', ` · ${weekLabel(w.ws)} · ${STAGE_WORDS[w.stage]}`), h('span.grow'), h('span', d === res.length && res.length ? '🔥 perfect' : `${d}/${res.length}`)),
      ...res.map((r) => h('div.pop-line', h('span', r.done ? '✅' : '▫️'), h('span.grow', r.title), r.value != null ? h('b', `${r.value}`) : null)));
  })));

  // manual escape hatch (normally the pop-ups handle this)
  root.append(h('div.row', { style: { marginTop: '16px', justifyContent: 'center' } },
    h('a.btn.sm.ghost', { href: `#/train/session/${today()}` }, '+ Log lifts manually'),
    h('button.btn.sm.ghost', { onclick: async () => { const P = await import('./view-popups.js'); P.manual('weigh'); } }, '+ Weight'),
    h('button.btn.sm.ghost', { onclick: async () => { const P = await import('./view-popups.js'); P.manual('vertical'); } }, '+ Vertical')));
  root.append(h('div.row', { style: { justifyContent: 'center', marginTop: '6px' } }, h('a.faint', { href: '#/stats', style: { fontSize: '12.5px' } }, 'Detailed stats (shooting, sleep, school…) ›')));
}
