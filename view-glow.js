// Glow-up center: the appearance plan to Oct 31 2027 — today's routine, body stats, what works, what's hype.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, diffDays } from './util.js';
import { chip, pbar, toast } from './ui.js';
import { lineChart } from './charts.js';
import { GLOW_PHASES, glowPhase, glowRoutine, WHITEN_COURSES, whitenActive, LEVERS, WONT_SCHEDULE, GLOSSARY } from './data-glow.js';
import { METRICS, TARGET_DATE } from './eng-goals.js';
import { weeklyCheckin } from './view-season.js';
import { go } from './app.js';

export async function render(root) {
  const d = today(); const s = st.settings(); const ph = glowPhase(d);
  const left = diffDays(d, TARGET_DATE);
  root.append(h('div.topbar', h('div.grow', h('h1', '✨ Glow-up'), h('div.sub', `${left} days to Oct 31 · ${ph.name} phase`))));

  // phase strip
  root.append(h('div.card.sec', h('div.sec-title', `Phase: ${ph.name}`), h('p', { style: { margin: '4px 0 10px' } }, ph.focus),
    h('div.chapters', GLOW_PHASES.map((p, i) => { const state = d > p.to ? 'done' : d >= p.from ? 'now' : 'next';
      return h(`div.chapter.${state}`, h('div.ch-num', state === 'done' ? '✓' : i + 1), h('div.grow', h('div.ch-title', p.name, state === 'now' ? chip('now', 'on') : null), h('div.faint', { style: { fontSize: '12.5px' } }, `${fmtDate(p.from, { month: 'short', day: 'numeric' })} – ${fmtDate(p.to, { month: 'short', day: 'numeric' })}`))); }))));

  // today's routine
  const isLift = s.strengthDays.includes(new Date(d + 'T12:00').getDay());
  const done = st.status(d, 'posture')?.state === 'done';
  const g7 = METRICS.glow_week.get();
  root.append(h('div.card.sec', h('div.row', h('div.sec-title.grow', `Today's glow-up routine · ~10 min`), done ? chip('done ✓', 'on') : null),
    h('div.list', glowRoutine(isLift, d).map((x) => h('div.li', h('div.grow', h('b', x.t), h('div.muted', { style: { fontSize: '13px' } }, x.d))))),
    h('div.row', { style: { marginTop: '10px' } }, h(`button.btn${done ? '' : '.primary'}`, { onclick: async () => { await st.setStatus(d, 'posture', done ? null : 'done'); toast(done ? 'Unmarked' : 'Glow-up routine done ✨', { icon: '✨' }); go('glow'); } }, done ? 'Undo' : '✓ Did it'), h('span.faint', { style: { fontSize: '12.5px' } }, `Last 7 days: ${g7}%`))));

  // whitening
  const wc = whitenActive(d); const nextC = WHITEN_COURSES.find(([a]) => a > d);
  root.append(h('div.card.sec', h('div.sec-title', '😁 Teeth whitening'),
    wc ? h('div', h('b', `Course active: night ${diffDays(wc[0], d) + 1} of 14`), pbar(Math.round(((diffDays(wc[0], d) + 1) / 14) * 100)), h('div.faint', 'It\'s on your schedule every night before bed until ' + fmtDate(wc[1], { month: 'short', day: 'numeric' }) + '.'))
      : h('div', nextC ? `Next 14-night strip course starts ${fmtDate(nextC[0], { weekday: 'short', month: 'short', day: 'numeric' })} — it'll show up in your evening automatically.` : 'All courses done.'),
    h('p.faint', { style: { fontSize: '12.5px', marginTop: '6px' } }, 'Every day: whitening toothpaste. Buy ADA-accepted peroxide strips (check the box age range). Sensitive teeth = skip nights or stop. Mention it at your next dentist check-up.')));

  // body stats
  const ms = db.byDate('measure'); const wts = db.byDate('weigh');
  const last = (k) => { const m = ms.filter((x) => x[k]).pop(); return m ? m[k] : null; };
  const first = (k) => { const m = ms.find((x) => x[k]); return m ? m[k] : null; };
  const stat = (label, v, f, unit) => h('div', h('div.big', v != null ? `${v}${unit}` : '—'), h('small', label), v != null && f != null && v !== f ? h('small', { style: { display: 'block', color: 'var(--accent2)' } }, `${v - f > 0 ? '+' : ''}${Math.round((v - f) * 10) / 10} since start`) : null);
  root.append(h('div.card.sec', h('div.row', h('div.sec-title.grow', '📏 Body stats'), h('button.btn.sm', { onclick: () => weeklyCheckin() }, 'Update')),
    h('div.report-top', stat('Weight', wts.length ? +wts[wts.length - 1].lb : null, wts.length ? +wts[0].lb : null, ''), stat('Waist', last('waist'), first('waist'), '"'), stat('Neck', last('neck'), first('neck'), '"'), stat('Arm', last('arm'), first('arm'), '"')),
    ms.length >= 2 ? lineChart({ title: 'Measurements (in)', unit: '"', series: [{ name: 'Neck', points: ms.filter((x) => x.neck).map((x) => ({ x: x.date, y: +x.neck })) }, { name: 'Arm', slot: 2, points: ms.filter((x) => x.arm).map((x) => ({ x: x.date, y: +x.arm })) }] }) : h('p.faint', { style: { fontSize: '12.5px' } }, 'Measure once a month at your weekly check-in. Goal: weight and neck/arm going up while waist stays about the same = muscle, not fat.')));

  // what works
  root.append(h('div.card.sec', h('div.sec-title', 'What actually changes how you look (in order)'),
    h('div.list', LEVERS.map((l) => h('div.li', h('span', { style: { fontSize: '20px' } }, l.icon), h('div.grow', h('b', l.t), h('div.muted', { style: { fontSize: '13px' } }, l.d), h('div.faint', { style: { fontSize: '12px' } }, `Tracked: ${l.track}`)))))));

  // honest: won't schedule
  root.append(h('div.card.sec', h('div.sec-title', '🚫 Popular stuff this app won\'t put on your schedule'),
    h('div.list', WONT_SCHEDULE.map(([t, why]) => h('div.li', h('div.grow', h('b', t), h('div.muted', { style: { fontSize: '13px' } }, why))))),
    h('p.faint', { style: { fontSize: '12.5px' } }, 'Jawline, cheekbones, hunter eyes and asymmetry: the parts you can change are body fat, posture, brows, sleep, skin and hair — all in your plan. Bone shape keeps maturing into your early 20s on its own.'),
    h('a', { href: '#/library' }, 'Full research on every technique (mewing, gua sha, face yoga, etc.) ›')));

  // glossary
  root.append(h('div.card.sec', h('div.sec-title', '📖 The slang, explained'),
    h('div.list', GLOSSARY.map(([t, d2]) => h('div.li', h('div.grow', h('b', t), h('div.muted', { style: { fontSize: '13px' } }, d2))))),
    h('p.faint', { style: { fontSize: '12.5px' } }, 'This app doesn\'t rate faces. Your scoreboard is what you control: lifts, vertical, body stats, skin streak, and your level.')));
}
