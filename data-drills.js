// Basketball drills by skill and level (1 = foundation … 4 = advanced).
export const SKILLS = {
  shooting: 'Shooting', handling: 'Ball handling', finishing: 'Finishing', defense: 'Defense & footwork',
  weakhand: 'Weak hand', athletic: 'Vertical & agility', conditioning: 'Conditioning',
};

const D = (id, skill, level, name, mins, how, focus) => ({ id, skill, level, name, mins, how, focus });
export const DRILLS = [
  // Shooting
  D('form', 'shooting', 1, 'Form shooting (one hand)', 8, '5 spots 3–5 ft from rim, 10 makes each with only your shooting hand. Ball on fingertips, elbow under, hold the follow-through.', 'Same release every rep'),
  D('ft-routine', 'shooting', 1, 'Free-throw routine builder', 8, 'Pick one routine (dribbles, breath, look at rim) and use it on every FT. 2 sets of 10.', 'Consistent routine'),
  D('around-world', 'shooting', 2, 'Around the world (midrange)', 10, '7 spots around the key at 12–15 ft. Must make 2 in a row to advance.', 'Footwork into the shot'),
  D('catch-shoot', 'shooting', 2, 'Catch-and-shoot from 5 spots', 12, 'Spin the ball out to yourself, 1–2 step into the shot. 5 attempts per spot, log makes.', 'Feet ready before the catch'),
  D('ft-pressure', 'shooting', 3, 'Pressure free throws', 8, 'Sprint baseline-to-baseline, then shoot 2 FTs. Repeat 10 times. Log makes.', 'Shooting tired'),
  D('off-dribble', 'shooting', 3, 'Pull-up jumpers off 1–2 dribbles', 12, 'From the wing and top: jab, one or two hard dribbles, pull-up. 5 per side.', 'Balanced stop'),
  D('three-ladder', 'shooting', 3, '3-point ladder', 12, '5 spots behind the arc. Make 3/5 per spot to move on; time the full circuit.', 'Legs in the shot'),
  D('game-speed', 'shooting', 4, 'Game-speed movement shooting', 15, 'Relocation shots, curls off a chair/cone, step-back threes. 50 shots, log makes by zone.', 'Shot prep at full speed'),
  D('ft-ladder', 'shooting', 4, 'Free-throw ladder challenge', 10, 'Make 2 in a row, then 3, then 4, up to 10 in a row. Log total attempts.', 'Concentration'),
  // Handling
  D('pound', 'handling', 1, 'Stationary pounds & crossovers', 8, '30 s each: right pound, left pound, crossover, between legs, behind back. Eyes up.', 'Ball below the knee, eyes up'),
  D('two-ball', 'handling', 2, 'Two-ball dribbling', 8, '30 s each: same-time, alternating, high-low, crossovers. Count losses.', 'Rhythm with both hands'),
  D('cone-attack', 'handling', 2, 'Cone attack series', 10, '4 cones in a line: cross at each, then between legs, then behind back, then hesitation. Full speed down, jog back.', 'Change of pace'),
  D('tennis-ball', 'handling', 3, 'Tennis-ball toss dribble', 8, 'Dribble with one hand, toss and catch a tennis ball with the other. Switch hands.', 'Ball security without looking'),
  D('combo-moves', 'handling', 3, 'Combo moves into a finish', 12, 'Hesi-cross, in-and-out-cross, snatch-back into a pull-up or layup. 6 reps each side.', 'Selling the move'),
  D('pressure-handle', 'handling', 4, 'Handling under pressure', 12, 'Dribble while a friend swipes with a pool noodle/towel, or full-court zig-zag against a defender.', 'Protecting the ball'),
  // Finishing
  D('mikan', 'finishing', 1, 'Mikan drill', 6, 'Alternate layups under the rim without letting the ball touch the floor. Count makes in 60 s.', 'Touch with both hands'),
  D('euro', 'finishing', 2, 'Euro step & pro hop finishes', 10, 'From the wing: euro step, pro hop, inside-hand layup. 5 each side.', 'Footwork & balance'),
  D('reverse', 'finishing', 2, 'Reverse & up-and-under', 10, 'Baseline drives into reverse layups and post up-and-unders. 5 each side.', 'Using the rim'),
  D('contact', 'finishing', 3, 'Contact finishes', 10, 'Have a friend bump you with a pad (or a wall bump) as you go up. Finish strong.', 'Body control through contact'),
  D('floater', 'finishing', 3, 'Floaters & runners', 10, '1-foot and 2-foot floaters from 6–10 ft over a raised hand/chair.', 'Soft high arc'),
  // Defense / footwork
  D('slides', 'defense', 1, 'Defensive slides', 6, 'Lane slides: 4 x 20 s. Low stance, hands active, never cross your feet.', 'Low hips'),
  D('closeouts', 'defense', 2, 'Closeout drill', 8, 'From the paint sprint to a cone at the arc, chop feet, high hand, then slide 2 steps. 10 reps.', 'Controlled arrival'),
  D('zig-zag', 'defense', 2, 'Zig-zag defense', 8, 'Full-court zig-zag slides with drop steps. 3 trips.', 'Hip turn'),
  D('jump-stop', 'defense', 1, 'Jump-stop & pivot footwork', 6, 'Jump stop, front pivot, reverse pivot, triple-threat. 10 each.', 'Balance'),
  D('shell', 'defense', 3, 'Reaction mirror drill', 8, 'Partner moves randomly along the lane line; you mirror. 6 x 15 s.', 'Reaction time'),
  // Weak hand
  D('wh-layups', 'weakhand', 1, 'Weak-hand layups', 6, '20 layups with your weak hand from both sides. Count makes.', 'Off-hand touch'),
  D('wh-dribble', 'weakhand', 1, 'Weak-hand only dribble walk', 6, 'Walk, then jog, then run full court using only your weak hand. 4 trips.', 'Confidence'),
  D('wh-moves', 'weakhand', 2, 'Weak-hand moves', 8, 'Crossovers and hesitations starting and finishing with the weak hand. 10 reps each.', 'Both directions'),
  D('wh-finish', 'weakhand', 3, 'Weak-hand game finishes', 10, 'Drives to the weak hand: floaters, reverse, and euro finishes with the off hand only.', 'Game situations'),
  // Athletic
  D('agility-ladder', 'athletic', 1, 'Agility ladder / line hops', 8, 'Fast feet patterns: in-in-out-out, lateral shuffle, icky shuffle. Quality first.', 'Quick ground contacts'),
  D('pro-agility', 'athletic', 2, '5-10-5 pro-agility reps', 8, '6 reps with full rest (60–90 s). Time the best one.', 'Hard plant & push'),
  D('sprints', 'athletic', 2, 'Acceleration sprints', 8, '6 x 10–20 yd sprints from a split stance, walk back recovery.', 'Forward lean, powerful arms'),
  D('jump-series', 'athletic', 2, 'Jump series', 10, 'Pogos 2x15, broad jumps 3x3, box jumps 3x3. Full rest. Stop if height drops.', 'Max intent'),
  D('approach', 'athletic', 3, 'Approach jumps & touches', 8, '3–4 step approach, reach for rim/backboard. 3 x 3. Log best reach.', 'Penultimate step'),
  // Conditioning
  D('suicides', 'conditioning', 2, 'Line sprints (suicides)', 8, '4–6 reps, rest equal to work time.', 'Hard turns'),
  D('full-court', 'conditioning', 3, 'Full-court layup series', 8, 'Continuous full-court layups for 60 s, rest 60 s, x5. Count makes.', 'Finishing tired'),
];

// Challenges with pass criteria – passing twice levels up that skill.
export const CHALLENGES = [
  { id: 'c-ft10', skill: 'shooting', level: 1, name: 'Make 7 of 10 free throws', metric: 'makes', target: 7, of: 10 },
  { id: 'c-ft-row', skill: 'shooting', level: 2, name: 'Make 5 free throws in a row', metric: 'streak', target: 5 },
  { id: 'c-ft-8', skill: 'shooting', level: 3, name: 'Make 8 of 10 free throws after a sprint', metric: 'makes', target: 8, of: 10 },
  { id: 'c-ft-ladder', skill: 'shooting', level: 4, name: 'Finish the FT ladder in under 70 attempts', metric: 'attempts', target: 70, lowerBetter: true },
  { id: 'c-3-5spot', skill: 'shooting', level: 3, name: 'Make 12 of 25 threes from 5 spots', metric: 'makes', target: 12, of: 25 },
  { id: 'c-mikan', skill: 'finishing', level: 1, name: 'Mikan drill: 20 makes in 60 s', metric: 'makes', target: 20 },
  { id: 'c-mikan2', skill: 'finishing', level: 2, name: 'Mikan drill: 28 makes in 60 s', metric: 'makes', target: 28 },
  { id: 'c-two-ball', skill: 'handling', level: 1, name: '60 s two-ball dribble without losing it', metric: 'pass' },
  { id: 'c-tennis', skill: 'handling', level: 2, name: 'Tennis-ball toss dribble 60 s each hand, no misses', metric: 'pass' },
  { id: 'c-combo', skill: 'handling', level: 3, name: '10 combo moves full speed without a turnover', metric: 'pass' },
  { id: 'c-wh-layup', skill: 'weakhand', level: 1, name: 'Weak-hand layups: 15 of 20', metric: 'makes', target: 15, of: 20 },
  { id: 'c-wh-layup2', skill: 'weakhand', level: 2, name: 'Weak-hand layups: 18 of 20 at game speed', metric: 'makes', target: 18, of: 20 },
  { id: 'c-wh-full', skill: 'weakhand', level: 3, name: 'Full-court weak-hand-only dribble under 6 s', metric: 'seconds', target: 6, lowerBetter: true },
  { id: 'c-slides', skill: 'defense', level: 1, name: 'Lane slides: 12 touches in 30 s', metric: 'count', target: 12 },
  { id: 'c-slides2', skill: 'defense', level: 2, name: 'Lane slides: 15 touches in 30 s', metric: 'count', target: 15 },
];

export const COURT_ZONES = [
  { id: 'ra', label: 'Restricted area', kind: 'finish' },
  { id: 'paint', label: 'Paint (non-RA)', kind: 'mid' },
  { id: 'ft', label: 'Free throw', kind: 'ft' },
  { id: 'lb-mid', label: 'Left baseline mid', kind: 'mid' },
  { id: 'rb-mid', label: 'Right baseline mid', kind: 'mid' },
  { id: 'le-mid', label: 'Left elbow', kind: 'mid' },
  { id: 're-mid', label: 'Right elbow', kind: 'mid' },
  { id: 'top-mid', label: 'Top of key mid', kind: 'mid' },
  { id: 'lc3', label: 'Left corner 3', kind: 'three' },
  { id: 'rc3', label: 'Right corner 3', kind: 'three' },
  { id: 'lw3', label: 'Left wing 3', kind: 'three' },
  { id: 'rw3', label: 'Right wing 3', kind: 'three' },
  { id: 'top3', label: 'Top of key 3', kind: 'three' },
];
