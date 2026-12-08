/* ---------- 线路图（站点由各页 PAGE.stations 定义） ---------- */
const STATIONS = PAGE.stations;
const metro = $('#metro');
function drawMetro() {
  if (!metro) return;
  const W = metro.clientWidth;
  clear(metro);
  const svg = el('svg', { role: 'img', 'aria-label': '全文 ' + STATIONS.length + ' 站线路图' }, metro);
  const pts = [];
  let H;
  if (W >= 760) {
    const rows = [[0, 1, 2, 3], [7, 6, 5, 4], [8, 9, 10]];
    const L = 100, R = W - 100, ys = [44, 174, 304];
    const step = (R - L) / 3;
    rows.forEach((row, ri) => row.forEach((s, j) => { pts[s] = { x: L + step * j, y: ys[ri] }; }));
    pts[4].x = L + step * 3; pts[5].x = L + step * 2; pts[6].x = L + step; pts[7].x = L;
    H = 400;
    const rx = 85, ry = 65;
    for (let i = 0; i < 10; i++) {
      const a = pts[i], b = pts[i + 1];
      let d;
      if (a.y === b.y) d = `M${a.x} ${a.y}H${b.x}`;
      else if (i === 3) d = `M${a.x} ${a.y}A${rx} ${ry} 0 0 1 ${b.x} ${b.y}`;
      else d = `M${a.x} ${a.y}A${rx} ${ry} 0 0 0 ${b.x} ${b.y}`;
      el('path', { d, fill: 'none', stroke: STATIONS[i][2], 'stroke-width': 7, 'stroke-linecap': 'round' }, svg);
    }
    pts.forEach(p => { p.tx = p.x; p.ty = p.y + 30; p.anchor = 'middle'; });
  } else {
    const gap = 58, top = 22;
    STATIONS.forEach((s, i) => { pts[i] = { x: 24, y: top + gap * i, tx: 50, ty: top + gap * i + 5, anchor: 'start' }; });
    H = top + gap * 10 + 40;
    for (let i = 0; i < 10; i++) el('path', { d: `M24 ${pts[i].y}V${pts[i + 1].y}`, stroke: STATIONS[i][2], 'stroke-width': 7 }, svg);
  }
  metro.style.height = H + 'px';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  STATIONS.forEach((s, i) => {
    const p = pts[i];
    const a = el('a', { href: '#p' + (i + 1) }, svg);
    if (PAGE.inter.includes(i)) el('circle', { cx: p.x, cy: p.y, r: 14, fill: 'var(--bg)', stroke: 'var(--ink)', 'stroke-width': 4 }, a);
    else el('circle', { cx: p.x, cy: p.y, r: 10, fill: 'var(--bg)', stroke: s[2], 'stroke-width': 5 }, a);
    tx(a, p.tx, p.ty, (i + 1) + '  ' + s[0], { class: 'sn', 'text-anchor': p.anchor, 'font-size': 15, 'font-weight': 800 });
    tx(a, p.tx, p.ty + 19, s[1], { class: 'sq', 'text-anchor': p.anchor, 'font-size': 12.5 });
  });
}
if (metro) { drawMetro(); if ('ResizeObserver' in window) { let lastW = 0; new ResizeObserver(() => { const w = metro.clientWidth; if (Math.abs(w - lastW) > 2) { lastW = w; drawMetro(); } }).observe(metro); } }

/* ---------- 分节装饰：站名小标、下一站、小节编号 ---------- */
const secs = $$('#doc section.part');
secs.forEach(sec => {
  const n = +(sec.id.match(/^p(\d+)$/) || [])[1];
  if (!Number.isFinite(n)) return;
  const h2 = $('h2', sec);
  const st = STATIONS[n - 1];
  const k = document.createElement('div'); k.className = 'kick';
  k.textContent = n === 0 ? '起点 · 环境与约定' : `第 ${n} 站 · ${PAGE.groups[st[2]] || ''}`;
  sec.insertBefore(k, h2);
  const nx = STATIONS[n];
  if (nx) {
    const a = document.createElement('a'); a.className = 'next'; a.href = '#p' + (n + 1);
    a.innerHTML = `<span><small>下一站</small><br><b>${n + 1}. ${nx[0]}</b>：${nx[1]}</span><span class="ar" aria-hidden="true">→</span>`;
    a.style.setProperty('--lc', nx[2]);
    sec.appendChild(a);
  }
});

/* ---------- 目录与分节条 ---------- */
const toc = $('#toc'), pnav = $('#pnav');
const targets = [];
const th = document.createElement('div'); th.className = 'th'; th.textContent = '目录'; toc.appendChild(th);
secs.forEach(sec => {
  const h2 = $('h2', sec);
  const full = h2.textContent.trim();
  const short = full.split('：')[0];
  const lc = sec.style.getPropertyValue('--lc') || 'var(--ink)';
  const a = document.createElement('a'); a.href = '#' + sec.id; a.className = 'pt';
  const d = document.createElement('i'); d.style.setProperty('--lc', lc); a.appendChild(d); a.appendChild(document.createTextNode(full)); toc.appendChild(a);
  const p = document.createElement('a'); p.href = '#' + sec.id; const i = document.createElement('i'); i.style.setProperty('--lc', lc); p.appendChild(i); p.appendChild(document.createTextNode(short)); pnav.appendChild(p);
  const subs = [];
  targets.push({ node: sec, link: a, pill: p, subs });
  $$('h3[id]', sec).forEach(h3 => {
    const s = document.createElement('a'); s.href = '#' + h3.id; s.className = 'sub'; s.textContent = h3.textContent.trim(); toc.appendChild(s);
    subs.push(s);
    targets.push({ node: h3, link: s, pill: p, subs });
  });
});
$$('#doc h3[id]').forEach(h3 => {
  const m = h3.firstChild && h3.firstChild.nodeType === 3 && h3.firstChild.nodeValue.match(/^(\d+\.\d+)\s+/);
  if (m) { h3.firstChild.nodeValue = h3.firstChild.nodeValue.slice(m[0].length); const s = document.createElement('span'); s.className = 'hn'; s.textContent = m[1]; h3.insertBefore(s, h3.firstChild); }
  const a = document.createElement('a'); a.className = 'ha'; a.href = '#' + h3.id; a.setAttribute('aria-label', '本节链接'); a.textContent = '#'; h3.appendChild(a);
});
const prog = document.createElement('div'); prog.className = 'prog'; prog.innerHTML = '<i></i>'; document.body.appendChild(prog);
const progI = $('i', prog), docEl = $('#doc');
let curT = null, ticking = false;
function spy() {
  ticking = false;
  const r = docEl.getBoundingClientRect();
  progI.style.width = Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))) * 100 + '%';
  let cur = targets[0];
  for (const t of targets) { if (t.node.getBoundingClientRect().top <= 90) cur = t; else break; }
  if (cur === curT) return;
  if (!curT || curT.subs !== cur.subs) {
    if (curT) curT.subs.forEach(s => s.classList.remove('vis'));
    cur.subs.forEach(s => s.classList.add('vis'));
  }
  if (curT) { curT.link.classList.remove('on'); curT.pill.classList.remove('on'); }
  cur.link.classList.add('on'); cur.pill.classList.add('on');
  if (!curT || curT.pill !== cur.pill) { const pl = cur.pill; pnav.scrollLeft = pl.offsetLeft - pnav.clientWidth / 2 + pl.clientWidth / 2; }
  const lt = cur.link.offsetTop, tH = toc.clientHeight;
  if (lt < toc.scrollTop + 40 || lt > toc.scrollTop + tH - 60) toc.scrollTop = lt - tH / 3;
  curT = cur;
}
window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
spy();

/* ---------- 首屏信息条：阅读时长、图数、姊妹篇、深浅色 ---------- */
(function () {
  const host = $('.hero-in h1'); if (!host) return;
  const meta = document.createElement('div'); meta.className = 'meta';
  const chars = (docEl.textContent.match(/[一-鿿]/g) || []).length;
  const words = (docEl.textContent.match(/[A-Za-z]+/g) || []).length;
  const mins = Math.round(chars / 400 + words / 200);
  meta.innerHTML = `<span>约 ${mins} 分钟</span><span>${secs.length} 节</span><span>${$$('#doc .fig').length} 张图</span>` + (PAGE.sister ? `<a class="sis" href="${PAGE.sister[1]}" target="_blank" rel="noopener">姊妹篇：${PAGE.sister[0]} ↗</a>` : '');
  const b = document.createElement('button'); b.className = 'tbtn'; b.type = 'button';
  const root = document.documentElement, modes = ['auto', 'light', 'dark'], names = { auto: '跟随系统', light: '浅色', dark: '深色' };
  let mode = 'auto'; try { mode = localStorage.getItem('rl-theme') || 'auto'; } catch (e) { }
  const apply = () => { if (mode === 'auto') root.removeAttribute('data-theme'); else root.setAttribute('data-theme', mode); b.textContent = '配色：' + names[mode]; };
  b.addEventListener('click', () => { mode = modes[(modes.indexOf(mode) + 1) % 3]; try { localStorage.setItem('rl-theme', mode); } catch (e) { } apply(); });
  apply(); meta.appendChild(b);
  host.parentNode.insertBefore(meta, host);
})();

/* ---------- 通用：复制按钮与移动端表格 ---------- */
$$('.code .cp').forEach(b => b.addEventListener('click', async () => {
  const pre = $('pre', b.parentElement);
  try { await navigator.clipboard.writeText(pre.innerText); b.textContent = '已复制'; }
  catch (e) { const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r); b.textContent = '已选中，按 Ctrl+C'; }
  setTimeout(() => { b.textContent = '复制'; }, 1600);
}));
$$('table.stack').forEach(labelStack);
