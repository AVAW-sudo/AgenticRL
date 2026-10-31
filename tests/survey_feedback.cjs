// Advantage teaching example: exact expectations, not sampled trajectories.
// Run independently: node tests/survey_feedback.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = {window: {SurveyMath: {}, SurveyModules: {}}};
vm.createContext(context);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../survey/web/vision.js'), 'utf8'), context);
const compare = context.window.SurveyMath.vision.advantageComparison;
assert.equal(typeof compare, 'function', 'The teaching model must expose its exact calculation.');
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} != ${expected}`);

// Changing only the current action mixture preserves Q and pairwise ranking,
// but can reverse the sign relative to the policy's own expected return.
const low = compare({qA: 60, probabilityB: 20});
const high = compare({qA: 60, probabilityB: 60});
near(low.baseline, .4);
near(high.baseline, .64);
near(low.advantage.a, .2);
near(high.advantage.a, -.04);
near(low.differenceAB, -.2);
near(high.differenceAB, -.2);
near(low.values.a, high.values.a);
assert.ok(high.values.a > 0 && high.advantage.a < 0);

// Across every UI input, V is a convex combination and E_rho[A] is zero.
for (let qA = 0; qA <= 100; qA += 5) {
  for (let probabilityB = 0; probabilityB <= 80; probabilityB += 5) {
    const result = compare({qA, probabilityB});
    near(Object.values(result.policy).reduce((a, b) => a + b, 0), 1);
    near(result.policy.a, .2);
    near(result.policy.b, probabilityB / 100);
    near(result.policy.c, .8 - probabilityB / 100);
    assert.ok(result.baseline >= Math.min(...Object.values(result.values)) - 1e-10);
    assert.ok(result.baseline <= Math.max(...Object.values(result.values)) + 1e-10);
    near(Object.keys(result.policy).reduce((sum, key) => sum + result.policy[key] * result.advantage[key], 0), 0);
    near(result.differenceAB, result.values.a - result.values.b);
  }
}
near(compare({qA: 20, probabilityB: 0}).advantage.a, 0);
near(compare({qA: 80, probabilityB: 80}).advantage.a, 0);
for (const invalid of [
  {qA: -1, probabilityB: 20}, {qA: 101, probabilityB: 20},
  {qA: 60, probabilityB: -1}, {qA: 60, probabilityB: 81},
  {qA: NaN, probabilityB: 20}, {qA: 60, probabilityB: Infinity}
]) assert.throws(() => compare(invalid), /range/);
console.log('Advantage example: 357 input combinations, sign changes, endpoints and invalid inputs passed.');
