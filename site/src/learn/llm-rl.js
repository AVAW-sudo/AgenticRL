/* 第 2 章的三个动手实验：一组 8 条回答的 GRPO advantage、信号随正确率与组大小的变化、两种聚合方式的长度偏置。 */

/* ---------- 2.3 一组 8 条回答 ---------- */
(function () {
  const box = $('#gpCells'); if (!box) return;
  const G = 8, SCALE = 2.5;
  let R = [1, 1, 1, 1, 0, 0, 0, 0], useStd = 1;
  function stats(R) {
    const m = R.reduce((a, b) => a + b, 0) / G;
    const s = Math.sqrt(R.reduce((a, r) => a + (r - m) ** 2, 0) / (G - 1));
    return { m, s };
  }
  const adv = (r, st, std) => std ? (st.s > 0 ? (r - st.m) / (st.s + 1e-6) : 0) : r - st.m;
  function draw() {
    const st = stats(R);
    const A = R.map(r => adv(r, st, useStd));
    box.innerHTML = R.map((r, i) => {
      const a = A[i], w = Math.min(50, Math.abs(a) / SCALE * 50);
      return `<button type="button" class="gc ${r ? 'ok' : 'no'}" data-i="${i}" aria-label="回答 ${i + 1}，${r ? '对' : '错'}，点击切换">` +
        `<span>回答 ${i + 1}</span><span class="rv">${r ? '对 · 1' : '错 · 0'}</span>` +
        `<span class="dv"><i class="${a >= 0 ? 'p' : 'n'}" style="width:${w.toFixed(1)}%"></i></span>` +
        `<span class="av">${Math.abs(a) < 5e-4 ? '0' : sgn(a, 3)}</span></button>`;
    }).join('');
    const k = R.reduce((a, b) => a + b, 0), out = $('#gpOut');
    if (k === 0 || k === G) {
      out.innerHTML = `8 条回答分数都是 ${k ? 1 : 0}：R̄ = ${k ? 1 : 0}，σ = 0。所有 advantage 都是 0，这一组对梯度没有任何贡献，生成这 8 条回答的时间全部白费。（实现里分母是 σ + ε，不会除以零。）`;
      return;
    }
    const ap = adv(1, st, useStd), an = adv(0, st, useStd);
    const bp = adv(1, st, !useStd), bn = adv(0, st, !useStd);
    let s = `R̄ = <b>${num(st.m, 3)}</b>，样本标准差 σ = <b>${num(st.s, 3)}</b>。对的 ${k} 条各得 A = <b class="pos">${sgn(ap, 3)}</b>，错的 ${G - k} 条各得 <b class="neg">${sgn(an, 3)}</b>。`;
    s += useStd ? `只减均值时分别是 ${sgn(bp, 3)} 和 ${sgn(bn, 3)}，除以 σ 把它们放大了 ${num(1 / st.s)} 倍。` : `除以标准差时会变成 ${sgn(bp, 3)} 和 ${sgn(bn, 3)}。`;
    s += ` 8 个 advantage 之和恒为 0：组内比较只决定谁被推高、谁被压低，不会把整组一起推高。`;
    if (k === 1) s += ` 唯一一次成功拿到最大的权重：稀有的正确回答被重点强化。`;
    if (k === G - 1) s += ` 反过来，唯一一次失败被重罚，其余 7 条只被轻轻推高。`;
    out.innerHTML = s;
  }
  box.addEventListener('click', e => { const b = e.target.closest('.gc'); if (!b) return; const i = +b.dataset.i; R[i] = 1 - R[i]; draw(); });
  $$('[data-gp]').forEach(b => b.addEventListener('click', () => { const k = +b.dataset.gp; R = Array.from({ length: G }, (_, i) => i < k ? 1 : 0); draw(); }));
  const gs = $$('[data-gs]');
  gs.forEach(b => b.addEventListener('click', () => { useStd = +b.dataset.gs; pressGroup(gs, b); draw(); }));
  draw();
})();

/* ---------- 2.3 信号随正确率 p 和组大小 G 的变化（按二项分布精确求期望） ---------- */
(function () {
  const svg = $('#gsSvg'); if (!svg) return;
  const C = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; };
  // 返回 [组内有方差的概率, 除以样本标准差时的均方根 advantage, 只减均值时的均方根 advantage]
  function f(p, G) {
    let pv = 0, a0 = 0;
    for (let k = 1; k < G; k++) { const w = C(G, k) * p ** k * (1 - p) ** (G - k), m = k / G; pv += w; a0 += w * Math.sqrt(m * (1 - m)); }
    return [pv, pv * Math.sqrt((G - 1) / G), a0];
  }
  const COL = ['#0a5cff', '#0f8a7d', '#e6261f'];
  const NAME = ['组内有差异的概率', '均方根 |A|：除以标准差', '均方根 |A|：只减均值'];
  function draw() {
    const G = +$('#gsG').value; $('#gsGV').textContent = G;
    clear(svg);
    const X = p => 70 + p * 720, Y = v => 250 - v * 200;
    [0, 0.25, 0.5, 0.75, 1].forEach(v => {
      el('line', { x1: 70, x2: 790, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg);
      tx(svg, 62, Y(v) + 4, v.toFixed(2), { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' });
    });
    [0, 0.25, 0.5, 0.75, 1].forEach(p => tx(svg, X(p), 270, 'p = ' + p, { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
    const N = 200, pts = [[], [], []];
    for (let i = 0; i <= N; i++) { const p = i / N, v = f(p, G); v.forEach((y, j) => pts[j].push([X(p), Y(y)])); }
    pts.forEach((arr, j) => el('path', { d: arr.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(''), fill: 'none', stroke: COL[j], 'stroke-width': 2.4, 'stroke-dasharray': j === 1 ? '7 5' : '' }, svg));
    let lx = 80;
    NAME.forEach((s, j) => {
      el('line', { x1: lx, x2: lx + 22, y1: 18, y2: 18, stroke: COL[j], 'stroke-width': 3, 'stroke-dasharray': j === 1 ? '7 5' : '' }, svg);
      tx(svg, lx + 28, 22, s, { 'font-size': 12.5, fill: 'var(--ink)' });
      lx += 40 + s.length * 12.5;
    });
    const a = f(0.5, G), b = f(0.9, G), c = f(0.95, G);
    $('#gsOut').innerHTML = `G = ${G}：正确率 0.5 的题，${pct(a[0])} 的组有差异；0.9 的题 <b>${pct(b[0])}</b>；0.95 的题 <b>${pct(c[0])}</b>。` +
      `除以标准差时，均方根 |A| 在 p = 0.5、0.95 分别是 ${num(a[1])}、${num(c[1])}，比值 ${num(c[1] / a[1])}，和有差异的概率之比完全相同；只减均值时是 ${num(a[2])}、${num(c[2])}，比值 ${num(c[2] / a[2])}。`;
  }
  $('#gsG').addEventListener('input', draw);
  draw();
})();

/* ---------- 2.4 sample mean 与 token mean 的长度偏置 ---------- */
(function () {
  const bars = $('#lnBars'); if (!bars) return;
  const TC = 200;
  function draw() {
    const T = +$('#lnT').value; $('#lnTV').textContent = T;
    const row = (n, v, max, lab, col) => `<div class="r"><span>${n}</span><span class="tr"><i style="width:${Math.min(100, v / max * 100).toFixed(1)}%;background:${col}"></i></span><span class="v">${lab}</span></div>`;
    bars.innerHTML = `<div class="bh">错误回答里每个 token 被压低的力度（正确回答的 token = 1）</div>` +
      row('sample mean', TC / T, 2, '×' + num(TC / T), '#e6261f') + row('token mean', 1, 2, '×1.00', '#0a5cff') +
      `<div class="bh">错误回答占这一组梯度的比例</div>` +
      row('sample mean', 0.5, 1, '50.0%', '#e6261f') + row('token mean', T / (T + TC), 1, pct(T / (T + TC)), '#0a5cff');
    const out = $('#lnOut');
    if (T === TC) { out.innerHTML = `两条回答一样长，两种聚合方式完全相同。`; return; }
    out.innerHTML = (T > TC
      ? `错误回答写了 ${T} 个 token，是正确回答的 ${num(T / TC, 1)} 倍。sample mean 下它的总惩罚固定为一半，摊到每个 token 只剩 <b>${num(TC / T)}</b>：写得越长，每个 token 挨的罚越轻。token mean 下每个 token 力度相同，写得越长，总惩罚越大（${pct(T / (T + TC))}）。`
      : `错误回答比正确回答短。sample mean 下它的每个 token 反而被压得更重（×${num(TC / T)}）；token mean 下仍然是 ×1。`);
  }
  $('#lnT').addEventListener('input', draw);
  draw();
})();
