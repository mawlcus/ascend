// App state helpers on top of db.js: settings, statuses, events with recurrence, school-day lookup.
import * as db from './db.js';
import { addDays, dow, parse, iso, diffDays } from './util.js';
import { NO_SCHOOL, SCHOOL_EVENTS, YEARS, ROTATION, BELL, FINALS } from './data-school.js';

export const DEFAULT_SETTINGS = {
  name: '', heightIn: 74, weightLb: null, grade: 11,
  equipment: 'gym',               // gym | db | bw
  strengthDays: [1, 2, 3, 4],     // Mon–Thu (Upper/Lower ×2)
  hoopsDays: [1, 2, 3, 4, 5, 6],  // court every day but Sunday
  onTeam: false,
  teamPractice: { days: [1, 2, 3, 4, 5], start: '15:45', end: '17:45' },
  wakeSchool: '06:15', wakeOff: '07:30', bedSchool: '21:45', bedOff: '22:30',
  commuteMin: 20, lunchFirst: true,
  studyCap: { school: 120, weekend: 150, exam: 210, break: 60 },
  theme: 'dark', accent: 'violet', autoApply: true, reducedMotion: false,
  quiet: { on: true, start: '22:30', end: '06:30' },
  notif: { training: true, hoops: true, care: true, nutrition: true, study: true, recovery: true, review: true, events: true },
  lead: { training: 30, hoops: 30, care: 0, nutrition: 15, study: 10, recovery: 0, review: 0, events: 30 },
  adapaleneStart: null, usesBP: true,
  widgets: ['schedule', 'coach', 'workout', 'hoops', 'study', 'meals', 'care', 'recovery', 'goals', 'free', 'week', 'achievements', 'events'],
  hiddenWidgets: [],
  onboarded: false,
};

export function settings() {
  const s = db.kv('settings');
  return { ...DEFAULT_SETTINGS, ...(s || {}), notif: { ...DEFAULT_SETTINGS.notif, ...(s?.notif || {}) }, lead: { ...DEFAULT_SETTINGS.lead, ...(s?.lead || {}) }, studyCap: { ...DEFAULT_SETTINGS.studyCap, ...(s?.studyCap || {}) }, quiet: { ...DEFAULT_SETTINGS.quiet, ...(s?.quiet || {}) }, teamPractice: { ...DEFAULT_SETTINGS.teamPractice, ...(s?.teamPractice || {}) } };
}
export const saveSettings = (patch) => db.setKV('settings', { ...settings(), ...patch });

// ---- block status (done / skipped / moved) ----
export const statusId = (date, key) => `st:${date}:${key}`;
export const status = (date, key) => db.get(statusId(date, key));
export async function setStatus(date, key, state, extra = {}) {
  if (!state) return db.del(statusId(date, key));
  return db.put({ id: statusId(date, key), type: 'status', date, key, state, at: Date.now(), ...extra });
}

// ---- school calendar ----
export function noSchoolEntry(date) {
  return NO_SCHOOL.find((n) => date >= n.from && date <= n.to && n.kind !== 'summer') || NO_SCHOOL.find((n) => date >= n.from && date <= n.to);
}
export function inSchoolYear(date) { return YEARS.some((y) => date >= y.first && date <= y.last); }
export function isSchoolDay(date) {
  const d = dow(date);
  if (d === 0 || d === 6) return false;
  if (!inSchoolYear(date)) return false;
  const ov = db.kv('dayTypes', {})[date];
  if (ov === 'none') return false;
  return !noSchoolEntry(date);
}
export function bellFor(date) {
  if (!isSchoolDay(date)) return null;
  const ov = db.kv('dayTypes', {})[date];
  if (ov && BELL[ov]) return { key: ov, ...BELL[ov], confirmed: 'user' };
  if (date === '2027-05-27') return { key: 'earlyOut', ...BELL.earlyOut, confirmed: 'verified' };
  if (FINALS.includes(date)) return { key: 'earlyOut', ...BELL.earlyOut, start: '08:15', end: '15:30', name: 'Finals day', confirmed: 'verified' };
  const k = ROTATION[dow(date)];
  return { key: k, ...BELL[k], confirmed: 'likely' };
}
export function schoolItems(date) {
  const out = [];
  const n = NO_SCHOOL.filter((x) => date >= x.from && date <= x.to);
  n.forEach((x) => out.push({ label: x.label, kind: x.kind, status: x.status, src: x.src, noSchool: true }));
  SCHOOL_EVENTS.filter((e) => e.date === date).forEach((e) => out.push({ ...e }));
  YEARS.forEach((y) => { if (y.first === date) out.push({ label: `First day of school (${y.label})`, kind: 'school', status: y.status, src: y.src }); if (y.last === date) out.push({ label: `Last day of school (${y.label})`, kind: 'school', status: y.status, src: y.src }); });
  return out;
}

// ---- user events with recurrence ----
export function occursOn(ev, date) {
  if (ev.exceptions?.includes(date)) return false;
  if (ev.date === date) return true;
  const r = ev.recur;
  if (!r || r.freq === 'none' || date < ev.date || (r.until && date > r.until)) return false;
  if (r.freq === 'daily') return true;
  if (r.freq === 'weekly') return (r.days?.length ? r.days : [dow(ev.date)]).includes(dow(date));
  if (r.freq === 'biweekly') return dow(date) === dow(ev.date) && diffDays(ev.date, date) % 14 === 0;
  if (r.freq === 'monthly') return parse(date).getDate() === parse(ev.date).getDate();
  return false;
}
export function eventsOn(date) {
  const ovr = db.all('event').filter((e) => occursOn(e, date)).map((e) => ({ ...e, occ: date }));
  return ovr.sort((a, b) => (a.start || '00:00').localeCompare(b.start || '00:00'));
}
export function eventsBetween(from, to) {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) eventsOn(d).forEach((e) => out.push(e));
  return out;
}
export const hasCat = (date, cat) => eventsOn(date).some((e) => e.cat === cat);

export const modeOverride = (date) => db.kv('modes', {})[date];
export async function setMode(date, mode) {
  const m = { ...db.kv('modes', {}) };
  if (mode) m[date] = mode; else delete m[date];
  await db.setKV('modes', m);
}
export const MODES = {
  school: { label: 'Regular school day', icon: '🏫' },
  weekend: { label: 'Weekend', icon: '🌤️' },
  exam: { label: 'Exam week', icon: '📚' },
  break: { label: 'School break', icon: '🏖️' },
  ski: { label: 'Ski day', icon: '🎿' },
  gameday: { label: 'Basketball game day', icon: '🏀' },
  recovery: { label: 'Recovery day', icon: '🛌' },
  vacation: { label: 'Vacation', icon: '✈️' },
  holiday: { label: 'Holiday · family day', icon: '🎄' },
};
export { iso };
