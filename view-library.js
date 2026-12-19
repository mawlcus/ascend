// Resource library: evidence-rated sources and the appearance-technique research.
import { h } from './util.js';
import { chip } from './ui.js';
import { RESOURCES, PRINCIPLES } from './data-resources.js';
import { LOOKS } from './data-care.js';
import { go } from './app.js';

const RATING = { supported: 'Supported', limited: 'Limited evidence', 'not-supported': 'Not supported', harmful: 'Harmful' };

export async function render(root, [tab = 'sources']) {
  root.append(h('div.topbar', h('div.grow', h('h1', 'Library'), h('div.sub', 'What the coaches are based on — with sources, and honest ratings of popular claims'))));
  root.append(h('div.tabs', [['sources', 'Evidence sources'], ['looks', 'Appearance techniques'], ['principles', 'Core principles']].map(([k, l]) => h(`button${tab === k ? '.on' : ''}`, { onclick: () => go(`library/${k}`) }, l))));
  if (tab === 'looks') return looks(root);
  if (tab === 'principles') return root.append(h('div.grid', PRINCIPLES.map(([t, d]) => h('div.card.span-6', h('h3', t), h('p.muted', d)))));
  const topics = [...new Set(RESOURCES.map((r) => r.topic))];
  root.append(h('p.faint', { style: { fontSize: '13px' } }, 'Links were checked on Dec 18, 2026. Social-media claims are checked against professional sources. Opening links needs internet.'));
  topics.forEach((t) => root.append(h('details.acc', { open: t === 'Skin & acne' }, h('summary', `${t} (${RESOURCES.filter((r) => r.topic === t).length})`),
    h('div.list', RESOURCES.filter((r) => r.topic === t).map((r) => h('div.li', h('div.grow', h('a', { href: r.url, target: '_blank', rel: 'noopener' }, r.title), h('div.faint', { style: { fontSize: '12px' } }, r.org, r.verified ? '' : ' · link not auto-verified (site blocks bots)'), h('div.muted', { style: { fontSize: '13px' } }, r.takeaway)), h(`span.pill-rating.r-${r.rating}`, RATING[r.rating])))))));
}

function looks(root) {
  root.append(h('div.card', { style: { marginBottom: '12px' } }, h('p', 'These techniques are popular on TikTok, YouTube and "looksmaxxing" forums. They are listed here for information. ', h('b', 'Only activities rated low-risk are put in your plan'), ' (posture, chin tucks, gentle neck isometrics, eyebrow tidying, sleep/under-eye care). Anything that could damage your eyes, teeth, jaw, joints or facial bones is never scheduled.'),
    h('p.muted', 'This app does not measure, score or rate your face. Faces keep maturing into your early 20s; training, sleep, skin care, posture, grooming and clothes are the levers that actually work.')));
  root.append(...LOOKS.map((l) => h('details.acc', h('summary', l.name, h(`span.pill-rating.r-${l.rating}`, { style: { marginLeft: '8px' } }, RATING[l.rating]), l.scheduled ? chip('in your plan', 'verified') : chip('research only')),
    h('div.stack', { style: { marginTop: '10px' } },
      h('div', h('b', 'Claimed benefit: '), h('span.muted', l.claim)),
      h('div', h('b', 'Evidence: '), h('span.muted', l.evidence)),
      h('div', h('b', 'Risks: '), h('span.muted', l.risks)),
      h('div', h('b', 'Realistic expectations: '), h('span.muted', l.realistic)),
      h('div', h('b', 'In your planner: '), h('span.muted', l.plan)),
      l.src.length ? h('div', h('b', 'Sources: '), ...l.src.map(([t, u], i) => [i ? ' · ' : '', h('a', { href: u, target: '_blank', rel: 'noopener' }, t)])) : null))));
}
