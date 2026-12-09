/* 第 10 章的两个动手实验：轨迹级 advantage 冤枉正确的第一步、按观测分组时的混杂。 */

/* ---------- 10.1 广播 ---------- */
(function () {
  const svg = $('#bcSvg'); if (!svg) return;
  const G = 8, NG = 20000, LO = -3, HI = 3, NB = 30;
  function draw() {
    const p1 = +$('#bcP1').value, p2 = +$('#bcP2').value;
    $('#bcP1V').textContent = p1.toFixed(2); $('#bcP2V').textContent = p2.toFixed(2);
    const rng = rngFrom(97), hist = new Array(NB).fill(0);
    let n = 0, neg = 0, zero = 0, sum = 0;
    for (let g = 0; g < NG; g++) {
      const f = [], R = [];
      for (let i = 0; i < G; i++) { const c = rng() < p1; f.push(c); R.push(c && rng() < p2 ? 1 : 0); }
      const m = R.reduce((a, b) => a + b, 0) / G, s = Math.sqrt(R.reduce((a, x) => a + (x - m) ** 2, 0) / (G - 1));
      for (let i = 0; i < G; i++) {
        if (!f[i]) continue;
        const A = s > 0 ? (R[i] - m) / s : 0;
        n++; sum += A; if (A < -1e-9) neg++; if (Math.abs(A) < 1e-9) zero++;
        const b = Math.max(0, Math.min(NB - 1, Math.floor((A - LO) / (HI - LO) * NB))); hist[b]++;
      }
    }
    clear(svg);
    const X = a => 40 + (a - LO) / (HI - LO) * 480, hmax = Math.max(...hist), bw = 480 / NB;
    tx(svg, 40, 18, '轨迹级 GRPO：第一轮做对的样本拿到的 A', { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--ink)' });
    const iz = Math.floor((0 - LO) / (HI - LO) * NB);
    hist.forEach((h, i) => { const a = LO + (i + 0.5) / NB * (HI - LO); const hh = h / hmax * 150; el('rect', { x: 40 + i * bw + 0.8, y: 190 - hh, width: bw - 1.6, height: hh, rx: 1.5, fill: i === iz ? '#9aa1aa' : a < 0 ? '#e6261f' : '#0a5cff', opacity: 0.85 }, svg); });
    el('line', { x1: 40, x2: 520, y1: 190, y2: 190, stroke: 'var(--ink2)' }, svg);
    el('line', { x1: X(0), x2: X(0), y1: 30, y2: 194, stroke: 'var(--ink)', 'stroke-dasharray': '4 4' }, svg);
    [-3, -2, -1, 0, 1, 2, 3].forEach(a => tx(svg, X(a), 208, (a > 0 ? '+' : '') + a, { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
    tx(svg, X(-1.5), 46, '被冤枉：' + pct(neg / n), { 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, fill: '#c4392e' });
    const tc = p2 * (1 - p1);
    tx(svg, 580, 18, '轮级信用 p₂(1 − p₁)', { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--ink)' });
    el('line', { x1: 580, x2: 800, y1: 190, y2: 190, stroke: 'var(--ink2)' }, svg);
    const h = tc / 0.9 * 140;
    el('rect', { x: 650, y: 190 - h, width: 70, height: h, rx: 3, fill: '#0f8a7d' }, svg);
    tx(svg, 685, 184 - h, '+' + tc.toFixed(3), { 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 700, fill: 'var(--ink)' });
    tx(svg, 685, 208, '每条都一样，恒为正', { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' });
    $('#bcOut').innerHTML = `第一轮做对的样本里，<b>${pct(neg / n)}</b> 拿到负的 advantage（1 − p₂ = ${pct(1 - p2)}，差值是全组都失败、A 为零的那 ${pct(zero / n)}）。它们的平均 A 是 ${sgn(sum / n)}，仍为正，所以大量采样后方向是对的，只是噪声很大。轮级信用对每一个正确的第一步都给 +${tc.toFixed(3)}（未标准化）。`;
  }
  ['#bcP1', '#bcP2'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 10.3 按观测分组时的混杂 ---------- */
(function () {
  const bars = $('#anBars'); if (!bars) return;
  const S = { full: { chk: 0.9, dir: 0.8 }, miss: { chk: 0.4, dir: 0.2 } };
  function draw() {
    const qc = +$('#anC').value / 100, qd = +$('#anD').value / 100;
    $('#anCV').textContent = Math.round(qc * 100) + '%'; $('#anDV').textContent = Math.round(qd * 100) + '%';
    const mc = qc * S.full.chk + (1 - qc) * S.miss.chk, md = qd * S.full.dir + (1 - qd) * S.miss.dir;
    const row = (n, v, col) => `<div class="r"><span>${n}</span><span class="tr"><i style="width:${(v * 100).toFixed(1)}%;background:${col}"></i></span><span class="v">${pct(v)}</span></div>`;
    bars.innerHTML = `<div class="bh">按真实状态分组（审计视角）</div>` +
      row('齐全 · 核对', S.full.chk, '#0f8a7d') + row('齐全 · 直接保存', S.full.dir, '#b8bec6') +
      row('缺字段 · 核对', S.miss.chk, '#0f8a7d') + row('缺字段 · 直接保存', S.miss.dir, '#b8bec6') +
      `<div class="bh">按观测分组（模型和 GiGPO 只能看到这个）</div>` +
      row('核对', mc, mc >= md ? '#0f8a7d' : '#e6261f') + row('直接保存', md, md > mc ? '#0f8a7d' : '#b8bec6');
    const flip = md > mc + 1e-9;
    $('#anOut').innerHTML = `按观测混在一起：核对 ${pct(mc)}，直接保存 ${pct(md)}。` +
      (flip ? `<b class="neg">结论反了</b>：步级 advantage 会鼓励直接保存、惩罚核对，而在两种真实状态下都是核对更好。原因不是动作本身，而是直接保存更多地发生在本来就容易的状态里。`
        : Math.abs(qc - qd) < 1e-9 ? `两种动作发生时的状态分布相同，混合比较和按状态比较结论一致：核对更好。` : `结论方向还是对的，但差距被状态分布扭曲了：真实差距在两种状态下分别是 10 和 20 个百分点。`);
  }
  ['#anC', '#anD'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();
