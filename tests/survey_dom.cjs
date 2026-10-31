// Optional integration check. Uses a DOM emulator, not a visual browser.
// NODE_PATH=<temporary npm prefix>/node_modules node tests/survey_dom.cjs
const {JSDOM, VirtualConsole} = require('jsdom');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const source = process.argv[2] || path.join(__dirname, '../survey/AgenticRL_交互阅读.html');
const errors=[];
const virtualConsole=new VirtualConsole();
virtualConsole.on('jsdomError',e=>errors.push(e.message));
virtualConsole.on('error',e=>errors.push(String(e)));
const dom=new JSDOM(fs.readFileSync(source,'utf8'),{
  url:pathToFileURL(source).href,
  runScripts:'dangerously', // Only this repo's locally authored, self-contained output.
  pretendToBeVisual:true,
  virtualConsole,
  beforeParse(w){
    w.scrollTo=()=>{};
    w.matchMedia=()=>({matches:true});
    w.HTMLElement.prototype.scrollIntoView=function(){w.__lastScrolled=this;};
    w.HTMLElement.prototype.animate=()=>({});
    w.fetch=()=>{throw new Error('Reader attempted a network request');};
  }
});
const w=dom.window,d=w.document;
const $=id=>{const el=d.getElementById(id);assert.ok(el,`Missing ${id}`);return el;};
const wait=()=>new Promise(resolve=>setTimeout(resolve,40));
const set=(id,value,event='change')=>{const el=$(id);if(typeof value==='boolean')el.checked=value;else el.value=value;el.dispatchEvent(new w.Event(event,{bubbles:true}));};
async function route(id){w.location.hash=id;await wait();assert.equal(d.querySelectorAll('[data-page]:not([hidden])').length,1);assert.equal($(id).closest('[data-page]').hidden,false);}
(async()=>{
  await wait();
  assert.deepEqual(errors,[],'Startup script errors');
  assert.equal(d.querySelectorAll('.library-row').length,8);
  for(const id of [...d.querySelectorAll('[data-page]')].map(p=>p.id))await route(id);
  await route('chapter-start');
  assert.equal($('core-step-count').textContent,'1 / 5');
  for(let i=0;i<4;i++)$('core-next').click();
  assert.equal($('core-name').textContent,'report.txt');
  assert.ok($('core-next').disabled);
  assert.match($('core-version').textContent,/π₀/);
  set('core-learning',true);$('core-next').click();assert.match($('core-version').textContent,/π₁/);
  $('core-reset').click();assert.equal($('core-step-count').textContent,'1 / 6');
  await route('chapter-systems');
  set('sys-wait','80','input');set('sys-speed','10','input');
  assert.match($('sys-amdahl-result').textContent,/1\.22/);
  set('sys-timeline-mode','window');set('sys-cutoff','6','input');
  const asyncUpdates=$('sys-async-lanes').querySelectorAll('.sys-update');
  assert.equal(asyncUpdates.length,2);
  assert.match(asyncUpdates[0].querySelector('.sys-update-data').textContent,/A \+ B/);
  assert.match(asyncUpdates[1].querySelector('.sys-update-data').textContent,/C \+ D/);
  assert.ok(parseFloat(asyncUpdates[0].querySelector('.sys-fill').style.width)>0);
  assert.equal(parseFloat(asyncUpdates[1].querySelector('.sys-fill').style.width),0);
  assert.equal(parseFloat($('sys-sync-lanes').querySelector('.sys-fill').style.width),0);
  await route('chapter-vision');
  d.querySelector('.skip-link').click();await wait();
  assert.equal($('chapter-vision').hidden,false,'Skip link must keep the current chapter');
  assert.equal(d.activeElement,$('vis-title'),'Skip link must move keyboard focus to content');
  const screenTitles=()=>[...$('vis-worlds').querySelectorAll('.vis-field')].map(el=>el.textContent);
  const observations=()=>[...$('vis-worlds').querySelectorAll('.vis-observation')].map(el=>el.textContent);
  assert.equal(screenTitles().length,2);
  assert.equal(screenTitles()[0],screenTitles()[1]);
  assert.equal(observations()[0],observations()[1]);
  set('vis-show-history',true);
  assert.equal($('vis-worlds').querySelectorAll('.vis-observation ol').length,2);
  assert.notEqual(observations()[0],observations()[1]);
  $('vis-reset-worlds').click();assert.ok($('vis-query-button').disabled);
  set('vis-allow-query',true);$('vis-query-button').click();
  assert.match(observations()[0],/周四评审/,'Query exposes A’s stored title, not its unsaved draft');
  $('vis-reset-worlds').click();d.querySelector('[data-vis-world-action="reopen"]').click();
  assert.deepEqual(screenTitles(),['周四评审','周五评审']);
  set('vis-credit-mode','controlled','input');assert.equal($('vis-credit-fixed-controls').hidden,false);
  assert.deepEqual([...$('vis-credit-comparison').querySelectorAll('.vis-rate-head strong')].map(el=>parseFloat(el.textContent)),[90,80]);
  for(const failure of ['unsaved','collateral','duplicate']){
    set('vis-verifier-path',failure);$('vis-run-path').click();
    assert.match($('vis-verifier-status').textContent,/假阳性/);
  }
  for(const el of d.querySelectorAll('[data-vis-check]')){el.checked=true;el.dispatchEvent(new w.Event('change',{bubbles:true}));}
  assert.doesNotMatch($('vis-verifier-status').textContent,/假阳性/);
  set('vis-verifier-path','valid');$('vis-run-path').click();assert.match($('vis-verifier-scores').textContent,/完成/);
  for(const el of d.querySelectorAll('[data-vis-check]')){el.checked=false;el.dispatchEvent(new w.Event('change',{bubbles:true}));}
  assert.match($('vis-verifier-scores').textContent,/未定义/);
  await route('chapter-frameworks');
  set('core-framework-task','all');assert.equal(d.querySelectorAll('.core-framework-item').length,8);
  set('core-framework-task','media');assert.equal(d.querySelectorAll('.core-framework-item').length,2);
  await route('chapter-essence');
  const paradigms=$('core-paradigm-buttons').querySelectorAll('button');
  for(const b of paradigms){b.click();assert.equal(b.getAttribute('aria-pressed'),'true');assert.ok($('core-paradigm-panel').textContent.includes(b.textContent));}
  set('core-maturity-context','robot');assert.match($('core-maturity').textContent,/复位/);
  assert.equal(d.querySelectorAll('.core-maturity-row').length,5);
  await route('chapter-trends');
  const workOptions=[...$('res-work-select').options];assert.equal(workOptions.length,10);
  for(const option of workOptions){
    set('res-work-select',option.value);
    const work=w.SurveyModules.research.getModel().works[option.value];
    assert.equal($('res-work-detail').querySelector('h3').textContent,work.name);
    const evidence=$('res-work-detail').querySelector('.res-evidence-range');
    assert.ok(evidence.textContent.includes(work.scope));
    assert.ok(evidence.textContent.includes(work.limit));
    assert.ok($('res-work-detail').querySelector(`a[href="https://arxiv.org/html/${work.paper}${work.version}"]`));
    assert.ok(d.querySelectorAll('#res-pipeline .res-active').length>0);
    for(const bar of $('res-work-detail').querySelectorAll('.res-bar-track i')){
      const percent=parseFloat(bar.style.width);assert.ok(percent>=0&&percent<=100);
    }
  }
  await route('chapter-directions');
  let terminalPaths=0;
  for(const direction of ['a','b','c','d']){
    const radio=d.querySelector(`input[name="res-evidence"][value="${direction}"]`);
    radio.checked=true;radio.dispatchEvent(new w.Event('change',{bubbles:true}));
    const rootTitle=$('res-flow-current').querySelector('h3').textContent;
    const queue=[[]];const kinds=new Set();
    while(queue.length){
      const choices=queue.shift();assert.ok(choices.length<8,'Research flow must terminate');
      $('res-flow-reset').click();
      for(const index of choices){const options=$('res-flow-current').querySelectorAll('[data-res-choice]');assert.ok(options[index]);options[index].click();}
      const options=$('res-flow-current').querySelectorAll('[data-res-choice]');
      if(!options.length){terminalPaths++;kinds.add($('res-flow-current').querySelector('[data-kind]').dataset.kind);}
      else options.forEach((_,index)=>queue.push([...choices,index]));
    }
    assert.deepEqual([...kinds].sort(),['continue','hold','stop']);
    $('res-flow-reset').click();$('res-flow-current').querySelector('[data-res-choice]').click();
    assert.equal($('res-flow-back').disabled,false);$('res-flow-back').click();
    assert.equal($('res-flow-current').querySelector('h3').textContent,rootTitle);
  }
  assert.ok(terminalPaths>=12);
  // Search the embedded original text, then follow a result and a document heading.
  set('site-search','staleness','input');assert.equal($('search-results').hidden,false);
  const result=$('search-results').querySelector('a');assert.ok(result);result.click();await wait();await wait();await wait();
  assert.ok(d.querySelector('[data-page]:not([hidden])').id.startsWith('doc-'));
  assert.ok(w.__lastScrolled);
  const heading=d.querySelector('[data-page]:not([hidden]) .document-toc a');assert.ok(heading);heading.click();await wait();
  assert.equal(w.__lastScrolled.id,heading.hash.slice(1));
  set('site-search','<img src=x onerror=alert(1)>','input');assert.equal($('search-results').querySelectorAll('img').length,0);
  assert.match($('search-results').textContent,/0 篇/);
  $('menu-toggle').click();assert.equal($('menu-toggle').getAttribute('aria-expanded'),'true');
  d.dispatchEvent(new w.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));assert.equal($('menu-toggle').getAttribute('aria-expanded'),'false');
  assert.equal(d.activeElement,$('menu-toggle'));
  assert.deepEqual(errors,[],'Unhandled integration errors');
  console.log(`Offline DOM navigation, search, teaching controls, 10 works and ${terminalPaths} research outcomes passed. Layout is not tested here.`);
  dom.window.close();
})().catch(e=>{console.error(e);dom.window.close();process.exitCode=1;});
