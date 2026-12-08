/* 第 6 章的两个动手实验：Amdahl 与在途轨迹数、TIS 与 ICE-POP 的权重。 */

/* ---------- 6.1 Amdahl ---------- */
(function () {
  const svg = $('#amSvg'); if (!svg) return;
  function draw() {
    const f = +$('#amF').value / 100, k = +$('#amK').value, C = +$('#amC').value;
    $('#amFV').textContent = Math.round(f * 100) + '%'; $('#amKV').textContent = k; $('#amCV').textContent = C;
    const after = (1 - f) + f / k, sp = 1 / after;
    clear(svg);
    const X = v => 110 + v * 680;
    const row = (y, g, e, label) => {
      tx(svg, 10, y + 20, label, { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--ink)' });
      el('rect', { x: X(0), y, width: Math.max(0.5, X(g) - X(0)), height: 30, fill: '#0a5cff', rx: 3 }, svg);
      el('rect', { x: X(g), y, width: Math.max(0.5, X(g + e) - X(g)), height: 30, fill: '#ffb400', rx: 3 }, svg);
      if (X(g) - X(0) > 60) tx(svg, (X(0) + X(g)) / 2, y + 20, 'GPU ' + Math.round(g * 100), { 'text-anchor': 'middle', 'font-size': 12, fill: '#fff', 'font-weight': 700 });
      if (X(g + e) - X(g) > 80) tx(svg, (X(g) + X(g + e)) / 2, y + 20, '等环境 ' + Math.round(e * 100), { 'text-anchor': 'middle', 'font-size': 12, fill: '#111', 'font-weight': 700 });
      tx(svg, X(g + e) + 8, y + 20, Math.round((g + e) * 100) + ' 秒', { 'font-size': 12.5, fill: 'var(--ink2)' });
    };
    row(18, f, 1 - f, '加速前');
    row(70, f / k, 1 - f, '加速后');
    tx(svg, 110, 122, '以加速前 100 秒为基准', { 'font-size': 11.5, fill: 'var(--mute)' });
    $('#amOut').innerHTML = `生成快了 ${k} 倍，整条样本只快了 <b>${sp.toFixed(2)}</b> 倍（100 秒 → ${(after * 100).toFixed(0)} 秒）。` +
      `要让一个并发 ${C} 的引擎一直有活干，需要约 <b>${Math.round(C / f).toLocaleString()}</b> 条在途轨迹（${C} ÷ ${f.toFixed(2)}），也就是这么多个同时活着的沙箱。` +
      (f <= 0.3 ? ' 这时优化环境（更快的沙箱启动、更快的工具）比优化推理更值。' : f >= 0.8 ? ' GPU 是主要瓶颈，这时推理加速才真正有效，接近单轮 RLVR 的情形。' : '');
  }
  ['#amF', '#amK', '#amC'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 6.5 TIS 与 ICE-POP ---------- */
(function () {
  const svg = $('#tiSvg'); if (!svg) return;
  const L = 0.5, SO = 1.2;  // ICE-POP 下界；离群 token 的 log ρ 标准差
  let out = 0.01;
  const npdf = (x, m, s) => Math.exp(-((x - m) ** 2) / (2 * s * s)) / (s * Math.sqrt(2 * Math.PI));
  function draw() {
    const s = +$('#tiS').value, U = +$('#tiU').value;
    $('#tiSV').textContent = s.toFixed(2); $('#tiUV').textContent = U.toFixed(1);
    // 在 log ρ 上积分：主体 N(−s²/2, s²)，离群 N(−SO²/2, SO²)
    const comps = [[1 - out, -s * s / 2, s], [out, -SO * SO / 2, SO]].filter(c => c[0] > 0);
    let eT = 0, eI = 0, clipT = 0, dropI = 0, oT = 0, oI = 0, oW = 0;
    comps.forEach(([w, m, sd], ci) => {
      const n = 4000, lo = m - 7 * sd, hi = m + 7 * sd, dz = (hi - lo) / n;
      for (let i = 0; i < n; i++) {
        const z = lo + (i + 0.5) * dz, p = w * npdf(z, m, sd) * dz, r = Math.exp(z);
        const wt = Math.min(r, U), wi = (r >= L && r <= U) ? r : 0;
        eT += p * wt; eI += p * wi; if (r > U) clipT += p; if (r < L || r > U) dropI += p;
        if (ci === 1) { oT += p * wt; oI += p * wi; oW += p * r; }
      }
    });
    clear(svg);
    const RM = 4, X = r => 60 + r / RM * 740, Y = v => 220 - v * 180;
    // ρ 的密度（对 ρ 的密度 = 对 log ρ 的密度 / ρ），归一化到最大值
    const N = 300, dens = [];
    for (let i = 1; i <= N; i++) { const r = i / N * RM; let d = 0; comps.forEach(([w, m, sd]) => { d += w * npdf(Math.log(r), m, sd) / r; }); dens.push([r, d]); }
    const dmax = Math.max(...dens.map(d => d[1]));
    const dh = d => Math.pow(d / dmax, 0.5);   // 开方压缩，让离群的长尾看得见
    el('path', { d: 'M' + X(0) + ' 220 ' + dens.map(([r, d]) => 'L' + X(r).toFixed(1) + ' ' + (220 - dh(d) * 170).toFixed(1)).join(' ') + ' L' + X(RM) + ' 220 Z', fill: 'var(--grey-s)', stroke: 'var(--line-strong)' }, svg);
    // 坐标
    el('line', { x1: 60, x2: 800, y1: 220, y2: 220, stroke: 'var(--ink2)' }, svg);
    [0, 0.5, 1, 2, 3, 4].forEach(r => tx(svg, X(r), 238, 'ρ = ' + r, { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
    [0, 1, 2, 3, 4].forEach(v => tx(svg, 52, Y(v / RM * 1) + 4, String(v), { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--mute)' }));
    const W = v => 220 - v / RM * 180;
    el('line', { x1: X(0), y1: W(0), x2: X(RM), y2: W(RM), stroke: '#8a9099', 'stroke-width': 1.8, 'stroke-dasharray': '5 4' }, svg);
    el('path', { d: `M${X(0)} ${W(0)} L${X(U)} ${W(U)} L${X(RM)} ${W(U)}`, fill: 'none', stroke: '#0a5cff', 'stroke-width': 2.6 }, svg);
    el('path', { d: `M${X(0)} ${W(0) - 1} L${X(L)} ${W(0) - 1} M${X(L)} ${W(L)} L${X(U)} ${W(U)} M${X(U)} ${W(0) - 1} L${X(RM)} ${W(0) - 1}`, fill: 'none', stroke: '#e6261f', 'stroke-width': 2.6, 'stroke-dasharray': '7 4' }, svg);
    let lx = 70;
    [['#8a9099', '不修正 w = ρ', '5 4'], ['#0a5cff', 'TIS：min(ρ, U)', ''], ['#e6261f', 'ICE-POP：区间外为 0', '7 4']].forEach(k => {
      el('line', { x1: lx, x2: lx + 22, y1: 16, y2: 16, stroke: k[0], 'stroke-width': 3, 'stroke-dasharray': k[2] }, svg);
      tx(svg, lx + 28, 20, k[1], { 'font-size': 12.5, fill: 'var(--ink)' }); lx += 60 + k[1].length * 9.5;
    });
    tx(svg, 800, 20, '灰色：ρ 的分布（纵向开方压缩）', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' });
    let txt = `保留的学习信号 E[w]（不修正时为 1）：TIS <b>${num(eT, 3)}</b>，ICE-POP <b>${num(eI, 3)}</b>。TIS 截断了 ${pct(clipT)} 的 token，ICE-POP 丢掉了 ${pct(dropI)}。`;
    if (out > 0) txt += ` 只看离群 token：它们原本该贡献 ${num(oW, 4)}，TIS 保留 ${num(oT, 4)}，ICE-POP 保留 ${num(oI, 4)}。`;
    $('#tiOut').innerHTML = txt;
  }
  ['#tiS', '#tiU'].forEach(sel => $(sel).addEventListener('input', draw));
  const ob = $$('[data-to]');
  ob.forEach(b => b.addEventListener('click', () => { out = +b.dataset.to; pressGroup(ob, b); draw(); }));
  draw();
})();
