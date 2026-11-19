/* 路线图渲染：阶段条（悬停或点击展开）、推荐阅读顺序、按方向看、右侧详情抽屉。
   打开某个知识点时把它的 id 写进地址栏的 #，复制链接即可直达；关闭时清掉。 */
(() => {
  'use strict';
  const { LINES, STAGES, POINTS, ROUTE } = window.AGENTIC_MAP;
  const byId = new Map(POINTS.map(p => [p.id, p]));
  const lineById = new Map(LINES.map(l => [l.id, l]));
  const stageById = new Map(STAGES.map(s => [s.id, s]));
  const sn = n => `<i class="sn">${n}</i>`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const $ = id => document.getElementById(id);
  const badge = p => (p.lab ? '<span class="badge">可操作</span>' : '');

  /* 后续：哪些知识点把它列为前置 */
  const next = new Map(POINTS.map(p => [p.id, []]));
  POINTS.forEach(p => p.pre.forEach(q => { if (next.has(q)) next.get(q).push(p.id); }));

  /* ---------- 阶段条 ---------- */
  const flow = $('flow');
  flow.innerHTML = STAGES.map(st => {
    const pts = POINTS.filter(p => p.stage === st.id);
    return `<div class="stg" data-stage="${st.id}">
      <button type="button" aria-expanded="false" aria-controls="pop-${st.id}"><b><i>${st.id}</i>${esc(st.title)}</b><small>${esc(st.sub)}</small></button>
      <div class="pop" id="pop-${st.id}" role="group" aria-label="${esc(st.title)}">
        <span class="pop-head">${esc(st.title)} <small>· ${pts.length} 个知识点</small></span>
        ${pts.map(p => `<button type="button" class="mini${p.lab ? ' has' : ''}" data-open="${p.id}"><span class="t">${esc(p.n)}</span><span class="m">${esc(p.meta)}</span>${badge(p)}</button>`).join('')}
      </div></div>`;
  }).join('');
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

  /* ---------- 推荐顺序 ---------- */
  $('route').innerHTML = ROUTE.map((id, i) => {
    const p = byId.get(id);
    return `<li><button type="button" data-open="${id}"${p.lab ? ' class="has"' : ''}><b>${i + 1}</b><div><span>${esc(p.n)}</span><small>${sn(p.stage)}${esc(stageById.get(p.stage).title)} · ${esc(p.meta)}</small></div>${badge(p)}</button></li>`;
  }).join('');

  /* ---------- 按方向看 ---------- */
  $('lines').innerHTML = LINES.map(line => {
    const pts = POINTS.filter(p => p.lines.includes(line.id)).sort((a, b) => a.stage - b.stage);
    return `<div class="lrow"><h3><i style="background:${line.color}"></i>${esc(line.name)} <small>${esc(line.note)} · ${pts.length} 项</small></h3>
      <div class="sts">${pts.map(p => `<button type="button" data-open="${p.id}">${esc(p.n)}${sn(p.stage)}</button>`).join('')}</div></div>`;
  }).join('');

  /* ---------- 抽屉 ---------- */
  const drawer = $('drawer'), scrim = $('scrim');
  let opener = null, currentId = null;
  const sourceLabel = href => {
    if (href.startsWith('reader.html#doc-')) return '原文';
    if (href.startsWith('reader.html#')) return '导读';
    const series = { 'llm-rl-slime': 'LLM-RL', 'rl-infra-slime': 'RL Infra', 'agentic-rl-slime': 'Agentic RL', 'env-sandbox-slime': '环境与沙箱', 'nano-videogym': 'nano-videogym', 'infra-roadmap': '基础设施路线' };
    return series[href.split('.html')[0]] || '';
  };
  const chips = p => p.lines.map(id => {
    const l = lineById.get(id);
    return `<span class="chip"><i style="background:${l.color}"></i>${esc(l.name)}</span>`;
  }).join('');
  const preButtons = ids => ids.map(id => `<button type="button" data-open="${id}">${esc(byId.get(id).n)}</button>`).join('');

  function render(p) {
    const color = lineById.get(p.lines[0]).color;
    const i = POINTS.indexOf(p);
    const after = next.get(p.id);
    drawer.innerHTML = `
      <button type="button" class="x" id="drawer-close" aria-label="关闭详情">×</button>
      <div class="chips">${chips(p)}${badge(p)}</div>
      <h2 id="drawer-title">${esc(p.n)}</h2>
      <div class="meta">${sn(p.stage)}${esc(stageById.get(p.stage).title)} · ${esc(p.meta)}</div>
      <div style="--sc:${color}">
        <h3>是什么</h3><p>${esc(p.s)}</p>
        <h3>为什么重要</h3><p>${esc(p.w)}</p>
        <h3>要学会什么</h3><ul>${p.learn.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
        <h3>先学这几个</h3>${p.pre.length ? `<div class="pre">${preButtons(p.pre)}</div>` : '<p class="none">没有前置，可以从这里开始。</p>'}
        ${after.length ? `<h3>学完可以接着看</h3><div class="pre">${preButtons(after)}</div>` : ''}
        <h3>去哪里读</h3><div class="go">${p.links.map(([label, href], k) =>
          `<a href="${esc(href)}"${k === 0 ? ' class="own"' : ''}><span>${esc(label)}</span><small>${k === 0 ? '先读这里 · ' : ''}${sourceLabel(href)}</small></a>`).join('')}</div>
      </div>
      <p class="note">摘要整理自本站对应页面；论证、公式和出处以原文为准。${p.lab ? '“可操作”表示导读里有可以动手的演示，演示使用标明的教学设定。' : ''}</p>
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
