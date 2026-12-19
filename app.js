// App shell: boot, routing, navigation, theme, service worker, background housekeeping.
import * as db from './db.js';
import * as st from './store.js';
import { h, $, today } from './util.js';
import { toast, modal } from './ui.js';
import * as notify from './notify.js';
import { seedGoals, ensureWeekly, snapshotGoals, checkAchievements, updateCounters } from './eng-goals.js';

// Main tabs: Today (the day planner) · Progress · More. Logging happens through automatic pop-ups. Everything else opens from You or from Today.
import { ensureWeekPlan } from './eng-weekplan.js';
export const ROUTES = [
  { id: 'today', label: 'Today', ico: '◉', mod: () => import('./view-now.js'), main: true },
  { id: 'calendar', label: 'Calendar', ico: '🗓', mod: () => import('./view-calendar.js') },
  { id: 'progress', label: 'Progress', ico: '📈', mod: () => import('./view-wins.js'), main: true },
  { id: 'stats', label: 'Detailed stats', ico: '📊', mod: () => import('./view-progress.js') },
  { id: 'glow', label: 'Glow-up', ico: '✨', mod: () => import('./view-glow.js') },
  { id: 'you', label: 'More', ico: '☰', mod: () => import('./view-you.js'), main: true },
  { id: 'dashboard', label: 'Dashboard', ico: '▦', mod: () => import('./view-today.js') },
  { id: 'train', label: 'Training', ico: '🏋️', mod: () => import('./view-train.js') },
  { id: 'hoops', label: 'Basketball', ico: '🏀', mod: () => import('./view-hoops.js') },
  { id: 'study', label: 'Study', ico: '📘', mod: () => import('./view-study.js') },
  { id: 'care', label: 'Care', ico: '🧴', mod: () => import('./view-care.js') },
  { id: 'fuel', label: 'Nutrition', ico: '🥗', mod: () => import('./view-fuel.js') },
  { id: 'goals', label: 'Goals', ico: '🎯', mod: () => import('./view-goals.js') },
  { id: 'coaches', label: 'Coaches', ico: '🧭', mod: () => import('./view-coaches.js') },
  { id: 'alerts', label: 'Reminders', ico: '🔔', mod: () => import('./view-alerts.js') },
  { id: 'library', label: 'Library', ico: '📚', mod: () => import('./view-library.js') },
  { id: 'settings', label: 'Settings', ico: '⚙️', mod: () => import('./view-settings.js') },
];

let current = null, cleanup = null, renderPending = false;

export function applyTheme() {
  const s = st.settings();
  const t = s.theme === 'auto' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark') : s.theme;
  document.documentElement.dataset.theme = t;
  document.documentElement.classList.toggle('reduced', !!s.reducedMotion);
  localStorage.setItem('ascend-theme', JSON.stringify(s.theme));
  $('meta[name=theme-color]').content = t === 'light' ? '#f4f5fb' : '#07070d';
}

function navLinks() {
  const n = notify.unread();
  const main = ROUTES.filter((r) => r.main);
  const tab = ROUTES.find((r) => r.id === current)?.main ? current : 'you'; // any tool screen lives under "You"
  const link = (r, cls) => h(`a${cls}${tab === r.id ? '.active' : ''}`, { href: `#/${r.id}` }, h('span.ico', r.ico), r.label, r.id === 'you' && n ? h('span.badge', n) : null);
  $('#side').replaceChildren(h('div.brand', h('span.logo'), 'Ascend HQ'),
    ...main.map((r) => link(r, '.nav-item')),
    h('div.spacer'), h('div.faint', { style: { fontSize: '12px', padding: '0 12px' } }, 'Offline-first · data stays on this device'));
  $('#bottom').replaceChildren(...main.map((r) => link(r, '')));
}

export async function render() {
  const [id, ...args] = (location.hash.replace(/^#\/?/, '') || 'today').split('/');
  const route = ROUTES.find((r) => r.id === id) || ROUTES[0];
  const main = $('#main');
  const keepScroll = current === route.id;
  const y = scrollY;
  try { cleanup?.(); } catch {}
  cleanup = null; current = route.id; navLinks();
  try {
    const mod = await route.mod();
    const view = h('div.view');
    if (!route.main) view.append(h('div.back-bar', h('button.back', { onclick: () => (history.length > 1 && sessionStorage.getItem('nav') ? history.back() : go('you')) }, '‹ Back'), h('a.back-home', { href: '#/today' }, 'Today')));
    sessionStorage.setItem('nav', '1');
    const res = await mod.render(view, args.map(decodeURIComponent));
    cleanup = typeof res === 'function' ? res : null;
    main.replaceChildren(view);
    if (keepScroll) scrollTo(0, y); else scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    main.replaceChildren(h('div.card', h('h3', 'Something went wrong in this view'), h('pre.code', String(e.stack || e))));
  }
}
export const go = (path) => { if (location.hash === `#/${path}`) render(); else location.hash = `#/${path}`; };
// Re-render the current view after data changes (debounced; skipped while a modal is open or typing).
export function refresh() {
  if (renderPending) return; renderPending = true;
  setTimeout(() => {
    renderPending = false;
    if (document.querySelector('.scrim') || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
    render();
  }, 60);
}

async function housekeeping() {
  const seeds = seedGoals(); if (seeds.length) await db.putMany(seeds);
  if (!db.kv('mig_lift4')) { const s0 = st.settings(); if (JSON.stringify(s0.strengthDays) === '[1,3,5]') await st.saveSettings({ strengthDays: [1, 2, 3, 4], hoopsDays: [3, 5, 6] }); await db.setKV('mig_lift4', true); }
  if (!db.kv('mig_v24')) { await st.saveSettings({ wakeSchool: '06:15', wakeOff: '07:30', bedSchool: '21:45', bedOff: '22:30', hoopsDays: [1, 2, 3, 4, 5, 6] }); await db.setKV('mig_v24', true); }
  if (!db.kv('mig_v3')) { for (const g of db.all('goal', (x) => ['active', 'proposed'].includes(x.status) && !(x.metric?.startsWith('e1rm:') || ['bodyweight', 'vertical'].includes(x.metric)))) { g.status = 'archived'; await db.put(g); } await db.setKV('mig_v3', true); }
  await ensureWeekPlan();
  await ensureWeekly(); await updateCounters(); await snapshotGoals(); await checkAchievements(); await notify.prune();
}

async function boot() {
  await db.openDB();
  applyTheme();
  notify.setToast((text, o) => toast(text, { icon: '🔔', actions: o?.notif?.refId ? [{ label: 'Snooze 10m', run: () => notify.snooze(o.notif.refId, 10) }] : [] }));
  window.addEventListener('achievement', (e) => toast(`Achievement unlocked: ${e.detail.name}`, { icon: e.detail.icon, cls: 'ach', ms: 6000 }));
  window.addEventListener('hashchange', render);
  await housekeeping();
  if (!st.settings().onboarded && !location.hash.includes('settings')) location.hash = '#/today';
  await render();
  let last = today();
  db.onChange((what) => { if (what === 'notif' || what === 'kv:fired') { navLinks(); return; } if (what?.startsWith?.('kv:collapsed') || what === 'kv:snoozes') return; refresh(); });
  setInterval(async () => { if (today() !== last) { last = today(); await housekeeping(); render(); } }, 60000);
  notify.start();
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !localStorage.getItem('nosw')) {
    navigator.serviceWorker.register('sw.js').then((reg) => {
      let reloaded = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded && sessionStorage.getItem('hadSW')) { reloaded = true; location.reload(); } });
      if (navigator.serviceWorker.controller) sessionStorage.setItem('hadSW', '1');
      reg.update?.();
      reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('An update is ready.', { icon: '⬆️', ms: 15000, actions: [{ label: 'Reload', run: () => location.reload() }] }); }); });
    }).catch((e) => console.warn('SW', e));
  }
  // re-evaluate goals & achievements shortly after any logged data changes
  let hk = null, busy = false;
  db.onChange(() => { clearTimeout(hk); hk = setTimeout(async () => { if (busy) return; busy = true; try { await updateCounters(); await snapshotGoals(); await checkAchievements(); await xpCheck(); } finally { busy = false; } }, 1500); });
  setInterval(() => checkAchievements(), 120000);
}
// XP pop-ups: compare recomputed XP to the last value you saw.
async function xpCheck() {
  const G = await import('./eng-game.js');
  const p = G.player(); const seen = db.kv('xpSeen');
  if (seen == null) { await db.setKV('xpSeen', p.xp); return; }
  if (p.xp === seen) return;
  await db.setKV('xpSeen', p.xp);
  if (p.xp < seen) return; // something was undone — no pop-up
  const before = G.levelFor(seen);
  if (p.level > before.level) toast(`LEVEL UP! Level ${p.level} · ${p.icon} ${p.rank}`, { icon: '⬆️', cls: 'ach', ms: 7000 });
  else toast(`+${p.xp - seen} XP · ${p.into}/${p.need} to level ${p.level + 1}`, { icon: '✨', ms: 2500 });
}
boot().catch((e) => { console.error(e); $('#main').replaceChildren(h('div.card', h('h3', 'Could not start'), h('p', 'Storage may be blocked (private browsing?).'), h('pre.code', String(e)))); });
