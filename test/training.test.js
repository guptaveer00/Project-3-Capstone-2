import test from 'node:test';
import assert from 'node:assert/strict';
import { recommend, summarize } from '../training.js';

const plan = { low: 8, high: 10, target: 3, step: 5 };
const sets = (...reps) => reps.map(count => ({ weight: 135, reps: count, warmup: false }));

test('increments only after every planned set reaches the upper target', () => {
  assert.equal(recommend({ sets: sets(10, 10, 10) }, plan).weight, 140);
  assert.equal(recommend({ sets: sets(10, 10, 9) }, plan).weight, 135);
});

test('repeats the working weight after falling below the minimum', () => {
  const result = recommend({ sets: sets(8, 8, 7) }, plan);
  assert.equal(result.weight, 135);
  assert.match(result.reason, /fell below 8/);
});

test('warm-ups do not fill a missing planned working set', () => {
  const result = recommend({ sets: [{ weight: 45, reps: 12, warmup: true }, ...sets(10, 10)] }, plan);
  assert.equal(result.weight, 135);
  assert.match(result.reason, /2 of 3/);
});

test('summarizes volume and estimated max from working sets only', () => {
  const working = sets(8, 10);
  const result = summarize([{ weight: 200, reps: 20, warmup: true }, ...working]);
  assert.deepEqual(result, { volume: 2430, estimatedMax: 180, best: working[1] });
  assert.equal(summarize([{ weight: 45, reps: 8, warmup: true }]), null);
});
