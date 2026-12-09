/* 第 6 章的五个动手实验：SFT 与 RL 的增益（MiMo Table 6）、拒绝采样与封顶、loss token 配比（MiMo Table 4）、冷启动与组内信号、长度偏置。 */
const fmt = v => Math.round(v).toLocaleString('en-US');
function hBars(box, rows) {
  box.innerHTML = rows.map(([lab, v, max, color, txt]) =>
    `<div class="r"><span>${lab}</span><span class="tr"><i style="width:${Math.max(0.5, Math.min(100, v / max * 100)).toFixed(1)}%;background:${color}"></i></span><span class="v">${txt}</span></div>`).join('');
}

/* ---------- 6.1 MiMo-V2.6 Table 6：底座 / 蒸馏 SFT / RL ---------- */
const T6 = [
  ['SWE-bench Verified', 60.0, 61.1, 66.2], ['SWE-bench Pro', 32.0, 44.6, 47.6], ['MiMo Code Bench mini', 19.5, 51.6, 59.9],
  ['MiMo Cyber Bench mini', 5.7, 31.3, 47.0], ['AutomationBench', 5.0, 30.3, 33.1], ['Terminal Bench 2.1', 27.0, 37.1, 52.8],
  ['Toolathlon-Verified', 25.9, 35.2, 38.0], ['OfficeQA Pro', 9.0, 19.5, 24.8], ['JobBench', 2.6, 18.3, 25.2],
  ['MiMo General Bench mini', 28.5, 62.2, 70.6], ['MiMo Visual Coding mini', 61.7, 64.0, 72.4]
];
function gainStats() {
  const sft = T6.map(r => r[2] - r[1]), rl = T6.map(r => r[3] - r[2]);
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  return { sft: mean(sft), rl: mean(rl), rlWins: T6.filter(r => r[3] - r[2] > r[2] - r[1]).map(r => r[0]) };
}
(function () {
  const box = $('#gnBars'); if (!box) return;
  const btns = $$('[data-gs]');
  function draw(mode) {
    const rows = T6.slice().sort((a, b) => mode === 'sft' ? (b[2] - b[1]) - (a[2] - a[1]) : mode === 'rl' ? (b[3] - b[2]) - (a[3] - a[2]) : b[1] - a[1]);
    box.innerHTML = rows.map(([n, b, s, r]) =>
      `<div class="r"><span>${n}</span><span class="tr" style="display:flex"><i style="width:${b}%;background:var(--line-strong);border-radius:4px 0 0 4px"></i><i style="width:${(s - b).toFixed(1)}%;background:#0a5cff;border-radius:0"></i><i style="width:${(r - s).toFixed(1)}%;background:#00a05a;border-radius:0 4px 4px 0"></i></span><span class="v">${b.toFixed(1)} → ${r.toFixed(1)}</span></div>`).join('');
    const S = gainStats();
    $('#gnOut').innerHTML = `SFT 增益平均 <b>${S.sft.toFixed(1)}</b> 分，RL 增益平均 <b>${S.rl.toFixed(1)}</b> 分。RL 增益超过 SFT 增益的 ${S.rlWins.length} 项：${S.rlWins.join('、')}。` +
      (mode === 'base' ? '<br>按底座排序时能看到：底座越高，SFT 能加的越少。' : '');
  }
  btns.forEach(b => b.addEventListener('click', () => { pressGroup(btns, b); draw(b.dataset.gs); }));
  draw('sft');
})();

/* ---------- 6.2 拒绝采样与封顶 ---------- */
const RS = [['简单', 0.586, '#00a05a'], ['中等', 0.410, '#ffb400'], ['困难', 0.170, '#e6261f']];
function binom(n, k) { let r = 1; for (let i = 1; i <= k; i++) r = r * (n - k + i) / i; return r; }
function expMin(k, p, c) { let e = 0; for (let x = 0; x <= k; x++) e += Math.min(x, c) * binom(k, x) * p ** x * (1 - p) ** (k - x); return e; }
function rsCalc(k, c) {
  const per = RS.map(([n, p]) => ({ n, kept: 1000 * expMin(k, p, c), any: 1 - (1 - p) ** k }));
  const tot = per.reduce((a, r) => a + r.kept, 0);
  return { per, tot };
}
(function () {
  const box = $('#rsBars'); if (!box) return;
  function draw() {
    const k = +$('#rsK').value, cr = +$('#rsC').value, c = cr >= 16 ? Infinity : cr;
    $('#rsKV').textContent = k; $('#rsCV').textContent = c === Infinity ? '不封顶' : c;
    const R = rsCalc(k, c);
    hBars(box, R.per.map((r, i) => [`${r.n}题 · 留下 ${fmt(r.kept)} 条`, r.kept, Math.max(...R.per.map(x => x.kept)), RS[i][2], pct(r.kept / R.tot)]));
    $('#rsOut').innerHTML = `共留下 <b>${fmt(R.tot)}</b> 条轨迹（每档题量各占三分之一）。困难题占 <b>${pct(R.per[2].kept / R.tot)}</b>。` +
      `<br>至少有一条成功轨迹的题：简单 ${pct(R.per[0].any)}，中等 ${pct(R.per[1].any)}，困难 <b>${pct(R.per[2].any)}</b>；其余的题不会出现在 SFT 数据里。`;
  }
  ['#rsK', '#rsC'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 6.3 MiMo-V2.6 Table 4：总 token 与 loss token ---------- */
/* 第 5 列是 Table 4 里印出的总 token 占比（论文按未取整的数算，和 23.2 / 77.4 之类的商在末位上可能差 0.1）。 */
const T4 = [['Code', 23.2, 7.3, '#0a5cff', 0.299], ['Cyber', 11.0, 4.8, '#e6261f', 0.142], ['General', 22.0, 5.7, '#ffb400', 0.285], ['Visual', 21.2, 9.4, '#00a05a', 0.274]];
const T4TOT = [77.4, 27.2];
(function () {
  const box = $('#lmBars'); if (!box) return;
  const btns = $$('[data-lm]');
  function draw(mode) {
    hBars(box, T4.map(([n, t, l, c, share]) => {
      const v = mode === 'tot' ? share : mode === 'loss' ? l / T4TOT[1] : l / t;
      return [n + (mode === 'ratio' ? ` · ${l} / ${t}B` : mode === 'tot' ? ` · ${t}B` : ` · ${l}B`), v, mode === 'ratio' ? 0.5 : 0.4, c, pct(v)];
    }));
    $('#lmOut').innerHTML = mode === 'ratio'
      ? `全部 ${T4TOT[0]}B token 里算 loss 的是 ${T4TOT[1]}B，即 <b>${pct(T4TOT[1] / T4TOT[0])}</b>。各领域从 General 的 ${pct(5.7 / 22.0)} 到 Visual 的 ${pct(9.4 / 21.2)}。`
      : mode === 'tot' ? '按送进模型的全部 token 数算的配比，取 Table 4 印出的百分比。'
        : '按算 loss 的 token 数算的配比，这才是梯度看到的配比。和“占总 token”对比：Visual 从 27.4% 升到 34.6%，Code 从 29.9% 降到 26.8%。';
  }
  btns.forEach(b => b.addEventListener('click', () => { pressGroup(btns, b); draw(b.dataset.lm); }));
  draw('tot');
})();

/* ---------- 6.5 冷启动：正确率分布与组内信号 ---------- */
const COLD_D = Array.from({ length: 400 }, (_, i) => -4 + 8 * (i + 0.5) / 400);
function coldCalc(th, G) {
  const P = COLD_D.map(d => 1 / (1 + Math.exp(-(th - d))));
  const sig = P.map(p => 1 - p ** G - (1 - p) ** G);
  const mean = a => a.reduce((x, y) => x + y, 0) / a.length;
  return { P, mean: mean(P), sig: mean(sig), allOk: mean(P.map(p => p ** G)), allBad: mean(P.map(p => (1 - p) ** G)) };
}
(function () {
  const svg = $('#clSvg'); if (!svg) return;
  function draw() {
    const th = +$('#clT').value, G = +$('#clG').value;
    $('#clTV').textContent = th.toFixed(1); $('#clGV').textContent = G;
    const R = coldCalc(th, G);
    clear(svg);
    const B = 20, cnt = Array(B).fill(0);
    R.P.forEach(p => cnt[Math.min(B - 1, Math.floor(p * B))]++);
    const X = p => 80 + p * 700, Y0 = 250, H = 200, mx = Math.max(...cnt, 1);
    [0, 0.25, 0.5, 0.75, 1].forEach(p => tx(svg, X(p), 272, Math.round(p * 100) + '%', { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
    tx(svg, 80, 286, '题目正确率 p', { 'font-size': 11.5, fill: 'var(--mute)' });
    cnt.forEach((c, i) => el('rect', { x: X(i / B) + 2, y: Y0 - c / mx * H, width: 700 / B - 4, height: c / mx * H, fill: 'var(--blue-s)', stroke: '#0a5cff', 'stroke-width': 1 }, svg));
    const pts = []; for (let i = 0; i <= 100; i++) { const p = i / 100; pts.push([X(p), Y0 - (1 - p ** G - (1 - p) ** G) * H]); }
    el('path', { d: pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(''), fill: 'none', stroke: '#00a05a', 'stroke-width': 2.6 }, svg);
    el('line', { x1: 80, x2: 780, y1: Y0, y2: Y0, stroke: 'var(--line-strong)' }, svg);
    tx(svg, 84, 34, '绿线：一组有对有错的概率（右端 100%）', { 'font-size': 12.5, fill: 'var(--green)', 'font-weight': 700 });
    tx(svg, 84, 52, '蓝柱：落在这个正确率区间的题目数', { 'font-size': 12.5, fill: 'var(--blue)', 'font-weight': 700 });
    $('#clOut').innerHTML = `平均正确率 <b>${pct(R.mean)}</b>。一组 ${G} 条里有对有错的题占 <b>${pct(R.sig)}</b>；组组全错 ${pct(R.allBad)}，组组全对 ${pct(R.allOk)}。` +
      (R.allBad > 0.5 ? '<br>大部分题全错：SFT 不够，RL 没有起点。' : R.allOk > 0.4 ? '<br>大量的题全对：SFT 走得太远，或者和 RL 用了同一批题。' : '');
  }
  ['#clT', '#clG'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 6.6 长度偏置 ---------- */
(function () {
  const box = $('#lnBars'); if (!box) return;
  function draw() {
    const L = +$('#lnL').value, lens = [2, 5, 10, L], tot = lens.reduce((a, b) => a + b, 0);
    $('#lnLV').textContent = L;
    const rows = [];
    lens.forEach((l, i) => {
      rows.push([`轨迹 ${i + 1}（${l}K）· 按 token`, l / tot, 1, '#0a5cff', pct(l / tot)]);
      rows.push([`轨迹 ${i + 1}（${l}K）· 按样本`, 0.25, 1, 'var(--line-strong)', '25.0%']);
    });
    hBars(box, rows);
    $('#lnOut').innerHTML = `按 token 平均：最长那条（${L}K）占 <b>${pct(L / tot)}</b> 的梯度权重，最短那条（2K）占 <b>${pct(2 / tot)}</b>，相差 ${(L / 2).toFixed(0)} 倍。按样本平均：每条 25%。`;
  }
  $('#lnL').addEventListener('input', draw);
  draw();
})();
