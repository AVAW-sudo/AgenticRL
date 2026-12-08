/* 路线图渲染：一章一站的阶段条（悬停或点击展开）、“先掌握这些”、按方向看、右侧详情抽屉。
   阶段来自构建写入的 COURSE_STAGES（章号、标题、文件、知识点所在小节的标题、哪些小节有动手实验），
   知识点来自 map-data.js。打开某个知识点时把它的 id 写进地址栏的 #，复制链接即可直达；关闭时清掉。 */
(() => {
  'use strict';
  const { LINES, POINTS, ROUTE } = window.AGENTIC_MAP;
  const STAGES = window.COURSE_STAGES;
  const stageByKey = new Map(STAGES.map(s => [s.key, s]));
  const st = p => stageByKey.get(p.ch);
  POINTS.sort((a, b) => st(a).n - st(b).n);  // stable: keeps the data order inside a chapter
  const byId = new Map(POINTS.map(p => [p.id, p]));
  const lineById = new Map(LINES.map(l => [l.id, l]));
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const sn = n => `<i class="sn">${n}</i>`;
  const secTitle = p => (p.sec && st(p).secs[p.sec]) || '';
  const secNo = p => (secTitle(p).match(/^(\d+(?:\.\d+)?)\s/) || [])[1] || '';
  const hasLab = p => Boolean(p.sec) && st(p).labs.includes(p.sec);
  const badge = p => (hasLab(p) ? '<span class="badge">可操作</span>' : '');
  const where = p => [secNo(p), p.meta].filter(Boolean).join(' · ');

  /* 后续：哪些知识点把它列为前置 */
  const next = new Map(POINTS.map(p => [p.id, []]));
  POINTS.forEach(p => p.pre.forEach(q => { if (next.has(q)) next.get(q).push(p.id); }));

  /* ---------- 阶段条：原理一组、场景一组 ---------- */
  const flow = $('flow');
  const stageHtml = s => {
    const pts = POINTS.filter(p => p.ch === s.key);
    return `<div class="stg" data-stage="${s.n}" style="--lc:${s.color}">
      <button type="button" aria-expanded="false" aria-controls="pop-${s.n}"><b><i>${s.n}</i>${esc(s.short)}</b><small>${esc(s.sub)}</small></button>
      <div class="pop" id="pop-${s.n}" role="group" aria-label="${esc(s.title)}">
        <span class="pop-head">第 ${s.n} 章 · ${esc(s.title)} <small>· ${pts.length} 个知识点</small></span>
        ${pts.map(p => `<button type="button" class="mini${hasLab(p) ? ' has' : ''}" data-open="${p.id}"><span class="t">${esc(p.n)}</span><span class="m">${esc(where(p))}</span>${badge(p)}</button>`).join('')}
        <a class="pop-go" href="${s.file}">进入第 ${s.n} 章 →</a>
      </div></div>`;
  };
  const groups = [['原理', STAGES.filter(s => s.kind === 'chapter')], ['场景', STAGES.filter(s => s.kind !== 'chapter')]]
    .filter(([, list]) => list.length);
  flow.innerHTML = groups.map(([label, list]) =>
    `<div class="flow-grp" style="--k:${list.length}"><span class="flow-g">${label} · 第 ${list[0].n}${list.length > 1 ? '–' + list[list.length - 1].n : ''} 章</span>` +
    `<div class="flow-row">${list.map((s, i) => stageHtml(s).replace('class="stg"', `class="stg${i === list.length - 1 ? ' end' : ''}"`)).join('')}</div></div>`).join('');

  // A popup opens to the left when it would run past the right edge.
  const alignPops = () => flow.querySelectorAll('.stg').forEach(s => {
    const r = s.getBoundingClientRect();
    s.classList.toggle('r', r.left + 300 > document.documentElement.clientWidth - 12);
  });
  const flowRO = new ResizeObserver(alignPops);
  flowRO.observe(flow);

  const closeStages = except => flow.querySelectorAll('.stg.open').forEach(s => {
    if (s === except) return;
    s.classList.remove('open');
    s.querySelector('button').setAttribute('aria-expanded', 'false');
  });
  flow.querySelectorAll('.stg > button').forEach(btn => btn.addEventListener('click', () => {
    const stg = btn.parentElement;
    const open = !stg.classList.contains('open');
    closeStages(stg);
    stg.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
  }));
  document.addEventListener('click', e => { if (!e.target.closest('.stg')) closeStages(); });

  /* ---------- 先掌握这些 ---------- */
  $('route').innerHTML = ROUTE.map((id, i) => {
    const p = byId.get(id);
    return `<li><button type="button" data-open="${id}"${hasLab(p) ? ' class="has"' : ''}><b>${i + 1}</b><div><span>${esc(p.n)}</span><small>${sn(st(p).n)}${esc(st(p).short)}${secNo(p) ? ' · ' + esc(secNo(p)) : ''}</small></div>${badge(p)}</button></li>`;
  }).join('');

  /* ---------- 按方向看 ---------- */
  $('lines').innerHTML = LINES.map(line => {
    const pts = POINTS.filter(p => p.lines.includes(line.id));
    return `<div class="lrow"><h3><i style="background:${line.color}"></i>${esc(line.name)} <small>${esc(line.note)} · ${pts.length} 项</small></h3>
      <div class="sts">${pts.map(p => `<button type="button" data-open="${p.id}">${esc(p.n)}${sn(st(p).n)}</button>`).join('')}</div></div>`;
  }).join('');

  /* ---------- 抽屉 ---------- */
  const drawer = $('drawer'), scrim = $('scrim');
  let opener = null, currentId = null;
  const sourceLabel = href => {
    if (href.startsWith('reader.html#')) return '原文';
    const series = { 'llm-rl-slime': '精读 · LLM-RL', 'rl-infra-slime': '精读 · RL Infra', 'agentic-rl-slime': '精读 · Agentic RL',
      'env-sandbox-slime': '精读 · 环境与沙箱', 'nano-videogym': '精读 · nano-videogym', 'infra-roadmap': '基础设施路线', 'rollout': '九步图解' };
    return series[href.split('.html')[0]] || '';
  };
  const chips = p => p.lines.map(id => {
    const l = lineById.get(id);
    return `<span class="chip"><i style="background:${l.color}"></i>${esc(l.name)}</span>`;
  }).join('');
  const preButtons = ids => ids.map(id => `<button type="button" data-open="${id}">${esc(byId.get(id).n)}</button>`).join('');

  function render(p) {
    const s = st(p);
    const color = lineById.get(p.lines[0]).color;
    const i = POINTS.indexOf(p);
    const after = next.get(p.id);
    const own = p.sec
      ? `<div class="go"><a class="own" href="${s.file}#${p.sec}"><span>${esc(secTitle(p))}</span><small>第 ${s.n} 章 · ${esc(s.short)}</small></a></div>`
      : `<p class="none">课程里没有单独一节讲它，直接读下面的出处。</p>`;
    drawer.innerHTML = `
      <button type="button" class="x" id="drawer-close" aria-label="关闭详情">×</button>
      <div class="chips">${chips(p)}${badge(p)}</div>
      <h2 id="drawer-title">${esc(p.n)}</h2>
      <div class="meta">${sn(s.n)}第 ${s.n} 章 ${esc(s.title)}${p.meta ? ' · ' + esc(p.meta) : ''}</div>
      <div style="--sc:${color}">
        <h3>是什么</h3><p>${esc(p.s)}</p>
        <h3>为什么重要</h3><p>${esc(p.w)}</p>
        <h3>要学会什么</h3><ul>${p.learn.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <h3>先学这几个</h3>${p.pre.length ? `<div class="pre">${preButtons(p.pre)}</div>` : '<p class="none">没有前置，可以从这里开始。</p>'}
        ${after.length ? `<h3>学完可以接着看</h3><div class="pre">${preButtons(after)}</div>` : ''}
        <h3>先读这里</h3>${own}
        ${p.links.length ? `<h3>深入读</h3><div class="go">${p.links.map(([label, href]) =>
          `<a href="${esc(href)}"><span>${esc(label)}</span><small>${sourceLabel(href)}</small></a>`).join('')}</div>` : ''}
      </div>
      <p class="note">摘要整理自本站的课程、精读与原文；论证、公式和出处以原文为准。${hasLab(p) ? '“可操作”表示课程里讲它的那一节有动手实验。' : ''}</p>
      <div class="nav2"><button type="button" data-open="${i > 0 ? POINTS[i - 1].id : ''}"${i > 0 ? '' : ' disabled'}>← ${i > 0 ? esc(POINTS[i - 1].n) : '没有了'}</button>
        <button type="button" data-open="${i < POINTS.length - 1 ? POINTS[i + 1].id : ''}"${i < POINTS.length - 1 ? '' : ' disabled'}>${i < POINTS.length - 1 ? esc(POINTS[i + 1].n) : '没有了'} →</button></div>`;
    $('drawer-close').addEventListener('click', close);
  }

  function open(id, from) {
    const p = byId.get(id);
    if (!p) return;
    if (!drawer.classList.contains('open')) opener = from || document.activeElement;
    currentId = id;
    render(p);
    drawer.scrollTop = 0;
    drawer.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    scrim.classList.add('on');
    closeStages();
    try { history.replaceState(null, '', '#' + id); } catch (e) { /* 地址栏不可写时忽略 */ }
    // 从页面里点开时把焦点交给关闭按钮；从链接直达时只把焦点放进抽屉，不画焦点框。
    requestAnimationFrame(() => (from ? $('drawer-close') : drawer).focus({ preventScroll: true }));
  }

  function close() {
    if (!drawer.classList.contains('open')) return;
    drawer.classList.remove('open');
    drawer.setAttribute('aria-hidden', 'true');
    scrim.classList.remove('on');
    currentId = null;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 忽略 */ }
    if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
  }

  document.addEventListener('click', e => {
    const t = e.target.closest('[data-open]');
    if (t && t.dataset.open) { e.preventDefault(); open(t.dataset.open, drawer.contains(t) ? opener : t); }
  });
  scrim.addEventListener('click', close);
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (drawer.classList.contains('open')) close(); else closeStages();
  });
  const fromHash = () => {
    let id = '';
    try { id = decodeURIComponent(location.hash.slice(1)); } catch (e) { id = ''; }
    if (byId.has(id)) { if (id !== currentId) open(id, null); } else close();
  };
  window.addEventListener('hashchange', fromHash);
  fromHash();
})();
