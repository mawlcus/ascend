// Interactive calendar: day / week / month / year views with verified school dates.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, parse, iso, weekStart, DAYS, MONTHS, dow, fmtTime, toMin } from './util.js';
import { card, seg, modal, statusChip, chip, toast } from './ui.js';
import { planDay } from './eng-planner.js';
import { SOURCES, BELL } from './data-school.js';
import { blockRow, eventEditor } from './view-shared.js';
import { exportRange } from './ics.js';
import { modePicker } from './view-today.js';
import { go } from './app.js';

export async function render(root, [view = db.kv('calView', 'month'), date = today()]) {
  const set = (v, d) => go(`calendar/${v}/${d}`);
  const step = { day: 1, week: 7 }[view];
  const move = (n) => {
    if (step) return set(view, addDays(date, n * step));
    const d = parse(date); if (view === 'month') d.setMonth(d.getMonth() + n, 1); else d.setFullYear(d.getFullYear() + n); set(view, iso(d));
  };
  const title = view === 'day' ? fmtDate(date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) : view === 'week' ? `Week of ${fmtDate(weekStart(date), { month: 'long', day: 'numeric' })}` : view === 'month' ? `${MONTHS[parse(date).getMonth()]} ${parse(date).getFullYear()}` : `${parse(date).getFullYear()}`;
  root.append(h('div.topbar',
    h('div.grow', h('h1', title), h('div.sub', 'School dates: ', chip('✓ verified', 'verified'), ' from Jeffco/RVHS · ', chip('likely — confirm', 'likely'), ' · ', chip('entered by you', 'user'))),
    seg([['day', 'Day'], ['week', 'Week'], ['month', 'Month'], ['year', 'Year']], view, (v) => { db.setKV('calView', v); set(v, date); }),
    h('div.row', h('button.icon-btn', { 'aria-label': 'Previous', onclick: () => move(-1) }, '‹'), h('button.btn.sm', { onclick: () => set(view, today()) }, 'Today'), h('button.icon-btn', { 'aria-label': 'Next', onclick: () => move(1) }, '›')),
    h('button.btn.primary', { onclick: () => eventEditor({}, date) }, '+ Event')));
  if (view === 'day') dayView(root, date);
  else if (view === 'week') weekView(root, date);
  else if (view === 'year') yearView(root, date);
  else monthView(root, date);
}

function dayView(root, date) {
  const p = planDay(date);
  const items = st.schoolItems(date);
  const dt = db.kv('dayTypes', {})[date];
  const typeSel = h('select', { onchange: async (e) => { const m = { ...db.kv('dayTypes', {}) }; if (e.target.value) m[date] = e.target.value; else delete m[date]; await db.setKV('dayTypes', m); } },
    h('option', { value: '' }, 'Automatic'), ...Object.entries(BELL).map(([k, b]) => h('option', { value: k, selected: dt === k }, b.name)), h('option', { value: 'none', selected: dt === 'none' }, 'No school (e.g., snow day)'));
  root.append(h('div.grid',
    card('Personalized schedule', '🗓', [h('div.row', { style: { marginBottom: '8px' } }, h('button.mode-pill', { onclick: () => modePicker(date, p) }, st.MODES[p.mode].icon, ' ', st.MODES[p.mode].label, ' ▾'), h('span.muted', p.autoWhy)), h('div.timeline', p.blocks.map((b) => blockRow(date, b))), ...p.notes.map((n) => h('p.faint', { style: { fontSize: '13px' } }, n.text))], { span: 'span-8', collapsible: false, actions: [h('button.btn.sm', { onclick: () => toast(`${exportRange(date, date, { includeEvents: true })} items exported`, { icon: '⬇️' }) }, '⬇️ Day .ics')] }),
    h('div.span-4.stack',
      card('School calendar', '🏫', [items.length ? h('div.list', items.map((it) => h('div.li', h('div.grow', it.label, h('div.faint', { style: { fontSize: '12px' } }, SOURCES[it.src]?.label || '')), statusChip(it.status)))) : h('div.muted', st.isSchoolDay(date) ? 'Regular school day.' : 'No school.'),
        p.bell ? h('div', { style: { marginTop: '10px' } }, h('b', p.bell.name), h('div.list', p.bell.periods.map(([n, a, b]) => h('div.li', h('span.grow', n), h('span.muted', `${fmtTime(a)}–${fmtTime(b)}`)))), h('div.row', { style: { marginTop: '6px' } }, statusChip('verified'), h('span.faint', { style: { fontSize: '12px' } }, 'bell times'), p.bell.confirmed === 'likely' ? statusChip('likely') : statusChip(p.bell.confirmed), h('span.faint', { style: { fontSize: '12px' } }, 'day rotation'))) : null,
        h('label.field', { style: { marginTop: '10px' } }, 'Day type override', typeSel)], { collapsible: false, span: '' }),
      card('Your events', '📌', [st.eventsOn(date).length ? h('div.list', st.eventsOn(date).map((e) => h('div.li', { style: { cursor: 'pointer' }, onclick: () => eventEditor(db.get(e.id)) }, h('div.grow', h('b', e.title), h('div.faint', e.start ? `${fmtTime(e.start)}–${fmtTime(e.end)}` : 'All day', e.recur ? ' · repeats' : '')), statusChip('user')))) : h('div.empty', 'No events.'),
        h('div.row', ...[['practice', '🏀 Practice'], ['ski', '🎿 Ski trip'], ['friends', '🧑‍🤝‍🧑 Friends'], ['free', '🛋️ Block free time']].map(([c, l]) => h('button.btn.sm', { onclick: () => eventEditor({ cat: c, title: l.slice(3), ...(c === 'ski' ? { start: '', end: '' } : {}) }, date) }, l)))], { collapsible: false, span: '' }))));
}

function monthView(root, date) {
  const first = parse(date); first.setDate(1);
  const start = weekStart(iso(first));
  const grid = h('div.cal-month', ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => h('div.cal-dow', d)));
  const m = first.getMonth();
  const dues = db.all('assignment', (a) => !a.done);
  for (let i = 0; i < 42; i++) {
    const d = addDays(start, i); const dd = parse(d);
    if (i === 35 && dd.getMonth() !== m) break;
    const school = st.schoolItems(d); const evs = st.eventsOn(d); const due = dues.filter((a) => a.due === d);
    const ns = !st.isSchoolDay(d) && dow(d) % 6 !== 0 && school.some((x) => x.noSchool);
    const mo = st.modeOverride(d);
    const cell = h(`div.cal-day${dd.getMonth() !== m ? '.out' : ''}${d === today() ? '.today' : ''}${ns ? '.noschool' : ''}`, { onclick: () => go(`calendar/day/${d}`),
      ondragover: (e) => { e.preventDefault(); cell.classList.add('dragover'); }, ondragleave: () => cell.classList.remove('dragover'),
      ondrop: async (e) => { e.preventDefault(); cell.classList.remove('dragover'); const id = e.dataTransfer.getData('text/plain'); const ev = db.get(id); if (ev && !ev.recur) { ev.date = d; await db.put(ev); toast(`Moved "${ev.title}" to ${fmtDate(d)}`, { icon: '📅' }); } else if (ev) toast('Repeating events: open the event to change the series.', { icon: 'ℹ️' }); } },
      h('div.cal-num', h('span', dd.getDate()), mo ? h('span', { title: st.MODES[mo].label }, st.MODES[mo].icon) : null),
      ...school.filter((x) => !(x.kind === 'summer' && dd.getDate() !== 1 && d !== school[0]?.from)).slice(0, 2).map((x) => h(`div.cal-ev.school${x.status === 'verified' ? '.verified' : ''}`, { title: `${x.label} (${x.status})` }, x.label)),
      ...evs.slice(0, 3).map((e) => h(`div.cal-ev.cat-${e.cat}`, { draggable: !e.recur, title: e.title, ondragstart: (x) => { x.stopPropagation(); x.dataTransfer.setData('text/plain', e.id); } }, `${e.start ? fmtTime(e.start).replace(':00', '') + ' ' : ''}${e.title}`)),
      ...due.slice(0, 2).map((a) => h('div.cal-ev.cat-study', { title: `Due: ${a.title}` }, `📘 ${a.title}`)));
    grid.append(cell);
  }
  root.append(h('div.card', grid, h('p.faint', { style: { fontSize: '12.5px', marginTop: '10px' } }, 'Tap a day to open its personalized schedule. On desktop, drag one-time events between days. Striped days = no school.')));
}

function weekView(root, date) {
  const ws = weekStart(date); const H0 = 6, H1 = 24, PX = 44;
  const g = h('div.week-grid');
  const hours = h('div', h('div.week-head', ' '), h('div', { style: { position: 'relative', height: `${(H1 - H0) * PX}px` } }, ...Array.from({ length: H1 - H0 }, (_, i) => h('div.hour-lbl', { style: { position: 'absolute', top: `${i * PX - 6}px`, right: 0 } }, fmtTime((H0 + i) * 60).replace(':00', '')))));
  g.append(hours);
  for (let i = 0; i < 7; i++) {
    const d = addDays(ws, i); const p = planDay(d);
    const col = h('div.week-col', { style: { height: `${(H1 - H0) * PX}px`, background: d === today() ? 'color-mix(in srgb, var(--accent) 6%, transparent)' : '' } });
    for (let k = 1; k < H1 - H0; k++) col.append(h('div', { style: { position: 'absolute', left: 0, right: 0, top: `${k * PX}px`, borderTop: '1px solid var(--line)' } }));
    p.blocks.filter((b) => b.cat !== 'travel' && b.key !== 'sleep').forEach((b) => {
      const top = Math.max(0, (b.start / 60 - H0) * PX), ht = Math.max(14, ((Math.min(b.end, H1 * 60) - b.start) / 60) * PX - 2);
      col.append(h(`div.wb.cat-${b.cat}`, { style: { top: `${top}px`, height: `${ht}px`, opacity: b.free ? 0.45 : b.status ? 0.5 : 1 }, title: `${fmtTime(b.start)} ${b.title}`, onclick: () => go(`calendar/day/${d}`) }, b.title));
    });
    g.append(h('div', h('div.week-head', { onclick: () => go(`calendar/day/${d}`) }, `${DAYS[dow(d)]} ${parse(d).getDate()} ${st.MODES[p.mode].icon}`), col));
  }
  root.append(h('div.card', h('div.row', { style: { marginBottom: '10px' } }, h('button.btn.sm', { onclick: () => toast(`${exportRange(ws, addDays(ws, 6), { includeEvents: true })} items exported`, { icon: '⬇️' }) }, '⬇️ Export week (.ics)'), h('span.faint', 'Each week is generated fresh from your data, mode, and recovery.')), g));
}

function yearView(root, date) {
  const y = parse(date).getFullYear();
  const startM = parse(date).getMonth() >= 7 ? 7 : -5; // school year Aug–Jul
  const wrap = h('div.cal-year');
  const evDays = new Set(); db.all('event').forEach((e) => evDays.add(e.date));
  for (let k = 0; k < 12; k++) {
    const f = new Date(y, startM + k, 1); const m = f.getMonth();
    const mm = h('div.mm', ...['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x) => h('span.faint', x)));
    const pad = (f.getDay() + 6) % 7; for (let i = 0; i < pad; i++) mm.append(h('span'));
    for (let d = new Date(f); d.getMonth() === m; d.setDate(d.getDate() + 1)) {
      const s = iso(d); const items = st.schoolItems(s);
      const cls = [s === today() ? 'td' : '', items.some((x) => x.kind === 'exam') ? 'ex' : '', !st.isSchoolDay(s) && items.some((x) => x.noSchool) ? 'ns' : '', evDays.has(s) ? 'us' : ''].filter(Boolean).join('.');
      mm.append(h(`span${cls ? '.' + cls : ''}`, { title: items.map((x) => x.label).join(', '), onclick: () => go(`calendar/day/${s}`) }, d.getDate()));
    }
    wrap.append(h('div.card.mini-month', h('h3', { style: { marginBottom: '6px', cursor: 'pointer' }, onclick: () => go(`calendar/month/${iso(f)}`) }, `${MONTHS[m]} ${f.getFullYear()}`), mm));
  }
  root.append(wrap, h('div.card', { style: { marginTop: '14px' } }, h('h3', 'Legend & sources'), h('p.muted', 'Gray = no school (holiday, break, staff day) · blue = exams/finals/AP/SAT · underline = your events · purple = today.'),
    h('div.list', Object.values(SOURCES).map((s) => h('div.li', h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.label)))),
    h('p.faint', { style: { fontSize: '12.5px' } }, 'Snow make-up days (Feb 12, Mar 29, Apr 30 2027) are shown as no-school; if Jeffco calls a make-up, set that day type in Day view. Silver/White/Blue weekday rotation is the usual pattern — override any day that differs.')));
}
