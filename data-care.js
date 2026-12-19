// Personal-care content: skincare, grooming, posture, hairstyles, appearance-technique research.

export const SKIN_AM = [
  { id: 'cleanse', label: 'Gentle cleanser (lukewarm water, fingertips, pat dry)' },
  { id: 'bp', label: 'Benzoyl peroxide 2.5–5% wash or leave-on (if using)', optional: true },
  { id: 'moist', label: 'Oil-free, non-comedogenic moisturizer' },
  { id: 'spf', label: 'SPF 30+ non-comedogenic sunscreen (yes, in winter & on the slopes)' },
];
export const SKIN_PM = [
  { id: 'cleanse', label: 'Gentle cleanser (also after sweaty practice)' },
  { id: 'adapalene', label: 'Adapalene 0.1% — pea-sized amount over the whole face, on DRY skin' },
  { id: 'moist', label: 'Moisturizer (apply before adapalene if it stings — "buffering")' },
  { id: 'hands', label: 'Hands off: no picking or popping' },
];

export const SKIN_RULES = [
  'Change pillowcase 2x/week and wipe your phone screen.',
  'Wash face after practice or skiing within ~1 hour; shower when possible.',
  'Headbands/helmets/hats: wash regularly — friction + sweat can trigger breakouts.',
  'Give any routine 8–12 weeks. If breakouts are painful, deep, scarring, or not improving by 12 weeks, see a dermatologist (prescription options work very well).',
];

// Adapalene ramp-up (start slow to avoid irritation).
export function adapaleneSchedule(daysSinceStart, recentIrritation) {
  if (daysSinceStart == null) return { freq: 'not started', every: 0, note: 'Set your start date in Care → Products to begin the ramp-up.' };
  if (recentIrritation >= 3) return { freq: 'every 3rd night', every: 3, note: 'Irritation is high, so the coach cut frequency. Moisturize first ("buffer").' };
  if (daysSinceStart < 14) return { freq: 'every other night', every: 2, note: 'Weeks 1–2: every other night to let skin adjust.' };
  if (daysSinceStart < 28 && recentIrritation >= 2) return { freq: 'every other night', every: 2, note: 'Mild irritation — staying every other night a bit longer.' };
  return { freq: 'nightly', every: 1, note: 'Skin has adjusted; nightly use.' };
}

export const GROOMING = [
  { id: 'brush-am', label: 'Brush teeth 2 min (fluoride)', when: 'am', area: 'dental' },
  { id: 'brush-pm', label: 'Brush teeth 2 min + floss', when: 'pm', area: 'dental' },
  { id: 'shower', label: 'Shower (after training)', when: 'any', area: 'hygiene' },
  { id: 'deo', label: 'Deodorant', when: 'am', area: 'hygiene' },
];

export const PERIODIC = [
  { id: 'haircut', label: 'Haircut', everyDays: 28, area: 'hair', tip: 'Book 3–5 weeks apart; screenshot the style you want and say how much length to leave.' },
  { id: 'brows', label: 'Eyebrow tidy (strays only)', everyDays: 14, area: 'brows', tip: 'Tweeze only obvious strays between the brows and under the arch. Do not thin the shape; brush brows up to see what is out of line.' },
  { id: 'nails', label: 'Trim nails', everyDays: 7, area: 'hygiene', tip: 'Short, clean nails also help ball handling.' },
  { id: 'pillow', label: 'Change pillowcase', everyDays: 4, area: 'skin', tip: 'Fresh pillowcase twice a week helps acne-prone skin.' },
  { id: 'dentist', label: 'Dentist check-up', everyDays: 182, area: 'dental', tip: 'Every 6 months.' },
  { id: 'shoes', label: 'Check basketball shoe wear', everyDays: 60, area: 'gear', tip: 'Worn traction = ankle risk. Consider lace-up ankle braces (they cut ankle sprains ~68% in a high-school RCT).' },
];

// Daily posture & face/neck routine (only low-risk, evidence-informed activities are scheduled).
export const POSTURE_ROUTINE = [
  { ex: 'chin-tuck', dose: '2 × 10 (3 s hold)' },
  { ex: 'wall-slide', dose: '2 × 10' },
  { ex: 'thoracic-rot', dose: '8 each side' },
  { ex: 'couch-stretch', dose: '45 s each side' },
  { ex: 'face-pull', dose: '2 × 15 band pull-aparts' },
];
export const NECK_ROUTINE = { label: 'Neck isometrics', dose: 'Hand resistance: forward, back, each side — 2 × 10 s at ~50% effort', note: 'Neck strength is useful for contact sports. Gentle and controlled — never jerky, never bridging on your head.' };

export const HAIRSTYLES = [
  { name: 'Textured crop', fits: 'Straight or wavy, thick hair', ask: 'Short faded or tapered sides, 1–2" textured top pushed forward. Low maintenance; matte clay.', upkeep: 'Every 3–4 weeks' },
  { name: 'Mid taper with longer top', fits: 'Most hair types', ask: 'Taper around ears/neckline only, 2–3" on top, scissor-cut for movement.', upkeep: 'Every 4 weeks' },
  { name: 'Curly top / taper', fits: 'Curly or coily hair', ask: 'Low or mid taper, keep curl length on top; ask for shape-up of the edges.', upkeep: 'Every 2–3 weeks for edges' },
  { name: 'Buzz / short crew', fits: 'Any; great for sport', ask: 'Even guard all over (#3–#4) or crew with slightly longer front.', upkeep: 'Every 2–3 weeks (can DIY)' },
  { name: 'Flow / medium length', fits: 'Wavy, thick hair', ask: 'Grow out with trims every 6–8 weeks to keep shape; layer the back.', upkeep: 'Trim every 6–8 weeks' },
  { name: 'Side part (clean)', fits: 'Straight hair, events', ask: 'Short sides, 2–3" top, part line natural (not shaved).', upkeep: 'Every 3–4 weeks' },
];
export const HAIR_CARE = [
  'Shampoo 2–4x/week (daily if very oily or after sweaty practice); condition the lengths.',
  'Keep hair products off your forehead — oily pomades can trigger forehead acne ("pomade acne"). Prefer water-based or matte clays.',
  'Sleep and protein support normal hair; supplements are not needed unless a doctor finds a deficiency.',
];

export const OUTFIT_TIPS = [
  'Fit matters more than brand: shoulders seams at your shoulder, sleeves ending at the wrist bone, no-break or slight-break pants.',
  'At 6\'2", look for "tall" sizes so shirts and hoodies cover your waist when you raise your arms.',
  'Build a capsule: 2 jeans/chinos, 5 plain tees, 2 hoodies/crewnecks, 1 jacket, 1 clean pair of white or neutral sneakers.',
  'Neutral base colors (navy, gray, black, olive, white) make every combination work.',
];

// Appearance-technique research. scheduled: whether the planner will ever schedule it.
// rating: supported | limited | not-supported | harmful
export const LOOKS = [
  { id: 'posture', name: 'Posture correction (chin tucks, upper-back strength)', rating: 'supported', scheduled: true,
    claim: 'Stand taller, broader-looking shoulders, less "tech neck".',
    evidence: 'No single "correct" posture prevents pain, but strengthening the upper back and deep neck flexors and moving often reliably improves how upright you carry yourself and reduces neck/shoulder discomfort for many people.',
    risks: 'Very low. Avoid forcing end ranges.',
    realistic: 'Within ~4–8 weeks you can carry yourself more upright with less effort. It changes how you stand, not your bone structure.',
    plan: 'Daily 6-min posture routine + face pulls/rows in strength sessions.', src: [['NHS South Tees: Posture reframed', 'https://www.southtees.nhs.uk/?p=20758']] },
  { id: 'chin-tucks', name: 'Chin tucks', rating: 'supported', scheduled: true,
    claim: 'Fix forward head posture; sharper side profile.',
    evidence: 'Deep neck flexor training is a common PT exercise for forward-head posture and neck pain. Any "jawline" effect is only from changing head position — the bones and fat don\'t change.',
    risks: 'Very low; stop if it causes dizziness or pain.',
    realistic: 'Better head carriage after several weeks of consistency.', plan: 'Part of the daily posture routine.', src: [['Blomgren 2018: deep cervical flexor training review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6263552']] },
  { id: 'neck', name: 'Neck training (neck curls + extensions)', rating: 'limited', scheduled: true,
    claim: 'Thicker neck that looks more athletic; protection in contact.',
    evidence: 'Neck muscles grow with training like any muscle. Evidence that neck strength lowers concussion risk is promising but mixed.',
    risks: 'Heavy neck bridges or jerky loading can injure the cervical spine. Use controlled isometrics or light bands.',
    realistic: 'Modest size/strength gains over months (a thicker neck shows most in photos from the front).', plan: 'Neck curls + extensions on every lift day, starting with no weight and adding a little every few weeks; isometrics on other days.', src: [['Collins 2014: neck strength & concussion (HS athletes)', 'https://read.qxmd.com/read/24930131/neck-strength-a-protective-factor-reducing-risk-for-concussion-in-high-school-sports']] },
  { id: 'hyoid', name: 'Neck curls / chin tucks to "raise the hyoid bone"', rating: 'limited', scheduled: true,
    claim: 'Training the front of the neck pulls the hyoid (the small bone under your jaw) higher, giving a sharper jaw-to-neck angle.',
    evidence: 'No study shows exercise permanently raises the hyoid. Where it sits is mostly set by your anatomy. What makes the area under the chin look sharp or soft is mainly fat under the chin (body fat) and head posture. Forward head posture makes the angle look worse; chin tucks fix posture, and neck curls build the neck muscles around it. So the exercises still help how it looks, just not by moving the bone.',
    risks: 'Low with light, slow reps. Never jerk, never bridge on your head, stop if you get dizzy, tingling or pain.',
    realistic: 'Better posture within weeks; a thicker, more athletic neck over months; the sharpest change comes from staying lean.',
    plan: 'Chin tucks daily + neck curls/extensions on lift days (already in your routine).', src: [['Blomgren 2018: deep cervical flexor training review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6263552']] },  { id: 'facial-exercise', name: 'Facial exercises / "face yoga"', rating: 'limited', scheduled: false,
    claim: 'Lift cheeks, slimmer face, defined jaw.',
    evidence: 'One small trial (middle-aged women, 20 weeks) found modest fullness in the upper cheeks; there is no good evidence in teens and none for fat loss in the face ("spot reduction" does not work).',
    risks: 'Low, but repeated grimacing could add expression lines; jaw-heavy routines can aggravate TMJ.',
    realistic: 'Little visible change for a teenager. Overall body-fat level, sleep, and skin care have far more effect on facial definition.',
    plan: 'Research only — not scheduled.', src: [['Alam 2018, JAMA Dermatology facial exercise trial', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5885810/']] },
  { id: 'mewing', name: 'Mewing / tongue posture', rating: 'not-supported', scheduled: false,
    claim: 'Reshape the jaw and midface by pressing the tongue to the roof of the mouth.',
    evidence: 'The American Association of Orthodontists says there is no research showing a jawline or facial benefit. A relaxed, closed-lip resting posture with nasal breathing is normal; forcefully pressing is not proven to change bones.',
    risks: 'Can shift teeth or worsen jaw (TMJ) pain when done forcefully.',
    realistic: 'No reliable facial change. If you mouth-breathe or snore a lot, see a doctor/dentist — that is a real, treatable issue.',
    plan: 'Not scheduled (risk to teeth and jaw).', src: [['AAO: Is mewing bad for you?', 'https://aaoinfo.org/whats-trending/is-mewing-bad-for-you']] },
  { id: 'jaw-gum', name: 'Jawline gum / chewing devices', rating: 'not-supported', scheduled: false,
    claim: 'Build a chiseled jawline.',
    evidence: 'May enlarge the masseter (wider, squarer lower face) but will not "define" the jawline; excessive chewing can cause jaw pain.',
    risks: 'TMJ pain, headaches, tooth wear.',
    realistic: 'Not worth the jaw risk.', plan: 'Not scheduled (risk to teeth and jaw).', src: [['ADA News: facial fitness gum', 'https://adanews.ada.org/huddles/experts-expose-legitimacy-of-facial-fitness-gum/']] },
  { id: 'jawline', name: 'Jawline development claims (general)', rating: 'limited', scheduled: false,
    claim: 'Sharper jaw through exercises, gum, mewing, supplements.',
    evidence: 'Jaw definition is mostly genetics, normal growth (which continues into your late teens), body-fat level, and posture/head position. Exercises do not reshape bone.',
    risks: 'Depends on method; the hard-chewing and bone-pressure methods carry real risk.',
    realistic: 'Training consistently, a healthy body-fat level, good sleep and good posture are the safe levers. Your face is still maturing until roughly your early 20s.',
    plan: 'Handled indirectly via training, nutrition, sleep, posture.', src: [['AAO: Does mewing reshape your jaw?', 'https://aaoinfo.org/whats-trending/is-mewing-bad-for-you/']] },
  { id: 'bone-smash', name: 'Cheekbone / facial bone "development" (incl. bone smashing)', rating: 'harmful', scheduled: false,
    claim: 'Tapping or hitting facial bones causes them to grow more prominent.',
    evidence: 'The AAD says there is no evidence; it misapplies Wolff\'s law. Facial bones are not remodeled into better shapes by trauma.',
    risks: 'Fractures, nerve and eye injury, permanent deformity.',
    realistic: 'Do not do it. Cheekbones become more visible with normal maturation and lower body fat.', plan: 'Never scheduled.', src: [['AAD: Bone smashing', 'https://www.aad.org/member/clinical-quality/clinical-care/emerging-diseases/viral-trends/bonesmashing']] },
  { id: 'eye-ex', name: 'Eye-area exercises ("hunter eyes", vision exercises)', rating: 'not-supported', scheduled: false,
    claim: 'Change eye shape/hooding or improve eyesight.',
    evidence: 'Exercises do not change eyelid or brow-bone structure and do not correct nearsightedness. The 20-20-20 rule (every 20 min, look 20 ft away for 20 s) can ease digital eye strain.',
    risks: 'Pressing on or rubbing the eyes can harm the cornea; squinting drills can cause headaches.',
    realistic: 'Eye comfort improves with screen breaks and sleep. Get an eye exam if your vision is blurry.',
    plan: 'Only 20-20-20 screen-break reminders during study blocks. Nothing that touches or presses the eyes.', src: [['AAO: Vision training not proven', 'https://www.aao.org/eye-health/tips-prevention/vision-training-not-proven-to-make-vision-sharper'], ['AAO: Eye strain & 20-20-20', 'https://www.aao.org/eye-health/diseases/what-is-eye-strain']] },
  { id: 'massage', name: 'Facial massage & gua sha', rating: 'limited', scheduled: false,
    claim: 'Contour the face, drain "toxins", reduce puffiness.',
    evidence: 'May temporarily reduce puffiness through fluid movement; contouring and detox claims are unproven.',
    risks: 'Friction and scraping can irritate active acne and spread bacteria. Avoid on inflamed breakouts.',
    realistic: 'At most, a slightly less puffy face for an hour or two.',
    plan: 'Research only. Optional: a gentle 1-min massage while applying moisturizer (no tools, no pressure on acne).', src: [['Cleveland Clinic: Gua sha', 'https://health.clevelandclinic.org/why-gua-sha-might-be-good-for-you']] },
  { id: 'ice', name: 'Ice-water face dunking', rating: 'limited', scheduled: false,
    claim: 'Tighter, less puffy skin.', evidence: 'No trials; may briefly reduce puffiness.', risks: 'Can irritate sensitive skin; never apply ice directly for long.',
    realistic: 'Short-lived effect.', plan: 'Research only.', src: [['National Geographic: ice facials', 'https://www.nationalgeographic.com/science/article/ice-facials-treatment-science']] },
  { id: 'symmetry', name: 'Facial symmetry', rating: 'limited', scheduled: false,
    claim: 'Exercises or sleeping positions fix asymmetry.',
    evidence: 'Everyone\'s face is mildly asymmetric — it is normal and usually unnoticeable to others. Chewing evenly and not always sleeping on one side are harmless habits, but evidence that they change symmetry is weak.',
    risks: 'Obsessive checking/measuring harms confidence (that is why this app never scores your face).',
    realistic: 'If you notice a sudden or new asymmetry (droop, swelling), see a doctor — that is a medical issue, not an aesthetic one.',
    plan: 'Not scheduled. No face measurements in the app by design.', src: [['Sanders 2014: asymmetry in normal adolescents', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4047766']] },
  { id: 'brows', name: 'Eyebrow care', rating: 'supported', scheduled: true,
    claim: 'Cleaner, more defined look.', evidence: 'Basic grooming (removing strays) is low risk and has an obvious visual effect.',
    risks: 'Over-plucking can leave thin patches that grow back slowly or not fully.',
    realistic: 'Immediate, subtle improvement. Keep your natural shape.', plan: 'Strays-only tidy every 2 weeks.', src: [] },
  { id: 'lashes', name: 'Eyelash care (castor oil, serums)', rating: 'limited', scheduled: false,
    claim: 'Longer, thicker lashes.',
    evidence: 'Castor oil has little evidence. Prescription bimatoprost works but is a medication with side effects (eye irritation, darkened eyelid/iris).',
    risks: 'Getting oils/serums in the eye; allergic reactions.',
    realistic: 'Not needed. Do not use prescription serums without a doctor.', plan: 'Research only.', src: [['AAO: Eyelash growth serums (Latisse)', 'https://www.aao.org/eye-health/drugs/latisse']] },
  { id: 'under-eye', name: 'Under-eye care (dark circles & puffiness)', rating: 'supported', scheduled: true,
    claim: 'Less tired-looking eyes.',
    evidence: 'The most reliable levers are enough sleep, treating allergies (rubbing itchy eyes darkens the area), sunscreen, and a cool compress for morning puffiness. Some dark circles are genetic/structural and won\'t fully go away.',
    risks: 'Low; keep products out of the eyes.',
    realistic: 'Better sleep and allergy control give visible improvement within weeks for many teens.',
    plan: 'Sleep targets + optional 2-min cool compress on mornings after short sleep.', src: [['Cleveland Clinic: Dark circles', 'https://my.clevelandclinic.org/health/symptoms/23128-dark-circles-under-eyes']] },
  { id: 'height', name: 'Height "growth hacks" (stretching, supplements)', rating: 'not-supported', scheduled: false,
    claim: 'Grow taller.', evidence: 'Height is set by genetics and growth plates. Stretching only improves posture; supplements don\'t add height in well-fed teens.',
    risks: 'Wasted money; unregulated supplements.', realistic: 'Sleep, enough food and protein support whatever growth you have left.',
    plan: 'Handled via sleep + nutrition targets.', src: [['Cleveland Clinic: Does stretching make you taller?', 'https://health.clevelandclinic.org/does-stretching-make-you-taller']] },
  { id: 'slugging', name: 'Slugging (petrolatum overnight)', rating: 'limited', scheduled: false,
    claim: 'Glowing, hydrated skin.', evidence: 'Helps very dry skin; heavy occlusives may worsen acne-prone skin.', risks: 'Breakouts on acne-prone skin.',
    realistic: 'Skip on your face; fine for chapped lips/hands.', plan: 'Not scheduled.', src: [['UC San Diego Health', 'https://today.ucsd.edu/story/tiktok-loves-these-skin-care-trends-should-you']] },
];
