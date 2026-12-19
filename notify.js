// In-app notification center. Fires while the app is open (toast + system notification where the browser allows).
// Background delivery when the app is closed is handled by Apple Calendar (.ics VALARM) or Shortcuts → Reminders.
import * as db from './db.js';
import * as st from './store.js';
import { today, addDays, toMin, nowMin, uid } from './util.js';
import { planItems } from './ics.js';

let timer, toastFn = () => {};
export const setToast = (fn) => (toastFn = fn);

export function inQuiet(min = nowMin()) {
  const q = st.settings().quiet; if (!q.on) return false;
  const a = toMin(q.start), b = toMin(q.end);
  return a <= b ? min >= a && min < b : min >= a || min < b;
}

export function upcoming(hours = 24) {
  const d = today(), n = nowMin();
  const items = planItems(d, addDays(d, 1)).filter((i) => i.alarm != null);
  const sn = db.kv('snoozes', {});
  const out = [];
  items.forEach((i) => {
    const dayOff = i.date === d ? 0 : 1440;
    let at = dayOff + i.start - (i.alarm || 0);
    const id = `${i.uid}`;
    if (sn[id]) at = sn[id];
    if (at >= n - 1 && at <= n + hours * 60) out.push({ id, at, text: i.alarmText, title: i.title, cat: i.cat, date: i.date });
  });
  return out.sort((a, b) => a.at - b.at);
}

export async function fire(n) {
  const rec = { id: uid('notif'), type: 'notif', date: today(), at: Date.now(), text: n.text, cat: n.cat, refId: n.id, read: false };
  await db.put(rec);
  toastFn(n.text, { notif: rec });
  try {
    if ('Notification' in window && Notification.permission === 'granted') {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg?.showNotification) await reg.showNotification('Ascend HQ', { body: n.text, tag: n.id, icon: 'icon-192.png', badge: 'icon-192.png' });
      else new Notification('Ascend HQ', { body: n.text, tag: n.id });
    }
  } catch (e) { /* iOS may refuse page-initiated notifications; toast already shown */ }
  if (navigator.setAppBadge) navigator.setAppBadge(db.all('notif', (x) => !x.read).length).catch(() => {});
}

async function tick() {
  if (document.hidden) return;
  const n = nowMin(); const d = today();
  const fired = db.kv('fired', {});
  const sn = db.kv('snoozes', {});
  for (const u of upcoming(1)) {
    const key = `${d}:${u.id}:${u.at}`;
    if (fired[key] || u.at > n || u.at < n - 5) continue;
    fired[key] = 1;
    if (inQuiet()) continue;
    if (sn[u.id]) { delete sn[u.id]; await db.setKV('snoozes', sn); }
    await fire(u);
  }
  // prune old keys
  for (const k of Object.keys(fired)) if (k.slice(0, 10) < addDays(d, -2)) delete fired[k];
  await db.setKV('fired', fired);
}

export async function snooze(refId, minutes) {
  const sn = { ...db.kv('snoozes', {}) }; sn[refId] = nowMin() + minutes; await db.setKV('snoozes', sn);
}
export function start() { clearInterval(timer); tick(); timer = setInterval(tick, 30000); document.addEventListener('visibilitychange', () => !document.hidden && tick()); }
export async function requestPermission() {
  if (!('Notification' in window)) return 'unsupported';
  try { return await Notification.requestPermission(); } catch { return 'denied'; }
}
export const unread = () => db.all('notif', (x) => !x.read).length;
export async function markAllRead() { for (const n of db.all('notif', (x) => !x.read)) { n.read = true; await db.put(n); } navigator.clearAppBadge?.().catch(() => {}); }
export async function prune() { const all = db.byDate('notif', true).sort((a, b) => b.at - a.at); for (const n of all.slice(150)) await db.del(n.id); }
export async function testNotification() { await fire({ id: 'test', text: 'Test notification from Ascend HQ ✅', cat: 'events' }); }
