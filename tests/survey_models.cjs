// Exercise claims made by the teaching interfaces, independently of their DOM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const context = {window: {SurveyMath: {}, SurveyModules: {}}};
vm.createContext(context);
for (const name of ['systems', 'vision']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../survey/web', name + '.js'), 'utf8'), context);
}
const sys = context.window.SurveyMath.systems;
assert.equal(sys.amdahl(80, 10).total, 82);
assert.equal(sys.amdahl(100, 10).speedup, 1);
assert.equal(sys.amdahl(0, 10).speedup, 10);
const all = sys.rolloutSchedule('all', 6);
assert.equal(all.syncUsed.join(''), 'ABCD');
assert.equal(all.asyncUsed.join(''), 'ABCD');
assert.equal(all.end, 11);
const windowed = sys.rolloutSchedule('window', 6);
assert.equal(windowed.syncUsed.length, 0);
assert.equal(windowed.asyncUsed.join(''), 'AB');
assert.equal(windowed.discarded.length, 0); // not yet used is not discarded
assert.equal(sys.rolloutSchedule('timeout', 6).discarded.join(''), 'D');
assert.equal(sys.probabilityCase('changed', .4, false, false).ratio, null);
assert.equal(sys.probabilityCase('partial', .4, true, false).ratio, 2);
assert.equal(sys.probabilityCase('partial', .4, true, true).loss, 0);
const vis = context.window.SurveyMath.vision;
const worlds = vis.initialWorlds();
assert.equal(vis.modelObservation(worlds.a, false, false).screenTitle, vis.modelObservation(worlds.b, false, false).screenTitle);
assert.notEqual(worlds.a.stored, worlds.b.stored); // visually identical, different stored state
assert.equal(vis.modelObservation(vis.worldStep(worlds.a, 'query'), false, false).toolResult, null);
assert.equal(vis.worldStep(worlds.a, 'save').stored, worlds.b.stored);
assert.notEqual(vis.worldStep(worlds.a, 'reopen').draft, worlds.b.draft);
for (const failure of ['unsaved', 'collateral', 'duplicate']) {
  const state = vis.verifierPath(failure);
  const screen = vis.evaluateVerifier(state, {screen: true});
  assert.equal(screen.reward, 1);
  assert.equal(screen.truth, false);
  assert.equal(vis.evaluateVerifier(state, {target:true, other:true, notifications:true}).reward, 0);
}
assert.equal(vis.evaluateVerifier(vis.verifierPath('valid'), {}).reward, null); // no checks != success
assert.equal(vis.evaluateVerifier(vis.verifierPath('valid'), {target:true,other:true,notifications:true}).truth, true);
const confounded = vis.creditComparison({mode:'history', mixA:0, mixB:100});
assert.ok(confounded.a < confounded.b);
for (const history of ['ready','missing']) {
  for (const sharedPolicy of ['skilled','novice']) {
    const controlled = vis.creditComparison({mode:'controlled', history, sharedPolicy});
    assert.ok(controlled.a > controlled.b);
  }
}
console.log('Teaching-model invariants passed.');
