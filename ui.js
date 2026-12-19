// UI primitives: cards, modals, toasts, segmented controls, rating scales.
import { h } from './util.js';
import * as db from './db.js';

export function toast(text, { icon = '🔔', cls = '', ms = 4500, actions = [] } = {}) {
  const host = document.getElementById('toasts');
  const t = h(`div.toast${cls ? '.' + cls : ''}`, h('span', icon), h('div.grow', text), ...actions.map((a) => h('button.btn.xs', { onclick: () => { a.run(); t.remove(); } }, a.label)), h('button.icon-btn.sm', { 'aria-label': 'Dismiss', onclick: () => t.remove() }, '✕'));
  host.append(t); setTimeout(() => t.remove(), ms);
  return t;
}

export function modal(title, body, { foot = [], wide = false, onClose } = {}) {
  const close = () => { scrim.remove(); document.removeEventListener('keydown', esc); onClose?.(); };
  const esc = (e) => e.key === 'Escape' && close();
  const box = h(`div.modal${wide ? '.wide' : ''}`, { role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
    h('div.modal-head', h('h2', title), h('button.icon-btn', { 'aria-label': 'Close', onclick: close }, '✕')),
    body, foot.length ? h('div.modal-foot', foot) : null);
  const scrim = h('div.scrim', { onclick: (e) => e.target === scrim && close() }, box);
  document.body.append(scrim); document.addEventListener('keydown', esc);
  setTimeout(() => box.querySelector('input,select,textarea')?.focus?.({ preventScroll: true }), 50);
  return close;
}

export function confirmBox(title, text, okLabel = 'Confirm', danger = false) {
  return new Promise((res) => {
    let done = false;
    const close = modal(title, h('p', text), { foot: [h('button.btn', { onclick: () => { done = true; close(); res(false); } }, 'Cancel'), h(`button.btn${danger ? '.danger' : '.primary'}`, { onclick: () => { done = true; close(); res(true); } }, okLabel)], onClose: () => !done && res(false) });
  });
}

export function card(title, icon, body, { id, actions = [], span = 'span-6', collapsible = true, cls = '' } = {}) {
  const collapsed = id ? db.kv('collapsed', {})[id] : false;
  const el = h(`div.card${span ? '.' + span : ''}${cls ? '.' + cls : ''}${collapsed ? '.collapsed' : ''}`);
  const toggle = collapsible && id ? h('button.icon-btn.sm', { 'aria-label': 'Expand or collapse', title: 'Expand / collapse', onclick: () => { el.classList.toggle('collapsed'); db.setKV('collapsed', { ...db.kv('collapsed', {}), [id]: el.classList.contains('collapsed') }); } }, '⌄') : null;
  el.append(h('div.card-head', h('h3', icon ? h('span.chip-ico', icon) : null, title), ...actions, toggle), ...[].concat(body));
  return el;
}

export function seg(options, value, onChange) {
  const el = h('div.seg', { role: 'tablist' });
  options.forEach(([v, label]) => el.append(h(`button${v === value ? '.on' : ''}`, { type: 'button', role: 'tab', 'aria-selected': v === value, onclick: () => { [...el.children].forEach((c) => c.classList.remove('on')); el.querySelector(`[data-v="${v}"]`).classList.add('on'); onChange(v); }, 'data-v': v }, label)));
  return el;
}

export function scale(value, onChange, { min = 1, max = 5, labels } = {}) {
  const el = h('div.scale');
  for (let i = min; i <= max; i++) el.append(h(`button${+value === i ? '.on' : ''}`, { type: 'button', title: labels?.[i - min] || '', onclick: (e) => { [...el.children].forEach((c) => c.classList.remove('on')); e.currentTarget.classList.add('on'); onChange(i); } }, String(i)));
  return el;
}

export const field = (label, input, hint) => h('label.field', label, input, hint ? h('small.faint', hint) : null);
export const pbar = (pct) => { const i = h('i'); requestAnimationFrame(() => setTimeout(() => (i.style.width = `${Math.max(0, Math.min(100, pct || 0))}%`), 30)); return h('div.pbar', i); };
export function kpi(label, value, delta) { return h('div.kpi', h('div.v', value == null ? '–' : String(value)), h('div.l', label), delta ? h(`div.d.${delta.dir || ''}`, delta.text) : null); }
export const chip = (text, cls = '') => h(`span.chip${cls ? '.' + cls : ''}`, text);
export function statusChip(status) {
  return status === 'verified' ? chip('✓ verified', 'verified') : status === 'likely' ? chip('likely — confirm', 'likely') : chip('entered by you', 'user');
}
