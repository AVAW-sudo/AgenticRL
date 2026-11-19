// Optional offline integration test for the environment chapters.
// NODE_PATH=<temporary npm prefix>/node_modules node tests/survey_environment_dom.cjs
// This checks interaction and navigation, not rendered layout.
const {JSDOM, VirtualConsole} = require('jsdom');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const source = process.argv[2] || path.join(__dirname, '../survey/AgenticRL_交互阅读.html');
const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', error => errors.push(error.message));
virtualConsole.on('error', error => errors.push(String(error)));
const dom = new JSDOM(fs.readFileSync(source, 'utf8'), {
  url: pathToFileURL(source).href,
  runScripts: 'dangerously', // Only the locally authored, self-contained reader.
  pretendToBeVisual: true,
  virtualConsole,
  beforeParse(window) {
    window.scrollTo = () => {};
    window.matchMedia = () => ({matches: true});
    window.HTMLElement.prototype.scrollIntoView = function () { window.__lastScrolled = this; };
    window.HTMLElement.prototype.animate = () => ({});
    window.fetch = () => { throw new Error('The offline reader attempted a network request'); };
  }
});
const window = dom.window;
const document = window.document;
const $ = id => {
  const element = document.getElementById(id);
  assert.ok(element, `Missing reader element: ${id}`);
  return element;
};
const wait = () => new Promise(resolve => setTimeout(resolve, 40));
const set = (id, value, event = 'input') => {
  const element = $(id);
  if (typeof value === 'boolean') element.checked = value;
  else element.value = String(value);
  element.dispatchEvent(new window.Event(event, {bubbles: true}));
};
const visiblePage = () => {
  const pages = [...document.querySelectorAll('[data-page]:not([hidden])')];
  assert.equal(pages.length, 1, 'Navigation must display exactly one chapter or original document');
  return pages[0];
};
// Routing runs after the asynchronous hashchange and then scrolls in an animation
// frame; a fixed delay alone races on slower machines.
const frame = () => new Promise(resolve => window.requestAnimationFrame(() => resolve()));
async function follow(link, pageId) {
  assert.ok(link, `Missing navigation link for ${pageId}`);
  link.click();
  await wait();
  await frame();
  await frame();
  assert.equal(visiblePage().id, pageId);
}

(async () => {
  await wait();
  assert.deepEqual(errors, [], 'Startup errors');

  // The guide and source directories are different reading orders. Both new
  // chapters and all three source documents must be directly reachable.
  for (const id of ['chapter-environments', 'chapter-env-infra']) {
    $('nav-guides-button').click();
    const link = document.querySelector(`#sidebar-guides a[href="#${id}"]`);
    await follow(link, id);
    assert.equal(link.getAttribute('aria-current'), 'page');
    assert.equal($('sidebar-guides').hidden, false);
    assert.equal($('sidebar-sources').hidden, true);
  }
  const manifest = JSON.parse($('source-manifest').textContent);
  const originals = [
    ['environments', '2026-11-05_环境设计与扩展.md'],
    ['env-infra', '2026-11-05_环境基础设施.md'],
    ['env-evidence', '2026-11-05_环境调研证据索引.md']
  ];
  for (const [id, filename] of originals) {
    assert.equal(manifest.find(item => item.id === id)?.filename, filename);
    $('nav-sources-button').click();
    const link = document.querySelector(`#sidebar-sources a[href="#doc-${id}"]`);
    await follow(link, `doc-${id}`);
    assert.equal(link.getAttribute('aria-current'), 'page');
    assert.equal($('sidebar-sources').hidden, false);
    assert.equal($('sidebar-guides').hidden, true);
    const heading = $(`doc-${id}`).querySelector('.document-toc a');
    assert.ok(heading, `${filename} needs a usable section index`);
    await follow(heading, `doc-${id}`);
    assert.equal(window.__lastScrolled.id, heading.hash.slice(1));
  }

  // Each original diagram should lead to the matching explanation, not the
  // original reader's generic execution-loop illustration.
  for (const [documentId, targets] of [
    ['doc-environments', ['env-cycle-figure', 'env-curation-figure']],
    ['doc-env-infra', ['env-lifecycle-figure', 'env-retry-figure']]
  ]) {
    const diagrams = [...$(documentId).querySelectorAll('.source-diagram')];
    assert.equal(diagrams.length, targets.length);
    for (let index = 0; index < targets.length; index++) {
      $('nav-sources-button').click();
      await follow(document.querySelector(`#sidebar-sources a[href="#${documentId}"]`), documentId);
      const links = [...diagrams[index].querySelectorAll('a[href^="#"]')];
      assert.equal(links.length, 1, 'Each original diagram needs one unambiguous figure destination');
      assert.equal(links[0].hash, '#' + targets[index]);
      const target = $(targets[index]);
      await follow(links[0], target.closest('[data-page]').id);
      assert.equal(window.__lastScrolled.id, targets[index]);
    }
  }

  // A directory switch changes only the sidebar, preserving the reading place.
  const currentPage = visiblePage().id;
  $('nav-guides-button').click();
  assert.equal(visiblePage().id, currentPage);

  $('nav-guides-button').click();
  await follow(document.querySelector('#sidebar-guides a[href="#chapter-environments"]'), 'chapter-environments');

  // Recovering only the local file must visibly leave the database change and
  // pending notification intact. Repeating restore does not run the task again.
  $('env-execute').click();
  set('env-restore-scope', 'local', 'change');
  $('env-restore').click();
  const numericText = id => {
    const text = $(id).textContent.trim();
    const value = Number.parseFloat(text);
    assert.ok(Number.isFinite(value), `${id} must display a number, found ${text}`);
    return value;
  };
  const percentageText = id => {
    const match = $(id).textContent.match(/(\d+(?:\.\d+)?)\s*%/);
    assert.ok(match, `${id} must display a percentage`);
    return Number(match[1]);
  };
  assert.equal(numericText('env-restored-files'), 0);
  assert.equal(numericText('env-restored-database'), 9);
  assert.equal(numericText('env-restored-queue'), 1);
  assert.match($('env-equivalent').textContent, /不等价|未还原|未完全/);
  const onceRestored = $('env-restore-result').textContent;
  $('env-restore').click();
  assert.equal($('env-restore-result').textContent, onceRestored);
  assert.equal(numericText('env-restored-queue'), 1);

  set('env-restore-scope', 'all', 'change');
  $('env-restore').click();
  assert.equal(numericText('env-restored-files'), 0);
  assert.equal(numericText('env-restored-database'), 10);
  assert.equal(numericText('env-restored-queue'), 0);
  assert.doesNotMatch($('env-equivalent').textContent, /不等价|未还原|未完全/);
  $('env-restore-reset').click();
  assert.equal($('env-restore-scope').value, 'browser');
  assert.equal(numericText('env-restored-queue'), 0);

  // A larger group can expose different outcomes, but cannot create a success
  // when the task is impossible (or a failure when it is certain to succeed).
  $('env-group-reset').click();
  assert.equal($('env-success-prob').value, '10');
  assert.equal($('env-group-size').value, '8');
  assert.ok(Math.abs(numericText('env-all-failure') - 43.05) < .11);
  assert.ok(Math.abs(numericText('env-mixed') - 56.95) < .11);
  set('env-success-prob', 0);
  assert.equal(numericText('env-all-failure'), 100);
  assert.equal(numericText('env-mixed'), 0);
  set('env-success-prob', 100);
  assert.equal(numericText('env-all-success'), 100);
  assert.equal(numericText('env-mixed'), 0);
  set('env-success-prob', 50);
  set('env-group-size', 1);
  assert.equal(numericText('env-all-failure'), 50);
  assert.equal(numericText('env-all-success'), 50);
  assert.equal(numericText('env-mixed'), 0);
  set('env-group-size', 2);
  assert.equal(numericText('env-mixed'), 50);
  $('env-group-reset').click();
  assert.equal($('env-success-prob').value, '10');
  assert.equal($('env-group-size').value, '8');

  // The displayed task mix and throughput must change together as the reader
  // reallocates the same six workers. These are known teaching outcomes, not
  // values recomputed by calling the model under test from this DOM check.
  await follow(document.querySelector('#sidebar-guides a[href="#chapter-env-infra"]'), 'chapter-env-infra');
  $('env-schedule-reset').click();
  assert.equal($('env-slow-workers').value, '3');
  assert.equal($('env-window').value, '120');
  assert.equal(numericText('env-completed-fast'), 36);
  assert.equal(numericText('env-completed-slow'), 9);
  assert.equal(percentageText('env-slow-share'), 20);
  assert.equal(numericText('env-throughput'), 22.5);
  set('env-slow-workers', 5);
  assert.equal(numericText('env-completed-fast'), 12);
  assert.equal(numericText('env-completed-slow'), 15);
  assert.ok(Math.abs(percentageText('env-slow-share') - 55.6) < .11);
  assert.equal(numericText('env-throughput'), 13.5);

  // Switching chapters preserves the reader's chosen settings; reset is an
  // explicit action, not an accidental side effect of navigation.
  await follow(document.querySelector('#sidebar-guides a[href="#chapter-environments"]'), 'chapter-environments');
  await follow(document.querySelector('#sidebar-guides a[href="#chapter-env-infra"]'), 'chapter-env-infra');
  assert.equal($('env-slow-workers').value, '5');
  assert.equal(numericText('env-completed-slow'), 15);

  set('env-slow-workers', 6);
  assert.equal(numericText('env-completed-fast'), 0);
  assert.equal(numericText('env-completed-slow'), 18);
  assert.equal(percentageText('env-slow-share'), 100);
  set('env-window', 0);
  assert.equal(numericText('env-completed-fast'), 0);
  assert.equal(numericText('env-completed-slow'), 0);
  assert.match($('env-slow-share').textContent, /未定义|无样本|尚无|—/);
  assert.match($('env-throughput').textContent, /未定义|无样本|尚无|—/);
  assert.doesNotMatch($('env-schedule-result').textContent, /NaN|Infinity/);
  $('env-schedule-reset').click();
  assert.equal($('env-slow-workers').value, '3');
  assert.equal($('env-window').value, '120');
  assert.equal(numericText('env-completed-fast'), 36);
  assert.equal(numericText('env-completed-slow'), 9);

  for (const id of ['env-restore-result', 'env-group-result', 'env-schedule-result']) {
    assert.equal($(id).getAttribute('aria-live'), 'polite', 'Control feedback must be available without relying on color or a chart');
    assert.ok($(id).textContent.trim().length > 20, `${id} needs an explanatory text result`);
  }

  assert.deepEqual(errors, [], 'Environment navigation or controls raised an error');
  console.log('Environment chapters: offline navigation, original-source links and teaching interactions passed.');
  dom.window.close();
})().catch(error => {
  console.error(error);
  dom.window.close();
  process.exitCode = 1;
});
