/* 课程章节与场景页共用的小工具。构建时放在每页脚本的最前面，整段包在一个块里，不产生全局变量。 */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); if (attrs) for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const tx = (parent, x, y, s, attrs) => { const t = el('text', Object.assign({ x, y }, attrs || {}), parent); t.textContent = s; return t; };
const sgn = (v, d = 2) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d);
const num = (v, d = 2) => (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
const pct = v => (v * 100).toFixed(1) + '%';
function rngFrom(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0; while (!u) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
function labelStack(table) {
  const heads = $$('thead th', table).map(th => th.textContent.trim());
  $$('tbody tr', table).forEach(tr => $$('td', tr).forEach((td, i) => { if (heads[i]) td.setAttribute('data-l', heads[i]); }));
}
function pressGroup(btns, active) { btns.forEach(b => b.setAttribute('aria-pressed', b === active ? 'true' : 'false')); }
const PAGE_DEFAULT = { stations: null, inter: [], groups: {} };

/* 线路图：11 站，宽屏三行蛇形（4 · 4 · 3），窄屏竖排。stations = [名称, 一句话, 颜色]；href(i) 给出第 i 站的链接。 */
function drawMetro(box, stations, opts) {
  const o = Object.assign({ inter: [], href: i => '#p' + (i + 1), label: '线路图' }, opts || {});
  const n = stations.length;
  const W = box.clientWidth;
  clear(box);
  const svg = el('svg', { role: 'img', 'aria-label': o.label + '，共 ' + n + ' 站' }, box);
  const pts = []; let H;
  if (W >= 760 && n === 11) {
    const rows = [[0, 1, 2, 3], [7, 6, 5, 4], [8, 9, 10]];
    const L = 100, R = W - 100, ys = [44, 174, 304], step = (R - L) / 3;
    rows.forEach((row, ri) => row.forEach((s, j) => { pts[s] = { x: L + step * j, y: ys[ri] }; }));
    pts[4].x = L + step * 3; pts[5].x = L + step * 2; pts[6].x = L + step; pts[7].x = L;
    H = 400;
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const d = a.y === b.y ? `M${a.x} ${a.y}H${b.x}` : `M${a.x} ${a.y}A85 65 0 0 ${i === 3 ? 1 : 0} ${b.x} ${b.y}`;
      el('path', { d, fill: 'none', stroke: stations[i][2], 'stroke-width': 7, 'stroke-linecap': 'round' }, svg);
    }
    pts.forEach(p => { p.tx = p.x; p.ty = p.y + 30; p.anchor = 'middle'; });
  } else {
    const gap = 58, top = 22;
    stations.forEach((s, i) => { pts[i] = { x: 24, y: top + gap * i, tx: 50, ty: top + gap * i + 5, anchor: 'start' }; });
    H = top + gap * (n - 1) + 40;
    for (let i = 0; i < n - 1; i++) el('path', { d: `M24 ${pts[i].y}V${pts[i + 1].y}`, stroke: stations[i][2], 'stroke-width': 7 }, svg);
  }
  box.style.height = H + 'px';
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  stations.forEach((s, i) => {
    const p = pts[i];
    const a = el('a', { href: o.href(i) }, svg);
    if (o.inter.includes(i)) el('circle', { cx: p.x, cy: p.y, r: 14, fill: 'var(--bg)', stroke: 'var(--ink)', 'stroke-width': 4 }, a);
    else el('circle', { cx: p.x, cy: p.y, r: 10, fill: 'var(--bg)', stroke: s[2], 'stroke-width': 5 }, a);
    tx(a, p.tx, p.ty, (i + 1) + '  ' + s[0], { class: 'sn', 'text-anchor': p.anchor, 'font-size': 15, 'font-weight': 700 });
    tx(a, p.tx, p.ty + 19, s[1], { class: 'sq', 'text-anchor': p.anchor, 'font-size': 12.5 });
  });
}
function watchWidth(box, draw) {
  draw();
  if (!('ResizeObserver' in window)) return;
  let lastW = box.clientWidth;
  const ro = new ResizeObserver(() => { const w = box.clientWidth; if (Math.abs(w - lastW) > 2) { lastW = w; draw(); } });
  ro.observe(box);
}
