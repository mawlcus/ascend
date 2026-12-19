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
    ['train', '🏋️', 'Workouts & lifts', safe(() => { return p.session && !p.session.recovery ? `Today: ${p.session.icon} ${p.session.name}` : `Your lifts, PRs and split · ${p.phase.name}`; })],
    ['hoops', '🏀', 'Basketball', ft.att ? `Free throws ${ft.pct}% (last ${ft.att})` : 'Shots, drills, vertical & speed tests'],
    ['study', '📘', 'School', `${due} due this week${M.missing().length ? ` · ${M.missing().length} missing` : ''}${M.gpa() ? ` · GPA ${M.gpa()}` : ''}`],
    ['glow', '✨', 'Glow-up plan', 'Your looks plan to Oct 31: routine, body stats, whitening, what works'],
    ['care', '🧴', 'Skin & grooming', 'Routines, products, haircuts, posture & style tips'],
    ['fuel', '🥗', 'Food', safe(() => `Today: ${Object.values(p.meals).slice(0, 2).map((m) => m.name).join(', ')}`)],
    ['goals', '🎯', 'Goals', `${goals} active${proposed ? ` · ${proposed} new suggestion${proposed > 1 ? 's' : ''}` : ''}`],
    ['coaches', '🧭', 'Coaches & weekly review', 'Why your plan looks the way it does'],
    ['alerts', '🔔', 'Phone reminders', 'Send your week to Apple or Google Calendar'],
    ['library', '📚', 'Research library', 'Sources + appearance techniques rated by evidence'],
    ['settings', '⚙️', 'Settings & backup', db.kv('lastBackup') ? `Last backup ${db.kv('lastBackup')}` : 'Back up your data'],
  ];
  root.append(h('div.now-head', h('div.grow', h('h1', 'You'), h('div.sub', 'Everything else, in one place. Your day runs from Today.'))));
  root.append(h('div.hub', rows.map(([id, ic, label, sub]) => h('a.hub-row', { href: `#/${id}` }, h('span.hub-ico', ic), h('div.grow', h('b', label), h('div.faint', sub)), h('span.chev', '›')))));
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
