// Lightweight SVG charts: animated line (crosshair tooltip), bar (per-bar tooltip), ring, heatmap.
// Colors come from CSS custom properties (validated reference palette) so light/dark modes swap cleanly.
import { h, fmtDate } from './util.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs = {}, ...kids) => { const el = document.createElementNS(NS, tag); for (const k in attrs) el.setAttribute(k, attrs[k]); kids.forEach((c) => c && el.append(c)); return el; };
const nice = (v) => { const p = 10 ** Math.floor(Math.log10(Math.abs(v) || 1)); const f = v / p; return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p; };
const fmt = (v, unit = '') => (v == null ? '–' : `${Math.round(v * 10) / 10}${unit}`);

function tableView(series, unit) {
  const rows = [];
  series.forEach((se) => se.points.forEach((p) => rows.push(h('tr', h('td', se.name), h('td', fmtDate(p.x)), h('td.num', fmt(p.y, unit))))));
  return h('table.data-table', h('thead', h('tr', h('th', 'Series'), h('th', 'Date'), h('th.num', 'Value'))), h('tbody', rows));
}

function frame(title, series, unit, empty) {
  const wrap = h('figure.chart');
  const head = h('figcaption.chart-head', h('span.chart-title', title));
  if (series.length > 1) head.append(h('span.legend', series.map((se, i) => h('span.legend-item', h('i', { style: { background: `var(--series-${(se.slot ?? i) + 1})` } }), se.name))));
  const tbtn = h('button.icon-btn.sm', { title: 'Show data table', 'aria-label': 'Show data table' }, '▦');
  head.append(tbtn);
  wrap.append(head);
  if (empty) { wrap.append(h('div.chart-empty', empty)); return { wrap, body: null }; }
  const body = h('div.chart-body'); wrap.append(body);
  let shown = false; tbtn.onclick = () => { shown = !shown; body.replaceChildren(shown ? tableView(series, unit) : body._svg); };
  return { wrap, body };
}

// series: [{ name, points: [{x:'YYYY-MM-DD', y}] , slot }]
export function lineChart({ title, series, unit = '', height = 190, goal, lowerBetter, empty = 'No data yet — log a few entries and this chart fills in.' }) {
  const pts = series.flatMap((se) => se.points);
  const { wrap, body } = frame(title, series, unit, pts.length < 1 ? empty : null);
  if (!body) return wrap;
  const W = 600, H = height, L = 40, R = 14, T = 12, B = 26;
  const xs = [...new Set(pts.map((p) => p.x))].sort();
  const t0 = Date.parse(xs[0]), t1 = Date.parse(xs[xs.length - 1]) || t0 + 1;
  const span = Math.max(t1 - t0, 86400000);
  let lo = Math.min(...pts.map((p) => p.y), goal ?? Infinity), hi = Math.max(...pts.map((p) => p.y), goal ?? -Infinity);
  if (lo === hi) { lo -= 1; hi += 1; }
  const step = nice((hi - lo) / 4); lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
  const X = (d) => L + ((Date.parse(d) - t0) / span) * (W - L - R) * (xs.length === 1 ? 0 : 1) + (xs.length === 1 ? (W - L - R) / 2 : 0);
  const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img', 'aria-label': title });
  for (let v = lo; v <= hi + 1e-9; v += step) { svg.append(s('line', { x1: L, x2: W - R, y1: Y(v), y2: Y(v), class: 'grid' }), s('text', { x: L - 6, y: Y(v) + 4, class: 'tick', 'text-anchor': 'end' }, document.createTextNode(fmt(v)))); }
  svg.append(s('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, class: 'axis' }));
  const ticks = xs.length <= 6 ? xs : [xs[0], xs[Math.floor(xs.length / 2)], xs[xs.length - 1]];
  ticks.forEach((d) => svg.append(s('text', { x: X(d), y: H - 8, class: 'tick', 'text-anchor': 'middle' }, document.createTextNode(fmtDate(d, { month: 'short', day: 'numeric' })))));
  if (goal != null) svg.append(s('line', { x1: L, x2: W - R, y1: Y(goal), y2: Y(goal), class: 'goal-line' }), s('text', { x: W - R, y: Y(goal) - 5, class: 'tick', 'text-anchor': 'end' }, document.createTextNode(`goal ${fmt(goal, unit)}`)));
  series.forEach((se, i) => {
    const col = `var(--series-${(se.slot ?? i) + 1})`;
    const p = se.points.slice().sort((a, b) => a.x.localeCompare(b.x));
    if (p.length > 1) {
      const d = p.map((q, j) => `${j ? 'L' : 'M'}${X(q.x).toFixed(1)},${Y(q.y).toFixed(1)}`).join('');
      const path = s('path', { d, class: 'line', stroke: col });
      svg.append(path);
      requestAnimationFrame(() => { try { const len = path.getTotalLength(); path.style.strokeDasharray = len; path.style.strokeDashoffset = len; path.getBoundingClientRect(); path.style.transition = 'stroke-dashoffset 900ms cubic-bezier(.2,.7,.2,1)'; path.style.strokeDashoffset = 0; } catch {} });
    }
    if (p.length <= 40) p.forEach((q) => svg.append(s('circle', { cx: X(q.x), cy: Y(q.y), r: 4, class: 'dot', fill: col })));
    const last = p[p.length - 1];
    if (series.length <= 4 && series.length > 1) svg.append(s('text', { x: Math.min(X(last.x) + 6, W - R), y: Y(last.y) - 8, class: 'dlabel', 'text-anchor': X(last.x) > W - 80 ? 'end' : 'start' }, document.createTextNode(se.name)));
  });
  // crosshair + tooltip
  const cross = s('line', { y1: T, y2: H - B, class: 'cross', visibility: 'hidden' });
  const hit = s('rect', { x: L, y: T, width: W - L - R, height: H - T - B, fill: 'transparent' });
  svg.append(cross, hit);
  const tip = h('div.tip'); body.style.position = 'relative'; body.append(svg, tip); body._svg = svg;
  const move = (ev) => {
    const r = svg.getBoundingClientRect(); const px = ((ev.touches?.[0] || ev).clientX - r.left) * (W / r.width);
    let best = xs[0]; xs.forEach((d) => { if (Math.abs(X(d) - px) < Math.abs(X(best) - px)) best = d; });
    cross.setAttribute('x1', X(best)); cross.setAttribute('x2', X(best)); cross.setAttribute('visibility', 'visible');
    tip.replaceChildren(h('b', fmtDate(best)), ...series.map((se, i) => { const q = se.points.find((z) => z.x === best); return q ? h('div', h('i', { style: { background: `var(--series-${(se.slot ?? i) + 1})` } }), `${series.length > 1 ? se.name + ': ' : ''}${fmt(q.y, unit)}`) : null; }));
    tip.style.opacity = 1; const left = (X(best) / W) * r.width; tip.style.left = `${Math.min(Math.max(left, 60), r.width - 60)}px`;
  };
  hit.addEventListener('pointermove', move); hit.addEventListener('pointerdown', move);
  hit.addEventListener('pointerleave', () => { tip.style.opacity = 0; cross.setAttribute('visibility', 'hidden'); });
  return wrap;
}

// bars: [{ label, value, tip }]
export function barChart({ title, bars, unit = '', height = 170, empty = 'No data yet.', slot = 0 }) {
  const { wrap, body } = frame(title, [{ name: title, points: bars.map((b) => ({ x: b.label, y: b.value })) }], unit, bars.every((b) => !b.value) ? empty : null);
  if (!body) return wrap;
  const W = 600, H = height, L = 34, R = 8, T = 10, B = 24;
  const max = nice(Math.max(...bars.map((b) => b.value), 1));
  const bw = (W - L - R) / bars.length; const gap = Math.max(2, bw * 0.28);
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, class: 'chart-svg', role: 'img', 'aria-label': title });
  [0, max / 2, max].forEach((v) => { const y = T + (1 - v / max) * (H - T - B); svg.append(s('line', { x1: L, x2: W - R, y1: y, y2: y, class: 'grid' }), s('text', { x: L - 6, y: y + 4, class: 'tick', 'text-anchor': 'end' }, document.createTextNode(fmt(v)))); });
  const tip = h('div.tip'); body.style.position = 'relative';
  bars.forEach((b, i) => {
    const x = L + i * bw + gap / 2, w = bw - gap, hh = (b.value / max) * (H - T - B), y = H - B - hh;
    const r = Math.min(4, w / 2, hh);
    const d = hh > 0 ? `M${x},${H - B}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${H - B}Z` : '';
    const bar = s('path', { d, class: 'bar', fill: `var(--series-${slot + 1})`, style: `transform-origin: 0 ${H - B}px` });
    svg.append(bar);
    if (bars.length <= 14 || i % Math.ceil(bars.length / 10) === 0) svg.append(s('text', { x: x + w / 2, y: H - 8, class: 'tick', 'text-anchor': 'middle' }, document.createTextNode(b.label)));
    const hit = s('rect', { x: L + i * bw, y: T, width: bw, height: H - T - B, fill: 'transparent' });
    hit.addEventListener('pointerenter', () => { tip.replaceChildren(h('b', b.tipLabel || b.label), h('div', b.tip || fmt(b.value, unit))); tip.style.opacity = 1; const rr = svg.getBoundingClientRect(); tip.style.left = `${Math.min(Math.max(((x + w / 2) / W) * rr.width, 60), rr.width - 60)}px`; bar.classList.add('hl'); });
    hit.addEventListener('pointerleave', () => { tip.style.opacity = 0; bar.classList.remove('hl'); });
    svg.append(hit);
  });
  svg.append(s('line', { x1: L, x2: W - R, y1: H - B, y2: H - B, class: 'axis' }));
  body.append(svg, tip); body._svg = svg;
  return wrap;
}

export function ring(pct, { size = 64, stroke = 7, label, color = 'var(--accent)' } = {}) {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r;
  const svg = s('svg', { viewBox: `0 0 ${size} ${size}`, width: size, height: size, class: 'ring' },
    s('circle', { cx: size / 2, cy: size / 2, r, class: 'ring-bg', 'stroke-width': stroke }),
    s('circle', { cx: size / 2, cy: size / 2, r, class: 'ring-fg', stroke: color, 'stroke-width': stroke, 'stroke-dasharray': c, 'stroke-dashoffset': c, transform: `rotate(-90 ${size / 2} ${size / 2})` }));
  requestAnimationFrame(() => setTimeout(() => svg.lastChild.setAttribute('stroke-dashoffset', c * (1 - Math.max(0, Math.min(100, pct || 0)) / 100)), 30));
  return h('div.ring-wrap', svg, h('div.ring-label', label ?? `${Math.round(pct || 0)}%`));
}

// days: [{ date, value 0..1, tip }] -> GitHub-style consistency grid
export function heatmap({ title, days }) {
  const wrap = h('figure.chart', h('figcaption.chart-head', h('span.chart-title', title)));
  const grid = h('div.heat');
  days.forEach((d) => grid.append(h('i', { title: `${fmtDate(d.date)}: ${d.tip}`, style: { background: d.value == null ? 'var(--heat-0)' : `var(--heat-${Math.min(4, Math.ceil(d.value * 4))})` } })));
  wrap.append(grid, h('div.heat-legend', 'Less ', ...[0, 1, 2, 3, 4].map((i) => h('i', { style: { background: `var(--heat-${i})` } })), ' More'));
  return wrap;
}
