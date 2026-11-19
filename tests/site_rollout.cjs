// Unit checks for the walkthrough page's math (site/src/rollout-math.js).
// Expected values come from the LLM-RL deep dive's worked examples (§7 clip cases, §12 GRPO arithmetic).
const assert = require('node:assert/strict');
const path = require('node:path');
const M = require(path.join(__dirname, '../site/src/rollout-math.js'));
const close = (a, b, tol = 5e-3) => assert.ok(Math.abs(a - b) <= tol, `${a} != ${b}`);

// §12: 8 answers, 4 right → ±0.935 with the sample std (G − 1).
let g = M.groupAdvantage([1, 1, 1, 1, 0, 0, 0, 0]);
close(g.adv[0], 0.935); close(g.adv[7], -0.935);
// §12: 1 right, 7 wrong → +2.47 for the success, −0.35 for each failure.
g = M.groupAdvantage([1, 0, 0, 0, 0, 0, 0, 0]);
close(g.adv[0], 2.47, 0.01); close(g.adv[1], -0.35, 0.01);
// The page default: 4 attempts, 2 right → ±0.866.
g = M.groupAdvantage([1, 0, 1, 0]);
close(g.adv[0], 0.866); close(g.adv[1], -0.866); close(g.mean, 0.5);
// All right or all wrong: no signal, every advantage is 0 (no division blow-up).
for (const same of [[1, 1, 1, 1], [0, 0, 0, 0]]) {
  g = M.groupAdvantage(same);
  assert.equal(g.signal, false);
  g.adv.forEach(a => assert.equal(a, 0));
}
// Dr.GRPO style: only subtract the mean.
g = M.groupAdvantage([1, 0, 1, 0], { normalizeStd: false });
assert.deepEqual(g.adv, [0.5, -0.5, 0.5, -0.5]);
// One attempt: nothing to compare against.
g = M.groupAdvantage([1]);
assert.equal(g.adv[0], 0); assert.equal(g.usedStd, false);

// Ratios and TIS truncation.
close(M.ratio(Math.log(0.4), Math.log(0.2)), 2, 1e-12);
assert.equal(M.tisWeight(3), 2); assert.equal(M.tisWeight(0.4), 0.4); assert.equal(M.tisWeight(-1), 0);

// §7 clip table with ε₋ = 0.2, ε₊ = 0.28.
let c = M.clipObjective(1.5, 1);           // A > 0, pushed too far up → clipped at 1.28, no gradient
close(c.term, 1.28, 1e-12); assert.equal(c.clipped, true);
c = M.clipObjective(1.1, 1);               // inside the band → ordinary gradient
close(c.term, 1.1, 1e-12); assert.equal(c.clipped, false);
c = M.clipObjective(0.5, 1);               // A > 0 but ratio fell → not clipped, pulled back up
close(c.term, 0.5, 1e-12); assert.equal(c.clipped, false);
c = M.clipObjective(0.5, -1);              // A < 0, already lowered enough → clipped at 0.8
close(c.term, -0.8, 1e-12); assert.equal(c.clipped, true);
c = M.clipObjective(1.5, -1);              // A < 0 and ratio rose → still punished, not clipped
close(c.term, -1.5, 1e-12); assert.equal(c.clipped, false);
c = M.clipObjective(1.0, 0);               // no advantage → zero term
assert.equal(c.term, 0); assert.equal(c.clipped, false);

// Sample-mean loss ignores masked positions and applies optional weights.
close(M.sampleMeanLoss([1, 5, 1], [1, 0, 1]), -1, 1e-12);
close(M.sampleMeanLoss([1, 1], [1, 1], [2, 0]), -1, 1e-12);
assert.equal(M.sampleMeanLoss([1], [0]), 0);

console.log('Walkthrough math matches the LLM-RL worked examples.');
