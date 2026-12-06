// Run with: node --test
import test from 'node:test';
import assert from 'node:assert/strict';
import { PROFILES, ANIMALS, findBreed, estimateWeight, deriveWeights, validateMeasurements } from '../js/estimator.js';

// These divisors are the calculation contract. A change here must be a
// deliberate owner decision, never a side effect of design work.
const EXPECTED = {
  cattle: { sahiwal: 10840, crossbred: 10900, general: 10840 },
  buffalo: { 'nili-ravi': 10400, general: 10480 },
  sheep: { 'lohi-kajli': 10840, dumba: 10600, general: 10840 },
  goat: { teddy: 10500, 'beetal-rajanpuri': 10840, general: 10840 }
};

test('reference case: Nili-Ravi buffalo 180 x 160 cm = 498.46 kg', () => {
  assert.equal(estimateWeight('buffalo', 'nili-ravi', 180, 160).toFixed(2), '498.46');
});

test('breed profiles and divisors are unchanged', () => {
  assert.deepEqual(ANIMALS, Object.keys(EXPECTED));
  for (const animal of ANIMALS) {
    const actual = Object.fromEntries(PROFILES[animal].breeds.map(b => [b.key, b.d]));
    assert.deepEqual(actual, EXPECTED[animal]);
  }
});

test('every profile follows G² × L ÷ D and has both names', () => {
  for (const animal of ANIMALS) for (const b of PROFILES[animal].breeds) {
    assert.equal(estimateWeight(animal, b.key, 100, 90), (90 * 100 * 100) / b.d);
    assert.ok(b.en && b.ur && findBreed(animal, b.key) === b);
  }
});

test('unknown animal or breed throws', () => {
  assert.throws(() => estimateWeight('camel', 'general', 100, 100));
  assert.throws(() => estimateWeight('goat', 'nili-ravi', 100, 100));
});

test('trade weight is kg / 40 and meat estimate is 50%', () => {
  assert.deepEqual(deriveWeights(498.46), { maunds: 498.46 / 40, meat: 249.23 });
});

test('validation accepts the limits and rejects everything outside', () => {
  assert.deepEqual(validateMeasurements({ girth: '180', length: '160' }), {});
  assert.deepEqual(validateMeasurements({ girth: '40', length: '30' }), {});
  assert.deepEqual(validateMeasurements({ girth: '300', length: '300' }), {});
  assert.deepEqual(validateMeasurements({ girth: '72.5', length: '68.2' }), {});
  assert.equal(validateMeasurements({ girth: '', length: '160' }).girth, 'required');
  assert.equal(validateMeasurements({ girth: 'abc', length: '160' }).girth, 'invalid');
  assert.equal(validateMeasurements({ girth: '-5', length: '160' }).girth, 'invalid');
  assert.equal(validateMeasurements({ girth: '39.9', length: '160' }).girth, 'range');
  assert.equal(validateMeasurements({ girth: '180', length: '300.1' }).length, 'range');
  assert.equal(validateMeasurements({ girth: '180', length: '29' }).length, 'range');
});
