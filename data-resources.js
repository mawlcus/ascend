// Evidence library. Each link was checked on 2026-12-18 (verified:true = page loaded and said what is summarized).
// rating: supported | limited | not-supported | harmful
const R = (topic, title, url, org, takeaway, rating = 'supported', verified = true) => ({ topic, title, url, org, takeaway, rating, verified });

export const RESOURCES = [
  R('Skin & acne', 'Acne: tips for managing', 'https://www.aad.org/public/diseases/acne/skin-care/tips', 'American Academy of Dermatology',
    'Wash gently up to twice a day and after sweating, use non-comedogenic SPF 30+, do not pick or pop, and give treatment weeks to months.'),
  R('Skin & acne', 'Acne treatments dermatologists recommend (OTC)', 'https://www.aad.org/public/diseases/acne/diy/adult-acne-treatment', 'American Academy of Dermatology',
    'Benzoyl peroxide (start at 2.5%) and adapalene are first-line OTC options; stick with one product 6–8 weeks before switching.'),
  R('Skin & acne', 'What makes teen acne worse?', 'https://healthychildren.org/English/tips-tools/ask-the-pediatrician/Pages/What-makes-teen-acne-worse.aspx', 'American Academy of Pediatrics',
    'Treatment takes 6–8+ weeks; use a pea-sized amount over the whole area, not just spots; do not squeeze.'),
  R('Skin & acne', 'Can the right diet get rid of acne?', 'https://www.aad.org/public/diseases/acne/causes/diet', 'American Academy of Dermatology',
    'Low-glycemic eating may help (low–moderate evidence). Milk, including skim, is linked only in observational studies; no link found for yogurt or cheese. Food is rarely the whole story.', 'limited'),
  R('Skin & acne', 'Trendy skin care for tweens and teens: is it safe?', 'https://healthychildren.org/English/ages-stages/teen/Pages/trendy-skin-care-for-tweens-and-teens-is-it-safe.aspx', 'American Academy of Pediatrics',
    'Anti-aging actives irritate teen skin. Keep it simple: cleanser, moisturizer, SPF 30+, plus acne treatment if needed.'),

  R('Strength training', 'AAP guidance on resistance training for youth', 'https://www.healthychildren.org/English/news/Pages/Guidance-on-Resistance-Training-for-Children.aspx', 'American Academy of Pediatrics',
    'Resistance training is appropriate for teens when technique and supervision come first; progress based on training age.'),
  R('Strength training', 'Youth Resistance Training: Updated NSCA Position Statement', 'https://pubmed.ncbi.nlm.nih.gov/19620931/', 'NSCA / J Strength Cond Res',
    'A properly designed, supervised program is relatively safe and improves strength, power and injury resistance.', 'supported', false),

  R('Athletic performance', 'Plyometric training in youth basketball players (meta-analysis, 2024)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11457583/', 'Frontiers in Physiology (NIH PMC)',
    'Plyometrics significantly improved vertical jump in youth basketball players, including 15–17-year-olds.'),
  R('Injury prevention', 'Dose-response of neuromuscular training for injury prevention', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5694483/', 'Steib et al. 2017 (NIH PMC)',
    'Neuromuscular warm-ups cut lower-limb injury risk ~42%; best dose 10–15 min, 2–3x per week. This app builds that into hoops warm-ups.'),
  R('Injury prevention', 'Knee & ACL injury prevention programs (meta-analysis)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4670212/', 'PLoS One 2015 (NIH PMC)',
    'Prevention programs were linked to ~27% fewer knee injuries and ~51% fewer ACL injuries.'),
  R('Injury prevention', 'FIFA 11+ systematic review', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5704377/', 'NIH PMC',
    'A structured warm-up reduced injury risk ~30% (soccer data, transferable principles).'),
  R('Injury prevention', 'Lace-up ankle braces in high school basketball (RCT)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3213051/', 'McGuine et al. 2011 (NIH PMC)',
    'Lace-up braces cut acute ankle injury rate ~68% in 1,460 high-school players.'),

  R('Sleep & recovery', 'Teen sleep duration health advisory', 'https://aasm.org/advocacy/position-statements/teen-sleep-duration-health-advisory/', 'American Academy of Sleep Medicine',
    'Teens 13–18 should regularly sleep 8–10 hours per 24 hours.'),
  R('Sleep & recovery', 'YRBS: Sleep', 'https://www.cdc.gov/yrbs/youth-health-in-focus/sleep.html', 'CDC',
    'Only about 1 in 4 US high schoolers get 8+ hours on school nights.'),
  R('Sleep & recovery', 'Sleep extension in basketball players (Mah 2011)', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC3119836/', 'SLEEP journal (NIH PMC)',
    '~2 extra hours of sleep went with faster sprints and ~9% better free-throw and 3-point shooting (small study, n=11).', 'limited'),

  R('Nutrition', 'ISSN position stand: protein and exercise', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153/', 'Int. Society of Sports Nutrition (NIH PMC)',
    '~1.4–2.0 g/kg/day of protein is enough for most exercising people (adult-focused data).'),
  R('Nutrition', 'A guide to eating for sports (teens)', 'https://www.nemours.org/kidshealth/teens/articles/eatnrun.html', 'Nemours KidsHealth',
    'Carbs are the key fuel; a balanced diet covers protein; drink water before, during and after; sports drinks only help past 60–90 min or in heat.'),
  R('Nutrition', 'Is creatine safe for teen athletes?', 'https://www.healthychildren.org/English/tips-tools/ask-the-pediatrician/Pages/my-15-year-old-wants-to-take-creatine-for-sports-performance-Is-creatine-safe-for-teen-athletes.aspx', 'American Academy of Pediatrics',
    'AAP advises teens to "think twice": supplements are not FDA-regulated; training, food and sleep come first. Talk to a doctor before using it.', 'limited'),

  R('Learning science', 'Six strategies for effective learning', 'https://www.learningscientists.org/downloadable-materials', 'The Learning Scientists',
    'Spaced practice, retrieval practice, interleaving, elaboration, concrete examples, dual coding.'),
  R('Learning science', 'All study strategies are not created equal (Dunlosky 2013)', 'https://www.kent.edu/kent/news/success/all-study-strategies-not-created-equal-according-kent-state-researchers', 'Kent State University',
    'Practice testing and spaced practice rated highest utility; highlighting and rereading rated low.'),

  R('Habits', 'How long does it take to form a habit? (Lally 2010)', 'https://bps.org.uk/research-digest/how-form-habit', 'British Psychological Society',
    'Median ~66 days to automaticity (range 18–254). Missing one day did not derail habit formation.'),
  R('Habits', 'Implementation intentions', 'https://cancercontrol.cancer.gov/brp/research/constructs/implementation-intentions', 'National Cancer Institute',
    '"If X, then I will Y" plans had a medium-to-large effect on reaching goals across 94 studies.'),

  R('Grooming & health', 'Home oral care', 'https://www.ada.org/resources/ada-library/oral-health-topics/home-care', 'American Dental Association',
    'Brush twice a day for 2 minutes with fluoride toothpaste and clean between teeth daily.'),
  R('Grooming & health', 'Posture reframed', 'https://www.southtees.nhs.uk/?p=20758', 'NHS South Tees (Slater et al., JOSPT 2019)',
    'There is no single "correct" posture; moving often and building strength matters more than sitting perfectly straight.'),

  // Social media claims
  R('Social media claims', 'Mewing', 'https://aaoinfo.org/whats-trending/is-mewing-bad-for-you', 'American Association of Orthodontists',
    'No research shows a jawline benefit; it may shift teeth or worsen jaw (TMJ) pain.', 'not-supported'),
  R('Social media claims', 'Jawline / "facial fitness" gum', 'https://adanews.ada.org/huddles/experts-expose-legitimacy-of-facial-fitness-gum/', 'ADA News',
    'Will not define the jawline; excessive chewing can cause jaw pain.', 'not-supported'),
  R('Social media claims', 'Bone smashing ("looksmaxxing")', 'https://www.aad.org/member/clinical-quality/clinical-care/emerging-diseases/viral-trends/bonesmashing', 'American Academy of Dermatology',
    'No evidence it works; risks include fractures, nerve and eye injury, and permanent deformity. Do not do this.', 'harmful'),
  R('Social media claims', 'Stretching or supplements to grow taller', 'https://health.clevelandclinic.org/does-stretching-make-you-taller', 'Cleveland Clinic',
    'Stretching does not add height (it can improve posture). Height is set by genetics and growth plates; sleep and nutrition support normal growth.', 'not-supported'),
  R('Social media claims', 'Minoxidil for teens', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC10987064/', 'Skin Appendage Disorders 2023 (NIH PMC)',
    'Not approved for under-18s; only use with a dermatologist if there is real hair loss.', 'limited'),
  R('Social media claims', 'Rosemary oil for hair', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11549889/', 'Clin Cosmet Investig Dermatol 2024 (NIH PMC)',
    'Rests mainly on one adult trial; more studies needed.', 'limited'),
  R('Social media claims', 'Slugging (petrolatum overnight)', 'https://today.ucsd.edu/story/tiktok-loves-these-skin-care-trends-should-you', 'UC San Diego Health',
    'Heavy occlusives may worsen breakouts on acne-prone skin; skip it on the face.', 'limited'),
  R('Social media claims', 'Ice-water face dunking', 'https://www.nationalgeographic.com/science/article/ice-facials-treatment-science', 'National Geographic (expert interviews)',
    'May briefly reduce puffiness; no trials; can irritate sensitive skin.', 'limited'),
  R('Social media claims', 'Gua sha', 'https://health.clevelandclinic.org/why-gua-sha-might-be-good-for-you', 'Cleveland Clinic',
    'Short-term puffiness at most; contouring and "detox" claims are unproven.', 'limited'),
];

export const PRINCIPLES = [
  ['Consistency beats intensity', 'Most gains in this app come from showing up ~80% of the time for months. A missed day is just data, never a failure.'],
  ['Progressive overload', 'Add a rep or a little weight only when every set hits the top of the rep range with good form.'],
  ['Recover to improve', 'Sleep 8–10 h. When readiness is low the plan gets lighter on purpose.'],
  ['Retrieval > rereading', 'Quiz yourself and space your studying; rereading feels productive but is low-yield.'],
  ['Simple skin routine', 'Gentle cleanser, one proven acne active, moisturizer, sunscreen. Give it 8–12 weeks before judging.'],
  ['Protect your fun', 'Friends, gaming, skiing and pickup games are scheduled and protected, not leftovers.'],
];
