// Calculation layer. The single source of truth for profiles, divisors and the
// formula. UI code must import from here and never duplicate these numbers.
//
// Formula (unchanged from the original Zinda Wazan app):
//   live weight (kg) = girth(cm)² × length(cm) ÷ D

export const LIMITS = Object.freeze({
  girth: Object.freeze({ min: 40, max: 300 }),
  length: Object.freeze({ min: 30, max: 300 })
});

export const KG_PER_MAUND = 40;
export const MEAT_YIELD = 0.5;

// Breed profiles and density divisors (D), exactly as in the live application.
export const PROFILES = Object.freeze({
  cattle: {
    en: 'Cattle', ur: 'گائے / بیل',
    breeds: [
      { key: 'sahiwal', en: 'Sahiwal / Cholistani (Zebu)', ur: 'ساہیوال / چولستانی (کوہان والی)', d: 10840 },
      { key: 'crossbred', en: 'Friesian / Crossbred', ur: 'فریزین / کراس بریڈ (فلیٹ بیک)', d: 10900 },
      { key: 'general', en: 'General / Desi', ur: 'جنرل / دیسی (معیاری)', d: 10840 }
    ]
  },
  buffalo: {
    en: 'Buffalo', ur: 'بھینس',
    breeds: [
      { key: 'nili-ravi', en: 'Nili-Ravi / Kundi', ur: 'نیلی راوی / کُنڈی (بھاری نسل)', d: 10400 },
      { key: 'general', en: 'General / Desi', ur: 'جنرل / دیسی (معیاری)', d: 10480 }
    ]
  },
  sheep: {
    en: 'Sheep', ur: 'بھیڑ',
    breeds: [
      { key: 'lohi-kajli', en: 'Lohi / Kajli', ur: 'لوہی / کاجلی (بڑا فریم)', d: 10840 },
      { key: 'dumba', en: 'Dumba (Fat Tailed)', ur: 'دنبہ (چربی دار دُم)', d: 10600 },
      { key: 'general', en: 'General / Desi', ur: 'جنرل / دیسی (معیاری)', d: 10840 }
    ]
  },
  goat: {
    en: 'Goat', ur: 'بکرا / بکری',
    breeds: [
      { key: 'teddy', en: 'Teddy', ur: 'ٹیڈی (چھوٹا / ٹھوس)', d: 10500 },
      { key: 'beetal-rajanpuri', en: 'Beetal / Rajanpuri', ur: 'بیٹل / راجن پوری (لمبا قد)', d: 10840 },
      { key: 'general', en: 'General / Desi', ur: 'جنرل / دیسی (معیاری)', d: 10840 }
    ]
  }
});

export const ANIMALS = Object.freeze(Object.keys(PROFILES));

export function findBreed(animal, breedKey) {
  return PROFILES[animal]?.breeds.find(b => b.key === breedKey) || null;
}

export function estimateWeight(animal, breedKey, girthCm, lengthCm) {
  const breed = findBreed(animal, breedKey);
  if (!breed) throw new Error('Unknown breed profile');
  const g = Number(girthCm), l = Number(lengthCm);
  return (l * g * g) / breed.d;
}

// Secondary figures are derived from the weight rounded to 2 decimals,
// the same way the original app did it.
export function deriveWeights(weightKg) {
  const w = Number(weightKg);
  return { maunds: w / KG_PER_MAUND, meat: w * MEAT_YIELD };
}

// Returns {} when valid, otherwise { girth?: code, length?: code }
// where code is 'required' | 'invalid' | 'range'.
export function validateMeasurements(values) {
  const errors = {};
  for (const key of ['girth', 'length']) {
    const raw = String(values[key] ?? '').trim();
    const v = Number(raw), lim = LIMITS[key];
    if (!raw) errors[key] = 'required';
    else if (!Number.isFinite(v) || v <= 0) errors[key] = 'invalid';
    else if (v < lim.min || v > lim.max) errors[key] = 'range';
  }
  return errors;
}
