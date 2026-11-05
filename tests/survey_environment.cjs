// Check the environment labs' teaching claims without a browser or training.
// Run: node tests/survey_environment.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = {window: {SurveyMath: {}, SurveyModules: {}}};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../survey/web/environment.js'), 'utf8'), context);
const environment = context.window.SurveyMath.environment;
const plain = value => JSON.parse(JSON.stringify(value));
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);
for (const method of ['restoreScope', 'supplySchedule', 'groupSignal', 'defaults']) {
  assert.equal(typeof environment[method], 'function', `The teaching model must expose ${method}`);
}

// A browser restart can change what is displayed without undoing stored edits
// or the pending notification queue. Recovering a local file is still not a
// full reset. The queue is controlled in this demo; no message has been sent.
const browser = environment.restoreScope('browser', true);
const local = environment.restoreScope('local', true);
const all = environment.restoreScope('all', true);
assert.deepEqual(plain(browser.before), plain(local.before));
assert.deepEqual(plain(browser.current), plain(local.current));
assert.equal(browser.restored.browser, browser.before.browser);
assert.equal(browser.restored.files, browser.current.files);
assert.notEqual(browser.restored.files, browser.before.files);
assert.equal(local.restored.files, local.before.files);
for (const partial of [browser, local]) {
  assert.equal(partial.restored.database, partial.current.database);
  assert.notEqual(partial.restored.database, partial.before.database);
  assert.equal(partial.restored.queue, partial.current.queue);
  assert.equal(partial.remainingSideEffects, 1);
  assert.equal(partial.equivalent, false, 'Local recovery cannot claim to reset the database and notification queue');
  assert.ok(partial.passed < partial.total);
}
assert.deepEqual(plain(all.restored), plain(all.before));
assert.equal(all.remainingSideEffects, 0);
assert.equal(all.equivalent, true);
assert.equal(all.passed, all.total);

// Inspecting/restoring the same teaching snapshot twice does not execute the
// task again or enqueue another notification. It must also return fresh data.
for (const scope of ['browser', 'local', 'all']) {
  const first = environment.restoreScope(scope, true);
  assert.deepEqual(plain(environment.restoreScope(scope, true)), plain(first));
  assert.ok(first.remainingSideEffects <= 1);
  const saved = plain(first);
  first.restored.queue = 99;
  assert.deepEqual(plain(environment.restoreScope(scope, true)), saved);
  const untouched = environment.restoreScope(scope, false);
  assert.deepEqual(plain(untouched.current), plain(untouched.before));
  assert.deepEqual(plain(untouched.restored), plain(untouched.before));
  assert.equal(untouched.remainingSideEffects, 0);
  assert.equal(untouched.equivalent, true, 'A fresh world must not be marked contaminated');
}

// Six fixed workers, deterministic service times: 10 s per fast task and
// 40 s per slow task. Three workers each finish 36 fast and 9 slow tasks in
// 120 s. Equal worker allocation therefore does not mean equal training data.
const equalWorkers = environment.supplySchedule(3, 120);
assert.deepEqual(plain(environment.supplySchedule(3)), plain(equalWorkers));
assert.equal(equalWorkers.workers, 6);
assert.equal(equalWorkers.fastWorkers, 3);
assert.equal(equalWorkers.slowWorkers, 3);
assert.equal(equalWorkers.completedFast, 36);
assert.equal(equalWorkers.completedSlow, 9);
assert.equal(equalWorkers.totalCompleted, 45);
near(equalWorkers.slowShare, .2);
near(equalWorkers.throughputPerMinute, 22.5);
assert.equal(equalWorkers.waitingFast, 173);
assert.equal(equalWorkers.waitingSlow, 200, 'The slow queue does not drain despite an equal number of workers');

// Reserving more workers for slow tasks changes both coverage and throughput;
// the demo must not promise both improve for free under fixed resources.
const favorSlow = environment.supplySchedule(5, 120);
assert.equal(favorSlow.completedFast, 12);
assert.equal(favorSlow.completedSlow, 15);
assert.equal(favorSlow.totalCompleted, 27);
near(favorSlow.slowShare, 15 / 27);
near(favorSlow.throughputPerMinute, 13.5);
assert.ok(favorSlow.slowShare > equalWorkers.slowShare);
assert.ok(favorSlow.totalCompleted < equalWorkers.totalCompleted);

const allFast = environment.supplySchedule(0, 120);
assert.equal(allFast.completedFast, 72);
assert.equal(allFast.completedSlow, 0);
assert.equal(allFast.slowShare, 0);
assert.equal(allFast.inFlightSlow, 0);
near(allFast.throughputPerMinute, 36);
const allSlow = environment.supplySchedule(6, 120);
assert.equal(allSlow.completedFast, 0);
assert.equal(allSlow.completedSlow, 18);
assert.equal(allSlow.slowShare, 1);
assert.equal(allSlow.inFlightFast, 0);
near(allSlow.throughputPerMinute, 9);

// A task finishing exactly at the window boundary counts; work still in
// progress is not completed data. At t=0 neither rate nor data mix is defined.
assert.equal(environment.supplySchedule(3, 39).completedSlow, 0);
assert.equal(environment.supplySchedule(3, 40).completedSlow, 3);
assert.equal(environment.supplySchedule(3, 9).totalCompleted, 0);
assert.equal(environment.supplySchedule(3, 9.999).totalCompleted, 0);
assert.equal(environment.supplySchedule(3, 10).completedFast, 3);
for (let slowWorkers = 0; slowWorkers <= 6; slowWorkers++) {
  const zero = environment.supplySchedule(slowWorkers, 0);
  assert.equal(zero.totalCompleted, 0);
  assert.equal(zero.slowShare, null);
  assert.equal(zero.throughputPerMinute, null);
  let previousFast = 0;
  let previousSlow = 0;
  for (const windowSeconds of [0, 9, 10, 39, 40, 80, 120, 240]) {
    const result = environment.supplySchedule(slowWorkers, windowSeconds);
    assert.equal(result.fastWorkers + result.slowWorkers, 6);
    assert.equal(result.slowWorkers, slowWorkers);
    assert.equal(result.windowSeconds, windowSeconds);
    assert.equal(result.totalCompleted, result.completedFast + result.completedSlow);
    assert.ok(result.completedFast >= previousFast && result.completedSlow >= previousSlow);
    assert.ok(result.inFlightFast <= result.fastWorkers && result.inFlightSlow <= result.slowWorkers);
    for (const name of ['waitingFast', 'waitingSlow', 'inFlightFast', 'inFlightSlow']) {
      assert.ok(Number.isInteger(result[name]) && result[name] >= 0, `${name} must count tasks`);
    }
    if (result.totalCompleted) near(result.slowShare, result.completedSlow / result.totalCompleted);
    else assert.equal(result.slowShare, null);
    if (windowSeconds > 0) near(result.throughputPerMinute, result.totalCompleted / (windowSeconds / 60));
    previousFast = result.completedFast;
    previousSlow = result.completedSlow;
  }
}

// Defaults/reset must produce a new state, unaffected by a previous reader's
// choices. The schedule query also must not mutate that default state.
const defaults = environment.defaults();
assert.deepEqual(plain(defaults), {
  scope: 'browser', executed: false, slowWorkers: 3, windowSeconds: 120,
  successProbability: .1, groupSize: 8
});
const originalDefaults = plain(defaults);
environment.supplySchedule(defaults.slowWorkers, defaults.windowSeconds);
assert.deepEqual(plain(defaults), originalDefaults);
defaults.scope = 'all';
defaults.executed = true;
defaults.slowWorkers = 6;
defaults.windowSeconds = 0;
defaults.successProbability = 1;
defaults.groupSize = 1;
assert.deepEqual(plain(environment.defaults()), originalDefaults);

// A group contains relative outcome information only when not every binary
// reward is the same. These are exact IID probabilities, not learning gains.
const coinPair = environment.groupSignal(.5, 2);
near(coinPair.allFailure, .25);
near(coinPair.allSuccess, .25);
near(coinPair.mixed, .5);
const hardTask = environment.groupSignal(.1, 8);
near(hardTask.allFailure, .43046721);
near(hardTask.allSuccess, .00000001);
near(hardTask.mixed, .56953278);
for (const p of [0, .01, .1, .25, .5, .9, .99, 1]) {
  const one = environment.groupSignal(p, 1);
  near(one.mixed, 0);
  near(one.allSuccess, p);
  near(one.allFailure, 1 - p);
  let previousMixed = 0;
  for (let n = 1; n <= 64; n++) {
    const group = environment.groupSignal(p, n);
    near(group.allFailure + group.allSuccess + group.mixed, 1);
    for (const key of ['allFailure', 'allSuccess', 'mixed']) {
      assert.ok(group[key] >= 0 && group[key] <= 1, `${key} must be a probability`);
    }
    assert.ok(group.mixed + 1e-12 >= previousMixed, 'More IID trials cannot reduce the chance of seeing both outcomes');
    previousMixed = group.mixed;
    const reversed = environment.groupSignal(1 - p, n);
    near(group.mixed, reversed.mixed);
    near(group.allFailure, reversed.allSuccess);
    if (p === 0 || p === 1) near(group.mixed, 0);
  }
}
for (const args of [[-.1, 8], [1.1, 8], [NaN, 8], [Infinity, 8], [.1, 0], [.1, 65], [.1, 1.5], [.1, NaN]]) {
  assert.throws(() => environment.groupSignal(...args), {name: 'RangeError'});
}

for (const scope of ['', 'unknown', null]) {
  assert.throws(() => environment.restoreScope(scope, true), {name: 'RangeError'});
}
for (const args of [[-1, 120], [7, 120], [2.5, 120], [NaN, 120], [3, -1], [3, 241], [3, Infinity], [3, NaN]]) {
  assert.throws(() => environment.supplySchedule(...args), {name: 'RangeError'});
}
console.log('Environment teaching models: restoration scope, repeat recovery, fixed-resource scheduling, group reward variation, boundaries and reset passed.');
