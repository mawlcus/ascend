// Basketball Coach: skill levels from challenge results & shooting data, progressive session builder.
import * as db from './db.js';
import { DRILLS, CHALLENGES, SKILLS } from './data-drills.js';
import { seeded, pick } from './util.js';
import { recentPct, trainingWeeks } from './eng-metrics.js';
import { inSeason } from './eng-strength.js';

export function challengeResults(id) { return db.byDate('challenge').filter((c) => c.challengeId === id); }
export function challengePassed(c, r) {
  if (c.metric === 'pass') return !!r.pass;
  if (c.lowerBetter) return +r.value > 0 && +r.value <= c.target;
  return +r.value >= c.target;
}
export function skillLevel(skill) {
  let lvl = 1;
  CHALLENGES.filter((c) => c.skill === skill).sort((a, b) => a.level - b.level).forEach((c) => {
    const passes = challengeResults(c.id).filter((r) => challengePassed(c, r)).length;
    if (passes >= 2 && c.level >= lvl) lvl = Math.min(4, c.level + 1);
  });
  if (skill === 'shooting') {
    const ft = recentPct('ft', 100);
    if (ft.att >= 100 && ft.pct >= 80) lvl = Math.max(lvl, 4); else if (ft.att >= 100 && ft.pct >= 70) lvl = Math.max(lvl, 3); else if (ft.att >= 50 && ft.pct >= 60) lvl = Math.max(lvl, 2);
  }
  if (skill === 'athletic') { const tw = trainingWeeks(); lvl = tw >= 12 ? 3 : tw >= 4 ? 2 : 1; }
  if (skill === 'conditioning') lvl = 2;
  return lvl;
}
export const levels = () => Object.fromEntries(Object.keys(SKILLS).map((k) => [k, skillLevel(k)]));

export function nextChallenges() {
  const lv = levels();
  return CHALLENGES.filter((c) => {
    if (c.level !== Math.min(lv[c.skill], 4) && !(c.level < lv[c.skill] && challengeResults(c.id).filter((r) => challengePassed(c, r)).length < 2)) return false;
    return challengeResults(c.id).filter((r) => challengePassed(c, r)).length < 2;
  }).slice(0, 4);
}

// Coaching insights based on recorded shooting data.
export function shootingInsights() {
  const out = [];
  const ft = recentPct('ft', 100), three = recentPct('three', 150), mid = recentPct('mid', 150);
  if (ft.att < 30) out.push({ tone: 'info', text: 'Log at least 30 free throws so the coach can calibrate your shooting plan.' });
  else if (ft.pct < 60) out.push({ tone: 'focus', text: `FT ${ft.pct}% (last ${ft.att}). Priority: form shooting + one consistent routine before volume.` });
  else if (ft.pct < 70) out.push({ tone: 'focus', text: `FT ${ft.pct}%. Volume phase: 50 FTs per session in sets of 10. Next unlock at 70%.` });
  else if (ft.pct < 80) out.push({ tone: 'up', text: `FT ${ft.pct}% — pressure free throws unlocked (shoot after sprints). Next unlock at 80%.` });
  else out.push({ tone: 'up', text: `FT ${ft.pct}% — elite range. New challenge: FT ladder (2→10 in a row).` });
  if (three.att >= 50) out.push({ tone: three.pct >= 35 ? 'up' : 'focus', text: `3PT ${three.pct}% over ${three.att} attempts. ${three.pct >= 35 ? 'Add movement & off-dribble threes.' : 'Stay with catch-and-shoot until 35%.'}` });
  if (mid.att >= 50) out.push({ tone: 'info', text: `Midrange ${mid.pct}% over ${mid.att}.` });
  return out;
}

const WARMUP = { id: 'warmup', name: 'Neuromuscular warm-up', mins: 10, how: 'Jog, skips, lateral shuffles, carioca, 2×10 bodyweight squats, 2×8 lunges, 2×6 jump-and-stick landings (knees over toes), calf raises. Evidence: 10–15 min warm-ups 2–3x/week cut lower-limb injuries ~40%.', skill: 'prep' };

export function buildHoopsSession(date, s, opts = {}) {
  const lv = levels();
  const rnd = seeded('hoops' + date);
  const count = db.all('hoops', (h) => h.date < date).length;
  const focusOrder = ['shooting', 'handling', 'finishing', 'defense'];
  // Weakest skill gets an extra rotation slot.
  const weakest = focusOrder.reduce((a, b) => (lv[b] < lv[a] ? b : a));
  const rotation = [...focusOrder, weakest];
  const focus = opts.focus || rotation[count % rotation.length];
  const team = inSeason(date, s);
  const total = opts.minutes || (team ? 35 : 60);
  const pickDrill = (skill, max = lv[skill]) => {
    const pool = DRILLS.filter((d) => d.skill === skill && d.level <= max);
    const top = pool.filter((d) => d.level === Math.max(...pool.map((x) => x.level)));
    return rnd() < 0.65 && top.length ? pick(top, rnd) : pick(pool, rnd);
  };
  const blocks = [WARMUP];
  blocks.push(pickDrill(focus));
  const second = pickDrill(focus); if (second.id !== blocks[1].id) blocks.push(second);
  blocks.push(pickDrill('weakhand'));
  const athleticDay = !team && !opts.noJumps && (count % 2 === 0);
  if (athleticDay) blocks.push(pickDrill('athletic'));
  if (!team && focus !== 'shooting') blocks.push(pickDrill('shooting'));
  blocks.push({ id: 'ft-finisher', name: 'Free-throw finisher', mins: 6, how: 'Shoot 20 FTs in sets of 2 (like a game). Log makes — this feeds your FT chart.', skill: 'shooting' });
  let mins = blocks.reduce((t, b) => t + b.mins, 0);
  while (mins > total && blocks.length > 3) { const r = blocks.splice(blocks.length - 2, 1)[0]; mins -= r.mins; }
  const notes = [];
  if (team) notes.push('In-season: team practice covers conditioning, so this is a short skill session.');
  if (athleticDay) notes.push('Jump/agility work is placed early while you are fresh; stop if jump height drops.');
  if (opts.noJumps) notes.push('No jump work today (fatigue/game/ski).');
  notes.push(`Focus rotates by session; your weakest area (${SKILLS[weakest]}) gets an extra slot.`);
  return { focus, label: SKILLS[focus], blocks, minutes: mins, notes, levels: lv };
}
