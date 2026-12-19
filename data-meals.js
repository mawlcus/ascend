// Whole-food meal library. Protein/kcal are rough per-serving estimates for planning, not exact tracking.
// lowGI marks meals built around lower-glycemic carbs (the diet–acne link has low–moderate evidence; nothing is banned).
const M = (id, slot, name, mins, kcal, protein, ingredients, steps, swaps = [], tags = []) => ({ id, slot, name, mins, kcal, protein, ingredients, steps, swaps, tags });
// ingredient: [item, qty, aisle]
export const MEALS = [
  // Breakfast
  M('oats-pb', 'breakfast', 'Peanut-butter banana oats', 8, 650, 28, [['Rolled oats', '1 cup', 'Pantry'], ['Milk or soy milk', '1.5 cups', 'Dairy'], ['Banana', '1', 'Produce'], ['Peanut butter', '2 tbsp', 'Pantry'], ['Chia seeds', '1 tbsp', 'Pantry']],
    ['Simmer oats in milk 4–5 min (or microwave 2.5 min).', 'Top with sliced banana, peanut butter and chia.'], ['Steel-cut oats for lower GI', 'Greek yogurt stirred in for +15 g protein'], ['lowGI', 'pre']),
  M('egg-burrito', 'breakfast', 'Egg & black-bean breakfast burrito', 12, 700, 35, [['Eggs', '3', 'Dairy'], ['Whole-wheat tortilla', '1 large', 'Bakery'], ['Black beans', '1/3 cup', 'Pantry'], ['Cheddar', '1 oz', 'Dairy'], ['Salsa', '2 tbsp', 'Pantry'], ['Spinach', 'handful', 'Produce']],
    ['Scramble eggs with spinach.', 'Warm beans; fill tortilla with eggs, beans, cheese, salsa.', 'Make 5 on Sunday, wrap in foil, freeze, microwave 2 min.'], ['Egg whites + 1 egg for leaner', 'Corn tortillas'], ['meal-prep']),
  M('greek-parfait', 'breakfast', 'Greek yogurt parfait', 4, 480, 32, [['Greek yogurt (plain)', '1.5 cups', 'Dairy'], ['Berries', '1 cup', 'Produce'], ['Granola (low sugar)', '1/3 cup', 'Pantry'], ['Walnuts', '1 tbsp', 'Pantry']],
    ['Layer yogurt, berries, granola, walnuts.'], ['Skyr or cottage cheese', 'Oats instead of granola'], ['lowGI', 'quick']),
  M('avocado-eggs', 'breakfast', 'Avocado toast + eggs', 10, 600, 26, [['Whole-grain bread', '2 slices', 'Bakery'], ['Avocado', '1/2', 'Produce'], ['Eggs', '3', 'Dairy'], ['Orange', '1', 'Produce']],
    ['Toast bread, mash avocado with salt, pepper, lemon.', 'Fry or scramble eggs and stack on top.', 'Orange on the side.'], ['Sourdough', 'Hummus instead of avocado'], ['lowGI']),
  M('protein-smoothie', 'breakfast', 'Big recovery smoothie', 5, 620, 38, [['Milk', '1.5 cups', 'Dairy'], ['Greek yogurt', '3/4 cup', 'Dairy'], ['Frozen berries', '1 cup', 'Frozen'], ['Banana', '1', 'Produce'], ['Oats', '1/3 cup', 'Pantry'], ['Peanut butter', '1 tbsp', 'Pantry']],
    ['Blend everything 45 s.'], ['Soy milk', 'Spinach handful (you will not taste it)'], ['post', 'quick']),
  M('sweet-potato-hash', 'breakfast', 'Sweet-potato turkey hash', 18, 640, 38, [['Ground turkey', '5 oz', 'Meat'], ['Sweet potato', '1 medium', 'Produce'], ['Bell pepper', '1/2', 'Produce'], ['Eggs', '2', 'Dairy']],
    ['Dice sweet potato small; cook covered 8 min with a splash of water and oil.', 'Add turkey and pepper; brown 6 min.', 'Top with fried eggs.'], ['Chicken sausage'], ['lowGI', 'weekend']),
  // Lunch
  M('chicken-rice-bowl', 'lunch', 'Chicken, rice & veggie bowl', 15, 750, 45, [['Chicken breast/thigh', '6 oz', 'Meat'], ['Brown rice (cooked)', '1.5 cups', 'Pantry'], ['Broccoli', '1 cup', 'Produce'], ['Teriyaki or soy-ginger sauce', '2 tbsp', 'Pantry']],
    ['Batch-cook chicken and rice on Sunday.', 'Reheat with steamed broccoli, add sauce.'], ['Tofu', 'Quinoa'], ['meal-prep', 'lowGI']),
  M('turkey-wrap', 'lunch', 'Turkey, hummus & veggie wraps (x2)', 7, 680, 40, [['Whole-wheat tortillas', '2', 'Bakery'], ['Sliced turkey (low sodium)', '6 oz', 'Deli'], ['Hummus', '3 tbsp', 'Deli'], ['Cucumber & carrots', '1 cup', 'Produce'], ['Apple', '1', 'Produce']],
    ['Spread hummus, add turkey and veggies, roll tight.', 'Apple on the side.'], ['Leftover chicken', 'Pita'], ['quick', 'packable']),
  M('tuna-pasta', 'lunch', 'Tuna pasta salad', 15, 700, 42, [['Whole-wheat pasta', '2 oz dry', 'Pantry'], ['Canned tuna', '1 can', 'Pantry'], ['Greek yogurt', '1/4 cup', 'Dairy'], ['Peas & corn', '1/2 cup', 'Frozen'], ['Lemon', '1/2', 'Produce']],
    ['Cook pasta, cool under cold water.', 'Mix with tuna, yogurt, lemon, peas, corn, pepper.'], ['Chickpeas instead of tuna'], ['packable']),
  M('chili', 'lunch', 'Turkey bean chili', 30, 620, 42, [['Ground turkey', '1 lb (4 servings)', 'Meat'], ['Kidney + black beans', '2 cans', 'Pantry'], ['Diced tomatoes', '1 can', 'Pantry'], ['Onion', '1', 'Produce'], ['Chili spices', '2 tbsp', 'Pantry']],
    ['Brown turkey with onion.', 'Add beans, tomatoes, spices; simmer 20 min.', 'Portions keep 4 days; great in a thermos.'], ['Lean beef', 'Extra beans (vegetarian)'], ['meal-prep', 'lowGI']),
  M('bento', 'lunch', 'Athlete snack-box lunch', 5, 700, 35, [['Hard-boiled eggs', '2', 'Dairy'], ['Cheese stick', '2', 'Dairy'], ['Whole-grain crackers', '1 serving', 'Pantry'], ['Grapes', '1 cup', 'Produce'], ['Almonds', '1/4 cup', 'Pantry'], ['Baby carrots', '1 cup', 'Produce']],
    ['Pack everything into a box; no cooking if eggs are prepped.'], ['Edamame for eggs'], ['quick', 'packable']),
  // Dinner
  M('salmon-potatoes', 'dinner', 'Sheet-pan salmon, potatoes & green beans', 30, 720, 42, [['Salmon fillet', '6 oz', 'Seafood'], ['Baby potatoes', '8 oz', 'Produce'], ['Green beans', '1.5 cups', 'Produce'], ['Olive oil', '1 tbsp', 'Pantry']],
    ['Roast halved potatoes at 425°F for 15 min.', 'Add salmon and beans; roast 12 more min.'], ['Chicken thighs', 'Sweet potatoes'], ['omega3']),
  M('beef-stirfry', 'dinner', 'Beef & veggie stir-fry', 20, 780, 45, [['Flank steak or lean beef', '6 oz', 'Meat'], ['Stir-fry vegetables', '2 cups', 'Frozen'], ['Brown rice or noodles', '1.5 cups cooked', 'Pantry'], ['Soy sauce, garlic, ginger', '', 'Pantry']],
    ['Slice beef thin; sear 2 min in a hot pan.', 'Add vegetables and sauce; cook 4 min.', 'Serve over rice.'], ['Shrimp', 'Tofu'], ['iron']),
  M('pasta-meat', 'dinner', 'Whole-wheat pasta with meat sauce', 25, 820, 45, [['Whole-wheat pasta', '3 oz dry', 'Pantry'], ['Lean ground beef/turkey', '5 oz', 'Meat'], ['Marinara', '3/4 cup', 'Pantry'], ['Side salad', '1 bowl', 'Produce']],
    ['Brown meat, add marinara, simmer.', 'Cook pasta; combine. Side salad.'], ['Lentil pasta (+protein)'], ['carb-load', 'pre']),
  M('chicken-tacos', 'dinner', 'Chicken tacos with slaw', 25, 700, 44, [['Chicken thighs', '6 oz', 'Meat'], ['Corn tortillas', '4', 'Bakery'], ['Cabbage slaw', '1 cup', 'Produce'], ['Avocado', '1/4', 'Produce'], ['Lime & salsa', '', 'Produce']],
    ['Season chicken with chili/cumin; pan-cook 6 min per side, slice.', 'Fill tortillas with chicken, slaw, avocado, salsa.'], ['Fish tacos', 'Black beans'], []),
  M('rice-beans-bowl', 'dinner', 'Burrito bowl', 20, 760, 40, [['Ground turkey or chicken', '5 oz', 'Meat'], ['Brown rice', '1 cup cooked', 'Pantry'], ['Black beans', '1/2 cup', 'Pantry'], ['Corn, salsa, lettuce', '', 'Produce'], ['Cheese', '1 oz', 'Dairy']],
    ['Cook meat with taco seasoning.', 'Build bowl with rice, beans, meat, toppings.'], ['Quinoa'], ['meal-prep', 'lowGI']),
  M('chicken-pesto', 'dinner', 'Pesto chicken, quinoa & roasted veg', 30, 720, 46, [['Chicken breast', '6 oz', 'Meat'], ['Quinoa', '1 cup cooked', 'Pantry'], ['Zucchini & peppers', '2 cups', 'Produce'], ['Pesto', '1 tbsp', 'Pantry']],
    ['Roast veg at 425°F for 20 min.', 'Pan-cook chicken; toss with pesto.', 'Serve over quinoa.'], ['Farro'], ['lowGI']),
  // Snacks
  M('cottage-fruit', 'snack', 'Cottage cheese & pineapple', 2, 250, 24, [['Cottage cheese', '1 cup', 'Dairy'], ['Pineapple', '1/2 cup', 'Produce']], ['Combine.'], ['Greek yogurt'], ['quick']),
  M('pb-apple', 'snack', 'Apple + peanut butter + milk', 2, 380, 14, [['Apple', '1', 'Produce'], ['Peanut butter', '2 tbsp', 'Pantry'], ['Milk', '1 cup', 'Dairy']], ['Slice and dip.'], ['Almond butter'], ['quick', 'pre']),
  M('trail-mix', 'snack', 'DIY trail mix', 2, 420, 12, [['Almonds', '1/4 cup', 'Pantry'], ['Raisins', '2 tbsp', 'Pantry'], ['Dark chocolate chips', '1 tbsp', 'Pantry'], ['Pumpkin seeds', '2 tbsp', 'Pantry']], ['Mix a week of bags on Sunday.'], [], ['packable']),
  M('hummus-veg', 'snack', 'Hummus, pita & veggies', 3, 330, 11, [['Hummus', '1/3 cup', 'Deli'], ['Whole-wheat pita', '1', 'Bakery'], ['Carrots & peppers', '1 cup', 'Produce']], ['Dip and eat.'], [], ['quick']),
  M('jerky-fruit', 'snack', 'Jerky + orange', 1, 220, 15, [['Beef or turkey jerky', '1 oz', 'Pantry'], ['Orange', '1', 'Produce']], ['Grab and go.'], [], ['packable']),
  // Pre / post workout
  M('pre-bagel', 'pre', 'Bagel with honey + banana (60–90 min before)', 3, 420, 12, [['Bagel', '1', 'Bakery'], ['Honey', '1 tbsp', 'Pantry'], ['Banana', '1', 'Produce']], ['Easy-to-digest carbs, low fat/fiber so your stomach feels good on the court.'], ['Rice cakes + jam'], ['pre']),
  M('pre-pbj', 'pre', 'Half PB&J + water (60 min before)', 2, 300, 9, [['Bread', '2 slices', 'Bakery'], ['Peanut butter', '1 tbsp', 'Pantry'], ['Jam', '1 tbsp', 'Pantry']], ['Make and go. 16 oz water with it.'], [], ['pre']),
  M('post-choc-milk', 'post', 'Chocolate milk + banana (within ~1 h)', 1, 400, 17, [['Chocolate milk', '16 oz', 'Dairy'], ['Banana', '1', 'Produce']], ['Carbs + protein to refuel.'], ['Smoothie', 'Greek yogurt + fruit'], ['post']),
  M('post-turkey-sand', 'post', 'Turkey sandwich + fruit', 4, 520, 32, [['Whole-grain bread', '2 slices', 'Bakery'], ['Turkey', '4 oz', 'Deli'], ['Fruit', '1 piece', 'Produce']], ['Assemble.'], [], ['post']),
];

export const MEAL = Object.fromEntries(MEALS.map((m) => [m.id, m]));

export const HYDRATION_TIPS = [
  'Aim for pale-yellow urine; most active teens need roughly 8–12 cups of fluid a day, more on practice days.',
  'Drink 16–20 oz 1–2 h before practice and sip during. Sports drinks mostly help after 60–90 min of hard effort or in heat.',
  'Colorado air is dry and high; skiing days need extra water even when it is cold.',
];

export const ACNE_NUTRITION = [
  'No food group is banned. Evidence that diet causes acne is low–moderate and individual.',
  'Lower-glycemic carbs (oats, whole grains, beans, fruit) are a reasonable default and fuel training well.',
  'Some observational studies link large amounts of milk (including skim) to breakouts. If you suspect it, try swapping milk for yogurt/soy for 6–8 weeks and log your skin — the app will show the result.',
  'Whey-protein shakes are anecdotally linked to breakouts; whole-food protein covers your needs.',
];
