// Isomorphic TrueLabel scoring & category engine (shared by Node backend & browser ES modules).

export const CATEGORIES = [
  {
    id: 'instant-noodles',
    label: 'Instant noodles',
    off: 'en:instant-noodles',
    tags: ['en:instant-noodles', 'en:noodles'],
    name: /noodle|ramen|maggi|yippee|hakka|chow ?mein/i,
  },
  {
    id: 'chips',
    label: 'Chips & crisps',
    off: 'en:crisps',
    tags: ['en:crisps', 'en:potato-crisps', 'en:chips-and-fries'],
    name: /\bchips\b|crisps|wafers|\blay'?s\b|pringles|bingo/i,
  },
  {
    id: 'namkeen',
    label: 'Namkeen & salty snacks',
    off: 'en:salty-snacks',
    tags: ['en:salty-snacks', 'en:appetizers'],
    name: /namkeen|bhujia|mixture|\bsev\b|chivda|kurkure|puffs|nachos|makhana/i,
  },
  {
    id: 'health-drinks',
    label: 'Health drink powders',
    off: 'en:cocoa-and-chocolate-powders',
    tags: ['en:cocoa-and-chocolate-powders', 'en:malted-drinks', 'en:instant-beverages'],
    name: /bournvita|horlicks|complan|boost|pediasure|protinex|\bmalt\b/i,
  },
  {
    id: 'biscuits',
    label: 'Biscuits & cookies',
    off: 'en:biscuits',
    tags: ['en:biscuits', 'en:cookies', 'en:biscuits-and-cakes', 'en:crackers'],
    name: /biscuit|cookie|cracker|marie|parle-?g|good ?day|bourbon|digestive/i,
  },
  {
    id: 'chocolates',
    label: 'Chocolates & sweets',
    off: 'en:chocolates',
    tags: ['en:chocolates', 'en:chocolate-candies', 'en:confectioneries', 'en:candies'],
    name: /chocolate|dairy milk|kit ?kat|5 ?star|munch|candy|toffee|eclairs/i,
  },
  {
    id: 'soft-drinks',
    label: 'Soft drinks',
    off: 'en:sodas',
    tags: ['en:sodas', 'en:carbonated-drinks', 'en:soft-drinks', 'en:colas'],
    name: /\bcola\b|soda|soft drink|thums ?up|sprite|fanta|limca|mountain dew|7 ?up/i,
  },
  {
    id: 'juices',
    label: 'Juices & fruit drinks',
    off: 'en:fruit-juices',
    tags: ['en:fruit-juices', 'en:juices-and-nectars', 'en:fruit-based-beverages', 'en:nectars'],
    name: /juice|nectar|frooti|maaza|slice|appy|real fruit/i,
  },
  {
    id: 'cereals',
    label: 'Breakfast cereals',
    off: 'en:breakfast-cereals',
    tags: ['en:breakfast-cereals', 'en:mueslis', 'en:flakes', 'en:oat-flakes'],
    name: /corn ?flakes|muesli|\boats\b|chocos|cereal|granola/i,
  },
  {
    id: 'sauces',
    label: 'Ketchup & sauces',
    off: 'en:sauces',
    tags: ['en:ketchup', 'en:sauces', 'en:tomato-sauces', 'en:mayonnaises', 'en:condiments'],
    name: /ketchup|sauce|mayonnaise|\bmayo\b/i,
  },
  {
    id: 'spreads',
    label: 'Spreads & jams',
    off: 'en:spreads',
    tags: ['en:spreads', 'en:jams', 'en:peanut-butters', 'en:hazelnut-spreads', 'en:sweet-spreads'],
    name: /\bjam\b|spread|peanut butter|nutella/i,
  },
  {
    id: 'bread',
    label: 'Bread',
    off: 'en:breads',
    tags: ['en:breads', 'en:white-breads', 'en:sliced-breads'],
    name: /\bbread\b|\bpav\b|\bbuns?\b/i,
  },
  {
    id: 'ice-cream',
    label: 'Ice cream',
    off: 'en:ice-creams',
    tags: ['en:ice-creams', 'en:frozen-desserts'],
    name: /ice ?cream|kulfi|frozen dessert/i,
  },
];

const CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.id, c]));

export function getCategoryById(id) {
  return id ? CATEGORY_MAP.get(id) : undefined;
}

export function detectCategory(tags = [], name = '') {
  const normalizedTags = new Set(tags.map((t) => String(t).toLowerCase()));
  for (const cat of CATEGORIES) {
    if (cat.tags.some((t) => normalizedTags.has(t))) return cat.id;
  }
  const safeName = String(name || '');
  for (const cat of CATEGORIES) {
    if (cat.name.test(safeName)) return cat.id;
  }
  return undefined;
}

export const HARMFUL_RULES = [
  {
    id: 'trans-fat',
    level: 'high',
    match: /hydrogenat|vanaspati|interesterified|shortening/,
    title: 'Hydrogenated fat / Vanaspati',
    why: 'Can contain trans fat. Bad for the heart, raises bad cholesterol.',
  },
  {
    id: 'palm-oil',
    level: 'medium',
    match: /palm(olein| oil|\s*fat|\s*kernel)|palmolein/,
    title: 'Palm oil',
    why: 'High in saturated fat. Eating it often is not good for the heart.',
  },
  {
    id: 'maida',
    level: 'medium',
    match: /maida|refined wheat flour|refined flour|wheat flour \(maida\)/,
    title: 'Maida (refined flour)',
    why: 'Very little fibre. Raises blood sugar fast. Not good for diabetes.',
  },
  {
    id: 'hfcs',
    level: 'high',
    match: /high fructose|fructose syrup|corn syrup|hfcs/,
    title: 'Corn syrup / HFCS',
    why: 'Highly processed sugar. Linked to obesity, fatty liver and diabetes.',
  },
  {
    id: 'sugar',
    level: 'medium',
    match: /\bsugar\b|glucose syrup|liquid glucose|invert syrup|invert sugar|dextrose|maltodextrin|jaggery|\bshakkar\b/,
    title: 'Added sugar',
    why: 'Too much sugar causes weight gain, diabetes and tooth decay.',
  },
  {
    id: 'msg',
    level: 'medium',
    match: /monosodium glutamate|\bmsg\b|flavou?r enhancer/,
    title: 'MSG / Flavour enhancer',
    why: 'Makes food taste stronger so you eat more. Some people get headache.',
  },
  {
    id: 'artificial-flavour',
    level: 'low',
    match: /artificial flavou?r|nature identical|added flavou?r/,
    title: 'Added / artificial flavour',
    why: 'Chemical flavour, not real food. Usually a sign of heavy processing.',
  },
  {
    id: 'artificial-colour',
    level: 'medium',
    match: /artificial colou?r|synthetic colou?r|permitted (synthetic )?food colou?r/,
    title: 'Artificial colour',
    why: 'Some colours are linked to hyperactivity in children.',
  },
  {
    id: 'sweetener',
    level: 'medium',
    match: /aspartame|sucralose|acesulfame|saccharin|artificial sweetener/,
    title: 'Artificial sweetener',
    why: 'WHO advises not to use these for weight control. Not for children.',
  },
];

export const GOOD_RULES = [
  {
    id: 'whole-grain',
    level: 'good',
    match: /whole wheat|atta|whole grain|oats|ragi|jowar|bajra|millet|brown rice|multigrain/,
    title: 'Whole grains / millets',
    why: 'Good fibre. Keeps stomach full and sugar steady.',
  },
  {
    id: 'pulses-nuts',
    level: 'good',
    match: /\bdal\b|lentil|chana|gram flour|besan|moong|peanut|almond|cashew|groundnut|soybean/,
    title: 'Dal / nuts',
    why: 'Gives protein and good fats.',
  },
];

const additive = (level, name, why) => ({ level, name, why });

export const INS_ADDITIVES = {
  102: additive('medium', 'Tartrazine (yellow colour)', 'May cause hyperactivity in kids, allergy in some.'),
  110: additive('medium', 'Sunset Yellow (colour)', 'May cause hyperactivity in kids.'),
  122: additive('medium', 'Carmoisine (red colour)', 'May cause hyperactivity in kids.'),
  124: additive('medium', 'Ponceau 4R (red colour)', 'May cause hyperactivity in kids.'),
  129: additive('medium', 'Allura Red (colour)', 'May cause hyperactivity in kids.'),
  133: additive('low', 'Brilliant Blue (colour)', 'Artificial colour, avoid in excess.'),
  '150c': additive('medium', 'Caramel colour (ammonia)', 'Can contain harmful by-products (4-MEI).'),
  '150d': additive('medium', 'Caramel colour (sulphite ammonia)', 'Can contain harmful by-products (4-MEI).'),
  171: additive('high', 'Titanium dioxide', 'Banned as food additive in Europe (safety concerns).'),
  211: additive('medium', 'Sodium benzoate', 'Preservative. With vitamin C it can form benzene.'),
  220: additive('low', 'Sulphur dioxide', 'Can trigger asthma in sensitive people.'),
  223: additive('low', 'Sodium metabisulphite', 'Can trigger asthma in sensitive people.'),
  250: additive('high', 'Sodium nitrite', 'In processed meat; linked to cancer risk.'),
  251: additive('high', 'Sodium nitrate', 'Linked to cancer risk in processed meat.'),
  319: additive('medium', 'TBHQ (preservative)', 'Synthetic antioxidant; avoid regular intake.'),
  320: additive('high', 'BHA (preservative)', 'Possibly cancer-causing (IARC 2B).'),
  321: additive('medium', 'BHT (preservative)', 'Synthetic antioxidant; avoid regular intake.'),
  407: additive('low', 'Carrageenan', 'May upset the stomach in some people.'),
  450: additive('low', 'Diphosphates', 'Too much phosphate is bad for kidneys.'),
  451: additive('low', 'Triphosphates', 'Too much phosphate is bad for kidneys.'),
  452: additive('low', 'Polyphosphates', 'Too much phosphate is bad for kidneys.'),
  621: additive('medium', 'MSG (Ajinomoto)', 'Flavour enhancer; makes you eat more.'),
  627: additive('low', 'Disodium guanylate', 'Flavour enhancer; avoid if you have gout.'),
  631: additive('low', 'Disodium inosinate', 'Flavour enhancer; avoid if you have gout.'),
  635: additive('low', 'Ribonucleotides', 'Flavour enhancer; avoid if you have gout.'),
  924: additive('high', 'Potassium bromate', 'Banned in India (FSSAI) — possible cancer risk.'),
  950: additive('medium', 'Acesulfame K (sweetener)', 'Artificial sweetener.'),
  951: additive('medium', 'Aspartame (sweetener)', 'Possibly cancer-causing (IARC 2B, 2023).'),
  954: additive('medium', 'Saccharin (sweetener)', 'Artificial sweetener.'),
  955: additive('medium', 'Sucralose (sweetener)', 'Artificial sweetener; may affect gut health.'),
};

export const ALLERGEN_LABELS = {
  milk: 'Milk',
  gluten: 'Gluten (wheat)',
  peanuts: 'Peanut',
  nuts: 'Tree nuts',
  soybeans: 'Soy',
  'sesame-seeds': 'Sesame (til)',
  eggs: 'Egg',
  fish: 'Fish',
  crustaceans: 'Shellfish',
  mustard: 'Mustard',
  sulphites: 'Sulphites',
};

const ALLERGEN_REGEXES = {
  milk: /milk|dairy|whey|casein|lactose|butter|ghee|cheese|paneer|cream/,
  gluten: /wheat|maida|atta|barley|\brye\b|gluten|semolina|suji|sooji/,
  peanuts: /peanut|groundnut/,
  nuts: /almond|cashew|walnut|pistachio|hazelnut/,
  soybeans: /\bsoy/,
  'sesame-seeds': /sesame|\btil\b/,
  eggs: /\begg/,
};

const FINDING_PENALTY = { high: 20, medium: 10, low: 3, good: 0 };

const NUTRIENT_LIMITS = {
  sugars: { food: [5, 22.5], drink: [2.5, 11.25] },
  fat: { food: [3, 17.5], drink: [1.5, 8.75] },
  saturatedFat: { food: [1.5, 5], drink: [0.75, 2.5] },
  salt: { food: [0.3, 1.5], drink: [0.3, 0.75] },
};

const NUTRIENT_LABELS = {
  energyKcal: 'Energy',
  sugars: 'Sugar',
  fat: 'Fat',
  saturatedFat: 'Saturated fat',
  salt: 'Salt',
  fiber: 'Fibre',
  proteins: 'Protein',
};

function extractAdditiveCodes(ingredientsText) {
  const found = new Set();
  const lower = String(ingredientsText || '').toLowerCase();
  for (const m of lower.matchAll(/\b(?:ins|e)\s*-?\s*(\d{3,4}[a-d]?)\b/g)) {
    found.add(m[1]);
  }
  for (const m of lower.matchAll(/\(([^()]*)\)/g)) {
    const inner = m[1];
    if (/%|\bg\b|mg|ml|kcal/.test(inner)) continue;
    for (const c of inner.matchAll(/(?:^|[\s,&/])(?:ins\s*)?(\d{3,4}[a-d]?)(?:\s*\([ivx]+\))?(?=$|[\s,&/])/g)) {
      const num = parseInt(c[1], 10);
      if (num >= 100 && num <= 1521) found.add(c[1]);
    }
  }
  return [...found];
}

export function isFullLabel(product) {
  if (!product) return false;
  const n = product.nutrients || {};
  const count = [n.sugars, n.salt, n.fat, n.saturatedFat].filter((v) => typeof v === 'number' && !Number.isNaN(v)).length;
  return String(product.ingredientsText || '').trim().length > 20 && count >= 3;
}

export function scoreProduct(product) {
  const ingredientsText = String(product.ingredientsText || '');
  const normalized = ingredientsText
    .toLowerCase()
    .replace(/no added sugar|sugar[- ]free|without sugar/g, ' ');

  const findings = [];
  const seenTitles = new Set();
  const addFinding = (entry) => {
    if (!seenTitles.has(entry.title)) {
      seenTitles.add(entry.title);
      findings.push(entry);
    }
  };

  for (const rule of HARMFUL_RULES) {
    if (rule.match.test(normalized)) {
      addFinding({ id: rule.id, level: rule.level, title: rule.title, why: rule.why });
    }
  }

  const allCodes = new Set([
    ...(Array.isArray(product.additives) ? product.additives.map((a) => String(a).toLowerCase()) : []),
    ...extractAdditiveCodes(ingredientsText),
  ]);

  for (const code of allCodes) {
    const entry = INS_ADDITIVES[code] ?? INS_ADDITIVES[code.replace(/[a-d]$/, '')];
    if (entry) {
      addFinding({
        id: `ins-${code}`,
        level: entry.level,
        title: `${entry.name} \u00b7 INS ${code}`,
        why: entry.why,
      });
    }
  }

  for (const rule of GOOD_RULES) {
    if (rule.match.test(normalized)) {
      addFinding({ id: rule.id, level: 'good', title: rule.title, why: rule.why });
    }
  }

  const rawNutrients = product.nutrients || {};
  const nutrients = [];
  for (const key of ['sugars', 'salt', 'fat', 'saturatedFat', 'proteins', 'fiber', 'energyKcal']) {
    const val = rawNutrients[key];
    if (typeof val !== 'number' || Number.isNaN(val)) continue;
    let level = 'info';
    if (key in NUTRIENT_LIMITS) {
      const [lowLimit, highLimit] = NUTRIENT_LIMITS[key][product.isDrink ? 'drink' : 'food'];
      level = val > highLimit ? 'high' : val > lowLimit ? 'medium' : 'good';
    }
    if (key === 'fiber') level = val >= 6 ? 'good' : val >= 3 ? 'low' : 'info';
    if (key === 'proteins') level = val >= 10 ? 'good' : 'info';
    nutrients.push({
      key,
      label: NUTRIENT_LABELS[key],
      value: Math.round(val * 10) / 10,
      unit: key === 'energyKcal' ? 'kcal' : 'g',
      level,
    });
  }

  let score = 100;
  for (const f of findings) score -= FINDING_PENALTY[f.level] ?? 0;
  for (const n of nutrients) {
    if (n.key === 'fiber' || n.key === 'proteins') {
      if (n.level === 'good') score += 5;
    } else if (n.level === 'high') {
      score -= 15;
    } else if (n.level === 'medium') {
      score -= 5;
    }
  }
  if (product.novaGroup === 4) score -= 10;
  if (findings.some((f) => f.level === 'good')) score += 5;

  score = Math.max(0, Math.min(100, Math.round(score)));
  const verdict = score >= 70 ? 'good' : score >= 40 ? 'okay' : 'avoid';

  const allergenSet = new Set(
    (Array.isArray(product.allergens) ? product.allergens : []).filter((a) => a in ALLERGEN_LABELS)
  );
  for (const [key, rx] of Object.entries(ALLERGEN_REGEXES)) {
    if (rx.test(normalized)) allergenSet.add(key);
  }

  const order = { high: 0, medium: 1, low: 2, good: 3 };
  findings.sort((a, b) => (order[a.level] ?? 9) - (order[b.level] ?? 9));

  return {
    product,
    score,
    verdict,
    findings,
    nutrients,
    allergens: [...allergenSet].map((a) => ALLERGEN_LABELS[a]),
  };
}

export function getTopWatchTags(report, limit = 3) {
  const ing = report.findings
    .filter((f) => f.level === 'high' || f.level === 'medium')
    .map((f) => ({ title: f.title.replace(/\s*\u00b7.*$/, ''), level: f.level }));
  const nut = report.nutrients
    .filter((n) => n.level === 'high' && ['sugars', 'salt', 'fat', 'saturatedFat'].includes(n.key))
    .map((n) => ({ title: `High ${n.label.toLowerCase()}`, level: 'high' }));

  const merged = [
    ...ing.filter((x) => x.level === 'high'),
    ...nut,
    ...ing.filter((x) => x.level !== 'high'),
  ];
  const seen = new Set();
  const out = [];
  for (const item of merged) {
    if (seen.has(item.title)) continue;
    seen.add(item.title);
    out.push(item.title);
    if (out.length >= limit) break;
  }
  return out;
}

export const VERDICT_META = {
  good: {
    bg: 'bg-green-600',
    hex: '#16a34a',
    label: 'Good to eat',
    shortLabel: 'Good',
    sub: 'Fine for regular eating.',
    emoji: '\ud83d\udfe2',
  },
  okay: {
    bg: 'bg-amber-500',
    hex: '#f59e0b',
    label: 'Eat sometimes',
    shortLabel: 'Sometimes',
    sub: 'Okay now and then, not every day.',
    emoji: '\ud83d\udfe0',
  },
  avoid: {
    bg: 'bg-red-600',
    hex: '#dc2626',
    label: 'Better to avoid',
    shortLabel: 'Avoid',
    sub: 'Has harmful ingredients or too much sugar, salt or fat.',
    emoji: '\ud83d\udd34',
  },
};
