// Settings: profile, schedule, training setup, appearance, backup/restore, install guide.
import * as db from './db.js';
import * as st from './store.js';
import { h, today, download, DAYS, fmtDate } from './util.js';
import { card, toast, field, seg, confirmBox, chip } from './ui.js';
import { applyTheme } from './app.js';

export async function render(root) {
  const s = st.settings();
  const save = (patch, msg) => st.saveSettings(patch).then(() => msg && toast(msg, { icon: '✅' }));
  const daysPick = (key) => h('div.chips', DAYS.map((d, i) => h(`button.chip${s[key].includes(i) ? '.on' : ''}`, { onclick: () => save({ [key]: s[key].includes(i) ? s[key].filter((x) => x !== i) : [...s[key], i].sort() }) }, d)));
  const inp = (key, type = 'text', extra = {}) => h('input', { type, value: s[key] ?? '', ...extra, onchange: (e) => save({ [key]: type === 'number' ? (e.target.value === '' ? null : +e.target.value) : e.target.value }) });

  root.append(h('div.topbar', h('div.grow', h('h1', 'Settings'), h('div.sub', 'Everything is stored only on this device.'))));
  root.append(h('div.grid',
    card('Profile', '👤', h('div.form-grid', field('First name', inp('name')), field('Height (in)', inp('heightIn', 'number')), field('Weight (lb, optional)', inp('weightLb', 'number'), 'Used only for protein range.'), field('Grade', inp('grade', 'number'))), { span: 'span-6', collapsible: false }),
    card('Appearance', '🎨', h('div.stack', field('Theme', seg([['dark', 'Dark'], ['light', 'Light'], ['auto', 'Auto']], s.theme, async (v) => { await save({ theme: v }); applyTheme(); })),
      h('label.row', h('input.toggle', { type: 'checkbox', checked: s.reducedMotion, onchange: async (e) => { await save({ reducedMotion: e.target.checked }); applyTheme(); } }), 'Reduce motion (also pauses 3D auto-rotation)')), { span: 'span-6', collapsible: false }),
    card('Daily schedule', '⏰', h('div.stack', h('div.form-grid', field('Wake (school days)', inp('wakeSchool', 'time')), field('Bed (school nights)', inp('bedSchool', 'time')), field('Wake (days off)', inp('wakeOff', 'time')), field('Bed (no school next day)', inp('bedOff', 'time')), field('Commute (min)', inp('commuteMin', 'number'))),
      h('p.faint', { style: { fontSize: '12.5px' } }, 'RVHS starts 8:15am. 10:15pm–6:50am = 8.6 h in bed; teens need 8–10 h.'),
      h('div.form-grid', ...['school', 'weekend', 'exam', 'break'].map((k) => field(`Max study min · ${k}`, h('input', { type: 'number', value: s.studyCap[k], onchange: (e) => save({ studyCap: { ...s.studyCap, [k]: +e.target.value } }) }))))), { span: 'span-6', collapsible: false }),
    card('Training setup', '🏋️', h('div.stack', field('Strength days', daysPick('strengthDays')), field('Basketball skill days', daysPick('hoopsDays')),
      field('Equipment', h('select', { onchange: (e) => save({ equipment: e.target.value }) }, [['gym', 'Full gym'], ['db', 'Dumbbells + bench'], ['bw', 'Bodyweight / bands']].map(([v, l]) => h('option', { value: v, selected: v === s.equipment }, l)))),
      h('label.row', h('input.toggle', { type: 'checkbox', checked: s.onTeam, onchange: (e) => save({ onTeam: e.target.checked }) }), 'On the school team (Nov 16 – Mar 13 = in-season mode)'),
      s.onTeam ? h('div.form-grid', field('Practice start', h('input', { type: 'time', value: s.teamPractice.start, onchange: (e) => save({ teamPractice: { ...s.teamPractice, start: e.target.value } }) })), field('Practice end', h('input', { type: 'time', value: s.teamPractice.end, onchange: (e) => save({ teamPractice: { ...s.teamPractice, end: e.target.value } }) }))) : null,
      h('label.row', h('input.toggle', { type: 'checkbox', checked: s.autoApply, onchange: (e) => save({ autoApply: e.target.checked }) }), 'Auto-apply coach adjustments (you can still override each one)')), { span: 'span-6', collapsible: false })));

  // backup
  const stats = db.stats();
  const fileIn = h('input', { type: 'file', accept: '.json,application/json', style: { display: 'none' }, onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try { const data = JSON.parse(await f.text()); const replace = await confirmBox('Restore backup', `Backup from ${data.exported ? new Date(data.exported).toLocaleString() : 'unknown date'} with ${data.items?.length || 0} records. Replace everything on this device (Replace) or merge, keeping the newest version of each record (Cancel = merge)?`, 'Replace all', true);
      const n = await db.importAll(data, replace ? 'replace' : 'merge'); applyTheme(); toast(`Restored ${n} records (${replace ? 'replaced' : 'merged'}).`, { icon: '♻️' }); } catch (err) { toast(`Import failed: ${err.message}`, { icon: '⚠️', ms: 8000 }); }
    e.target.value = '';
  } });
  const doExport = async (photos) => { const data = await db.exportAll({ includePhotos: photos }); download(`ascend-backup-${today()}${photos ? '' : '-nophotos'}.json`, JSON.stringify(data), 'application/json'); await db.setKV('lastBackup', today()); toast('Backup downloaded. Save it to Files/iCloud Drive.', { icon: '💾' }); };
  const last = db.kv('lastBackup');
  root.append(h('div.grid', { style: { marginTop: '14px' } },
    card('Backup & restore', '💾', h('div.stack', h('p.muted', `Last backup: ${last ? fmtDate(last) : 'never'}. ${Object.values(stats).reduce((a, b) => a + b, 0)} records on this device. Back up weekly — clearing Safari data or deleting the app removes local data.`),
      h('div.row', h('button.btn.primary', { onclick: () => doExport(true) }, '⬇️ Export full backup'), h('button.btn', { onclick: () => doExport(false) }, 'Export without photos'), h('button.btn', { onclick: () => fileIn.click() }, '⬆️ Restore / import'), fileIn),
      h('div.chips', Object.entries(stats).map(([k, v]) => chip(`${k}: ${v}`))),
      h('button.btn.danger.sm', { onclick: async () => { if (await confirmBox('Erase all data?', 'Deletes every log, goal, photo and setting on this device. This cannot be undone. Export a backup first if you might want it back.', 'Erase everything', true)) { await db.wipe(); location.reload(); } } }, 'Erase all data')), { span: 'span-6', collapsible: false }),
    card('Install on iPhone', '📱', h('div.stack', h('ol.steps', h('li', 'Open the app\'s web address in ', h('b', 'Safari'), '.'), h('li', 'Tap ', h('b', 'Share'), ' (square with arrow) → ', h('b', 'Add to Home Screen'), ' → Add.'), h('li', 'Launch from the Home Screen icon. It runs full-screen and works offline after the first load.'), h('li', 'Optional: Reminders → enable notifications for in-app alerts; use Calendar exports for alerts while closed.')),
      h('p.faint', { style: { fontSize: '12.5px' } }, 'Data lives in this browser\'s storage on this device. The Home Screen app and Safari tabs have separate storage on iOS — use the installed app consistently, and move data between them with Export/Import.'),
      h('div.row', chip(matchMedia('(display-mode: standalone)').matches || navigator.standalone ? '✓ running installed' : 'running in browser'), chip(navigator.serviceWorker?.controller ? '✓ offline ready' : 'offline cache: reload once'))), { span: 'span-6', collapsible: false })));
  root.append(h('p.faint', { style: { textAlign: 'center', marginTop: '20px', fontSize: '12px' } }, 'Ascend HQ v1.0 · no accounts · no servers · no tracking · Three.js (MIT)'));
}
