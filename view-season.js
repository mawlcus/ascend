// Season mode: player level, weekly quests, weekly check-in + report card, season map, week log.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, weekStart, fmtDate, round, diffDays } from './util.js';
import { modal, toast, pbar, chip } from './ui.js';
import * as G from './eng-game.js';
import * as M from './eng-metrics.js';
import { goalProgress, metricDef, snapshotGoals } from './eng-goals.js';
import { PHASES, phaseFor, buildSession } from './eng-strength.js';
import { EX } from './data-exercises.js';
import { lineChart } from './charts.js';
import { go } from './app.js';

const short = (id) => (EX[id]?.name || id).replace(/ \(.*\)/, '').replace('Barbell ', '');

// Small level badge for the Today header.
export function levelChip() {
  const p = G.player(); const s = G.streak();
  return h('button.lvl-chip', { onclick: () => go('progress'), 'aria-label': 'Open your season' },
    h('span.lvl-badge', p.icon), h('div.grow', h('div.lvl-top', h('b', `Lv ${p.level}`), h('span', ` ${p.rank}`), s ? h('span.streak', ` 🔥${s}`) : null), h('div.lvl-bar', h('i', { style: { width: `${p.pct}%` } }))), h('span.faint.lvl-xp', `${p.into}/${p.need} XP`));
}

// Is a weekly check-in due? Sunday from noon → covers this week; Mon–Tue → covers last week if missed.
export function checkinDue() {
  const d = today(); const dw = new Date(d + 'T12:00').getDay(); const hr = new Date().getHours();
  if (dw === 0 && hr >= 12) { const ws = weekStart(d); return db.get(`week:${ws}`)?.checked ? null : ws; }
  if (dw === 1 || dw === 2) { const ws = addDays(weekStart(d), -7); return db.get(`week:${ws}`)?.checked || !db.all('goal', (g) => g.week === ws && g.xp).length ? null : ws; }
  return null;
}

export function weeklyCheckin(ws = weekStart(today())) {
  const before = G.player();
  const lastW = G.latestWeight(); const prev = db.get(`week:${addDays(ws, -7)}`);
  const v = { lb: lastW ?? st.settings().weightLb ?? '', skin: null, win: '', waist: '', neck: '', arm: '' };
  const lastM = db.byDate('measure').pop(); const mDue = !lastM || diffDays(lastM.date, today()) >= 25;
  const mIn = (k, label) => h('label.field', label, h('input', { type: 'number', inputmode: 'decimal', step: '0.25', placeholder: lastM?.[k] ? `last: ${lastM[k]}` : 'inches', oninput: (e) => (v[k] = e.target.value) }));
  const skinRow = h('div.skin-scale');
  const drawSkin = () => skinRow.replaceChildren(...G.SKIN_SCALE.map(([n, e, l]) => h(`button.skin-btn${v.skin === n ? '.on' : ''}`, { onclick: () => { v.skin = n; drawSkin(); } }, h('span', e), h('small', l))));
  drawSkin();
  const close = modal(`Weekly check-in · week of ${fmtDate(ws, { month: 'short', day: 'numeric' })}`, h('div.stack',
    h('p.muted', '1 minute. This is what your progress log is built from.'),
    h('label.field', 'Body weight (lb) — morning, after the bathroom, before eating', h('input', { type: 'number', inputmode: 'decimal', step: '0.1', value: v.lb, oninput: (e) => (v.lb = e.target.value) })),
    h('div.field', h('span', `Skin this week (look in the mirror)${prev?.skin ? ` · last week: ${G.SKIN_SCALE[prev.skin - 1][1]}` : ''}`), skinRow),
    h('details', mDue ? { open: true } : {}, h('summary', { style: { cursor: 'pointer', fontWeight: 600 } }, mDue ? '📏 Monthly measurements (due — tape measure, 1 min)' : '📏 Measurements (optional — monthly is enough)'),
      h('div.grid3', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: '8px', marginTop: '8px' } }, mIn('waist', 'Waist at belly button'), mIn('neck', 'Neck'), mIn('arm', 'Flexed arm')),
      h('div.faint', { style: { fontSize: '12px' } }, 'Weight going up + waist staying flat = muscle. That\'s the goal.')),
    h('label.field', 'Biggest win this week (optional)', h('input', { value: v.win, placeholder: 'e.g. hit 155 on bench, made 8/10 FTs', oninput: (e) => (v.win = e.target.value) }))),
  { foot: [h('button.btn.primary', { onclick: async () => {
    if (!v.skin) return toast('Tap how your skin looks this week.', { icon: '🪞' });
    const d = today();
    if (+v.lb > 0) { await db.put({ id: `weigh:${d}`, type: 'weigh', date: d, lb: +v.lb }); await st.saveSettings({ weightLb: +v.lb }); }
    if (+v.waist || +v.neck || +v.arm) await db.put({ id: `measure:${d}`, type: 'measure', date: d, waist: +v.waist || null, neck: +v.neck || null, arm: +v.arm || null });
    const rec = db.get(`week:${ws}`) || { id: `week:${ws}`, type: 'week', ws };
    Object.assign(rec, { date: d, skin: v.skin, win: v.win, weight: +v.lb || null, checked: true });
    await db.put(rec); await snapshotGoals();
    close(); reportCard(ws, before);
  } }, 'Save & see my report card')] });
}

export function reportCard(ws, before = null) {
  const r = G.weekReport(ws); const p = G.player();
  const up = before && p.level > before.level;
  const delta = (n, unit, good = 1) => (n == null ? '' : n === 0 ? ' (same)' : ` (${n > 0 ? '+' : ''}${n}${unit})`);
  modal(`Week of ${fmtDate(ws, { month: 'short', day: 'numeric' })} · report card`, h('div.stack',
    up ? h('div.levelup', `⬆️ LEVEL UP! Lv ${p.level} · ${p.icon} ${p.rank}`) : null,
    h('div.report-top', h('div', h('div.big', `+${r.xp.total}`), h('small', 'XP this week')), h('div', h('div.big', `${r.done}/${r.quests.length}`), h('small', 'quests')), h('div', h('div.big', r.workouts), h('small', 'workouts')), h('div', h('div.big', r.prs.length), h('small', 'PRs'))),
    h('div.list', r.quests.map((q) => h('div.li', h('span', q.status === 'done' ? '✅' : q.status === 'active' ? '⏳' : '▫️'), h('div.grow', q.title), h('span.faint', `${q.xp || 150} XP`)))),
    r.prs.length ? h('div', h('b', '🏆 New PRs: '), r.prs.map((x) => `${short(x.exId)} ${Math.round(x.from)}→${Math.round(x.to)} lb`).join(' · ')) : null,
    r.weight ? h('div', h('b', '⚖️ Weight: '), `${r.weight.now} lb${delta(r.weight.change, ' lb')}`) : null,
    r.skin ? h('div', h('b', '🪞 Skin: '), `${G.SKIN_SCALE[r.skin.now - 1][1]} ${G.SKIN_SCALE[r.skin.now - 1][2]}${r.skin.change ? (r.skin.change > 0 ? ' — clearer than last week 📈' : ' — rougher than last week (normal; stay consistent)') : ''}`) : null,
    r.rec?.win ? h('div', h('b', '💬 Win: '), r.rec.win) : null,
    h('p.faint', 'Missed quests don\'t cost you anything — next week\'s quests adjust to where you are.')));
}

// Section shown at the top of Progress.
export function seasonSection(root) {
  const p = G.player(); const s = G.streak(); const d = today(); const ws = weekStart(d);
  // player card
  root.append(h('div.player-card',
    h('div.pc-badge', p.icon),
    h('div.grow', h('div.pc-rank', `Level ${p.level} · ${p.rank}`), h('div.lvl-bar.big', h('i', { style: { width: `${p.pct}%` } })),
      h('div.faint', { style: { fontSize: '12.5px' } }, `${p.into} / ${p.need} XP to level ${p.level + 1}${p.nextRank ? ` · ${p.nextRank.icon} ${p.nextRank.name} at Lv ${p.nextRank.level}` : ''}`)),
    h('div.pc-stats', h('div', h('b', s ? `🔥 ${s}` : '—'), h('small', 'week streak')), h('div', h('b', p.xp.toLocaleString()), h('small', 'total XP')))));
  // quests
  const qs = db.all('goal', (g) => g.level === 'weekly' && g.week === ws);
  const due = checkinDue();
  root.append(h('div.card.sec', h('div.row', h('div.sec-title.grow', `This week's quests · ${qs.filter((q) => q.status === 'done').length}/${qs.length}`), h('span.faint', { style: { fontSize: '12.5px' } }, `ends ${fmtDate(addDays(ws, 6), { weekday: 'short' })}`)),
    ...qs.map((q) => { const pr = goalProgress(q); const done = q.status === 'done'; const def = metricDef(q.metric);
      return h(`div.quest${done ? '.done' : ''}`, h('span.q-ico', done ? '✅' : '🎯'), h('div.grow', h('div.q-title', q.title), pbar(done ? 100 : pr.pct), h('div.faint', { style: { fontSize: '12px' } }, done ? 'Complete!' : pr.noData ? 'No data yet this week' : `Now: ${pr.value}${def?.unit || ''} / ${q.target}${def?.unit || ''}`)), h('span.q-xp', `+${q.xp || 150}`)); }),
    h('div.row', { style: { marginTop: '10px' } }, h(`button.btn${due ? '.primary' : ''}`, { onclick: () => weeklyCheckin(due || ws) }, db.get(`week:${ws}`)?.checked ? '✓ Checked in · redo' : '⚖️ Weekly check-in'), h('span.faint', { style: { fontSize: '12.5px' } }, 'Complete every quest → +300 XP perfect-week bonus'))));
  // season map
  root.append(seasonMap());
  // body + skin trend
  const wts = G.weighIns().map((x) => ({ x: x.date, y: +x.lb }));
  const skins = db.byDate('week').filter((w) => w.skin).map((w) => ({ x: w.date || w.ws, y: w.skin }));
  root.append(h('div.grid', { style: { marginBottom: '14px' } },
    h('div.card.span-6', lineChart({ title: 'Body weight (lb) — weekly check-ins', unit: ' lb', series: [{ name: 'Weight', points: wts }], empty: 'Do your weekly check-in to start this line.' })),
    h('div.card.span-6', lineChart({ title: 'Skin (1 = bad breakout · 5 = clear)', series: [{ name: 'Skin', slot: 2, points: skins }], empty: 'Rate your skin at each weekly check-in.' }))));
  // week log
  const weeks = []; for (let w = ws; w >= '2026-12-14' && weeks.length < 12; w = addDays(w, -7)) weeks.push(w);
  root.append(h('div.card.sec', h('div.sec-title', 'Week log — tap a week for its report card'),
    ...weeks.map((w) => { const r = G.weekReport(w); return h('button.week-row', { onclick: () => reportCard(w) }, h('b', fmtDate(w, { month: 'short', day: 'numeric' })), h('span.grow', `${r.done}/${r.quests.length} quests · ${r.workouts} workouts${r.prs.length ? ` · ${r.prs.length} PR` : ''}${r.weight ? ` · ${r.weight.now} lb` : ''}${r.skin ? ` · ${G.SKIN_SCALE[r.skin.now - 1][1]}` : ''}`), r.rec?.perfect ? chip('perfect', 'on') : null, h('span.faint', `+${r.xp.total}`)); })));
}

function seasonMap() {
  const d = today(); const s = st.settings();
  const prs = M.prs();
  const chapters = PHASES.filter((ph) => ph.to >= '2026-12-01');
  const curI = chapters.findIndex((ph) => d >= ph.from && d <= ph.to);
  // boss targets for the current + next chapter: ~3% a month on your main lifts (a goal to chase, not a prediction)
  const boss = (ph) => ['bench', 'back-squat', 'deadlift'].filter((id) => prs[id]).map((id) => { const months = Math.max(1, diffDays(d, ph.to) / 30); return `${short(id)} ${Math.ceil((prs[id].e1rm * (1 + 0.03 * months)) / 5) * 5}`; });
  return h('div.card.sec', h('div.sec-title', 'Season map · to Oct 31, 2027'),
    h('div.chapters', chapters.map((ph, i) => {
      const state = i < curI ? 'done' : i === curI ? 'now' : 'next';
      const pct = state === 'done' ? 100 : state === 'now' ? Math.round((diffDays(ph.from, d) / Math.max(1, diffDays(ph.from, ph.to))) * 100) : 0;
      const b = state !== 'done' && i <= curI + 1 ? boss(ph) : [];
      return h(`div.chapter.${state}`, h('div.ch-num', state === 'done' ? '✓' : i + 1), h('div.grow',
        h('div.ch-title', `Ch. ${i + 1}: ${ph.name}`, state === 'now' ? chip('you are here', 'on') : null),
        h('div.faint', { style: { fontSize: '12.5px' } }, `${fmtDate(ph.from, { month: 'short', day: 'numeric' })} – ${fmtDate(ph.to, { month: 'short', day: 'numeric' })} · ${ph.focus}`),
        state === 'now' ? pbar(pct) : null,
        b.length ? h('div.boss', '👹 Boss (test week at the end): ', h('b', b.join(' · ')), ' lb est. max') : state !== 'done' && i <= curI + 1 ? h('div.boss', '👹 Boss: log bench, squat & deadlift to unlock your targets') : null));
    })),
    h('p.faint', { style: { fontSize: '12px', marginTop: '8px' } }, 'Boss targets are goals (about 3% stronger per month), not guarantees. They update from your real numbers.'));
}
