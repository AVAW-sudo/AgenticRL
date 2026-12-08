/* 课程章节与场景页的页面骨架：线路图、站名小标、本页目录与滚动高亮、标题编号与锚点、阅读进度、首屏信息条、复制按钮。
   放在每页自己的脚本之后运行。页面可以定义 PAGE（场景页有 stations）；没有就按普通章节处理。 */
const P = (typeof PAGE !== 'undefined' && PAGE) ? Object.assign({}, PAGE_DEFAULT, PAGE) : PAGE_DEFAULT;
const docEl = $('#doc');
const secs = $$('#doc section.part');

/* ---------- 场景页：线路图、站名小标与“下一站” ---------- */
const metro = $('#metro');
if (metro && P.stations) watchWidth(metro, () => drawMetro(metro, P.stations, { inter: P.inter, label: '全文线路图' }));
if (P.stations) {
  secs.forEach(sec => {
    const n = +(sec.id.match(/^p(\d+)$/) || [])[1];
    if (!Number.isFinite(n)) return;
    const h2 = $('h2', sec), st = P.stations[n - 1];
    const k = document.createElement('div'); k.className = 'kick';
    k.textContent = n === 0 ? '起点 · 环境与约定' : `第 ${n} 站 · ${(st && P.groups[st[2]]) || ''}`;
    sec.insertBefore(k, h2);
    const nx = P.stations[n];
    if (nx) {
      const a = document.createElement('a'); a.className = 'next'; a.href = '#p' + (n + 1);
      a.innerHTML = `<span><small>下一站</small><br><b>${n + 1}. ${nx[0]}</b>：${nx[1]}</span><span class="ar" aria-hidden="true">→</span>`;
      a.style.setProperty('--lc', nx[2]);
      sec.appendChild(a);
    }
  });
}

/* ---------- 本页目录（左栏）与分节条（窄屏） ---------- */
const toc = $('#toc'), pnav = $('#pnav'), side = $('.side');
const targets = [];
secs.forEach(sec => {
  const h2 = $('h2', sec); if (!h2) return;
  const full = h2.textContent.trim();
  const short = full.split('：')[0];
  const lc = sec.style.getPropertyValue('--lc') || getComputedStyle(docEl).getPropertyValue('--lc') || 'var(--ink)';
  const subs = [];
  let a = null;
  if (toc) {
    a = document.createElement('a'); a.href = '#' + sec.id; a.className = 'pt';
    const d = document.createElement('i'); d.style.setProperty('--lc', lc); a.appendChild(d); a.appendChild(document.createTextNode(full)); toc.appendChild(a);
  }
  let p = null;
  if (pnav) { p = document.createElement('a'); p.href = '#' + sec.id; const i = document.createElement('i'); i.style.setProperty('--lc', lc); p.appendChild(i); p.appendChild(document.createTextNode(short)); pnav.appendChild(p); }
  targets.push({ node: sec, link: a, pill: p, subs });
  $$('h3[id]', sec).forEach(h3 => {
    let s = null;
    if (toc) { s = document.createElement('a'); s.href = '#' + h3.id; s.className = 'sub'; s.textContent = h3.textContent.trim(); toc.appendChild(s); subs.push(s); }
    targets.push({ node: h3, link: s, pill: p, subs });
  });
});

/* 标题里的编号（“5.1 ”“2.3 ”）挪进灰色小号字，再加一个本节链接。 */
$$('#doc h2, #doc h3[id]').forEach(h => {
  const t = Array.from(h.childNodes).find(c => c.nodeType === 3 && c.nodeValue.trim());
  const m = t && t.nodeValue.match(/^\s*(\d+(?:\.\d+)*)\.?\s+/);
  if (m) { t.nodeValue = t.nodeValue.slice(m[0].length); const s = document.createElement('span'); s.className = 'hn'; s.textContent = m[1]; h.insertBefore(s, t); }
  const id = h.id || (h.tagName === 'H2' && h.closest('section') && h.closest('section').id);
  if (id) { const a = document.createElement('a'); a.className = 'ha'; a.href = '#' + id; a.setAttribute('aria-label', '本节链接'); a.textContent = '#'; h.appendChild(a); }
});

/* ---------- 阅读进度与滚动高亮 ---------- */
const prog = document.createElement('div'); prog.className = 'prog'; prog.innerHTML = '<i></i>'; document.body.appendChild(prog);
const progI = $('i', prog);
const navH = () => ($('#site-nav') ? $('#site-nav').getBoundingClientRect().height : 0);
let curT = null, ticking = false;
function spy() {
  ticking = false;
  if (!targets.length) return;
  const r = docEl.getBoundingClientRect();
  progI.style.width = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))) * 100 + '%';
  const line = navH() + 70;
  let cur = targets[0];
  for (const t of targets) { if (t.node.getBoundingClientRect().top <= line) cur = t; else break; }
  if (cur === curT) return;
  if (!curT || curT.subs !== cur.subs) {
    if (curT) curT.subs.forEach(s => s.classList.remove('vis'));
    cur.subs.forEach(s => s.classList.add('vis'));
  }
  if (curT) { curT.link && curT.link.classList.remove('on'); curT.pill && curT.pill.classList.remove('on'); }
  cur.link && cur.link.classList.add('on'); cur.pill && cur.pill.classList.add('on');
  if (pnav && cur.pill && (!curT || curT.pill !== cur.pill)) pnav.scrollLeft = cur.pill.offsetLeft - pnav.clientWidth / 2 + cur.pill.clientWidth / 2;
  if (side && cur.link && side.scrollHeight > side.clientHeight) {
    const top = cur.link.getBoundingClientRect().top - side.getBoundingClientRect().top;
    if (top < 40 || top > side.clientHeight - 60) side.scrollTop += top - side.clientHeight / 3;
  }
  curT = cur;
}
window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
spy();

/* ---------- 首屏信息条：阅读时长、节数、图数 ---------- */
(function () {
  const h1 = $('.hero-in h1'); if (!h1 || !docEl) return;
  const meta = document.createElement('div'); meta.className = 'meta';
  const chars = (docEl.textContent.match(/[一-鿿]/g) || []).length;
  const words = (docEl.textContent.match(/[A-Za-z]+/g) || []).length;
  const mins = Math.max(1, Math.round(chars / 400 + words / 200));
  const labs = $$('#doc .fig.lab').length;
  meta.innerHTML = `<span>约 ${mins} 分钟</span><span>${secs.length} 节</span><span>${$$('#doc .fig').length} 张图</span>` + (labs ? `<span>${labs} 个动手</span>` : '');
  h1.parentNode.insertBefore(meta, h1);
})();

/* ---------- 复制按钮与窄屏表格 ---------- */
$$('.code .cp').forEach(b => b.addEventListener('click', async () => {
  const pre = $('pre', b.parentElement);
  try { await navigator.clipboard.writeText(pre.innerText); b.textContent = '已复制'; }
  catch (e) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = '已选中，按 Ctrl+C'; }
  setTimeout(() => { b.textContent = '复制'; }, 1600);
}));
$$('table.stack').forEach(labelStack);
