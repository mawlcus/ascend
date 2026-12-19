// Academic center: classes, assignments, grades, test countdowns, study timer, flashcards, study plan.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, diffDays, weekStart, round } from './util.js';
import { card, modal, toast, kpi, chip, field, seg, confirmBox } from './ui.js';
import { studyFor } from './eng-planner.js';
import * as M from './eng-metrics.js';
import { lineChart, barChart } from './charts.js';
import { go } from './app.js';

const COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];

export async function render(root, [tab = 'overview', arg]) {
  root.append(h('div.topbar', h('div.grow', h('h1', 'Study'), h('div.sub', 'Assignments, grades, and a spaced study plan built from your deadlines')),
    h('button.btn', { onclick: () => classEditor() }, '+ Class'), h('button.btn.primary', { onclick: () => assignmentEditor() }, '+ Assignment / test')));
  root.append(h('div.tabs', [['overview', 'Overview'], ['plan', 'Study plan'], ['grades', 'Grades'], ['timer', 'Focus timer'], ['cards', 'Flashcards'], ['review', 'Weekly review']].map(([k, l]) => h(`button${tab === k ? '.on' : ''}`, { onclick: () => go(`study/${k}`) }, l))));
  ({ overview, plan, grades, timer, cards, review }[tab] || overview)(root, arg);
}

function overview(root) {
  const d = today(); const classes = db.all('class').sort((a, b) => (a.period || 0) - (b.period || 0));
  const up = db.all('assignment', (a) => !a.done && a.due >= d).sort((a, b) => a.due.localeCompare(b.due));
  const tests = up.filter((a) => ['test', 'exam', 'quiz'].includes(a.kind));
  const miss = M.missing();
  root.append(h('div.kpis', { style: { marginBottom: '14px' } }, kpi('Est. GPA', M.gpa() ?? '–'), kpi('Due in 7 days', up.filter((a) => diffDays(d, a.due) <= 7).length), kpi('Missing', miss.length), kpi('Study this week', `${M.studyMinutes(weekStart(d), d)} min`)));
  root.append(h('div.grid',
    card('Test countdowns', '⏳', tests.length ? h('div.list', tests.slice(0, 6).map((t) => h('div.li', h('div', { style: { fontSize: '26px', fontWeight: 800, minWidth: '56px', textAlign: 'center' } }, diffDays(d, t.due), h('div.faint', { style: { fontSize: '11px', fontWeight: 500 } }, 'days')), h('div.grow', h('b', t.title), h('div.faint', `${db.get(t.classId)?.name || ''} · ${t.kind} · ${fmtDate(t.due)}`))))) : h('div.empty', 'No tests entered. Add one and the coach spaces review sessions before it.'), { span: 'span-5', collapsible: false }),
    card('Assignments', '📋', [up.length || miss.length ? h('div.list', [...miss.map((a) => aRow(a, true)), ...up.map((a) => aRow(a))]) : h('div.empty', 'Nothing due. Nice.')], { span: 'span-7', collapsible: false }),
    card('Classes', '🏫', classes.length ? h('div.grid', classes.map((c) => { const g = M.classGrade(c.id); return h('div.card.span-4', { style: { borderLeft: `4px solid ${c.color}`, cursor: 'pointer' }, onclick: () => classDash(c) }, h('div.row.between', h('b', c.name), h('span', { style: { fontSize: '22px', fontWeight: 800 } }, g != null ? `${g}%` : '–')), h('div.faint', `${c.period ? 'P' + c.period + ' · ' : ''}${c.teacher || ''} · ${M.letter(g)}`), h('div.faint', { style: { fontSize: '12px' } }, `${db.all('assignment', (a) => a.classId === c.id && !a.done).length} open`)); })) : h('div.empty', 'Add your classes (name, period, teacher). Grades and assignments link to them.'), { span: 'span-12', collapsible: false })));
}
function aRow(a, missing = false) {
  const cls = db.get(a.classId);
  return h('div.li', h(`button.check${a.done ? '.on' : ''}`, { 'aria-label': 'Mark complete', onclick: async () => { a.done = !a.done; a.doneDate = today(); await db.put(a); if (a.done) toast('Marked complete ✅', { icon: '📘' }); } }, '✓'),
    h('div.grow', { style: { cursor: 'pointer' }, onclick: () => assignmentEditor(a) }, h('b', a.title), h('div.faint', { style: { fontSize: '12.5px' } }, `${cls?.name || 'No class'} · ${a.kind} · due ${fmtDate(a.due)}${a.estMin ? ` · ~${a.estMin} min` : ''}`)),
    missing ? chip('missing', 'likely') : chip(diffDays(today(), a.due) === 0 ? 'today' : `${diffDays(today(), a.due)}d`), a.priority === 'high' ? chip('high') : null);
}

export function classEditor(c = {}) {
  const v = { name: '', period: '', teacher: '', color: COLORS[db.all('class').length % COLORS.length], weighted: false, weights: {}, ...structuredClone(c) };
  let wtxt = Object.entries(v.weights || {}).map(([k, w]) => `${k}:${w}`).join(', ');
  const close = modal(c.id ? 'Edit class' : 'New class', h('div.stack', h('div.form-grid',
    field('Class name', h('input', { value: v.name, placeholder: 'AP Physics 1', oninput: (e) => (v.name = e.target.value) })),
    field('Period', h('input', { type: 'number', value: v.period, oninput: (e) => (v.period = +e.target.value) })),
    field('Teacher', h('input', { value: v.teacher, oninput: (e) => (v.teacher = e.target.value) })),
    field('Color', h('input', { type: 'color', value: v.color, style: { padding: '4px', minHeight: '42px' }, oninput: (e) => (v.color = e.target.value) }))),
    h('label.row', h('input.toggle', { type: 'checkbox', checked: v.weighted, onchange: (e) => (v.weighted = e.target.checked) }), 'Weighted class (AP/Honors, +1 GPA)'),
    field('Grade categories & weights (optional)', h('input', { value: wtxt, placeholder: 'Tests:50, Homework:20, Labs:30', oninput: (e) => (wtxt = e.target.value) }), 'Leave blank for points-based grading.')), {
    foot: [c.id ? h('button.btn.danger', { onclick: async () => { if (await confirmBox('Delete class?', 'Assignments and grades stay but lose their class link.', 'Delete', true)) { await db.del(c.id); close(); } } }, 'Delete') : null,
      h('button.btn.primary', { onclick: async () => { if (!v.name) return; v.weights = Object.fromEntries(wtxt.split(',').map((x) => x.split(':').map((y) => y.trim())).filter(([k, w]) => k && +w).map(([k, w]) => [k, +w])); await db.put({ ...v, type: 'class' }); close(); } }, 'Save')].filter(Boolean) });
}

export function assignmentEditor(a = {}) {
  const classes = db.all('class');
  const v = { title: '', classId: classes[0]?.id || '', kind: 'homework', due: addDays(today(), 2), estMin: 30, priority: 'normal', done: false, ...structuredClone(a) };
  const close = modal(a.id ? 'Edit assignment' : 'New assignment / test', h('div.stack',
    field('Title', h('input', { value: v.title, placeholder: 'Unit 4 test, Lab report…', oninput: (e) => (v.title = e.target.value) })),
    h('div.form-grid',
      field('Class', h('select', { onchange: (e) => (v.classId = e.target.value) }, h('option', { value: '' }, '—'), classes.map((c) => h('option', { value: c.id, selected: c.id === v.classId }, c.name)))),
      field('Type', h('select', { onchange: (e) => (v.kind = e.target.value) }, ['homework', 'project', 'quiz', 'test', 'exam'].map((k) => h('option', { value: k, selected: k === v.kind }, k)))),
      field('Due date', h('input', { type: 'date', value: v.due, oninput: (e) => (v.due = e.target.value) })),
      field('Estimated minutes', h('input', { type: 'number', value: v.estMin, oninput: (e) => (v.estMin = +e.target.value) }), 'For homework/projects'),
      field('Priority', h('select', { onchange: (e) => (v.priority = e.target.value) }, ['normal', 'high'].map((k) => h('option', { value: k, selected: k === v.priority }, k))))),
    h('p.faint', { style: { fontSize: '12.5px' } }, 'Tests get spaced review sessions (e.g., 5, 3 and 1 day before). Homework is split across the days before it\'s due. Exams: 7, 5, 3, 2, 1 days before.')), {
    foot: [a.id ? h('button.btn.danger', { onclick: async () => { await db.del(a.id); close(); } }, 'Delete') : null, h('button.btn.primary', { onclick: async () => { if (!v.title) return toast('Add a title', { icon: '✏️' }); await db.put({ ...v, type: 'assignment' }); close(); toast('Saved — study sessions scheduled.', { icon: '📘' }); } }, 'Save')].filter(Boolean) });
}

function classDash(c) {
  const grades = db.byDate('grade').filter((g) => g.classId === c.id);
  let running = []; const series = grades.map((g, i) => { running.push(g); const pctv = round((running.reduce((t, x) => t + +x.score, 0) / running.reduce((t, x) => t + +x.max, 0)) * 100, 1); return { x: g.date, y: pctv }; });
  const close = modal(c.name, h('div.stack',
    h('div.kpis', kpi('Current grade', M.classGrade(c.id) != null ? `${M.classGrade(c.id)}% (${M.letter(M.classGrade(c.id))})` : '–'), kpi('Open assignments', db.all('assignment', (a) => a.classId === c.id && !a.done).length)),
    lineChart({ title: 'Running grade %', unit: '%', series: [{ name: c.name, points: series }] }),
    h('div.list', db.all('assignment', (a) => a.classId === c.id).sort((a, b) => b.due.localeCompare(a.due)).slice(0, 10).map((a) => aRow(a, !a.done && a.due < today()))),
    h('div.row', h('button.btn', { onclick: () => { close(); gradeEditor({ classId: c.id }); } }, '+ Grade'), h('button.btn', { onclick: () => { close(); classEditor(c); } }, 'Edit class'))), { wide: true });
}

export function gradeEditor(g = {}) {
  const classes = db.all('class'); const v = { classId: classes[0]?.id, label: '', score: '', max: 100, cat: '', date: today(), ...g };
  const close = modal('Add grade', h('div.form-grid',
    field('Class', h('select', { onchange: (e) => (v.classId = e.target.value) }, classes.map((c) => h('option', { value: c.id, selected: c.id === v.classId }, c.name)))),
    field('What', h('input', { value: v.label, placeholder: 'Quiz 3', oninput: (e) => (v.label = e.target.value) })),
    field('Score', h('input', { type: 'number', oninput: (e) => (v.score = +e.target.value) })), field('Out of', h('input', { type: 'number', value: v.max, oninput: (e) => (v.max = +e.target.value) })),
    field('Category', h('input', { value: v.cat, placeholder: 'Tests', oninput: (e) => (v.cat = e.target.value) })), field('Date', h('input', { type: 'date', value: v.date, oninput: (e) => (v.date = e.target.value) }))),
  { foot: [h('button.btn.primary', { onclick: async () => { if (v.score === '' || !v.classId) return toast('Need class and score', { icon: '✏️' }); await db.put({ ...v, type: 'grade' }); close(); } }, 'Save')] });
}

function plan(root) {
  const s = st.settings();
  root.append(h('p.muted', 'Generated from your deadlines and daily caps (adjust caps in Settings). Exam weeks get more time automatically; optional training gets shorter.'));
  for (let i = 0; i < 10; i++) {
    const d = addDays(today(), i); const cap = st.isSchoolDay(d) ? s.studyCap.school : s.studyCap.weekend;
    const sp = studyFor(d, cap);
    root.append(h('div.card', { style: { marginBottom: '10px' } }, h('div.row.between', h('b', fmtDate(d, { weekday: 'long', month: 'short', day: 'numeric' })), chip(`${sp.minutes}/${cap} min`)),
      sp.tasks.length ? h('div.list', sp.tasks.map((t) => h('div.li', h('div.grow', h('b', t.title), h('div.faint', { style: { fontSize: '12.5px' } }, t.method)), chip(`${t.minutes}m`), i === 0 ? h('button.btn.xs', { onclick: () => go(`study/timer/${t.aid}`) }, '▶ Start') : null))) : h('div.faint', 'Nothing scheduled — free evening.'),
      sp.overflow.length ? h('div.faint', { style: { fontSize: '12px' } }, `Over cap, moved later: ${sp.overflow.map((t) => t.title).join(', ')}`) : null));
  }
}

function grades(root) {
  const classes = db.all('class');
  const all = db.byDate('grade', true);
  root.append(h('div.row', { style: { marginBottom: '12px' } }, h('button.btn.primary', { onclick: () => gradeEditor() }, '+ Add grade')));
  root.append(h('div.grid', h('div.card.span-8', lineChart({ title: 'Grade trends (running %)', unit: '%', series: classes.slice(0, 3).map((c, i) => { const g = db.byDate('grade').filter((x) => x.classId === c.id); const run = []; return { name: c.name, slot: i, points: g.map((x) => { run.push(x); return { x: x.date, y: round((run.reduce((t, z) => t + +z.score, 0) / run.reduce((t, z) => t + +z.max, 0)) * 100, 1) }; }) }; }).filter((s) => s.points.length), empty: 'Add grades to see trends (top 3 classes shown; each class has its own chart in its dashboard).' })),
    card('Current grades', '🎓', classes.length ? h('div.list', classes.map((c) => h('div.li', { style: { cursor: 'pointer' }, onclick: () => classDash(c) }, h('i', { style: { width: '10px', height: '10px', borderRadius: '3px', background: c.color } }), h('span.grow', c.name), h('b', M.classGrade(c.id) != null ? `${M.classGrade(c.id)}% ${M.letter(M.classGrade(c.id))}` : '–')))) : h('div.empty', 'No classes yet.'), { span: 'span-4', collapsible: false }),
    card('All grades', '📒', all.length ? h('table.data-table', h('thead', h('tr', h('th', 'Date'), h('th', 'Class'), h('th', 'Item'), h('th.num', 'Score'), h('th'))), h('tbody', all.map((g) => h('tr', h('td', fmtDate(g.date)), h('td', db.get(g.classId)?.name || ''), h('td', g.label), h('td.num', `${g.score}/${g.max}`), h('td', h('button.icon-btn.sm', { 'aria-label': 'Delete grade', onclick: () => db.del(g.id) }, '✕')))))) : h('div.empty', 'No grades yet.'), { span: 'span-12', collapsible: false })));
}

let tInt;
function timer(root, aid) {
  const open = db.all('assignment', (a) => !a.done);
  const v = { aid: aid || open[0]?.id || '', mins: 25, left: 25 * 60, running: false, start: null };
  const disp = h('div.timer', '25:00');
  const show = () => (disp.textContent = `${String(Math.floor(v.left / 60)).padStart(2, '0')}:${String(v.left % 60).padStart(2, '0')}`);
  const btn = h('button.btn.primary', { onclick: () => toggle() }, '▶ Start');
  const toggle = () => { v.running = !v.running; btn.textContent = v.running ? '❚❚ Pause' : '▶ Resume'; clearInterval(tInt); if (v.running) tInt = setInterval(() => { v.left--; show(); if (v.left <= 0) { clearInterval(tInt); finish(); } }, 1000); };
  const finish = async () => { const m = Math.round((v.mins * 60 - v.left) / 60); if (m < 1) return; await db.put({ type: 'study', date: today(), minutes: m, aid: v.aid }); navigator.vibrate?.([200, 100, 200]); toast(`${m} min logged. Take a 5-minute break 🧠`, { icon: '⏱' }); v.left = v.mins * 60; v.running = false; btn.textContent = '▶ Start'; show(); };
  root.append(h('div.grid', h('div.card.span-6', h('div.stack',
    field('Working on', h('select', { onchange: (e) => (v.aid = e.target.value) }, h('option', { value: '' }, 'General study'), h('option', { value: 'cards', selected: v.aid === 'cards' }, 'Flashcards'), open.map((a) => h('option', { value: a.id, selected: a.id === v.aid }, a.title)))),
    seg([['25', '25 min'], ['45', '45 min'], ['15', '15 min']], '25', (m) => { v.mins = +m; v.left = v.mins * 60; show(); }), disp,
    h('div.row', { style: { justifyContent: 'center' } }, btn, h('button.btn', { onclick: () => { clearInterval(tInt); finish(); } }, '■ Stop & log'))),
  ), card('Study technique', '🧠', h('ul.muted', h('li', 'Retrieval practice: close the notes and write what you remember, then check. Beats rereading.'), h('li', 'Spacing: shorter sessions across several days > one long cram.'), h('li', 'Interleave problem types in math/physics.'), h('li', 'Phone in another room. Every 20 min, look 20 ft away for 20 s.')), { span: 'span-6', collapsible: false })));
  manual(root);
  return () => clearInterval(tInt);
}
function manual(root) { const v = { minutes: 30 }; root.append(h('div.card', { style: { marginTop: '12px' } }, h('div.row', h('b', 'Log study time manually'), h('input', { type: 'number', value: 30, style: { width: '90px' }, oninput: (e) => (v.minutes = +e.target.value) }), h('span', 'min'), h('button.btn.sm', { onclick: async () => { await db.put({ type: 'study', date: today(), minutes: v.minutes }); toast('Logged', { icon: '📘' }); } }, 'Log')))); }

// Leitner spaced repetition: boxes 1..5 -> intervals 1,2,4,8,16 days
const INTERVALS = [1, 2, 4, 8, 16];
function cards(root) {
  const classes = db.all('class'); const due = db.all('card', (c) => (c.due || '0000') <= today());
  const add = { front: '', back: '', classId: classes[0]?.id || '' };
  root.append(h('div.grid',
    card(`Review (${due.length} due)`, '🃏', due.length ? h('button.btn.primary', { onclick: () => reviewSession(due) }, `▶ Start review (${due.length})`) : h('div.empty', 'Nothing due. Cards come back on a spaced schedule: 1, 2, 4, 8, 16 days.'), { span: 'span-6', collapsible: false }),
    card('Add card', '➕', h('div.stack', field('Class', h('select', { onchange: (e) => (add.classId = e.target.value) }, h('option', { value: '' }, '—'), classes.map((c) => h('option', { value: c.id }, c.name)))), field('Question / prompt', h('textarea', { oninput: (e) => (add.front = e.target.value) })), field('Answer', h('textarea', { oninput: (e) => (add.back = e.target.value) })), h('button.btn', { onclick: async () => { if (!add.front || !add.back) return; await db.put({ type: 'card', ...add, box: 1, due: today() }); toast('Card added', { icon: '🃏' }); } }, 'Add card')), { span: 'span-6', collapsible: false }),
    card(`All cards (${db.all('card').length})`, '🗂', h('div.list', db.all('card').slice(0, 60).map((c) => h('div.li', h('span.grow', c.front), chip(`box ${c.box}`), chip(fmtDate(c.due)), h('button.icon-btn.sm', { 'aria-label': 'Delete card', onclick: () => db.del(c.id) }, '✕')))), { span: 'span-12', id: 'allcards' })));
}
function reviewSession(list) {
  let i = 0; const body = h('div.stack');
  const draw = () => {
    if (i >= list.length) { body.replaceChildren(h('div.empty', `Done! ${list.length} cards reviewed. 🧠`)); return; }
    const c = list[i]; let shown = false;
    const ans = h('div.card', { style: { display: 'none' } }, c.back);
    body.replaceChildren(h('div.faint', `${i + 1} / ${list.length} · ${db.get(c.classId)?.name || ''}`), h('div.card', h('h3', c.front)), ans,
      h('div.row', h('button.btn', { onclick: () => { ans.style.display = ''; shown = true; } }, 'Show answer'), h('button.btn.danger', { onclick: () => grade(false) }, '✕ Missed'), h('button.btn.primary', { onclick: () => grade(true) }, '✓ Got it')));
    async function grade(ok) { c.box = ok ? Math.min(5, (c.box || 1) + 1) : 1; c.due = addDays(today(), INTERVALS[c.box - 1]); await db.put(c); await db.setKV('cardReviews', db.kv('cardReviews', 0) + 1); i++; draw(); }
  };
  draw(); modal('Flashcard review', body);
}

function review(root) {
  const ws = weekStart(today()); const weeks = Array.from({ length: 8 }, (_, i) => addDays(ws, -7 * (7 - i)));
  root.append(h('div.grid',
    h('div.card.span-8', barChart({ title: 'Study minutes per week', unit: ' min', bars: weeks.map((w) => ({ label: fmtDate(w, { month: 'numeric', day: 'numeric' }), value: M.studyMinutes(w, addDays(w, 6)) })) })),
    card('This week', '📊', h('div.stack', h('div.kpis', kpi('Completed', db.all('assignment', (a) => a.done && a.doneDate >= ws).length), kpi('Missing', M.missing().length), kpi('Minutes', M.studyMinutes(ws, today()))),
      h('p.muted', M.missing().length ? `Missing: ${M.missing().map((a) => a.title).join(', ')}. Talk to the teacher — late work usually beats a zero.` : 'No missing work. 👏'),
      h('p.muted', `Next week: ${M.upcomingTests(addDays(ws, 7), 6).length} tests/quizzes scheduled.`)), { span: 'span-4', collapsible: false })));
}
