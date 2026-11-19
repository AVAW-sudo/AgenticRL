// Optional integration test for the walkthrough page (site/dist/rollout.html after `make site`).
// NODE_PATH=<temporary npm prefix>/node_modules node tests/site_rollout_dom.cjs [path/to/rollout.html]
// Checks that the controls recompute the tables and that every clickable cell explains itself.
const {JSDOM, VirtualConsole} = require('jsdom');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const source = process.argv[2] || path.join(__dirname, '../site/dist/rollout.html');
const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', error => errors.push(error.message));
const dom = new JSDOM(fs.readFileSync(source, 'utf8'), {
  url: pathToFileURL(source).href,
  runScripts: 'dangerously', // Only the locally built page.
  pretendToBeVisual: true,
  virtualConsole,
  beforeParse(window) {
    window.HTMLElement.prototype.scrollTo = () => {};
  }
});
const {document, Event} = dom.window;
const text = sel => document.querySelector(sel).textContent.trim();
const cell = (step, key) => document.querySelector(`#${step} [data-ex="${key}"]`);
const set = (id, prop, value) => {
  const el = document.getElementById(id);
  el[prop] = value;
  el.dispatchEvent(new Event(prop === 'checked' ? 'change' : 'input', {bubbles: true}));
};

// Nine steps, each with a panel and an explanation box.
assert.equal(document.querySelectorAll('.walk-step').length, 9);
document.querySelectorAll('[data-panel]').forEach(panel => assert.ok(panel.innerHTML.length > 0, panel.dataset.panel));

// Default group 1, 0, 1, 0 → A₁ = +0.866 broadcast to the six action tokens, 0 elsewhere.
assert.equal(cell('group', 'A0').textContent, '+0.866');
const broadcast = [...document.querySelectorAll('#broadcast [data-ex^="A-"]')].map(b => b.textContent);
assert.deepEqual(broadcast, ['0', '+0.866', '+0.866', '+0.866', '0', '+0.866', '+0.866', '0', '+0.866']);

// Every clickable cell has an explanation, and clicking writes it into its own step.
// Each click re-renders the panels, so look every cell up again; reward toggles are clicked twice to undo them.
const keys = [...document.querySelectorAll('.walk-main [data-ex]')].map(b => [b.closest('.walk-step').id, b.dataset.ex]);
assert.ok(keys.length > 80, `only ${keys.length} clickable cells`);
for (const [step, key] of keys) {
  const button = cell(step, key);
  button.click();
  if (button.dataset.reward && button.dataset.reward !== '0') cell(step, key).click();
  assert.ok(text(`[data-explain="${step}"]`).length > 8, `${step}/${key} has no explanation`);
  assert.ok(cell(step, key).classList.contains('is-selected'), `${step}/${key} is not marked as selected`);
}
cell('group', 'A0').click();
assert.match(text('[data-explain="group"]'), /\(1 − 0\.500\) \/ \(0\.577/);
// The selected cell's explanation follows the controls: without the std it only subtracts the mean.
set('walk-std', 'checked', false);
assert.match(text('[data-explain="group"]'), /只减平均/);
assert.equal(cell('group', 'A0').textContent, '+0.500');
set('walk-std', 'checked', true);

// Making every attempt succeed removes the signal: all advantages become 0.
document.querySelector('[data-reward="1"]').click();
document.querySelector('[data-reward="3"]').click();
assert.match(text('#group .walk-status'), /不提供学习信号/);
assert.equal(cell('broadcast', 'A-a1a').textContent, '0.000');
cell('group', 'A0').click();
assert.match(text('[data-explain="group"]'), /= 0\.000$/);
document.querySelector('[data-reward="1"]').click();
document.querySelector('[data-reward="3"]').click();
// The followed attempt cannot be toggled.
document.querySelector('[data-reward="0"]').click();
assert.equal(cell('group', 'A0').textContent, '+0.866');

// Wrong mask marks the environment tokens.
set('walk-mask-env', 'checked', true);
assert.ok(cell('mask', 'm-o1').classList.contains('is-wrong'));
set('walk-mask-env', 'checked', false);
assert.ok(!cell('mask', 'm-o1').classList.contains('is-wrong'));

// A large train–inference gap pushes some ρ above 2; TIS truncates them.
// ×40: a1a drifts by +0.8 → ρ = e^0.8 = 2.226 → w = 2; a2a drifts by −1.2 → ρ = 0.301, kept as is.
set('walk-k', 'value', '40');
assert.match(text('#mismatch .walk-status'), /截断 1 \/ 6/);
assert.equal(cell('mismatch', 'rho-a1a').textContent, '2.226');
assert.equal(cell('mismatch', 'w-a1a').textContent, '2.000');
assert.equal(cell('mismatch', 'w-a2a').textContent, '0.301');
set('walk-k', 'value', '1');
assert.match(text('#mismatch .walk-status'), /截断 0 \/ 6/);

// Update size 0: r = 1, nothing clipped. Size 1 with A > 0: a2a moves by +0.30 → r = 1.35 > 1.28 → clipped.
set('walk-s', 'value', '0');
assert.match(text('#clip .walk-status'), /r 恒为 1/);
set('walk-s', 'value', '1');
assert.ok(cell('clip', 't-a2a').classList.contains('is-clipped'));
assert.ok(!cell('clip', 't-a1b').classList.contains('is-clipped'));
// Negative advantage: probabilities move down, a2a falls to 0.74 < 0.8 → clipped on the lower side.
document.querySelector('[data-sign="neg"]').click();
assert.ok(cell('clip', 't-a2a').classList.contains('is-clipped'));
assert.equal(document.querySelector('[data-sign="neg"]').getAttribute('aria-pressed'), 'true');

// Loss: L₁ is the negative mean of the six objective terms; TIS adds a weight row.
document.querySelector('[data-sign="pos"]').click();
// Terms 1.006, 0.910, 0.884, 1.109 (a2a clipped at 1.28 × 0.866), 0.875, 0.938 → mean 0.954.
assert.match(text('#loss .walk-status'), /L₁ = .*= −0\.95[34]/);
set('walk-tis', 'checked', true);
assert.ok(cell('loss', 'w-a1a'));
set('walk-tis', 'checked', false);
assert.equal(cell('loss', 'w-a1a'), null);

assert.deepEqual(errors, []);
console.log('Walkthrough interactions recompute correctly.');
