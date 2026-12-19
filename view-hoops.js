// Basketball development center: shot chart, session runner, athletic tests, challenges, drills.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, round, pct } from './util.js';
import { card, modal, toast, kpi, chip, field, seg, pbar } from './ui.js';
import { planDay } from './eng-planner.js';
import { HOOPS_PHASES, hoopsPhase, SESSION_TYPES, WEEK_TEMPLATE, buildHoopsSession, levels, nextChallenges, challengePassed, challengeResults, shootingInsights } from './eng-hoops.js';
import * as M from './eng-metrics.js';
import { DRILLS, SKILLS, CHALLENGES, COURT_ZONES } from './data-drills.js';
import { lineChart, barChart } from './charts.js';
import { go } from './app.js';

const TESTS = { vertical: ['Vertical jump', 'in', false], approach: ['Approach vertical (reach)', 'in', false], sprint20: ['20-yd sprint', 's', true], proAgility: ['5-10-5 pro agility', 's', true], laneAgility: ['Lane agility', 's', true] };

export async function render(root, [tab = 'overview', date = today()]) {
  root.append(h('div.topbar', h('div.grow', h('h1', 'Basketball'), h('div.sub', 'Shooting · handling · finishing · defense · athleticism')), h('button.btn.primary', { onclick: () => quickFT() }, '+ Log free throws')));
  root.append(h('div.tabs', [['overview', 'Overview'], ['session', 'Today\'s session'], ['shots', 'Shot chart'], ['athletic', 'Vertical & speed'], ['challenges', 'Challenges'], ['drills', 'Drill library']].map(([k, l]) => h(`button${tab === k ? '.on' : ''}`, { onclick: () => go(`hoops/${k}`) }, l))));
  ({ overview, session, shots, athletic, challenges, drills }[tab] || overview)(root, date);
}

function overview(root) {
  const lv = levels(); const ft = M.recentPct('ft', 100); const th = M.recentPct('three', 150); const mid = M.recentPct('mid', 150);
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(today(), -7 * (11 - i)));
  const ftSeries = weeks.map((w) => { const r = M.shootPct('ft', addDays(w, -6), w); return r.att >= 10 ? { x: w, y: r.pct } : null; }).filter(Boolean);
  const thSeries = weeks.map((w) => { const r = M.shootPct('three', addDays(w, -6), w); return r.att >= 10 ? { x: w, y: r.pct } : null; }).filter(Boolean);
  root.append(h('div.kpis', { style: { marginBottom: '14px' } }, kpi('FT% (last 100)', ft.att ? `${ft.pct}%` : '–', { text: `${ft.made}/${ft.att}` }), kpi('3PT% (last 150)', th.att ? `${th.pct}%` : '–', { text: `${th.made}/${th.att}` }), kpi('Midrange%', mid.att ? `${mid.pct}%` : '–'), kpi('Best vertical', M.bestTest('vertical') ? `${M.bestTest('vertical').value}"` : '–'), kpi('Sessions (30d)', db.all('hoops', (x) => x.date >= addDays(today(), -29)).length)));
  root.append(h('div.grid',
    h('div.card.span-8', lineChart({ title: 'Weekly shooting % (weeks with 10+ attempts)', unit: '%', series: [{ name: 'Free throws', points: ftSeries }, { name: '3-pointers', points: thSeries, slot: 1 }].filter((s) => s.points.length), empty: 'Log shots to see your shooting trend.' })),
    card('Coach insights', '🏀', h('div.stack', shootingInsights().map((i) => h('p', i.tone === 'up' ? '📈 ' : i.tone === 'focus' ? '🎯 ' : 'ℹ️ ', i.text))), { span: 'span-4', collapsible: false }),
    card('Skill levels', '🧩', h('div.stack', Object.entries(SKILLS).map(([k, l]) => h('div', h('div.row.between', h('span', l), h('b', `Level ${lv[k]}/4`)), pbar(lv[k] * 25)))), { span: 'span-6', collapsible: false }),
    card('Your basketball week', '📅', h('div.stack', h('div.list', [[1, 'Mon', 'After school: court first, then upper lift'], [2, 'Tue', 'Lower lift (jumps fresh) → shooting'], [3, 'Wed', 'Court first, then upper lift'], [4, 'Thu', 'Lower lift → shooting'], [5, 'Fri', '90 min live play / pickup'], [6, 'Sat', '2-hour skill session (morning)'], [0, 'Sun', 'Rest — optional 20-min touch']].map(([k, d, w]) => h('div.li', h('b', { style: { width: '40px' } }, d), h('div.grow', WEEK_TEMPLATE[k] ? `${SESSION_TYPES[WEEK_TEMPLATE[k]].icon} ${SESSION_TYPES[WEEK_TEMPLATE[k]].label}` : '😴 Rest', h('div.faint', { style: { fontSize: '12px' } }, w))))), h('p.muted', { style: { fontSize: '13px' } }, '+ 15 min ball-handling at home before school (Mon–Fri). School breaks & summer: 90–120 min on the court every weekday morning, lift after lunch. ~8–10 h of basketball a week — the range serious high-school players train.'), h('div.list', HOOPS_PHASES.map((p) => h('div.li', h('div.grow', h('b', p.name), h('div.faint', { style: { fontSize: '12px' } }, `${p.from.slice(5)} → ${p.to.slice(5)} · ${p.focus} · goal ${p.makes} makes on shooting days`)), hoopsPhase(today()).id === p.id ? chip('now', 'on') : null)))), { span: 'span-6', collapsible: false }),
    card('How progression works', '📈', h('div.stack', h('p.muted', 'Each skill has 4 levels. Pass a challenge twice and that skill levels up — new, harder drills appear in your sessions automatically. Shooting also levels up from your logged percentages (FT 60% → 70% → 80%).'), h('p.muted', 'The session focus rotates, and your weakest area gets an extra slot. Jump/agility work is skipped when you\'re tired, sore, skied yesterday, or have a game tomorrow.')), { span: 'span-6', collapsible: false })));
}

function session(root, date) {
  const s = st.settings(); const p = planDay(date);
  const hs = p.hoops || buildHoopsSession(date, s);
  const existing = db.all('hoops', (x) => x.date === date)[0];
  const log = existing ? structuredClone(existing) : { type: 'hoops', date, focus: hs.focus, minutes: hs.minutes, rpe: 6, done: [], ftMade: '', ftAtt: 20, notes: '' };
  root.append(h('div.row', { style: { marginBottom: '10px' } }, h('input', { type: 'date', value: date, style: { width: 'auto' }, onchange: (e) => go(`hoops/session/${e.target.value}`) }), chip(`Focus: ${hs.label}`, 'on'), chip(`${hs.minutes} min`), !p.hoops ? chip('Not a scheduled hoops day — extra session') : null, existing ? chip('✓ logged', 'verified') : null));
  root.append(h('div.card', { style: { marginBottom: '12px' } }, hs.notes.map((n) => h('p.muted', '🧭 ', n))));
  root.append(h('div.stack', hs.blocks.map((b, i) => {
    const on = log.done.includes(b.id);
    const ck = h(`button.check${on ? '.on' : ''}`, { 'aria-label': 'Mark drill done', onclick: () => { log.done = log.done.includes(b.id) ? log.done.filter((x) => x !== b.id) : [...log.done, b.id]; ck.classList.toggle('on'); } }, '✓');
    return h('div.card', h('div.row.nowrap', ck, h('div.grow', h('div.row', h('b', `${i + 1}. ${b.name}`), chip(`${b.mins} min`), b.level ? chip(`L${b.level} · ${SKILLS[b.skill]}`) : null), h('p.muted', { style: { fontSize: '13.5px' } }, b.how), b.focus ? h('div.faint', { style: { fontSize: '12.5px' } }, `Focus cue: ${b.focus}`) : null)));
  })));
  root.append(h('div.card', { style: { marginTop: '12px' } }, h('h3', 'Log session'), h('div.form-grid',
    field('Minutes', h('input', { type: 'number', value: log.minutes, oninput: (e) => (log.minutes = +e.target.value) })),
    field('Effort RPE (1–10)', h('input', { type: 'number', value: log.rpe, oninput: (e) => (log.rpe = +e.target.value) })),
    field('FT made (finisher)', h('input', { type: 'number', value: log.ftMade, oninput: (e) => (log.ftMade = e.target.value) })),
    field('FT attempted', h('input', { type: 'number', value: log.ftAtt, oninput: (e) => (log.ftAtt = +e.target.value) }))),
  field('Notes', h('textarea', { value: log.notes, oninput: (e) => (log.notes = e.target.value) })),
  h('div.row', { style: { marginTop: '10px' } }, h('button.btn.primary', { onclick: async () => {
    await db.put(log);
    if (log.ftMade !== '' && +log.ftAtt > 0 && !log.shotId) { const r = await db.put({ type: 'shot', date, kind: 'ft', zone: 'ft', made: +log.ftMade, att: +log.ftAtt, src: 'session' }); log.shotId = r.id; await db.put(log); }
    await st.setStatus(date, 'hoops', 'done'); toast('Session logged 🏀', { icon: '✅' });
  } }, existing ? 'Update' : '✓ Finish & log'), h('button.btn', { onclick: () => go('hoops/shots') }, 'Log shots by zone'))));
}

// ---------- shot chart ----------
function zoneColor(p, att) { if (!att) return 'var(--heat-0)'; return `var(--heat-${p >= 60 ? 4 : p >= 45 ? 3 : p >= 33 ? 2 : 1})`; }
export function court(stats, onZone) {
  const NS = 'http://www.w3.org/2000/svg';
  const S = (t, a = {}, txt) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); if (txt != null) e.textContent = txt; return e; };
  const svg = S('svg', { viewBox: '0 0 500 470', class: 'court', role: 'img', 'aria-label': 'Half-court shot chart' });
  const inside = 'M30,0 L30,141.5 A237.5,237.5 0 0 0 470,141.5 L470,0 Z';
  const defs = S('defs');
  const cIn = S('clipPath', { id: 'in3' }); cIn.append(S('path', { d: inside }));
  const cOut = S('clipPath', { id: 'out3' }); cOut.append(S('path', { d: `M0,0H500V470H0Z ${inside}`, 'clip-rule': 'evenodd' }));
  defs.append(cIn, cOut); svg.append(defs);
  const Z = (id, el, clip, lx, ly) => {
    const st_ = stats[id] || { made: 0, att: 0 }; const p = pct(st_.made, st_.att);
    el.setAttribute('class', 'zone'); el.setAttribute('fill', zoneColor(p, st_.att)); if (clip) el.setAttribute('clip-path', `url(#${clip})`);
    el.addEventListener('click', () => onZone(id)); el.append(S('title', {}, `${COURT_ZONES.find((z) => z.id === id).label}: ${st_.att ? `${st_.made}/${st_.att} (${p}%)` : 'no shots'}`));
    svg.append(el); return () => svg.append(S('text', { x: lx, y: ly }, st_.att ? `${Math.round(p)}%` : '·'));
  };
  const labels = [
    Z('lc3', S('rect', { x: 0, y: 0, width: 30, height: 141 }), null, 15, 80), Z('rc3', S('rect', { x: 470, y: 0, width: 30, height: 141 }), null, 485, 80),
    Z('lw3', S('rect', { x: 0, y: 141, width: 190, height: 329 }), 'out3', 60, 300), Z('rw3', S('rect', { x: 310, y: 141, width: 190, height: 329 }), 'out3', 440, 300), Z('top3', S('rect', { x: 190, y: 141, width: 120, height: 329 }), 'out3', 250, 430),
    Z('lb-mid', S('rect', { x: 30, y: 0, width: 140, height: 141 }), 'in3', 100, 80), Z('rb-mid', S('rect', { x: 330, y: 0, width: 140, height: 141 }), 'in3', 400, 80),
    Z('le-mid', S('rect', { x: 30, y: 141, width: 185, height: 260 }), 'in3', 140, 230), Z('re-mid', S('rect', { x: 285, y: 141, width: 185, height: 260 }), 'in3', 360, 230), Z('top-mid', S('rect', { x: 215, y: 190, width: 70, height: 210 }), 'in3', 250, 260),
    Z('paint', S('rect', { x: 170, y: 0, width: 160, height: 190 }), null, 250, 130), Z('ra', S('circle', { cx: 250, cy: 52, r: 40 }), null, 250, 80), Z('ft', S('circle', { cx: 250, cy: 190, r: 26 }), null, 250, 195),
  ];
  const lines = S('g', { class: 'lines' });
  lines.append(S('rect', { x: 1, y: 1, width: 498, height: 468 }), S('path', { d: inside }), S('rect', { x: 170, y: 0, width: 160, height: 190 }), S('circle', { cx: 250, cy: 190, r: 60 }), S('circle', { cx: 250, cy: 52, r: 7.5 }), S('line', { x1: 220, x2: 280, y1: 40, y2: 40 }));
  svg.append(lines); labels.forEach((f) => f());
  return svg;
}
function zoneStats(from, to) { const out = {}; M.shots(null, from, to).forEach((s) => { const z = s.zone || s.kind; out[z] ||= { made: 0, att: 0 }; out[z].made += +s.made; out[z].att += +s.att; }); return out; }

function shots(root) {
  let range = db.kv('shotRange', '30');
  const wrap = h('div');
  const draw = () => {
    const from = range === 'all' ? '0000' : addDays(today(), -(+range - 1));
    const stats = zoneStats(from, today());
    const recent = db.byDate('shot', true).slice(0, 12);
    wrap.replaceChildren(h('div.grid',
      h('div.card.span-7', h('div.row.between', { style: { marginBottom: '8px' } }, h('h3', 'Shot chart — tap a zone to log'), seg([['7', '7d'], ['30', '30d'], ['90', '90d'], ['all', 'All']], range, (v) => { range = v; db.setKV('shotRange', v); draw(); })), court(stats, (z) => logZone(z)),
        h('div.heat-legend', { style: { justifyContent: 'center' } }, 'FG%: none ', ...[0, 1, 2, 3, 4].map((i) => h('i', { style: { background: `var(--heat-${i})` } })), ' 60%+')),
      card('Zone breakdown', '📊', h('table.data-table', h('thead', h('tr', h('th', 'Zone'), h('th.num', 'Made'), h('th.num', 'Att'), h('th.num', '%'))), h('tbody', COURT_ZONES.map((z) => { const s = stats[z.id]; return h('tr', h('td', z.label), h('td.num', s?.made ?? 0), h('td.num', s?.att ?? 0), h('td.num', s?.att ? `${pct(s.made, s.att)}%` : '–')); }))), { span: 'span-5', collapsible: false }),
      card('Recent entries', '🕘', recent.length ? h('div.list', recent.map((s) => h('div.li', h('span.grow', `${fmtDate(s.date)} · ${COURT_ZONES.find((z) => z.id === s.zone)?.label || s.kind}`), h('b', `${s.made}/${s.att}`), h('button.icon-btn.sm', { 'aria-label': 'Delete entry', onclick: () => db.del(s.id) }, '✕')))) : h('div.empty', 'No shots logged yet.'), { span: 'span-12', collapsible: false })));
  };
  draw(); root.append(wrap);
}
function logZone(zone, date = today()) {
  const z = COURT_ZONES.find((x) => x.id === zone);
  const v = { made: '', att: 10, date };
  const made = h('input', { type: 'number', inputmode: 'numeric', value: v.made, oninput: (e) => (v.made = e.target.value) });
  const close = modal(`Log: ${z.label}`, h('div.stack', h('div.form-grid', field('Made', made), field('Attempted', h('input', { type: 'number', inputmode: 'numeric', value: v.att, oninput: (e) => (v.att = +e.target.value) })), field('Date', h('input', { type: 'date', value: date, oninput: (e) => (v.date = e.target.value) }))),
    h('div.row', ...[5, 10, 20, 25].map((n) => h('button.btn.sm', { onclick: (e) => { v.att = n; e.target.closest('.modal').querySelectorAll('input')[1].value = n; } }, `${n} att`)))), {
    foot: [h('button.btn.primary', { onclick: async () => { if (v.made === '' || +v.made > v.att) return toast('Enter makes (≤ attempts).', { icon: '✏️' }); await db.put({ type: 'shot', date: v.date, kind: z.kind, zone, made: +v.made, att: +v.att }); close(); toast(`${v.made}/${v.att} logged`, { icon: '🏀' }); } }, 'Save')] });
}
export const quickFT = () => logZone('ft');

// ---------- athletic tests ----------
function athletic(root) {
  root.append(h('div.row', { style: { marginBottom: '12px' } }, ...Object.entries(TESTS).map(([k, [l]]) => h('button.btn.sm', { onclick: () => logTest(k) }, `+ ${l}`))));
  root.append(h('div.grid', ...Object.entries(TESTS).map(([k, [l, u, lower]]) => {
    const pts = db.byDate('test').filter((t) => t.metric === k).map((t) => ({ x: t.date, y: +t.value }));
    const best = M.bestTest(k, lower); const first = M.firstTest(k);
    return h('div.card.span-6', h('div.row.between', h('h3', l), best ? h('span.chip.on', `best ${best.value}${u}${first && first.id !== best.id ? ` (${lower ? '' : '+'}${round(best.value - first.value, 2)} since first)` : ''}`) : null), lineChart({ title: lower ? 'Lower is better' : 'Higher is better', unit: u, series: [{ name: l, points: pts }], empty: `No ${l.toLowerCase()} tests yet. Test every 4–6 weeks, same conditions.` }));
  })), h('div.card', { style: { marginTop: '12px' } }, h('h3', 'Testing protocol'), h('ul.muted', h('li', 'Vertical: stand next to a wall, reach high (standing reach), then jump from both feet with an arm swing. Vertical = jump touch − standing reach. Best of 3.'), h('li', '20-yd sprint: friend times with a phone from your first movement. Best of 2, full rest.'), h('li', 'Test after a warm-up, rested, at the same time of day. Every 4–6 weeks is enough — progress is slow and that\'s normal.'))));
}
function logTest(k) {
  const [l, u] = TESTS[k]; const v = { value: '', date: today() };
  const close = modal(`Log ${l}`, h('div.form-grid', field(`Result (${u})`, h('input', { type: 'number', step: '0.01', oninput: (e) => (v.value = e.target.value) })), field('Date', h('input', { type: 'date', value: v.date, oninput: (e) => (v.date = e.target.value) }))), { foot: [h('button.btn.primary', { onclick: async () => { if (!v.value) return; await db.put({ type: 'test', metric: k, value: +v.value, date: v.date }); close(); toast('Test logged', { icon: '🚀' }); } }, 'Save')] });
}

// ---------- challenges ----------
function challenges(root) {
  const next = nextChallenges();
  root.append(card('Your next challenges', '🎯', next.length ? h('div.stack', next.map(chRow)) : h('div.empty', 'All current challenges passed — new ones unlock as levels rise.'), { collapsible: false, span: '' }));
  root.append(h('details.acc', { style: { marginTop: '12px' } }, h('summary', `All challenges (${CHALLENGES.length})`), h('div.stack', { style: { marginTop: '10px' } }, CHALLENGES.map(chRow))));
}
function chRow(c) {
  const res = challengeResults(c.id); const passes = res.filter((r) => challengePassed(c, r)).length;
  return h('div.li', h('div.grow', h('b', c.name), h('div.faint', { style: { fontSize: '12.5px' } }, `${SKILLS[c.skill]} · level ${c.level} · passed ${passes}/2${res.length ? ` · ${res.length} attempt${res.length > 1 ? 's' : ''}` : ''}`)), passes >= 2 ? chip('✓ complete', 'verified') : h('button.btn.sm', { onclick: () => logChallenge(c) }, 'Log attempt'));
}
function logChallenge(c) {
  const v = { value: '', pass: false };
  const input = c.metric === 'pass' ? h('div.row', h('button.btn', { onclick: () => save(true) }, '✓ Passed'), h('button.btn', { onclick: () => save(false) }, '✕ Not yet')) : field(`Result (${c.metric}${c.of ? ` of ${c.of}` : ''})`, h('input', { type: 'number', oninput: (e) => (v.value = e.target.value) }));
  const close = modal(c.name, h('div.stack', h('p.muted', `Target: ${c.metric === 'pass' ? 'complete it cleanly' : `${c.lowerBetter ? '≤' : '≥'} ${c.target}`}. Pass twice to level up.`), input), { foot: c.metric === 'pass' ? [] : [h('button.btn.primary', { onclick: () => save() }, 'Save')] });
  async function save(pass) {
    const r = { type: 'challenge', challengeId: c.id, date: today(), value: +v.value, pass: !!pass };
    r.passed = challengePassed(c, r); await db.put(r); close();
    toast(r.passed ? 'Passed! 🔥' : 'Logged. Every attempt builds the skill.', { icon: r.passed ? '🏆' : '💪' });
  }
}

function drills(root) {
  root.append(...Object.entries(SKILLS).map(([k, l]) => h('details.acc', h('summary', `${l} (${DRILLS.filter((d) => d.skill === k).length})`), h('div.list', DRILLS.filter((d) => d.skill === k).map((d) => h('div.li', h('div.grow', h('b', d.name), h('div.muted', { style: { fontSize: '13px' } }, d.how)), chip(`L${d.level}`), chip(`${d.mins}m`)))))));
}
