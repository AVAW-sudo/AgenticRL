/* 第 1 章的四个动手实验：老虎机上的 REINFORCE、baseline 对照、GAE、重要性权重的方差、PPO-clip 曲线。 */

/* ---------- 1.3 三选一老虎机 ---------- */
(function () {
  const bars = $('#bdBars'); if (!bars) return;
  const WIN = [0.2, 0.5, 0.8], NAME = ['A', 'B', 'C'], COL = ['#9aa0a6', '#ffb400', '#0f8a7d'];
  let z, n, hist, sum, cnt, last, mode = 0, rng;
  const lr = () => +$('#bdLr').value;
  const soft = v => { const m = Math.max(...v); const e = v.map(x => Math.exp(x - m)); const s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); };
  function reset() { z = [0, 0, 0]; n = 0; hist = []; sum = 0; cnt = [0, 0, 0]; last = null; rng = rngFrom(7); draw(); }
  function pull() {
    const p = soft(z);
    const u = rng(); const a = u < p[0] ? 0 : u < p[0] + p[1] ? 1 : 2;
    const R = rng() < WIN[a] ? 1 : 0;
    const b = mode ? (n ? sum / n : R) : 0;
    const A = R - b, al = lr();
    const dz = p.map((pj, j) => al * A * ((j === a ? 1 : 0) - pj));
    z = z.map((v, j) => v + dz[j]);
    n++; sum += R; cnt[a]++; hist.push(soft(z)[2]);
    last = { a, R, b, A, dz, p };
  }
  function draw() {
    const p = soft(z);
    bars.innerHTML = p.map((v, i) => `<div class="r"><span>${NAME[i]}（中奖 ${WIN[i]}）· 拉过 ${cnt[i]} 次</span><span class="tr"><i style="width:${(v * 100).toFixed(1)}%;background:${COL[i]}"></i></span><span class="v">${(v * 100).toFixed(1)}%</span></div>`).join('');
    const out = $('#bdOut');
    if (!last) { out.innerHTML = `还没拉过。三个拉杆的初始概率相同（logit 都是 0）。按“拉一次”，看一次采样和一次更新各做了什么。`; return; }
    const L = last, nm = NAME[L.a];
    const others = [0, 1, 2].filter(j => j !== L.a).map(j => `${NAME[j]} ${sgn(L.dz[j], 3)}`).join('，');
    const bTxt = mode ? `baseline b = ${num(L.b)}（此前 ${n - 1} 次的平均奖励），advantage = R − b = ${sgn(L.A)}` : `不减 baseline，advantage 就是 R = ${L.R}`;
    let why;
    if (L.A > 0) why = `advantage 为正，${nm} 的概率被推高，其他两个按各自概率分摊下降。`;
    else if (L.A < 0) why = `advantage 为负：这次结果比平均差，${nm} 的概率被压低。`;
    else why = mode ? `advantage 为 0，这一次不改变任何概率。` : `奖励是 0，REINFORCE 不更新：不中奖时它什么也学不到，只能等下一次中奖。`;
    out.innerHTML = `第 ${n} 次：采到 <b>${nm}</b>（采样前概率 ${pct(L.p[L.a])}），奖励 R = <b>${L.R}</b>。${bTxt}。logit 更新 = α · advantage · (e<sub>a</sub> − p)：${nm} ${sgn(L.dz[L.a], 3)}，${others}。${why}` +
      (mode === 0 && n >= 10 && cnt[0] > 0 ? ` <br>留意：A 中奖时它的概率也被推高了，因为不减 baseline 时任何中奖都算“好”。` : '');
  }
  $('#bdOne').addEventListener('click', () => { pull(); draw(); });
  $('#bdTen').addEventListener('click', () => { for (let i = 0; i < 20; i++) pull(); draw(); });
  $('#bdReset').addEventListener('click', reset);
  const bb = $$('[data-bb]');
  bb.forEach(b => b.addEventListener('click', () => { mode = +b.dataset.bb; pressGroup(bb, b); reset(); }));
  $('#bdLr').addEventListener('input', () => { $('#bdLrV').textContent = lr().toFixed(2); });
  reset();
})();

/* ---------- 1.4 加常数：有无 baseline 的对照 ---------- */
(function () {
  const svg = $('#bvSvg'); if (!svg) return;
  const WIN = [0.2, 0.5, 0.8], STEPS = 300, LR = 0.1;
  const soft = v => { const m = Math.max(...v); const e = v.map(x => Math.exp(x - m)); const s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); };
  function run(c, seed) {
    const rng = rngFrom(seed * 9973);
    const st = [{ z: [0, 0, 0], sum: 0, n: 0, base: false, pc: [], arms: [0, 0, 0] }, { z: [0, 0, 0], sum: 0, n: 0, base: true, pc: [], arms: [0, 0, 0] }];
    for (let t = 0; t < STEPS; t++) {
      const u = rng(), w = rng();
      st.forEach(s => {
        const p = soft(s.z);
        const a = u < p[0] ? 0 : u < p[0] + p[1] ? 1 : 2;
        const R = (w < WIN[a] ? 1 : 0) + c;
        const b = s.base ? (s.n ? s.sum / s.n : R) : 0;
        s.z = s.z.map((v, j) => v + LR * (R - b) * ((j === a ? 1 : 0) - p[j]));
        s.sum += R; s.n++; s.arms[a]++;
        s.pc.push(soft(s.z)[2]);
      });
    }
    return st;
  }
  function draw() {
    const c = +$('#bvC').value, seed = +$('#bvS').value;
    $('#bvCV').textContent = c; $('#bvSV').textContent = seed;
    const st = run(c, seed);
    clear(svg);
    const X = t => 60 + t * (740 / (STEPS - 1)), Y = v => 220 - v * 190;
    [0, 0.5, 1].forEach(v => { el('line', { x1: 60, x2: 800, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 52, Y(v) + 4, (v * 100) + '%', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
    [0, 100, 200, 299].forEach(t => tx(svg, X(t), 240, '第 ' + (t + 1) + ' 步', { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
    const line = (arr, col, dash) => el('path', { d: arr.map((v, t) => (t ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''), fill: 'none', stroke: col, 'stroke-width': 2.4, 'stroke-dasharray': dash || '' }, svg);
    line(st[0].pc, '#e6261f'); line(st[1].pc, '#0f8a7d');
    el('rect', { x: 70, y: 14, width: 18, height: 4, fill: '#e6261f' }, svg); tx(svg, 94, 20, '不减 baseline', { 'font-size': 12.5, fill: 'var(--ink)' });
    el('rect', { x: 200, y: 14, width: 18, height: 4, fill: '#0f8a7d' }, svg); tx(svg, 224, 20, '减去平均奖励', { 'font-size': 12.5, fill: 'var(--ink)' });
    const f0 = st[0].pc[STEPS - 1], f1 = st[1].pc[STEPS - 1];
    const wrong = st[0].arms.indexOf(Math.max(...st[0].arms));
    $('#bvOut').innerHTML = `300 步后选中 C 的概率：不减 baseline <b>${pct(f0)}</b>，减去平均奖励 <b>${pct(f1)}</b>。` +
      (c === 0 ? '奖励只有 0 和 1，两条都在学，差别主要来自随机性。把 c 拉大看看。' :
        `每次奖励至少是 ${c}，不减 baseline 时无论拉到哪个都会被大幅推高；这次它拉得最多的是 ${'ABC'[wrong]}（${st[0].arms[wrong]} 次）。` +
        (f0 < 0.5 ? '它被早期的偶然采样带偏，长时间锁在错误的拉杆上。' : '这次碰巧锁在了 C 上，换几个随机种子会看到它经常锁错。') +
        `减 baseline 的那条和 c = 0 时一模一样：常数 ${c} 在 R − b 里被精确抵消，它学到的只是“比平均好多少”。`);
  }
  ['#bvC', '#bvS'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 1.5 GAE ---------- */
(function () {
  const svg = $('#gaSvg'); if (!svg) return;
  const V0 = [0.40, 0.48, 0.55, 0.62, 0.74, 0.85];
  const RW = { sparse: [0, 0, 0, 0, 0, 1], dense: [0.1, 0, 0.2, 0, 0.1, 0.6] };
  let rw = 'sparse', bad = 0;
  function draw() {
    const g = +$('#gaG').value, l = +$('#gaL').value;
    $('#gaGV').textContent = g.toFixed(2); $('#gaLV').textContent = l.toFixed(2);
    const r = RW[rw], V = V0.map((v, i) => v + (bad && (i === 2 || i === 3) ? 0.3 : 0));
    const T = 6, d = [], A = new Array(T).fill(0);
    for (let t = 0; t < T; t++) d[t] = r[t] + g * (t + 1 < T ? V[t + 1] : 0) - V[t];
    for (let t = T - 1; t >= 0; t--) A[t] = d[t] + (t + 1 < T ? g * l * A[t + 1] : 0);
    const G = []; for (let t = T - 1; t >= 0; t--) G[t] = r[t] + (t + 1 < T ? g * G[t + 1] : 0);
    clear(svg);
    const cx = t => 120 + t * 120, Y0 = 150, S = 110;
    tx(svg, 10, 26, '奖励 r', { 'font-size': 12, fill: 'var(--mute)' });
    tx(svg, 10, 48, '估计 V(s)', { 'font-size': 12, fill: 'var(--mute)' });
    el('line', { x1: 60, x2: 800, y1: Y0, y2: Y0, stroke: 'var(--ink2)', 'stroke-width': 1.2 }, svg);
    tx(svg, 10, Y0 + 4, '0', { 'font-size': 12, fill: 'var(--mute)' });
    for (let t = 0; t < T; t++) {
      const x = cx(t);
      tx(svg, x, 26, r[t].toFixed(1), { 'text-anchor': 'middle', 'font-size': 13, fill: 'var(--ink)', 'font-weight': r[t] ? 700 : 400 });
      tx(svg, x, 48, V[t].toFixed(2), { 'text-anchor': 'middle', 'font-size': 13, fill: bad && (t === 2 || t === 3) ? 'var(--red)' : 'var(--ink2)', 'font-weight': bad && (t === 2 || t === 3) ? 700 : 400 });
      const bar = (v, dx, col) => { const h = Math.max(-1, Math.min(1, v)) * S / 1.0 * 0.85; el('rect', { x: x + dx, y: h >= 0 ? Y0 - h : Y0, width: 26, height: Math.max(1, Math.abs(h)), rx: 3, fill: col }, svg); };
      bar(d[t], -30, '#b8bec6'); bar(A[t], 4, '#0f8a7d');
      tx(svg, x - 17, d[t] >= 0 ? Y0 - Math.min(1, d[t]) * S * 0.85 - 6 : Y0 + Math.min(1, -d[t]) * S * 0.85 + 15, sgn(d[t]), { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--mute)' });
      tx(svg, x + 17, A[t] >= 0 ? Y0 - Math.min(1, A[t]) * S * 0.85 - 6 : Y0 + Math.min(1, -A[t]) * S * 0.85 + 15, sgn(A[t]), { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--ink)', 'font-weight': 700 });
      tx(svg, x, 244, '第 ' + (t + 1) + ' 步', { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' });
    }
    el('rect', { x: 560, y: 64, width: 12, height: 12, rx: 2, fill: '#b8bec6' }, svg); tx(svg, 578, 74, 'TD 误差 δₜ', { 'font-size': 12, fill: 'var(--ink2)' });
    el('rect', { x: 670, y: 64, width: 12, height: 12, rx: 2, fill: '#0f8a7d' }, svg); tx(svg, 688, 74, 'GAE advantage', { 'font-size': 12, fill: 'var(--ink2)' });
    let msg;
    if (l > 0.99 && g > 0.99) msg = `λ = 1、γ = 1：每一步的 advantage 都等于最终回报减当前估计价值，A<sub>t</sub> = G<sub>t</sub> − V(s<sub>t</sub>)。例如第 1 步 = ${num(G[0])} − ${num(V[0])} = ${sgn(A[0])}。中间的 V 全部相消。`;
    else if (l < 0.01) msg = `λ = 0：每一步只剩自己的 TD 误差，A<sub>t</sub> = δ<sub>t</sub> = r<sub>t</sub> + γV(s<sub>t+1</sub>) − V(s<sub>t</sub>)。方差最小，但每一步的值完全由 critic 相邻两步的估计决定。`;
    else msg = `λ = ${l.toFixed(2)}：advantage 是后续 TD 误差按 (γλ)<sup>k</sup> = ${(g * l).toFixed(2)}<sup>k</sup> 衰减的加权和，介于一步 TD 和蒙特卡洛之间。`;
    if (bad) msg += l > 0.99 ? ` critic 在第 3、4 步高估了 0.3，但 λ = 1 时它只出现在被减掉的 V(s<sub>t</sub>) 里：第 3、4 步的 advantage 各少 0.3，其余各步不受影响。这相当于一个不准的 baseline，不改变梯度的期望。` : ` critic 在第 3、4 步高估了 0.3：第 2 步的 δ 因为看到“下一步价值更高”凭空多了约 0.3，第 4 步少了约 0.3。λ 越小，这种误差越多地留在 advantage 里，成为偏差。`;
    $('#gaOut').innerHTML = msg;
  }
  const gr = $$('[data-gr]'), gc = $$('[data-gc]');
  gr.forEach(b => b.addEventListener('click', () => { rw = b.dataset.gr; pressGroup(gr, b); draw(); }));
  gc.forEach(b => b.addEventListener('click', () => { bad = +b.dataset.gc; pressGroup(gc, b); draw(); }));
  ['#gaG', '#gaL'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 1.6 序列级重要性权重的方差 ---------- */
(function () {
  const out = $('#isOut'); if (!out) return;
  const sci = x => { if (!isFinite(x)) return '∞'; if (x < 1e4) return x.toFixed(x < 10 ? 2 : 0); const e = Math.floor(Math.log10(x)); return (x / 10 ** e).toFixed(1) + ' × 10<sup>' + e + '</sup>'; };
  function draw() {
    const s = +$('#isS').value, T = +$('#isT').value;
    $('#isSV').textContent = s.toFixed(3); $('#isTV').textContent = T;
    const k = T * s * s, m2 = Math.exp(k), safe = Math.LN2 / (s * s);
    out.innerHTML = `二阶矩 E[(Πρ<sub>t</sub>)²] = e<sup>Tσ²</sup> = e<sup>${k.toFixed(1)}</sup> ≈ <b>${k > 700 ? '超出浮点范围' : sci(m2)}</b>。` +
      (k < 0.7 ? '还在可用范围：权重的标准差小于 1。' : k < 5 ? '已经很不稳定：少数样本的权重会是平均值的好几倍。' : '基本不可用：一个 batch 的估计几乎由一两条样本决定。') +
      ` 要让二阶矩不超过 2（权重标准差约 1），在 σ = ${s.toFixed(3)} 时回答不能长于 ln2 / σ² ≈ <b>${Math.round(safe)}</b> 个 token。`;
  }
  ['#isS', '#isT'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 1.7 PPO-clip ---------- */
(function () {
  const svg = $('#cpSvg'); if (!svg) return;
  let A = 1;
  function draw() {
    const el_ = +$('#cpL').value, eh = +$('#cpH').value, r0 = +$('#cpR').value;
    $('#cpLV').textContent = el_.toFixed(2); $('#cpHV').textContent = eh.toFixed(2); $('#cpRV').textContent = r0.toFixed(2);
    const lo = 1 - el_, hi = 1 + eh;
    const f = r => Math.min(r * A, Math.max(lo, Math.min(hi, r)) * A);
    clear(svg);
    const R0 = 0.4, R1 = 1.8, X = r => 70 + (r - R0) / (R1 - R0) * 720, Y = v => 140 - v * 70;
    const z0 = A > 0 ? hi : R0, z1 = A > 0 ? R1 : lo;
    el('rect', { x: X(z0), y: 20, width: X(z1) - X(z0), height: 230, fill: 'var(--grey-s)' }, svg);
    tx(svg, (X(z0) + X(z1)) / 2, A > 0 ? 200 : 96, '梯度为 0', { 'text-anchor': 'middle', 'font-size': 12.5, fill: 'var(--mute)', 'font-weight': 700 });
    el('line', { x1: 70, x2: 790, y1: Y(0), y2: Y(0), stroke: 'var(--line)' }, svg);
    [0.5, 1, 1.5].forEach(r => { el('line', { x1: X(r), x2: X(r), y1: 248, y2: 254, stroke: 'var(--mute)' }, svg); tx(svg, X(r), 268, 'r = ' + r, { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }); });
    [lo, hi].forEach((r, i) => { el('line', { x1: X(r), x2: X(r), y1: 20, y2: 250, stroke: 'var(--ink2)', 'stroke-dasharray': '3 4' }, svg); tx(svg, X(r) + (i ? 4 : -4), 248 - 6, i ? '1 + ε_high' : '1 − ε_low', { 'text-anchor': i ? 'start' : 'end', 'font-size': 11.5, fill: 'var(--ink2)' }); });
    let d = '', dd = '';
    for (let k = 0; k <= 140; k++) { const r = R0 + (R1 - R0) * k / 140; d += (k ? 'L' : 'M') + X(r).toFixed(1) + ' ' + Y(f(r)).toFixed(1); dd += (k ? 'L' : 'M') + X(r).toFixed(1) + ' ' + Y(r * A).toFixed(1); }
    el('path', { d: dd, fill: 'none', stroke: 'var(--mute)', 'stroke-width': 1.6, 'stroke-dasharray': '6 5' }, svg);
    el('path', { d, fill: 'none', stroke: '#6d44c8', 'stroke-width': 3 }, svg);
    el('circle', { cx: X(r0), cy: Y(f(r0)), r: 7, fill: '#e6261f', stroke: 'var(--bg)', 'stroke-width': 2 }, svg);
    tx(svg, A > 0 ? 80 : 780, 36, '实线：min(rA, clip(r)A)　虚线：rA', { 'font-size': 12, fill: 'var(--ink2)', 'text-anchor': A > 0 ? 'start' : 'end' });
    const g = (A > 0 && r0 > hi) || (A < 0 && r0 < lo) ? 0 : A;
    let msg;
    if (A > 0) msg = r0 > hi ? `r = ${r0.toFixed(2)} 已超过 1 + ε_high：这个 token 的概率已经比采样时提高了 ${((r0 - 1) * 100).toFixed(0)}%，再往上推也不再增加目标，梯度为 0。` : r0 < lo ? `r = ${r0.toFixed(2)} 低于 1 − ε_low：advantage 是正的，但概率反而被压低了。这里不裁剪，梯度照常把它往回拉。` : `r = ${r0.toFixed(2)} 在区间内：正常的策略梯度，目标对 r 的斜率就是 A = +1。`;
    else msg = r0 < lo ? `r = ${r0.toFixed(2)} 已低于 1 − ε_low：这个坏 token 的概率已经被压低了 ${((1 - r0) * 100).toFixed(0)}%，不再继续惩罚，梯度为 0。` : r0 > hi ? `r = ${r0.toFixed(2)} 高于 1 + ε_high：advantage 是负的，概率却升高了。这里不裁剪，继续惩罚，而且 r 越大罚得越重（dual-clip 会在某个倍数处封顶）。` : `r = ${r0.toFixed(2)} 在区间内：正常的策略梯度，斜率是 A = −1。`;
    $('#cpOut').innerHTML = msg + ` 当前梯度 ∂J/∂r = <b>${g === 0 ? '0' : sgn(g, 0)}</b>。`;
  }
  const ca = $$('[data-ca]');
  ca.forEach(b => b.addEventListener('click', () => { A = +b.dataset.ca; pressGroup(ca, b); draw(); }));
  ['#cpL', '#cpH', '#cpR'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();
