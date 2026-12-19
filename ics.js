// iCalendar (.ics) export with VALARM alerts — imports into Apple Calendar, which then notifies even when the app is closed.
import { addDays, toMin, pad, download, fmtDate, today } from './util.js';
import { planDay } from './eng-planner.js';
import * as st from './store.js';
import * as db from './db.js';

const esc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function fold(line) {
  const out = []; let cur = '';
  for (const ch of line) { if (new TextEncoder().encode(cur + ch).length > 74) { out.push(cur); cur = ' ' + ch; } else cur += ch; }
  out.push(cur); return out.join('\r\n');
}
const dt = (date, min) => `${date.replace(/-/g, '')}T${pad(Math.floor(min / 60) % 24)}${pad(min % 60)}00`;
const stamp = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');

const VTZ = ['BEGIN:VTIMEZONE', 'TZID:America/Denver', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:-0700', 'TZOFFSETTO:-0600', 'TZNAME:MDT', 'DTSTART:19700308T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=2SU', 'END:DAYLIGHT', 'BEGIN:STANDARD', 'TZOFFSETFROM:-0600', 'TZOFFSETTO:-0700', 'TZNAME:MST', 'DTSTART:19701101T020000', 'RRULE:FREQ=YEARLY;BYMONTH=11;BYDAY=1SU', 'END:STANDARD', 'END:VTIMEZONE'];

// item: { uid, title, date, start (min), end (min), desc, alarm (min before | null), allDay, rrule }
export function buildICS(items, name = 'Ascend HQ') {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ascend HQ//Personal Planner//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(name)}`, 'X-WR-TIMEZONE:America/Denver', ...VTZ];
  for (const it of items) {
    L.push('BEGIN:VEVENT', `UID:${it.uid}@ascend-hq.local`, `DTSTAMP:${stamp()}`);
    if (it.allDay) { L.push(`DTSTART;VALUE=DATE:${it.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(it.date, 1).replace(/-/g, '')}`); }
    else {
      let endDate = it.date, end = it.end ?? it.start + 30;
      if (end >= 1440) { endDate = addDays(it.date, 1); end -= 1440; }
      const sd = it.start >= 1440 ? addDays(it.date, 1) : it.date;
      L.push(`DTSTART;TZID=America/Denver:${dt(sd, it.start % 1440)}`, `DTEND;TZID=America/Denver:${dt(endDate, end)}`);
    }
    if (it.rrule) L.push(`RRULE:${it.rrule}`);
    L.push(`SUMMARY:${esc(it.title)}`);
    if (it.desc) L.push(`DESCRIPTION:${esc(it.desc)}`);
    if (it.cat) L.push(`CATEGORIES:${esc(it.cat)}`);
    if (it.alarm != null && it.alarm >= 0) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(it.alarmText || it.title)}`, `TRIGGER:-PT${it.alarm}M`, 'END:VALARM');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.map(fold).join('\r\n') + '\r\n';
}

const CAT2NOTIF = { training: 'training', hoops: 'hoops', care: 'care', meal: 'nutrition', study: 'study', recovery: 'recovery', sleep: 'recovery', review: 'review' };
export const notifCat = (cat) => CAT2NOTIF[cat] || 'events';

function alarmText(b) {
  const lead = b.alarm;
  const when = lead ? `in ${lead} min` : 'now';
  switch (b.cat) {
    case 'training': return `Your workout starts ${when}: ${b.title}`;
    case 'hoops': return `Today's basketball session is ready (${when}).`;
    case 'care': return b.key === 'pm-care' ? 'Time for your evening skincare routine.' : `${b.title} ${when}.`;
    case 'meal': return b.key === 'snack' || b.key === 'pre-game-meal' ? 'Remember to eat before practice/training.' : `${b.title} ${when}.`;
    case 'study': return `Study block ${when}: ${b.title}`;
    case 'recovery': return 'Start winding down for bed.';
    case 'review': return 'Your weekly progress review is available.';
    default: return `${b.title} ${when}.`;
  }
}

// Plan blocks for a date range → ICS items, respecting category toggles and lead times.
export function planItems(from, to, { cats } = {}) {
  const s = st.settings(); const items = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const p = planDay(d);
    p.blocks.forEach((b) => {
      if (b.free || b.cat === 'travel' || b.cat === 'school' || b.cat === 'sleep') return;
      if (b.status === 'skipped' || b.status === 'moved') return;
      const nc = notifCat(b.cat);
      if (cats && !cats.includes(nc)) return;
      const alarm = s.notif[nc] ? s.lead[nc] : null;
      const detail = [b.detail, b.session?.slots ? b.session.slots.map((x) => `• ${x.exId}`).join('\n') : ''].filter(Boolean).join('\n');
      items.push({ uid: `${d}-${b.key}`, title: b.title, date: d, start: b.start, end: b.end, desc: detail, alarm, alarmText: alarmText({ ...b, alarm }), cat: b.cat });
    });
    // assignment due tomorrow → alert at 4pm today
    db.all('assignment', (a) => !a.done && a.due === addDays(d, 1)).forEach((a) => {
      if (cats && !cats.includes('study')) return;
      const cls = a.classId ? db.get(a.classId)?.name : '';
      items.push({ uid: `due-${a.id}-${d}`, title: `Due tomorrow: ${cls ? cls + ' ' : ''}${a.title}`, date: d, start: 16 * 60, end: 16 * 60 + 10, alarm: s.notif.study ? 0 : null, alarmText: `You have ${cls ? 'a ' + cls + ' ' : 'an '}${a.kind || 'assignment'} due tomorrow: ${a.title}` , cat: 'study' });
    });
  }
  return items;
}

export function eventItem(e) {
  const s = st.settings();
  const rr = e.recur && e.recur.freq !== 'none' ? (() => {
    const map = { daily: 'FREQ=DAILY', weekly: `FREQ=WEEKLY${e.recur.days?.length ? ';BYDAY=' + e.recur.days.map((d) => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d]).join(',') : ''}`, biweekly: 'FREQ=WEEKLY;INTERVAL=2', monthly: 'FREQ=MONTHLY' };
    return map[e.recur.freq] + (e.recur.until ? `;UNTIL=${e.recur.until.replace(/-/g, '')}T235959Z` : '');
  })() : null;
  return { uid: e.id, title: e.title, date: e.date, start: e.start ? toMin(e.start) : 0, end: e.end ? toMin(e.end) : (e.start ? toMin(e.start) + 60 : 0), allDay: !e.start, desc: e.notes, alarm: e.alarm ?? (s.notif.events ? s.lead.events : null), rrule: rr, cat: e.cat };
}

export function exportEvent(e) { download(`${e.title.replace(/[^\w]+/g, '-').slice(0, 40)}.ics`, buildICS([eventItem(e)], e.title), 'text/calendar'); }
export function exportBlock(date, b) {
  const s = st.settings(); const nc = notifCat(b.cat);
  download(`${b.title.replace(/[^\w]+/g, '-').slice(0, 40)}.ics`, buildICS([{ uid: `${date}-${b.key}`, title: b.title, date, start: b.start, end: b.end, desc: b.detail, alarm: s.lead[nc] ?? 15, alarmText: alarmText({ ...b, alarm: s.lead[nc] ?? 15 }) }], b.title), 'text/calendar');
}
export function exportRange(from, to, opts = {}) {
  const items = planItems(from, to, opts);
  if (opts.includeEvents) {
    const seen = new Set();
    st.eventsBetween(from, to).forEach((e) => { if (!seen.has(e.id)) { seen.add(e.id); items.push(eventItem(e)); } });
  }
  const name = opts.name || `Ascend plan ${fmtDate(from)}–${fmtDate(to)}`;
  download(`ascend-${from}${from !== to ? '_' + to : ''}.ics`, buildICS(items, name), 'text/calendar');
  return items.length;
}

// ---- Google Calendar ----
// One-tap "add event" link (opens Google Calendar pre-filled; you tap Save). Times are in Denver time.
export function googleLink(it) {
  let dates;
  if (it.allDay) dates = `${it.date.replace(/-/g, '')}/${addDays(it.date, 1).replace(/-/g, '')}`;
  else {
    const sd = it.start >= 1440 ? addDays(it.date, 1) : it.date;
    let endDate = it.date, end = it.end ?? it.start + 30;
    if (end >= 1440) { endDate = addDays(it.date, 1); end -= 1440; }
    dates = `${dt(sd, it.start % 1440)}/${dt(endDate, end)}`;
  }
  const q = new URLSearchParams({ action: 'TEMPLATE', text: it.title || 'Ascend', dates, ctz: 'America/Denver', details: `${(it.desc || '').slice(0, 900)}\n\nFrom Ascend HQ` });
  if (it.rrule) q.set('recur', `RRULE:${it.rrule}`);
  return `https://calendar.google.com/calendar/render?${q}`;
}
export const googleBlock = (date, b) => window.open(googleLink({ title: b.title, date, start: b.start, end: b.end, desc: b.detail }), '_blank', 'noopener');
export const googleEvent = (e) => window.open(googleLink(eventItem(e)), '_blank', 'noopener');
// Bulk file for Google: same .ics, named so it's easy to find when importing at calendar.google.com.
export function exportRangeGoogle(from, to, opts = {}) {
  const items = planItems(from, to, opts);
  if (opts.includeEvents) { const seen = new Set(); st.eventsBetween(from, to).forEach((e) => { if (!seen.has(e.id)) { seen.add(e.id); items.push(eventItem(e)); } }); }
  download(`ascend-google-${from}${from !== to ? '_' + to : ''}.ics`, buildICS(items, opts.name || 'Ascend'), 'text/calendar');
  return items.length;
}

// Text for an Apple Shortcuts automation: one reminder per line "Title|YYYY-MM-DD HH:MM".
export function shortcutsText(from = today(), days = 7) {
  const items = planItems(from, addDays(from, days - 1)).filter((i) => i.alarm != null);
  return items.map((i) => { const m = i.start - (i.alarm || 0); const d = m < 0 ? addDays(i.date, -1) : i.date; const mm = (m + 1440) % 1440; return `${i.alarmText.replace(/\|/g, '/')}|${d} ${pad(Math.floor(mm / 60))}:${pad(mm % 60)}`; }).join('\n');
}
