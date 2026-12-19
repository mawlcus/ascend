// Glow-up protocol: the daily appearance plan, phased to Oct 31 2027.
// Rule: only things that can't damage your eyes, teeth, joints, skin or facial bones get scheduled.
// Popular-but-unproven methods that are harmless are scheduled and labelled honestly; risky ones stay research-only.

// Teeth-whitening courses (ADA-style peroxide strips, 14 nights each). Spaced ~3 months apart so enamel/gums rest.
export const WHITEN_COURSES = [
  ['2027-01-04', '2027-01-17'], ['2027-04-05', '2027-04-18'], ['2027-07-05', '2027-07-18'], ['2027-10-04', '2027-10-17'],
];
export const whitenActive = (d) => WHITEN_COURSES.find(([a, b]) => d >= a && d <= b);

// Glow-up phases (line up with the training season map)
export const GLOW_PHASES = [
  { from: '2026-12-01', to: '2027-02-07', name: 'Reset', focus: 'Lock in the daily habits: skincare twice a day, posture, sleep, nasal breathing. Start strength numbers.' },
  { from: '2027-02-08', to: '2027-05-30', name: 'Build', focus: 'Add size: eat enough to gain ~0.5 lb/week, neck + upper-back volume, first whitening courses done.' },
  { from: '2027-06-01', to: '2027-08-31', name: 'Summer peak', focus: 'Most muscle growth + vertical work. SPF every day outside. New haircut/style experiments.' },
  { from: '2027-09-01', to: '2027-10-31', name: 'Sharpen', focus: 'Slow the gain so you stay lean (face looks more defined), final whitening, dialed-in skin and style for Oct 31.' },
];
export const glowPhase = (d) => GLOW_PHASES.find((p) => d >= p.from && d <= p.to) || GLOW_PHASES[GLOW_PHASES.length - 1];

// The daily glow-up routine (~10 min). Lift days get neck work; other days get mobility.
// Neck curls progress through the year: no weight → more reps → light plate → slowly heavier.
export function neckLevel(date) {
  const wk = Math.max(1, Math.floor((new Date(date + 'T12:00') - new Date('2026-12-14T12:00')) / 6048e5) + 1);
  if (wk <= 2) return { wk, curls: 'No weight: lie face-up on your bed with your head off the edge, tuck your chin, curl your head up slowly. 2 × 15', ext: 'Face-down, head off the edge, lift your head back slowly. 2 × 15' };
  if (wk <= 6) return { wk, curls: 'No weight, 2 × 20, 2 s up / 2 s down, chin tucked the whole time', ext: '2 × 20, slow' };
  if (wk <= 12) return { wk, curls: 'Light plate (2.5–5 lb) on a folded towel on your forehead: 2 × 15–20', ext: 'Same plate on the back of your head: 2 × 15–20' };
  return { wk, curls: 'Add 2.5 lb when you get 3 × 20 clean (stay under ~25 lb): 3 × 15–20', ext: '3 × 15–20 + side neck curls 2 × 15 each side' };
}
export function glowRoutine(isLiftDay, date = new Date().toISOString().slice(0, 10)) {
  const nk = neckLevel(date);
  return [
    { t: 'Chin tucks', d: nk.wk <= 4 ? '2 × 10, hold 3 s — fixes forward head (sharper side profile)' : '2 × 12, hold 5 s, then 1 × 10 lying chin tucks (lift your head 1 inch, chin tucked)' },
    { t: 'Wall slides', d: '2 × 10 — shoulders back, chest up' },
    isLiftDay ? { t: 'Neck curls (front)', d: `${nk.curls}. Slow, never jerk.` } : { t: 'Neck isometrics', d: 'Hand pushes forward/back/each side, 2 × 10 s at half effort' },
    isLiftDay ? { t: 'Neck extensions (back)', d: `${nk.ext}. Never bridge on your head.` } : null,
    { t: 'Band pull-aparts', d: '2 × 15 — upper back = broader-looking shoulders' },
    { t: 'Tongue + breathing check', d: '1 min: lips closed, breathe through your nose, tongue resting on the roof of your mouth — relaxed, no pushing' },
    { t: 'Couch stretch', d: '45 s each side — undoes sitting all day, helps you stand tall' },
  ].filter(Boolean);
}

export const GLOW_AM = 'Whitening toothpaste 2 min · cool splash or 2-min cold spoon under eyes if puffy · SPF 30+ even on cloudy days (prevents dark spots from old acne)';
export const GLOW_PM = 'Brush + floss · tongue scrape · no phone in bed (sleep = less puffy eyes, better skin, more growth)';

// Glossary of looksmaxxing terms (what people online mean — not a rating system; the app never scores your face).
export const GLOSSARY = [
  ['PSL', 'An informal 1–10 attractiveness scale from looksmaxxing forums. Not scientific; ratings vary wildly between raters.'],
  ['LTN / MTN / HTN', 'Low-, mid-, high-tier "normie" — slang for below-average, average and above-average looks on that scale.'],
  ['Chadlite / Chad', 'Slang tiers above HTN for very attractive, masculine-looking guys.'],
  ['Looksmaxxing', 'Improving your appearance. "Softmaxxing" = safe stuff (skin, hair, fitness, style). "Hardmaxxing" = surgery/drugs.'],
  ['Mogging', 'Looking better than someone next to you.'],
  ['Hunter eyes', 'Deep-set eyes with a straight, low brow and little visible upper eyelid. Mostly bone structure + genetics.'],
  ['Mewing', 'Resting your tongue on the roof of your mouth. Normal relaxed tongue posture is fine; forcing it to reshape bone isn\'t proven.'],
  ['Canthal tilt', 'The angle of the outer eye corner vs. the inner one. Set by bone and soft tissue; exercises don\'t change it.'],
  ['FWHR', 'Facial width-to-height ratio. Bone structure; doesn\'t change with exercises.'],
  ['Halo effect', 'When one strong trait (great skin, physique, confidence) makes people rate everything about you higher. This is the real lever.'],
];

// What actually moves the needle by Oct 2027, in order of impact (shown on the glow-up screen).
export const LEVERS = [
  { icon: '💪', t: 'Muscle + leanness', d: 'Biggest visual change. Broader shoulders, thicker neck and chest, and staying lean enough that your jaw and cheekbones show. Lift Mon–Thu, eat enough protein.', track: 'Lifts, body weight, waist/neck/arm measurements' },
  { icon: '🧴', t: 'Clear skin', d: 'Benzoyl peroxide + adapalene + SPF every day for 12 weeks before judging. See a dermatologist if it\'s still not clearing — prescription options work.', track: 'Weekly skin check, AM/PM streak' },
  { icon: '😴', t: 'Sleep 8.5–9.5 h', d: 'Less puffy eyes, better skin, more muscle and height growth while you\'re still growing.', track: 'Morning check-in sleep hours' },
  { icon: '🧍', t: 'Posture', d: 'Standing tall at 6\'2" with your head back changes your whole silhouette and side profile in weeks.', track: 'Daily glow-up routine streak' },
  { icon: '💇', t: 'Hair + brows', d: 'A cut that fits your face shape, every 3–4 weeks, and tidy brows (strays only) frame your eyes.', track: 'Haircut + brow reminders' },
  { icon: '😁', t: 'Whiter teeth', d: 'Whitening toothpaste daily + four 14-night strip courses. Stop if your teeth get sensitive; ask your dentist at your next check-up.', track: 'Whitening course progress' },
  { icon: '👕', t: 'Style + grooming', d: 'Clothes that fit, clean shoes, nails trimmed, good smell. Instant and huge.', track: 'Outfit tips in Skin & grooming' },
  { icon: '🏀', t: 'Athleticism + confidence', d: 'Being good at something and carrying yourself like it. Your vertical, game and lifts all feed this.', track: 'Vertical, sprint, shooting %' },
];

// Things that people try that this app will NOT schedule, and why (shown honestly, not hidden).
export const WONT_SCHEDULE = [
  ['Bone smashing / hitting your face', 'Can fracture bones and damage nerves and eyes. No evidence it builds bone.'],
  ['Hard mewing, jaw trainers, chewing hard gum for hours', 'Can shift teeth and cause jaw (TMJ) pain. Relaxed tongue posture is in your routine instead.'],
  ['Crash cutting / dehydrating for a "sharper face"', 'You\'re still growing — it costs muscle, height potential, energy and your game. Lean gaining does more.'],
  ['DIY whitening (lemon, baking-soda scrubbing, strong peroxide)', 'Erodes enamel permanently, which makes teeth look MORE yellow.'],
  ['Steroids, SARMs, "test boosters", peptides', 'Dangerous for a teen: can stop growth plates early, cause acne flares, and hormone damage. Also banned in school sports.'],
  ['Pressing/massaging your eyes, eyelid tape, "hunter eye" exercises', 'Can harm your corneas; doesn\'t change eye shape. Brows, sleep and under-eye care are in your plan instead.'],
  ['Prescription stuff without a doctor (finasteride, isotretinoin, lash serums)', 'Real medicines with real side effects. Ask a dermatologist — isotretinoin is great for severe acne when prescribed.'],
];
