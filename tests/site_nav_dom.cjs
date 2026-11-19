// Optional integration test for the shared site navigation (site/src/site.js) on a built page.
// NODE_PATH=<temporary npm prefix>/node_modules node tests/site_nav_dom.cjs [site/dist]
// Checks the search dialog (shortcut, ranking, keyboard selection, closing) and the narrow-screen menu.
const {JSDOM, VirtualConsole} = require('jsdom');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

const dist = process.argv[2] || path.join(__dirname, '../site/dist');
const source = path.join(dist, 'rollout.html');
const errors = [];
const virtualConsole = new VirtualConsole();
virtualConsole.on('jsdomError', error => errors.push(error.message));
const fetched = [];
const dom = new JSDOM(fs.readFileSync(source, 'utf8'), {
  url: pathToFileURL(source).href,
  runScripts: 'dangerously', // Only the locally built page.
  pretendToBeVisual: true,
  virtualConsole,
  beforeParse(window) {
    window.HTMLElement.prototype.scrollIntoView = () => {};
    window.HTMLElement.prototype.scrollTo = () => {};
    window.fetch = url => {
      fetched.push(url);
      const text = fs.readFileSync(path.join(dist, url), 'utf8');
      return Promise.resolve({ok: true, json: () => Promise.resolve(JSON.parse(text))});
    };
  }
});
const {window} = dom;
const {document} = window;
const followed = [];
document.addEventListener('click', e => {
  const link = e.target.closest && e.target.closest('a[href]');
  if (link) { e.preventDefault(); followed.push(link.getAttribute('href')); }
});
const key = (k, init = {}) => document.dispatchEvent(new window.KeyboardEvent('keydown', {key: k, bubbles: true, ...init}));
const keyOn = (el, k) => el.dispatchEvent(new window.KeyboardEvent('keydown', {key: k, bubbles: true}));
const tick = () => new Promise(resolve => setTimeout(resolve, 0));

(async () => {
  // The index is fetched lazily: nothing is loaded until search opens.
  assert.equal(fetched.length, 0);
  key('/');
  const overlay = document.querySelector('.site-search');
  assert.ok(overlay && !overlay.hidden, '/ opens the search dialog');
  const input = overlay.querySelector('input');
  assert.equal(document.activeElement, input);
  await tick(); await tick();
  assert.deepEqual(fetched, ['search-index.json']);
  assert.match(overlay.querySelector('.search-status').textContent, /↑↓ 选择/);

  // A roadmap point whose title matches ranks above passing mentions.
  input.value = 'GRPO';
  input.dispatchEvent(new window.Event('input', {bubbles: true}));
  const hrefs = () => [...overlay.querySelectorAll('.search-hits a')].map(a => a.getAttribute('href'));
  assert.ok(hrefs().length >= 5, 'GRPO has several hits');
  assert.ok(hrefs().slice(0, 3).includes('map.html#grpo'), `top hits: ${hrefs().slice(0, 3)}`);
  assert.ok(overlay.querySelector('.search-hits mark'), 'matches are highlighted');
  assert.equal(input.getAttribute('aria-activedescendant'), 'search-hit-0');

  // Several words must all match.
  input.value = 'loss mask 图解';
  input.dispatchEvent(new window.Event('input', {bubbles: true}));
  assert.ok(hrefs().includes('rollout.html#mask'), `mask step not found: ${hrefs()}`);

  // Arrow keys move the selection; Enter follows it and closes the dialog.
  input.value = 'staleness';
  input.dispatchEvent(new window.Event('input', {bubbles: true}));
  const second = hrefs()[1];
  keyOn(input, 'ArrowDown');
  assert.equal(input.getAttribute('aria-activedescendant'), 'search-hit-1');
  assert.equal(overlay.querySelector('#search-hit-1').getAttribute('aria-selected'), 'true');
  keyOn(input, 'Enter');
  assert.equal(followed.at(-1), second);
  assert.ok(overlay.hidden, 'following a hit closes the dialog');

  // Nothing found → a hint, no list.
  document.getElementById('search-toggle').click();
  input.value = 'zzzz-nothing';
  input.dispatchEvent(new window.Event('input', {bubbles: true}));
  assert.ok(overlay.querySelector('.search-hits').hidden);
  assert.match(overlay.querySelector('.search-status').textContent, /没有找到/);
  key('Escape');
  assert.ok(overlay.hidden, 'Escape closes the dialog');
  assert.equal(document.activeElement, document.getElementById('search-toggle'), 'focus returns to the button');

  // Typing "/" inside a form field does not steal focus.
  document.getElementById('walk-mask-env').focus();
  keyOn(document.getElementById('walk-mask-env'), '/');
  assert.ok(overlay.hidden);

  // Narrow-screen menu: the toggle opens it, a link or Escape closes it.
  const menu = document.getElementById('nav-toggle');
  const header = document.getElementById('site-nav');
  menu.click();
  assert.ok(header.classList.contains('open'));
  assert.equal(menu.getAttribute('aria-expanded'), 'true');
  assert.ok(document.documentElement.classList.contains('nav-open'));
  document.querySelector('#site-nav-links a[href="map.html"]').click();
  assert.ok(!header.classList.contains('open'), 'following a link closes the menu');
  menu.click();
  key('Escape');
  assert.ok(!header.classList.contains('open'));
  assert.equal(menu.getAttribute('aria-expanded'), 'false');

  assert.deepEqual(errors, []);
  console.log('Site search and menu work.');
})().catch(error => { console.error(error); process.exit(1); });
