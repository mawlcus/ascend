// "You" — one simple list of every area, each with a live one-line status. Everything advanced lives behind these.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays } from './util.js';
import { planDay } from './eng-planner.js';
import * as M from './eng-metrics.js';
import { go } from './app.js';

export async function render(root) {
  const d = today(); const p = planDay(d);
  const safe = (fn) => { try { return fn(); } catch { return ''; } };
  const ft = M.recentPct('ft', 100);
  const due = db.all('assignment', (a) => !a.done && a.due >= d && a.due <= addDays(d, 7)).length;
  const goals = db.all('goal', (g) => g.status === 'active').length;
  const proposed = db.all('goal', (g) => g.status === 'proposed').length;
  const skin = M.skinConsistency(addDays(d, -29), d);
  const rows = [
    ['calendar', '🗓', 'Calendar', 'Any day, school dates, add plans with friends'],
    ['train', '🏋️', 'Workouts & lifts', safe(() => (p.session && !p.session.recovery ? `Today: ${p.session.icon} ${p.session.name}` : `Your split · ${p.phase.name}`))],
    ['hoops', '🏀', 'Basketball drills', safe(() => (p.hoops ? `Today: ${p.hoops.label} · ${p.hoops.minutes} min` : 'Your week, phases, drill library'))],
    ['glow', '✨', 'Looks plan', 'Skin, face, teeth, hair — what works and what to skip'],
    ['fuel', '🥗', 'Food', safe(() => `Today: ${Object.values(p.meals).slice(0, 2).map((m) => m.name).join(', ')}`)],
    ['study', '📘', 'School', `${due} due this week`],
    ['alerts', '🔔', 'Phone reminders', 'Send your week to Apple or Google Calendar'],
    ['settings', '⚙️', 'Settings & backup', db.kv('lastBackup') ? `Last backup ${db.kv('lastBackup')}` : 'Back up your data'],
  ];
  const extra = [['care', '🧴', 'Skin & grooming details'], ['stats', '📊', 'Detailed stats'], ['coaches', '🧭', 'Coaches'], ['goals', '🎯', 'All goals'], ['library', '📚', 'Research library'], ['dashboard', '▦', 'Old dashboard']];
  root.append(h('div.now-head', h('div.grow', h('h1', 'More'), h('div.sub', 'Your day runs itself from Today — this is just if you want to look around.'))));
  root.append(h('div.hub', rows.map(([id, ic, label, sub]) => h('a.hub-row', { href: `#/${id}` }, h('span.hub-ico', ic), h('div.grow', h('b', label), h('div.faint', sub)), h('span.chev', '›')))));
  root.append(h('details.card', { style: { marginTop: '12px' } }, h('summary', h('b', 'More tools')), h('div.hub', extra.map(([id, ic, label]) => h('a.hub-row', { href: `#/${id}` }, h('span.hub-ico', ic), h('div.grow', h('b', label)), h('span.chev', '›'))))));
}
// The "+" button: log anything in one or two taps.
export function openLog() {
  return import('./ui.js').then(({ modal }) => {
    const d = today();
    const item = (ic, label, fn) => h('button.log-item', { onclick: async () => { close(); await fn(); } }, h('span.ico', ic), label);
    const close = modal('Log something', h('div.log-grid',
      item('🏋️', 'Workout / lifts', () => go(`train/session/${d}`)),
      item('🏀', 'Free throws', async () => (await import('./view-hoops.js')).quickFT()),
      item('🎯', 'Shots by spot', () => go('hoops/shots')),
      item('📝', 'Homework / test', async () => (await import('./view-study.js')).assignmentEditor()),
      item('💯', 'Grade', async () => { const s = await import('./view-study.js'); if (!db.all('class').length) { s.classEditor(); } else s.gradeEditor(); }),
      item('📅', 'Event / plans', async () => (await import('./view-shared.js')).eventEditor({}, d)),
      item('🌅', 'Check-in', async () => (await import('./view-shared.js')).morningCheckin(d)),
      item('📏', 'Jump / sprint test', () => go('hoops/athletic')),
      item('⚖️', 'Weekly check-in', async () => (await import('./view-season.js')).weeklyCheckin()),
      item('💧', 'Water +1', () => db.setKV('water', { ...db.kv('water', {}), [d]: (db.kv('water', {})[d] || 0) + 1 })),
      item('🌙', 'Evening review', async () => (await import('./view-shared.js')).eveningReview(d))));
  });
}
