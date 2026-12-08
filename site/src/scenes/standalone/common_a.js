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
