// Reminders: in-app notification center, category/lead/quiet controls, .ics exports, Shortcuts bridge, honest iOS notes.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, addDays, fmtDate, fmtTime, toMin } from './util.js';
import { card, toast, chip, field, modal } from './ui.js';
import * as notify from './notify.js';
import { exportRange, exportRangeGoogle, shortcutsText, planItems } from './ics.js';

const CATS = { training: 'Workouts', hoops: 'Basketball', care: 'Skincare & grooming', nutrition: 'Meals & hydration', study: 'Study & due dates', recovery: 'Wind-down & sleep', review: 'Weekly review', events: 'Your events' };

export async function render(root) {
  const s = st.settings(); const d = today();
  const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  root.append(h('div.topbar', h('div.grow', h('h1', 'Reminders'), h('div.sub', 'Reliable phone alerts come from Apple or Google Calendar. In-app alerts work while Ascend is open.'))));

  // exports
  const cats = new Set(Object.keys(CATS).filter((k) => s.notif[k]));
  const catChips = h('div.chips', Object.entries(CATS).map(([k, l]) => { const c = h(`button.chip${cats.has(k) ? '.on' : ''}`, { onclick: () => { cats.has(k) ? cats.delete(k) : cats.add(k); c.classList.toggle('on'); } }, l); return c; }));
  const exp = (from, to, name) => { const n = exportRange(from, to, { cats: [...cats], includeEvents: cats.has('events'), name }); toast(`${n} items exported. Open the file → Add All.`, { icon: '⬇️' }); };
  root.append(h('div.grid',
    card('Send reminders to your iPhone (recommended)', '📲', h('div.stack',
      h('p.muted', 'Each export is a calendar file with alerts (VALARM). Apple Calendar delivers them on your lock screen even when this app is closed. Re-export weekly — the plan adapts, and the file is a snapshot.'),
      field('Include', catChips),
      h('div.row', h('button.btn.primary', { onclick: () => exp(d, d, 'Ascend · today') }, 'Today'), h('button.btn.primary', { onclick: () => exp(d, addDays(d, 6), 'Ascend · next 7 days') }, 'Next 7 days'), h('button.btn', { onclick: () => exp(d, addDays(d, 13), 'Ascend · next 14 days') }, 'Next 14 days'), h('button.btn', { onclick: () => exp(addDays(d, 1), addDays(d, 1), 'Ascend · tomorrow') }, 'Tomorrow')),
      h('p.faint', { style: { fontSize: '12.5px' } }, `Next 7 days currently contains ${planItems(d, addDays(d, 6), { cats: [...cats] }).length} reminders. Tip: make a separate "Ascend" calendar in Apple Calendar so you can delete and re-import cleanly.`)), { span: 'span-7', collapsible: false }),
    card('How to import on iPhone', '🍎', h('ol.steps',
      h('li', 'Open Ascend from your Home Screen (or Safari) and tap an export button.'),
      h('li', 'iOS shows the events → tap ', h('b', 'Add All'), ' and pick a calendar (create one named "Ascend" first in Calendar → Calendars → Add Calendar).'),
      h('li', 'Settings → Notifications → Calendar → turn on ', h('b', 'Allow Notifications'), ' (Lock Screen + Banners).'),
      h('li', 'Calendar → Settings → Default Alert Times are separate; the alerts in the file are used for these events.'),
      h('li', 'Each week: delete the old Ascend events (or the whole calendar) and import the new week.')), { span: 'span-5', collapsible: false })));

  // google calendar
  const gexp = (from, to, name) => { const n = exportRangeGoogle(from, to, { cats: [...cats], includeEvents: cats.has('events'), name }); toast(`${n} items saved as a calendar file. Follow the steps to add it to Google.`, { icon: '📅' }); };
  root.append(h('div.grid', { style: { marginTop: '14px' } },
    card('Send your plan to Google Calendar', '📅', h('div.stack',
      h('p.muted', 'Uses the same "Include" choices as above. Google Calendar then shows your plan on any phone, computer or watch signed in to your Google account.'),
      h('div.row', h('button.btn.primary', { onclick: () => gexp(d, addDays(d, 6), 'Ascend') }, 'Next 7 days'), h('button.btn', { onclick: () => gexp(d, addDays(d, 13), 'Ascend') }, 'Next 14 days'), h('button.btn', { onclick: () => gexp(d, d, 'Ascend') }, 'Today')),
      h('p.faint', { style: { fontSize: '12.5px' } }, 'Just one item? Tap it on Today → "📅 Add to Google Calendar" — it opens Google pre-filled, you tap Save.')), { span: 'span-7', collapsible: false }),
    card('How to add it to Google', '🧭', h('div.stack',
      h('b', 'Easiest on iPhone (Google account on your phone):'),
      h('ol.steps',
        h('li', 'One time: iPhone Settings → Apps → Calendar → Calendar Accounts → Add Account → Google (older iOS: Settings → Calendar → Accounts). Turn on Calendars.'),
        h('li', 'Tap an export button above → ', h('b', 'Add All'), ' → choose your Google calendar (it\'s listed under your Gmail address).'),
        h('li', 'Done — it syncs into Google Calendar automatically.')),
      h('b', 'On a computer:'),
      h('ol.steps',
        h('li', 'Export, then go to calendar.google.com → ⚙️ Settings → ', h('b', 'Import & export'), '.'),
        h('li', 'Choose the "ascend-google…" file, pick a calendar (make one called "Ascend" first: Settings → Add calendar → Create new), tap ', h('b', 'Import'), '.')),
      h('p.faint', { style: { fontSize: '12.5px' } }, 'Heads up: Google ignores the alert times inside imported files and uses that calendar\'s default notifications instead. Set them under the Ascend calendar → Settings → Event notifications (e.g. 30 min before). Re-export each week since your plan adapts; deleting and re-creating the "Ascend" calendar clears the old week.')), { span: 'span-5', collapsible: false })));

  // shortcuts
  root.append(card('Apple Shortcuts → Reminders (optional, more flexible)', '⚡', h('div.stack',
    h('p.muted', 'Turns your upcoming alerts into Apple Reminders (which notify even with the app closed, and can be checked off). One-time setup, ~2 minutes:'),
    h('ol.steps', h('li', 'Open the Shortcuts app → + → name it "Ascend Reminders".'), h('li', 'Add ', h('b', 'Get Clipboard'), '.'), h('li', 'Add ', h('b', 'Split Text'), ' by New Lines.'), h('li', 'Add ', h('b', 'Repeat with Each'), '. Inside it: ', h('b', 'Split Text'), ' (Repeat Item) by Custom "|".'), h('li', 'Inside the repeat: ', h('b', 'Get Item from List'), ' First Item → ', h('b', 'Add New Reminder'), ' with that text; tap Alert → On Date → choose ', h('b', 'Get Item from List'), ' Last Item (from the split) as the date.'), h('li', 'Then: tap the button below to copy, run the shortcut.')),
    h('div.row', h('button.btn.primary', { onclick: () => { const t = shortcutsText(d, 7); navigator.clipboard?.writeText(t).then(() => toast('Copied 7 days of reminders. Now run "Ascend Reminders".', { icon: '📋' }), () => modal('Copy this text', h('pre.code', t))); } }, '📋 Copy next 7 days for Shortcuts'), h('button.btn', { onclick: () => modal('Preview', h('pre.code', shortcutsText(d, 2) || 'No reminders.')) }, 'Preview format'))), { collapsible: true, id: 'shortcuts', span: '' }));

  // in-app settings
  const leadSel = (k) => h('select', { style: { width: '120px' }, onchange: (e) => st.saveSettings({ lead: { ...s.lead, [k]: +e.target.value } }) }, [0, 5, 10, 15, 30, 45, 60, 120].map((m) => h('option', { value: m, selected: s.lead[k] === m }, m ? `${m} min before` : 'at start')));
  root.append(h('div.grid', { style: { marginTop: '14px' } },
    card('Categories & timing', '🎚', h('div.list', Object.entries(CATS).map(([k, l]) => h('div.li', h('input.toggle', { type: 'checkbox', checked: s.notif[k], onchange: (e) => st.saveSettings({ notif: { ...s.notif, [k]: e.target.checked } }) }), h('span.grow', l), leadSel(k)))), { span: 'span-6', collapsible: false }),
    card('In-app notifications', '🔔', h('div.stack',
      h('div.row', h('span.grow', 'Quiet hours'), h('input.toggle', { type: 'checkbox', checked: s.quiet.on, onchange: (e) => st.saveSettings({ quiet: { ...s.quiet, on: e.target.checked } }) })),
      h('div.form-grid', field('From', h('input', { type: 'time', value: s.quiet.start, onchange: (e) => st.saveSettings({ quiet: { ...s.quiet, start: e.target.value } }) })), field('To', h('input', { type: 'time', value: s.quiet.end, onchange: (e) => st.saveSettings({ quiet: { ...s.quiet, end: e.target.value } }) }))),
      h('div.row', h('span.grow', `System notifications: `, chip(perm)), perm !== 'granted' && perm !== 'unsupported' ? h('button.btn.sm', { onclick: async () => { const r = await notify.requestPermission(); toast(`Permission: ${r}`, { icon: '🔔' }); } }, 'Enable') : null, h('button.btn.sm', { onclick: () => notify.testNotification() }, 'Test')),
      h('p.faint', { style: { fontSize: '12.5px' } }, standalone ? 'Installed mode detected.' : 'Tip: install to your Home Screen first (Settings → Install) — iOS only allows web-app notification permission for installed apps.')), { span: 'span-6', collapsible: false })));

  // upcoming + center
  const up = notify.upcoming(24);
  const log = db.all('notif').sort((a, b) => b.at - a.at);
  root.append(h('div.grid', { style: { marginTop: '14px' } },
    card('Next 24 hours (in-app)', '⏰', up.length ? h('div.list', up.map((u) => h('div.li', h('b', fmtTime(u.at % 1440)), h('span.grow', u.text), h('button.btn.xs', { onclick: async () => { await notify.snooze(u.id, 30); toast('Snoozed 30 min', { icon: '😴' }); } }, 'Snooze 30m')))) : h('div.empty', 'No reminders in the next 24 hours.'), { span: 'span-6', collapsible: false }),
    card('Notification center', '📥', h('div.stack', h('div.row', h('span.grow.muted', `${notify.unread()} unread`), h('button.btn.sm', { onclick: () => notify.markAllRead() }, 'Mark all read')), log.length ? h('div.list', log.slice(0, 40).map((n) => h('div.li', { style: { opacity: n.read ? 0.6 : 1 } }, h('span', n.read ? '·' : '●'), h('div.grow', n.text, h('div.faint', { style: { fontSize: '12px' } }, new Date(n.at).toLocaleString())), n.refId && n.refId !== 'test' ? h('button.btn.xs', { onclick: async () => { await notify.snooze(n.refId, 10); n.read = true; await db.put(n); } }, 'Snooze 10m') : null))) : h('div.empty', 'Notifications appear here while the app is open.')), { span: 'span-6', collapsible: false })));

  root.append(h('details.acc', { style: { marginTop: '14px' } }, h('summary', 'Honest iOS limitations'), h('ul.muted',
    h('li', 'A website/PWA with no server cannot send push notifications when it is closed. Real push on iOS (16.4+) requires a server to send the push — this app deliberately has none.'),
    h('li', 'So: in-app alerts fire only while Ascend is open (foreground). iOS may block page-triggered system banners; you\'ll still see in-app toasts.'),
    h('li', 'Apple Calendar (.ics VALARM) and Reminders (Shortcuts) are local to your phone and do notify reliably when the app is closed. That\'s why exports are the main path.'),
    h('li', 'Text messages (SMS) require a paid service and a server — not possible here.'),
    h('li', 'Exports are snapshots. If your plan changes (new test, recovery day), re-export.'))));
}
