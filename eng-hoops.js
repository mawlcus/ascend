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

// ================= Basketball program (v2.4) =================
// Research basis: committed HS players doing 8–12 h/week of skill work, 1–2 rest days/week, quality > raw volume,
// a mix of blocked (form/grooving) and random/game-like practice (better retention/transfer), and live play.
export const HOOPS_PHASES = [
  { id: 'foundation', from: '2026-12-01', to: '2027-02-28', name: 'Foundation', focus: 'Shot form, tight handle, finishing touch with both hands', makes: 150, random: 0.25 },
  { id: 'build', from: '2027-03-01', to: '2027-05-31', name: 'Skill build', focus: 'Game moves, weak hand, midrange & pull-ups', makes: 200, random: 0.4 },
  { id: 'summer', from: '2027-06-01', to: '2027-08-15', name: 'Summer grind', focus: 'Volume + live play + vertical', makes: 250, random: 0.5 },
  { id: 'preseason', from: '2027-08-16', to: '2027-10-31', name: 'Pre-season', focus: 'Game speed, conditioning, tryout-ready', makes: 200, random: 0.6 },
];
export const hoopsPhase = (d) => HOOPS_PHASES.find((p) => d >= p.from && d <= p.to) || HOOPS_PHASES[HOOPS_PHASES.length - 1];

export const SESSION_TYPES = {
  handle: { label: 'Handles + finishing', icon: '🏀' },
  shoot: { label: 'Shooting lab', icon: '🎯' },
  score: { label: 'Scoring moves + defense', icon: '🔥' },
  compete: { label: 'Live play', icon: '⛹️' },
  long: { label: 'Saturday skill session', icon: '🏆' },
  touch: { label: 'Light touch (optional)', icon: '🙌' },
};
// Weekday → court session type (school/off-season weeks). Sun = rest.
export const WEEK_TEMPLATE = { 1: 'handle', 2: 'shoot', 3: 'score', 4: 'shoot', 5: 'compete', 6: 'long', 0: null };

const HANDLES_AM = [
  'Stationary series: 30 s each — R pound, L pound, crossover, between legs, behind back, figure-8. Eyes up.',
  'Two-ball: 45 s each — same time, alternating, high-low, crossovers. Count your losses and beat it next time.',
  'Tennis-ball toss dribble (each hand 60 s) + 2 min of hesitation / in-and-out reps at full speed.',
  'Weak-hand only: 5 min of every move with your off hand, then 5 min of your 3 favorite combos.',
];
export function morningHandles(date) {
  const i = Math.abs(Math.floor(new Date(date + 'T12:00').getTime() / 864e5)) % HANDLES_AM.length;
  return { label: 'Morning handles', minutes: 15, how: `${HANDLES_AM[i]} Any hard floor, garage or driveway works. 1,000+ touches a day is how handles get automatic.` };
}

export function buildCourtSession(date, s, opts = {}) {
  const lv = levels(); const rnd = seeded('court' + date); const ph = hoopsPhase(date);
  const type = opts.type || 'shoot';
  const pickDrill = (skill, max = lv[skill]) => {
    const pool = DRILLS.filter((d) => d.skill === skill && d.level <= max);
    const top = pool.filter((d) => d.level === Math.max(...pool.map((x) => x.level)));
    return rnd() < 0.65 && top.length ? pick(top, rnd) : pick(pool, rnd);
  };
  const seg = (id, name, mins, how, skill, extra = {}) => ({ id, name, mins, how, skill, ...extra });
  const warm = seg('warmup', 'Warm-up + form shooting', 10, 'Jog, skips, lateral shuffles, 2×10 squats, 2×6 jump-and-stick landings. Then form shots 3–5 ft from the rim, one hand, until 15 swishes. (Neuromuscular warm-ups cut lower-leg injuries ~40%.)', 'prep');
  const spot = (m) => seg('spot', 'Catch-and-shoot, 5 spots', m, `Corners, wings, top. Spin the ball out, 1–2 step into the shot, game speed. ${ph.id === 'foundation' ? '10 makes per spot from midrange, then step back to the arc.' : '10 makes per spot from three.'} Track makes.`, 'shooting');
  const random = (m) => seg('random', 'Random-spot game shots', m, 'Never shoot twice in a row from the same spot or the same move: catch-and-shoot, 1-dribble pull-up, step-back, floater — mix them. Harder now, sticks better in games (variable practice).', 'shooting');
  const ft = (m, tired) => seg('ft', tired ? 'Free throws when tired' : 'Free throws in pairs', m, tired ? 'Sprint baseline-to-baseline, then shoot 2. Repeat 10×. Log makes.' : 'Shoot in pairs like a game, same routine every time, 20–30 total. Log makes.', 'shooting');
  const live = (m) => seg('live', 'Live play', m, 'Pickup / open gym / 1v1–3v3. Focus: one thing from this week (e.g. use your weak hand twice a game). No one around? "Beat the ghost": game-speed moves into shots; make = +1, miss = ghost +2, play to 21.', 'game');
  const speed = seg('speed', 'Speed & agility', 10, '6 × 10–20 yd sprints + 4 pro-agility reps, full rest between. Quality only — stop when you slow down.', 'athletic');
  const cond = seg('cond', 'Conditioning', 10, ph.id === 'preseason' ? '17s (sideline-to-sideline ×17 in under 60 s) ×3, 2 min rest — tryout prep.' : 'Full-court layups: 60 s on / 60 s off ×4. Count makes.', 'conditioning');
  let blocks = [];
  if (type === 'handle') blocks = [warm, { ...pickDrill('handling'), mins: 15 }, seg('combo', 'Moves into finishes', 10, 'Hesi-cross, in-and-out, snatch-back into a layup or floater. 6 each side, full speed.', 'handling'), { ...pickDrill('finishing'), mins: 12 }, { ...pickDrill('weakhand'), mins: 8 }, ft(5)];
  else if (type === 'shoot') blocks = [warm, spot(18), { ...pickDrill('shooting'), mins: 12 }, random(10), ft(10)];
  else if (type === 'score') blocks = [warm, seg('combo', 'Scoring moves at game speed', 15, 'Jab series, drive & kick-out (to yourself), pull-ups off 1–2 dribbles, floaters. Mix every rep.', 'handling'), { ...pickDrill('defense'), mins: 12 }, cond, ft(8, true)];
  else if (type === 'compete') blocks = [warm, live((opts.minutes || 90) >= 120 ? 90 : 60), spot(10), ft(10)];
  else if (type === 'long') blocks = [warm, { ...pickDrill('handling'), mins: 15 }, { ...pickDrill('finishing'), mins: 15 }, spot(20), { ...pickDrill('shooting'), mins: 15 }, { ...pickDrill('weakhand'), mins: 10 }, live(20), ft(10)];
  else if (type === 'touch') blocks = [seg('touch', 'Form shooting + FTs', 20, 'Relaxed: 50 form shots close, 30 free throws. No sprinting. Good for rest days or the day before a game.', 'shooting')];
  if (opts.speed && !opts.noJumps && type !== 'touch') blocks.splice(1, 0, speed);
  if (opts.noJumps) blocks = blocks.filter((b) => b.id !== 'cond' && b.skill !== 'athletic');
  if (opts.extra) blocks.splice(blocks.length - 1, 0, random(opts.extra));
  // fit to the time available (drop least important middle blocks first)
  const target = opts.minutes;
  let mins = blocks.reduce((t, b) => t + b.mins, 0);
  if (target) { while (mins > target + 5 && blocks.length > 3) { const r = blocks.splice(blocks.length - 2, 1)[0]; mins -= r.mins; } }
  const scale = opts.deload ? 0.75 : 1;
  blocks = blocks.map((b) => ({ ...b, mins: Math.max(5, Math.round((b.mins * scale) / 5) * 5) }));
  mins = blocks.reduce((t, b) => t + b.mins, 0);
  const makes = type === 'touch' ? 50 : Math.round((ph.makes * (type === 'shoot' ? 1 : type === 'long' ? 1.2 : 0.5) * scale) / 10) * 10;
  const ftP = recentPct('ft', 100);
  const notes = [`${ph.name} phase: ${ph.focus}.`, `Goal today: ${makes} makes${ftP.att >= 30 ? ` · your FT% is ${ftP.pct}% (last ${ftP.att})` : ''}.`];
  if (opts.deload) notes.push('Lighter week (every 4th): same skills, ~25% less volume so your legs bounce back.');
  if (opts.noJumps) notes.push('No sprints or jumps today (fatigue / game / ski).');
  if (opts.order === 'after') notes.push('After lifting: legs are a bit tired — that is game-like for shooting. Keep form perfect.');
  return { type, focus: type, label: SESSION_TYPES[type].label, icon: SESSION_TYPES[type].icon, blocks, minutes: mins, notes, levels: lv, makes, phase: ph };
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
