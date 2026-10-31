// Test the numerical claims of the staleness lab without a browser or training.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = {window: {}};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../survey/web/systems.js'), 'utf8'), context);
const sys = context.window.SurveyMath.systems;
assert.equal(typeof sys.stalenessSummary, 'function', 'The version-lag teaching model must be exported.');
const plain = value => JSON.parse(JSON.stringify(value));
const versions = [8, 8, 7, 7, 6, 4, 2, 0];

// Inclusive version threshold: lag 2 is retained; lag 4 is rejected.
const initial = sys.stalenessSummary(8, versions, 2);
assert.deepEqual(plain(initial.rows.map(row => row.lag)), [0, 0, 1, 1, 2, 4, 6, 8]);
assert.deepEqual(plain(initial.rows.map(row => row.retained)), [true, true, true, true, true, false, false, false]);
assert.equal(initial.totalCount, 8);
assert.equal(initial.retainedCount, 5);
assert.equal(initial.rejectedCount, 3);
assert.equal(initial.inputOldVersionShare, 6 / 8);
assert.equal(initial.retainedOldVersionShare, 3 / 5); // denominator is retained samples, not the input batch
assert.equal(initial.retainedMeanLag, 4 / 5);
assert.equal(initial.retainedMaxLag, 2);
assert.deepEqual(plain(initial.histogram), [
  {lag: 0, total: 2, retained: 2}, {lag: 1, total: 2, retained: 2},
  {lag: 2, total: 1, retained: 1}, {lag: 4, total: 1, retained: 0},
  {lag: 6, total: 1, retained: 0}, {lag: 8, total: 1, retained: 0}
]);

// Advancing only the learner ages every unchanged sample by one version.
const advanced = sys.stalenessSummary(9, versions, 2);
assert.deepEqual(plain(advanced.rows.map(row => row.lag)), plain(initial.rows.map(row => row.lag + 1)));
assert.equal(advanced.retainedCount, 4);
assert.equal(advanced.inputOldVersionShare, 1);
assert.equal(advanced.retainedOldVersionShare, 1);
assert.equal(advanced.retainedMeanLag, 1.5);
assert.deepEqual(versions, [8, 8, 7, 7, 6, 4, 2, 0], 'Filtering must not rewrite the recorded behavior versions.');

// A zero threshold means zero version lag, not zero mismatch from every cause.
const currentOnly = sys.stalenessSummary(8, versions, 0);
assert.equal(currentOnly.retainedCount, 2);
assert.equal(currentOnly.retainedOldVersionShare, 0);
assert.equal(currentOnly.retainedMeanLag, 0);
const noneRetained = sys.stalenessSummary(9, versions, 0);
assert.equal(noneRetained.retainedCount, 0);
assert.equal(noneRetained.inputOldVersionShare, 1);
for (const name of ['retainedOldVersionShare', 'retainedMeanLag', 'retainedMaxLag']) {
  assert.equal(noneRetained[name], null, `${name} is undefined for an empty retained set, not zero.`);
}
const empty = sys.stalenessSummary(8, [], 2);
assert.equal(empty.totalCount, 0);
assert.equal(empty.inputOldVersionShare, null);
assert.equal(empty.retainedOldVersionShare, null);
assert.equal(empty.retainedFraction, null);
assert.deepEqual(plain(empty.histogram), []);

// Relaxing a threshold cannot remove a sample. Histograms conserve counts.
let previous = 0;
for (let threshold = 0; threshold <= 12; threshold++) {
  const result = sys.stalenessSummary(12, versions, threshold);
  assert.ok(result.retainedCount >= previous);
  assert.equal(result.histogram.reduce((sum, bin) => sum + bin.total, 0), result.totalCount);
  assert.equal(result.histogram.reduce((sum, bin) => sum + bin.retained, 0), result.retainedCount);
  assert.ok(result.rows.filter(row => row.retained).every(row => row.lag <= threshold));
  previous = result.retainedCount;
}
assert.equal(previous, versions.length);
const allOld = sys.stalenessSummary(8, [7, 6], 8);
assert.equal(allOld.retainedOldVersionShare, 1);

// Invalid bookkeeping is rejected instead of being hidden by clamping lag to 0.
for (const args of [[8, [9], 2], [8, [-1], 2], [8, [7.5], 2], [-1, [], 2], [8.5, [], 2], [8, [], -1], [8, [], 1.5], [8, [], Infinity]]) {
  assert.throws(() => sys.stalenessSummary(...args), {name: 'RangeError'});
}

// Reset restores a fresh default state; advance stops at the UI's upper boundary.
const defaults = sys.stalenessDefaults();
assert.deepEqual(plain(defaults), {scenario: 'mixed', learnerVersion: 8, maxStaleness: 2});
let state = defaults;
for (let step = 0; step < 20; step++) state = sys.advanceStaleness(state);
assert.equal(state.learnerVersion, 12);
assert.equal(defaults.learnerVersion, 8, 'Advance must not mutate the previous state.');
state.scenario = 'empty'; state.maxStaleness = 0;
assert.deepEqual(plain(sys.stalenessDefaults()), {scenario: 'mixed', learnerVersion: 8, maxStaleness: 2});
assert.deepEqual(plain(sys.stalenessSamples('empty')), []);
const copy = sys.stalenessSamples('mixed'); copy[0] = 99;
assert.equal(sys.stalenessSamples('mixed')[0], 8);
assert.throws(() => sys.stalenessSamples('unknown'), {name: 'RangeError'});
console.log('Staleness counts, units, filtering boundaries, empty sets and reset invariants passed.');
