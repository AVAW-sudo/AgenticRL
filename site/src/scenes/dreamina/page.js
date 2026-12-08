/* ---------- 1.2 loss mask 色带 ---------- */
const MASK = [
  ['System', 900, 0, 'System + 工具 Schema'], ['User', 120, 0], ['T1', 260, 1], ['图', 1200, 0, 'char_001 图像'], ['bgm', 60, 0, 'bgm_001 返回'],
  ['T2', 180, 2, 'T2：传了 21:9'], ['报错', 80, 0, 'INVALID_PARAM'], ['T3', 220, 1], ['图', 1200, 0, 'kf_001 图像'], ['T4', 300, 1],
  ['图', 1200, 0, 'kf_001_fixed 图像'], ['T5', 200, 1], ['4 帧拼图', 1600, 0, 'vid_001 的 4 帧拼图'], ['T6', 180, 1], ['返回', 60, 0, 'final.mp4 返回'], ['T7', 150, 1]
];
function drawMask(mode) {
  const strip = $('#maskStrip'); if (!strip) return;
  clear(strip);
  let tot = 0, on = 0;
  MASK.forEach(([lab, n, k, full]) => {
    const s = document.createElement('span');
    s.textContent = lab; s.style.flex = (n / 100) + ' 1 0'; s.title = (full || lab) + '：约 ' + n + ' token';
    if (k === 1) s.className = 'l1';
    if (k === 2 && mode === 'rl') s.className = 'ln';
    strip.appendChild(s);
    tot += n; if (k === 1 || (k === 2 && mode === 'rl')) on += n;
  });
  const share = Math.round(on / tot * 100);
  $('#maskOut').innerHTML = mode === 'sft'
    ? `<strong>SFT：T2 置 0。</strong>SFT 只有“提高概率”一个方向，对 T2 算 loss 就是在教模型传错参数。约 ${on.toLocaleString()} / ${tot.toLocaleString()} 个 token（${share}%）参与 loss，其余是系统提示、用户输入、工具返回和图像 token。`
    : `<strong>RL：T2 置 1，并拿到负 advantage。</strong>RL 同时有正负梯度，保留 T2 才能把“传 21:9”的概率主动压下去（7.4）。T3 的图虽然画坏了，但那是下游随机性，T3 的动作本身正确，两种模式下都为 1。约 ${on.toLocaleString()} / ${tot.toLocaleString()} 个 token（${share}%）参与 loss。`;
}
const maskBtns = $$('[data-mm]');
maskBtns.forEach(b => b.addEventListener('click', () => { pressGroup(maskBtns, b); drawMask(b.dataset.mm); }));
drawMask('sft');

/* ---------- 2.3 长度偏置 ---------- */
const lb = $('#lenBias');
if (lb) [[200, 1], [1000, 0.2], [4000, 0.05]].forEach(([n, w]) => {
  lb.insertAdjacentHTML('beforeend', `<div class="r"><span>${n.toLocaleString()} token</span><div class="tr"><i style="width:${w * 100}%;background:#e6261f"></i></div><span class="v">${num(-1 / n, n >= 4000 ? 5 : 3)}</span></div>`);
});

/* ---------- 2.7 轮级 GAE ---------- */
const GAE = [
  ['锁角色：char_01', 0.30, 0.02, 0.45],
  ['生关键帧：下游随机画出 6 根手指', 0.25, 0.02, 0.30],
  ['审片修手：局部重绘', 0.65, 0.02, 0.11],
  ['图生视频：vid_01', 0.85, 0.04, 0.17],
  ['合成交付（终局 R = 0.90，终止态 Φ = 0）', 0, 0.01, 0.05]
];
function drawGAE() {
  const tb = $('#gaeTab tbody'); if (!tb) return;
  const g = +$('#gG').value, l = +$('#gL').value;
  $('#gGv').textContent = g.toFixed(2); $('#gLv').textContent = l.toFixed(2);
  const K = GAE.length, phi = [0], r = [], d = [], A = new Array(K).fill(0);
  GAE.forEach(row => phi.push(row[1]));
  for (let k = 0; k < K; k++) r[k] = g * phi[k + 1] - phi[k] - GAE[k][2] + (k === K - 1 ? 0.90 : 0);
  for (let k = 0; k < K; k++) d[k] = r[k] + g * (k + 1 < K ? GAE[k + 1][3] : 0) - GAE[k][3];
  for (let k = K - 1; k >= 0; k--) A[k] = d[k] + (k + 1 < K ? g * l * A[k + 1] : 0);
  const m = Math.max(...A.map(Math.abs), 1e-6);
  tb.innerHTML = GAE.map((row, k) => `<tr><td>${k + 1}</td><td>${row[0]}</td><td class="n">${row[1].toFixed(2)}</td><td class="n">${num(r[k], 3)}</td><td class="n">${row[3].toFixed(2)}</td><td class="n">${num(d[k], 3)}</td><td class="n"><strong>${num(A[k], 3)}</strong></td><td><div class="dv"><i class="${A[k] >= 0 ? 'p' : 'n'}" style="width:${Math.abs(A[k]) / m * 50}%"></i></div></td></tr>`).join('');
  labelStack($('#gaeTab'));
  const best = A.indexOf(Math.max(...A));
  const flat = GAE.reduce((s, row, k) => s + r[k], 0);
  $('#gaeOut').innerHTML = `当前 γλ = ${(g * l).toFixed(3)}。优势最大的是第 ${best + 1} 轮（${num(A[best], 3)}）。第 2 轮当步出了坏图（δ<sub>2</sub> = ${num(d[1], 3)}），它的 A<sub>2</sub> = ${num(A[1], 3)}：${A[1] >= 0 ? '后续被救回的结果经 γλ 传回来，抵消了当步的负值' : 'γλ 太小，后续救回的结果传不回来，只剩当步的负值'}。<br>如果用朴素 GRPO，这 5 轮共享同一个轨迹级优势，修手那一轮和出坏图那一轮拿到完全相同的信号（本例轨迹回报 Σr = ${num(flat, 3)}）。对比 token 级 GAE：γ = 0.99 经过 1,000 个 token 后折扣为 0.99<sup>1000</sup> ≈ 4.3×10<sup>−5</sup>，终局信号几乎传不回开头；轮级 GAE 只需要折扣 5 次。`;
}
['#gG', '#gL'].forEach(s => { const n = $(s); if (n) n.addEventListener('input', drawGAE); });
drawGAE();

/* ---------- 3.1 / 3.2 甘特图 ---------- */
const T = 200;
const WORK = [
  [12, 25, 18, 30, 22, 40, 15, 20, 18], [18, 22, 35, 15, 28, 20, 30, 25], [25, 15, 20, 40, 18, 22, 30, 20], [30, 28, 15, 22, 35, 18, 25, 20],
  [22, 40, 18, 25, 15, 30, 22, 20], [40, 18, 22, 15, 30, 25, 20, 20], [15, 30, 25, 18, 22, 35, 20, 25], [180, 20]
];
const VCOL = ['#0a5cff', '#7aa7ff', '#00a05a', '#ffb400'];
const VNAME = ['θ<sub>k</sub>', 'θ<sub>k+1</sub>', 'θ<sub>k+2</sub>', 'θ<sub>k+3</sub>'];
function bar(tk, s, e, col, extra) {
  const i = document.createElement('i');
  i.style.left = (s / T * 100) + '%'; i.style.width = ((e - s) / T * 100) + '%'; i.style.background = col;
  if (extra && extra.sep) i.className = 'sep';
  if (extra && extra.stale) i.style.boxShadow = 'inset 0 0 0 2px #e6261f';
  if (extra && extra.title) i.title = extra.title;
  tk.appendChild(i);
}
function row(g, lab) { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = `<span>${lab}</span><div class="tk"></div>`; g.appendChild(r); return $('.tk', r); }
function drawGantt(mode) {
  const g = $('#gantt'); if (!g) return;
  clear(g);
  let busy = 0, staleNote = '';
  if (mode === 'sync') {
    WORK.forEach((w, i) => { const tk = row(g, 'worker ' + (i + 1)); bar(tk, 0, w[0], VCOL[0], { title: w[0] + ' 秒' }); bar(tk, 180, 200, 'var(--ink)', { title: '训练' }); busy += w[0]; });
    $('#gkey').innerHTML = `<span><i style="background:#0a5cff"></i><em>rollout（θ<sub>k</sub>）</em></span><span><i style="background:var(--ink)"></i>训练</span><span><i style="background:repeating-linear-gradient(135deg,var(--grey-s) 0 4px,transparent 4px 7px)"></i>空转</span>`;
    $('#gout').innerHTML = `rollout 阶段（0–180 秒）8 个 worker 的有效工作时间合计 ${busy} 秒，占 8 × 180 = 1,440 秒的 <strong>${pct(busy / 1440)}</strong>。其余时间都在等 worker 8 那条 180 秒的长尾，然后所有卡再一起切去训练。`;
  } else {
    const tr = row(g, 'trainer');
    [[0, 58], [60, 118], [120, 178], [180, 200]].forEach(([s, e], k) => bar(tr, s, e, 'var(--ink)', { sep: k > 0, title: '训练，产出 θ' + (k ? 'k+' + (k + 1) : 'k+1') }));
    WORK.forEach((w, i) => {
      const tk = row(g, 'worker ' + (i + 1));
      let t = 0, first = true;
      for (const dur of w) {
        if (t >= T) break;
        const s = t, e = Math.min(T, t + dur);
        if (mode === 'async') {
          const v = Math.min(3, Math.floor(s / 60)), vEnd = Math.min(3, Math.floor((Math.min(e, T - 0.01)) / 60));
          const stale = vEnd - v;
          bar(tk, s, e, VCOL[v], { sep: !first, stale: stale > 2, title: `${dur} 秒，采样版本 θk+${v}，结束时已落后 ${stale} 版` });
          if (stale > 2) staleNote = `worker ${i + 1} 的 ${dur} 秒任务从 θ<sub>k</sub> 开始采样，结束时训练侧已经到 θ<sub>k+${vEnd}</sub>，陈旧度 ${stale} 超过常见的 max staleness η = 2（红框），只能丢弃或做重要性修正。`;
        } else {
          let a = s, piece = 0;
          while (a < e) { const b = Math.min(e, (Math.floor(a / 60) + 1) * 60); bar(tk, a, b, VCOL[Math.min(3, Math.floor(a / 60))], { sep: !first || piece > 0, title: piece ? '续跑（新权重）' : dur + ' 秒' }); a = b; piece++; }
        }
        busy += e - s; t = e; first = false;
      }
    });
    $('#gkey').innerHTML = VNAME.map((n, k) => `<span><i style="background:${VCOL[k]}"></i><em>${n} 采样</em></span>`).join('') + `<span><i style="background:var(--ink)"></i>训练</span>` + (mode === 'async' ? `<span><i style="background:var(--paper);box-shadow:inset 0 0 0 2px #e6261f"></i>超过陈旧度上限</span>` : '');
    $('#gout').innerHTML = mode === 'async'
      ? `rollout 与训练各占一组卡，worker 一直在采样，200 秒内 rollout 利用率 <strong>${pct(busy / 1600)}</strong>。代价是 off-policy：每 60 秒权重更新一次，颜色表示采样时的版本。${staleNote}`
      : `每到权重更新点（60 / 120 / 180 秒）就 abort 未完成的长尾，刷新权重后续跑。利用率同样约 <strong>${pct(busy / 1600)}</strong>（续跑要重算 KV，有少量额外开销，图中未画），而 worker 8 的长任务被切成 3 段，每段都用当时最新的权重，任意 token 的版本滞后不超过 1。新的代价：一条轨迹由多个版本拼成，必须逐 token 记录行为策略的概率（3.3、4.8）。`;
  }
}
const gBtns = $$('[data-gm]');
gBtns.forEach(b => b.addEventListener('click', () => { pressGroup(gBtns, b); drawGantt(b.dataset.gm); }));
drawGantt('sync');

/* ---------- 3.3 比率尖刺 ---------- */
(function () {
  const svg = $('#ratioSvg'); if (!svg) return;
  const rng = rngFrom(7), N = 160, r = [];
  for (let i = 0; i < N; i++) r.push(Math.exp(0.04 * gauss(rng)));
  r[23] = 6.5; r[71] = 0.12; r[118] = 3.4;
  const X = i => 56 + i * (684 / (N - 1)), Y = v => 210 - (Math.log10(v) + 1) / 2 * 190;
  el('rect', { x: 56, y: Y(2), width: 684, height: Y(0.5) - Y(2), fill: 'var(--blue-s)' }, svg);
  [[0.1, '0.1'], [0.5, '0.5'], [1, '1'], [2, '2'], [10, '10']].forEach(([v, s]) => {
    el('line', { x1: 56, x2: 740, y1: Y(v), y2: Y(v), stroke: 'var(--line)', 'stroke-dasharray': v === 1 ? '' : '3 4' }, svg);
    tx(svg, 48, Y(v) + 4, s, { 'text-anchor': 'end', 'font-size': 12, fill: 'var(--mute)' });
  });
  let masked = 0, logSum = 0;
  r.forEach((v, i) => {
    logSum += Math.log(v);
    const out = v < 0.5 || v > 2;
    if (out) { masked++; const x = X(i), y = Y(v); el('path', { d: `M${x - 5} ${y - 5}L${x + 5} ${y + 5}M${x - 5} ${y + 5}L${x + 5} ${y - 5}`, stroke: '#e6261f', 'stroke-width': 2.5 }, svg); tx(svg, x + 8, y + 4, '#' + (i + 1) + '  ' + v.toFixed(2), { 'font-size': 12, fill: 'var(--red)' }); }
    else el('circle', { cx: X(i), cy: Y(v), r: 2.6, fill: '#0a5cff' }, svg);
  });
  const gm = Math.exp(logSum / N);
  el('line', { x1: 56, x2: 740, y1: Y(gm), y2: Y(gm), stroke: '#ffb400', 'stroke-width': 2.5 }, svg);
  tx(svg, 740, Y(gm) - 6, 'GSPO 几何平均 ' + gm.toFixed(3), { 'text-anchor': 'end', 'font-size': 12, fill: 'var(--amber)', 'font-weight': 700 });
  tx(svg, 60, 16, '概率比（对数坐标）', { 'font-size': 12, fill: 'var(--mute)' });
  let gm2 = 0, n2 = 0; r.forEach(v => { if (v >= 0.5 && v <= 2) { gm2 += Math.log(v); n2++; } });
  $('#ratioOut').innerHTML = `单个 token 的最大比率是 <strong>${Math.max(...r).toFixed(2)}</strong>，最小是 <strong>${Math.min(...r).toFixed(2)}</strong>。token 级 PPO/GRPO 会对这几个 token 产生极端的裁剪或梯度；序列级几何平均只有 <strong>${gm.toFixed(3)}</strong>，三个尖刺对它的影响不到 1%。IcePop 以 [0.5, 2] 为保留区间时屏蔽了 <strong>${masked}</strong> 个 token，剩余 token 的几何平均为 ${Math.exp(gm2 / n2).toFixed(3)}。`;
})();

/* ---------- 4.5 高水位折叠 ---------- */
(function () {
  const svg = $('#wmSvg'); if (!svg) return;
  const inc = [8, 6, 9, 7, 8, 6, 9, 7, 8, 6, 9, 7, 8, 6, 9, 7, 8, 6, 9, 7, 8, 6, 9, 7];
  const N = 24, WM = 70, FOLD = 38;
  let a = 12; const A = [], fold = [];
  const B = [];
  for (let t = 0; t < N; t++) {
    let f = false;
    if (a > WM) { a = FOLD; f = true; }
    a += inc[t]; A.push(a); fold.push(f);
    B.push(t < 3 ? A[t] : 33 + (t % 2) * 2);
  }
  const X = t => 50 + (t + 0.5) * (690 / N), Y = v => 190 - v / 100 * 170;
  [0, 25, 50, 75, 100].forEach(v => { el('line', { x1: 50, x2: 740, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 44, Y(v) + 4, v + '%', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
  el('line', { x1: 50, x2: 740, y1: Y(WM), y2: Y(WM), stroke: '#e6261f', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, svg);
  tx(svg, 56, Y(WM) - 6, '高水位线 70%', { 'font-size': 12, fill: 'var(--red)', 'font-weight': 700 });
  el('polyline', { points: B.map((v, t) => X(t) + ',' + Y(v)).join(' '), fill: 'none', stroke: 'var(--mute)', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, svg);
  el('polyline', { points: A.map((v, t) => X(t) + ',' + Y(v)).join(' '), fill: 'none', stroke: '#0a5cff', 'stroke-width': 2.5 }, svg);
  A.forEach((v, t) => el('circle', { cx: X(t), cy: Y(v), r: fold[t] ? 5 : 3, fill: fold[t] ? '#ffb400' : '#0a5cff' }, svg));
  for (let t = 0; t < N; t += 1) if (t % 3 === 0 || t === N - 1) tx(svg, X(t), 210, 'T' + (t + 1), { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' });
  tx(svg, 54, 16, '活跃上下文占窗口比例', { 'font-size': 12, fill: 'var(--mute)' });
  tx(svg, X(4), Y(B[4]) + 16, '逐轮折叠：占用低，但每轮改历史', { 'font-size': 11.5, fill: 'var(--ink2)' });
  const ca = $('#wmA'), cb = $('#wmB');
  let hitA = 0, missB = 0;
  for (let t = 0; t < N; t++) {
    const i = document.createElement('i'); if (fold[t]) i.className = 'f'; else hitA++; i.title = 'T' + (t + 1) + (fold[t] ? '：批量折叠，重算一次' : '：前缀命中'); ca.appendChild(i);
    const j = document.createElement('i'); if (t >= 3) { j.className = 'm'; missB++; } j.title = 'T' + (t + 1) + (t >= 3 ? '：历史被改，重算' : '：前缀命中'); cb.appendChild(j);
  }
  $('#wmOut').innerHTML = `高水位批量折叠：24 轮里只有 <strong>${N - hitA}</strong> 轮（T${fold.map((f, t) => f ? t + 1 : 0).filter(Boolean).join('、T')}）需要重算前缀，其余 ${hitA} 轮全部命中。逐轮折叠：从第 4 轮起每一轮都在改历史，<strong>${missB}</strong> 轮需要重算。每次重算都要重新 prefill 改动点之后的全部视觉 token（数千到上万个）。逐轮折叠的上下文占用更低，但这点显存节省换不回反复 prefill 的时间。`;
})();

/* ---------- 5.7 噪声直方图 ---------- */
const W_UNCH = [0.10, 0.10, 0.05, 0.05, 0.05, 0.05, 0.05, 0.06, 0.06, 0.06, 0.06, 0.05, 0.05];
const W4 = 0.06, TRUE_D = 0.045;
function drawNoise() {
  const svg = $('#nzSvg'); if (!svg) return;
  const sig = +$('#nzS').value; $('#nzSv').textContent = sig.toFixed(2);
  clear(svg);
  const rng = rngFrom(20260), M = 600, full = [], cache = [];
  for (let k = 0; k < M; k++) {
    let f = TRUE_D + W4 * sig * (gauss(rng) - gauss(rng));
    for (const w of W_UNCH) f += w * sig * (gauss(rng) - gauss(rng));
    full.push(f);
    cache.push(TRUE_D + W4 * sig * (gauss(rng) - gauss(rng)));
  }
  const lo = -0.10, hi = 0.20, bw = 0.005, nb = Math.round((hi - lo) / bw);
  const hist = arr => { const h = new Array(nb).fill(0); arr.forEach(v => { const b = Math.floor((v - lo) / bw); if (b >= 0 && b < nb) h[b]++; }); return h; };
  const hf = hist(full), hc = hist(cache), mx = Math.max(...hf, ...hc, 1);
  const X = v => 40 + (v - lo) / (hi - lo) * 700, Y = c => 190 - c / mx * 165;
  el('line', { x1: 40, x2: 740, y1: 190, y2: 190, stroke: 'var(--ink)' }, svg);
  [-0.1, -0.05, 0, 0.05, 0.1, 0.15, 0.2].forEach(v => { el('line', { x1: X(v), x2: X(v), y1: 190, y2: 195, stroke: 'var(--ink)' }, svg); tx(svg, X(v), 210, num(v, 2), { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }); });
  const bwPx = 700 / nb;
  hf.forEach((c, b) => { if (c) el('rect', { x: X(lo + b * bw) + 0.5, y: Y(c), width: bwPx - 1, height: 190 - Y(c), fill: '#e6261f', 'fill-opacity': 0.55 }, svg); });
  hc.forEach((c, b) => { if (c) el('rect', { x: X(lo + b * bw) + 0.5, y: Y(c), width: bwPx - 1, height: 190 - Y(c), fill: '#0a5cff', 'fill-opacity': 0.75 }, svg); });
  el('line', { x1: X(0), x2: X(0), y1: 20, y2: 190, stroke: 'var(--mute)', 'stroke-dasharray': '3 4' }, svg);
  el('line', { x1: X(TRUE_D), x2: X(TRUE_D), y1: 14, y2: 190, stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
  tx(svg, X(TRUE_D) + 6, 24, '真实进步 +0.045', { 'font-size': 12, 'font-weight': 700 });
  tx(svg, 40, 228, 'ΔΦ = Φ₃₂ − Φ₃₁', { 'font-size': 12, fill: 'var(--mute)' });
  const sd = a => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / a.length); };
  const frac = (a, f) => a.filter(f).length / a.length;
  $('#nzOut').innerHTML = sig === 0
    ? '抖动为 0 时两种做法都精确给出 +0.045。现实中生成式 VLM 的抖动不为 0；温度为 0 的单 token 概率和专用小模型能把它压得很低，增量缓存再把未变动资产的贡献直接归零，两者叠加。'
    : `<strong>全量重评</strong>：ΔΦ 的标准差 ${sd(full).toFixed(4)}；有 <strong>${pct(frac(full, v => v <= 0))}</strong> 的情况下，这次真实的改进拿到了零或负的奖励，<strong>${pct(frac(full, v => v < TRUE_D / 2))}</strong> 的情况下拿到的信号不到真实值的一半。<br><strong>槽位增量缓存</strong>：标准差 ${sd(cache).toFixed(4)}，只剩 vid_04 一格的噪声；拿到零或负奖励的比例 ${pct(frac(cache, v => v <= 0))}。理论上两者的方差比是 Σw²（全部资产）/ w<sub>vid_04</sub>² ≈ ${((W_UNCH.reduce((s, w) => s + w * w, 0) + W4 * W4) / (W4 * W4)).toFixed(1)} 倍。`;
}
const nz = $('#nzS'); if (nz) { nz.addEventListener('input', drawNoise); drawNoise(); }

/* ---------- 6.3 血缘 DAG ---------- */
const TOOL_META = {
  generate_character_ref: { b: ['char_identity'], p: [] },
  generate_keyframe: { b: ['char_identity', 'object_text', 'composition'], p: [] },
  inpaint_image: { b: ['object_text', 'composition'], p: ['char_identity'] },
  image_to_video: { b: ['visual_motion', 'char_identity', 'object_text'], p: ['composition'] },
  generate_bgm: { b: ['audio_bgm'], p: [] },
  render_timeline: { b: ['editing_pacing', 'subtitle_layout', 'audio_bgm'], p: ['char_identity', 'object_text', 'visual_motion', 'composition'] }
};
const LIN = {
  char_001: { turn: 1, tool: 'generate_character_ref', inputs: [], x: 6, y: 34 },
  bgm_001: { turn: 1, tool: 'generate_bgm', inputs: [], x: 6, y: 206 },
  kf_001: { turn: 3, tool: 'generate_keyframe', inputs: ['char_001'], x: 162, y: 34 },
  kf_001_fixed: { turn: 4, tool: 'inpaint_image', inputs: ['kf_001'], x: 318, y: 34 },
  vid_001: { turn: 5, tool: 'image_to_video', inputs: ['kf_001_fixed'], x: 474, y: 34 },
  'final.mp4': { turn: 6, tool: 'render_timeline', inputs: ['vid_001', 'bgm_001'], x: 630, y: 120 }
};
const RUB = {
  R1: { name: 'R1 人脸一致', domain: 'char_identity', w: 1.0, A: -1.5 },
  R2: { name: 'R2 配乐贴合', domain: 'audio_bgm', w: 0.7, A: 0.6 },
  R3: { name: 'R3 运镜流畅', domain: 'visual_motion', w: 0.7, A: 0.4 },
  R4: { name: 'R4 招牌文字', domain: 'object_text', w: 0.7, A: 0.2 }
};
function traceRubric(domain) {
  const blamed = [], steps = [], state = {}, used = [];
  const q = [['final.mp4', 0]], seen = new Set(['final.mp4']);
  while (q.length) {
    const [cur, depth] = q.shift();
    const n = LIN[cur]; if (!n) continue;
    const m = TOOL_META[n.tool], isB = m.b.includes(domain), isP = m.p.includes(domain);
    if (!isB && !isP) { state[cur] = 'prune'; steps.push(`<code>${cur}</code>（T${n.turn} ${n.tool}）：${domain} 既不在可归责域也不在透传域 → <span class="neg">剪枝</span>`); continue; }
    if (isB) { blamed.push([n.turn, depth + 1]); state[cur] = 'blame'; steps.push(`<code>${cur}</code>（T${n.turn} ${n.tool}）：可归责 → <span class="pos">记入 T${n.turn}</span>（depth ${depth + 1}），继续上溯`); }
    else { state[cur] = 'pass'; steps.push(`<code>${cur}</code>（T${n.turn} ${n.tool}）：只在透传域 → 不记账，继续上溯`); }
    n.inputs.forEach(p => { used.push(p + '>' + cur); if (!seen.has(p)) { seen.add(p); q.push([p, depth + 1]); } });
  }
  return { blamed, steps, state, used };
}
function drawDag(rk) {
  const svg = $('#dagSvg'); if (!svg) return;
  clear(svg);
  const res = traceRubric(RUB[rk].domain);
  const defs = el('defs', null, svg);
  const mk = (id, col) => { const m = el('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs); el('path', { d: 'M0,0L10,5L0,10z', fill: col }, m); };
  mk('dagA', '#0a5cff'); mk('dagB', '#9aa3af');
  const NW = 136, NH = 58;
  Object.entries(LIN).forEach(([id, n]) => n.inputs.forEach(p => {
    const s = LIN[p], on = res.used.includes(p + '>' + id) && res.state[p] !== 'prune';
    const x1 = s.x + NW, y1 = s.y + NH / 2, x2 = n.x - 2, y2 = n.y + NH / 2, mx = (x1 + x2) / 2;
    el('path', { d: `M${x1} ${y1}C${mx} ${y1},${mx} ${y2},${x2} ${y2}`, fill: 'none', stroke: on ? '#0a5cff' : '#9aa3af', 'stroke-width': on ? 2.5 : 1.4, 'marker-end': `url(#${on ? 'dagA' : 'dagB'})` }, svg);
  }));
  Object.entries(LIN).forEach(([id, n]) => {
    const st = res.state[id] || 'none';
    const g = el('g', null, svg);
    const fill = { blame: '#0a5cff', pass: 'var(--blue-s)', prune: 'var(--red-s)', none: 'var(--soft)' }[st];
    const stroke = { blame: '#0a5cff', pass: '#0a5cff', prune: '#e6261f', none: 'var(--line)' }[st];
    el('rect', { x: n.x, y: n.y, width: NW, height: NH, rx: 9, fill, stroke, 'stroke-width': st === 'none' ? 1 : 1.8, 'stroke-dasharray': st === 'pass' ? '5 4' : '' }, g);
    const ink = st === 'blame' ? '#fff' : 'var(--ink)', ink2 = st === 'blame' ? '#dbe6ff' : 'var(--ink2)';
    tx(g, n.x + 8, n.y + 23, id, { class: 'mono', 'font-size': 13, 'font-weight': 700, fill: ink });
    tx(g, n.x + NW - 10, n.y + 23, 'T' + n.turn, { 'text-anchor': 'end', 'font-size': 12.5, 'font-weight': 800, fill: ink });
    tx(g, n.x + 7, n.y + 44, n.tool, { class: 'mono', 'font-size': 9.5, fill: ink2 });
    if (st === 'prune') tx(g, n.x + NW - 8, n.y - 6, '✕ 剪枝', { 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700, fill: 'var(--red)' });
  });
  [[162, 116, 'T2：参数报错，无资产', 'Hook / 成本项'], [474, 206, 'T7：交付，无资产', '控制依赖 → 全局优势']].forEach(([x, y, a, b]) => {
    el('rect', { x, y, width: NW, height: NH, rx: 9, fill: 'none', stroke: 'var(--mute)', 'stroke-dasharray': '3 4' }, svg);
    tx(svg, x + 10, y + 23, a, { 'font-size': 12, fill: 'var(--ink2)' });
    tx(svg, x + 10, y + 44, b, { 'font-size': 11.5, fill: 'var(--mute)' });
  });
  tx(svg, 10, 16, `从 final.mp4 出发，按 ${RUB[rk].domain} 做带域过滤的反向 BFS`, { 'font-size': 12.5, fill: 'var(--ink2)' });
  $('#dagTrace').innerHTML = res.steps.map(s => `<li>${s}</li>`).join('') + `<li><strong>结果</strong>：${RUB[rk].name} 的优势回传给 ${res.blamed.map(([t, d]) => 'T' + t + '（depth ' + d + '）').join('、') || '无'}。</li>`;
  drawDagTable(rk);
}
function drawDagTable(sel) {
  const tab = $('#dagTab'); if (!tab) return;
  const keys = Object.keys(RUB), per = {};
  keys.forEach(k => traceRubric(RUB[k].domain).blamed.forEach(([t, d]) => { per[t] = per[t] || {}; per[t][k] = (per[t][k] || 0) + RUB[k].w / d * RUB[k].A; }));
  const flat = keys.reduce((s, k) => s + RUB[k].w * RUB[k].A, 0) / keys.reduce((s, k) => s + RUB[k].w, 0);
  const acts = ['角色图 + 配乐（并行）', '关键帧（参数报错）', '关键帧 kf_001', '局部重绘', '图生视频', '合成成片', '交付'];
  const hl = k => k === sel ? ' style="background:var(--blue-s)"' : '';
  let h = `<thead><tr><th>轮</th><th>动作</th>${keys.map(k => `<th class="n"${hl(k)}>${k}</th>`).join('')}<th class="n">A<sup>DAG</sup></th><th class="n">朴素 GRPO</th></tr></thead><tbody>`;
  for (let t = 1; t <= 7; t++) {
    const row = per[t] || {};
    let cells = keys.map(k => `<td class="n"${hl(k)}>${row[k] !== undefined ? num(row[k], 3) : '—'}</td>`).join('');
    let total;
    if (t === 2) total = 'Hook / 成本项';
    else if (t === 7) total = '全局 ' + num(flat, 2);
    else { const s = keys.reduce((a, k) => a + (row[k] || 0), 0); total = `<strong class="${s >= 0 ? 'pos' : 'neg'}">${num(s, 3)}</strong>`; }
    h += `<tr><td>T${t}</td><td>${acts[t - 1]}</td>${cells}<td class="n">${total}</td><td class="n">${num(flat, 2)}</td></tr>`;
  }
  tab.className = 'stack';
  tab.innerHTML = h + '</tbody>';
  labelStack(tab);
}
const rbBtns = $$('[data-rb]');
rbBtns.forEach(b => b.addEventListener('click', () => { pressGroup(rbBtns, b); drawDag(b.dataset.rb); }));
drawDag('R1');

/* ---------- 6.4 子会话 α ---------- */
const WORKERS = [['Worker A 角色', 0.9], ['Worker B 场景', -0.8], ['Worker C 配乐', 0.7]], AG = -0.8;
function drawAlpha() {
  const box = $('#alphaBars'); if (!box) return;
  const a = +$('#alpha').value; $('#alphaV').textContent = a.toFixed(2);
  const vals = WORKERS.map(([n, l]) => a * l + (1 - a) * AG);
  box.innerHTML = WORKERS.map(([n], i) => `<div class="r"><span>${n}</span><div class="dv"><i class="${vals[i] >= 0 ? 'p' : 'n'}" style="width:${Math.min(50, Math.abs(vals[i]) * 50)}%"></i></div><span class="v">${sgn(vals[i], 2)}</span></div>`).join('');
  const hurt = WORKERS.filter(([n, l], i) => l > 0 && vals[i] < 0).map(([n]) => n);
  let msg;
  if (a >= 0.999) msg = '只看局部：好 Worker 和坏 Worker 分得很清楚，但 Worker 不再关心交付物是否服务整体（例如画得漂亮但风格和其他镜头不统一），也学不到主控验收的标准。';
  else if (hurt.length) msg = `<span class="neg">${hurt.join('、')}</span> 的局部表现很好，却拿到负优势——被 Worker B 连累。A 在 α &lt; 0.47、C 在 α &lt; 0.53 时都会出现这种情况。`;
  else msg = `没有好 Worker 被连累；Worker B 承受局部和全局的双重负优势（${sgn(vals[1], 2)}）。常用取值 α ∈ [0.6, 0.8] 就落在这个区间。`;
  $('#alphaOut').innerHTML = `α = ${a.toFixed(2)}：${msg}`;
}
const al = $('#alpha'); if (al) { al.addEventListener('input', drawAlpha); drawAlpha(); }

/* ---------- 10.3 50 轮时间轴 ---------- */
(function () {
  const svg = $('#capSvg'); if (!svg) return;
  const x0 = 96, w = (890 - x0) / 46, X = t => x0 + (t - 1) * w;
  const band = (t1, t2, y, h, fill, label, col, extra) => {
    el('rect', Object.assign({ x: X(t1) + 0.5, y, width: (t2 - t1 + 1) * w - 1, height: h, rx: 4, fill }, extra || {}), svg);
    if (label) tx(svg, X(t1) + 6, y + h / 2 + 4.5, label, { 'font-size': 12, fill: col || 'var(--ink)', 'font-weight': 600 });
  };
  const lab = (y, s) => tx(svg, 4, y, s, { 'font-size': 12.5, fill: 'var(--ink2)', 'font-weight': 700 });
  [1, 10, 20, 30, 40, 46].forEach(t => tx(svg, X(t) + w / 2, 12, 'T' + t, { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--mute)' }));
  lab(36, '分幕');
  band(1, 9, 20, 24, 'var(--grey-s)', '第一幕 锁资产'); band(10, 23, 20, 24, 'var(--soft)', '第二幕 分镜与自愈'); band(24, 38, 20, 24, 'var(--grey-s)', '第三幕 图生视频'); band(39, 46, 20, 24, 'var(--soft)', '第四幕 剪辑');
  lab(70, '训练段');
  band(1, 9, 54, 24, 'var(--blue-s)', 'S1', 'var(--blue)'); band(10, 23, 54, 24, 'var(--blue-s)', 'S2', 'var(--blue)'); band(24, 38, 54, 24, 'var(--blue-s)', 'S3', 'var(--blue)'); band(39, 46, 54, 24, 'var(--blue-s)', 'S4', 'var(--blue)');
  lab(104, '策略版本');
  band(1, 21, 88, 24, '#0a5cff', 'θk', '#fff'); band(22, 38, 88, 24, '#7aa7ff', 'θk+1', '#06215c'); band(39, 46, 88, 24, '#00a05a', 'θk+2', '#fff');
  [9, 23, 38].forEach((t, i) => { const x = X(t + 1); el('line', { x1: x, x2: x, y1: 18, y2: 80, stroke: '#ffb400', 'stroke-width': 3 }, svg); });
  [22, 39].forEach(t => { const x = X(t); el('path', { d: `M${x} 84 L${x} 118`, stroke: 'var(--ink)', 'stroke-width': 2 }, svg); tx(svg, x + 3, 128, '↻ Partial Rollout', { 'font-size': 11, fill: 'var(--ink2)' }); });
  lab(160, '事件');
  const dot = (t, y, col, s, anchor) => { el('circle', { cx: X(t) + w / 2, cy: y, r: 5.5, fill: col }, svg); if (s) tx(svg, X(t) + w / 2 + (anchor === 'end' ? -8 : 8), y + 4, s, { 'font-size': 11.5, fill: 'var(--ink)', 'text-anchor': anchor || 'start' }); };
  const diamond = (t, y, s) => { const cx = X(t) + w / 2; el('path', { d: `M${cx} ${y - 7}L${cx + 7} ${y}L${cx} ${y + 7}L${cx - 7} ${y}Z`, fill: '#ffb400' }, svg); tx(svg, cx + 9, y + 4, s, { 'font-size': 11.5, fill: 'var(--ink)', 'font-weight': 700 }); };
  dot(1, 156, '#0a5cff', 'load_skill'); diamond(9, 156, 'ckpt_M1'); diamond(23, 156, 'ckpt_M2'); dot(39, 156, '#0a5cff', 'load_skill');
  band(10, 17, 172, 20, 'var(--grey-s)', 'Worker A / B 子会话', 'var(--ink2)');
  const cx20 = X(20) + w / 2; el('path', { d: `M${cx20 - 6} 176L${cx20 + 6} 188M${cx20 - 6} 188L${cx20 + 6} 176`, stroke: '#e6261f', 'stroke-width': 3 }, svg); tx(svg, cx20 + 9, 187, 'T20 熔断', { 'font-size': 11.5, fill: 'var(--red)', 'font-weight': 700 });
  band(24, 29, 200, 20, 'var(--grey-s)', '并发图生视频', 'var(--ink2)'); band(32, 35, 200, 20, 'var(--red-s)', 'vid_04 返工', 'var(--red)');
  dot(44, 210, '#00a05a', '改字幕', 'end'); dot(46, 236, 'var(--ink)', '交付', 'end');
  tx(svg, X(15) + w / 2, 236, 'T15–17 Worker B 风控自愈', { 'font-size': 11, fill: 'var(--ink2)', 'text-anchor': 'middle' });
  lab(272, '分组');
  el('line', { x1: X(1), x2: X(46) + w, y1: 266, y2: 266, stroke: 'var(--ink)', 'stroke-width': 3 }, svg);
  tx(svg, X(46) + w, 258, 'Traj #1 → 0.86', { 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700 });
  const fx = X(23) + w;
  el('path', { d: `M${fx} 266 C${fx + 20} 266, ${fx + 10} 300, ${fx + 40} 300 H${X(44) + w}`, fill: 'none', stroke: '#0a5cff', 'stroke-width': 3, 'stroke-dasharray': '7 5' }, svg);
  tx(svg, X(44) + w, 320, 'Traj #2：从 ckpt_M2 分叉，换运镜策略 → 0.92', { 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700, fill: 'var(--blue)' });
  tx(svg, fx - 4, 296, '前 23 轮像素完全相同', { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--ink2)' });
})();

/* ---------- 1.5 Pass@k 与熵（示意） ---------- */
(function () {
  const svg = $('#pkSvg'); if (!svg) return;
  const E = [0, .5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];
  const P1 = [.12, .20, .27, .32, .35, .37, .385, .395, .40, .405, .41];
  const P8 = [.38, .50, .60, .65, .67, .66, .63, .59, .55, .52, .49];
  const H = [1, .90, .78, .66, .56, .47, .40, .33, .27, .22, .18];
  const X = e => 60 + e / 5 * 560, Y = v => 216 - v * 186;
  el('rect', { x: X(1.5), y: 24, width: X(2.5) - X(1.5), height: 192, fill: 'var(--green-s)' }, svg);
  tx(svg, X(2), 40, '早停区间', { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--green)', 'font-weight': 700 });
  [0, .25, .5, .75, 1].forEach(v => { el('line', { x1: 60, x2: 620, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 52, Y(v) + 4, v.toFixed(2), { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
  [0, 1, 2, 3, 4, 5].forEach(e => tx(svg, X(e), 238, 'epoch ' + e, { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
  const line = (arr, col, dash) => el('polyline', { points: arr.map((v, i) => X(E[i]) + ',' + Y(v)).join(' '), fill: 'none', stroke: col, 'stroke-width': dash ? 2 : 2.8, 'stroke-dasharray': dash || '' }, svg);
  line(H, 'var(--mute)', '5 4'); line(P1, '#0a5cff'); line(P8, '#e6261f');
  el('line', { x1: X(1), x2: X(5), y1: Y(.60), y2: Y(.60), stroke: '#e6261f', 'stroke-dasharray': '2 4' }, svg);
  el('circle', { cx: X(2), cy: Y(.67), r: 5, fill: '#e6261f' }, svg);
  el('circle', { cx: X(5), cy: Y(.49), r: 5, fill: '#e6261f' }, svg);
  tx(svg, X(4.95), Y(.60) - 6, 'epoch 1 的 Pass@8', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--red)' });
  tx(svg, 630, Y(.41) + 4, 'Pass@1', { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--blue)' });
  tx(svg, 630, Y(.49) + 4, 'Pass@8', { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--red)' });
  tx(svg, 630, Y(.18) + 4, '策略熵', { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--mute)' });
})();

/* ---------- 2.2 GRPO 组内归一化 ---------- */
const GR = [0.90, 0.62, 0.30, 0.75, 0.20, 0.55, 0.80, 0.40];
function drawGrpo(mode) {
  const box = $('#grpoBars'); if (!box) return;
  const m = GR.reduce((a, b) => a + b, 0) / GR.length;
  const sd = Math.sqrt(GR.reduce((a, b) => a + (b - m) * (b - m), 0) / GR.length);
  const A = GR.map(r => mode === 'dr' ? r - m : (r - m) / sd);
  const mx = mode === 'dr' ? 0.4 : 1.6;
  box.innerHTML = GR.map((r, i) => `<div class="r"><span>y<sub>${i + 1}</sub>　r = ${r.toFixed(2)}</span><div class="dv"><i class="${A[i] >= 0 ? 'p' : 'n'}" style="width:${Math.min(50, Math.abs(A[i]) / mx * 50)}%"></i></div><span class="v">${sgn(A[i], 2)}</span></div>`).join('');
  const pos = GR.map((r, i) => [r, i]).filter(([r]) => r > m).map(([, i]) => 'y' + (i + 1)).join('、');
  $('#grpoOut').innerHTML = mode === 'dr'
    ? `只减均值时，优势就是分数差本身，最大 ${sgn(Math.max(...A), 2)}。换一道 8 个分数都挤在 0.50–0.56 之间的题：GRPO 除以很小的标准差，会把 0.01 的分差放大成 ±1 以上的优势，裁判的打分噪声也被一起放大；Dr.GRPO 不放大，这类题产生的梯度自然就小（2.3 的难度偏置）。`
    : `组均值 ${m.toFixed(3)}，标准差 ${sd.toFixed(3)}。高于均值的 ${pos} 优势为正，它们生成的所有 token 概率被推高，其余被压低。基线就是“同一道题、同一张画布、同一份细则下 8 次尝试的平均水平”，不需要 Critic。`;
}
const grBtns = $$('[data-gr]');
grBtns.forEach(b => b.addEventListener('click', () => { pressGroup(grBtns, b); drawGrpo(b.dataset.gr); }));
drawGrpo('grpo');

/* ---------- 2.4 Clip-Higher ---------- */
(function () {
  const svg = $('#clipSvg'); if (!svg) return;
  const R0 = 0.6, R1 = 1.5;
  [[0, 1, 'A > 0：好动作，想推高概率'], [440, -1, 'A < 0：坏动作，想压低概率']].forEach(([off, A, title]) => {
    const X = r => off + 50 + (r - R0) / (R1 - R0) * 350;
    const lo = A > 0 ? 0.6 : -1.5, hi = A > 0 ? 1.5 : -0.6;
    const Y = v => 220 - (v - lo) / (hi - lo) * 180;
    tx(svg, off + 50, 18, title, { 'font-size': 13, 'font-weight': 800, fill: 'var(--ink)' });
    el('line', { x1: off + 50, x2: off + 400, y1: 222, y2: 222, stroke: 'var(--ink)' }, svg);
    [0.8, 1, 1.2, 1.28].forEach(r => { el('line', { x1: X(r), x2: X(r), y1: 36, y2: 222, stroke: r === 1 ? 'var(--mute)' : 'var(--line)', 'stroke-dasharray': r === 1 ? '' : '3 3' }, svg); tx(svg, X(r) + (r === 1.2 ? -4 : r === 1.28 ? 4 : 0), 238, String(r), { 'text-anchor': r === 1.2 ? 'end' : r === 1.28 ? 'start' : 'middle', 'font-size': 11.5, fill: r === 1.28 ? 'var(--blue)' : 'var(--mute)', 'font-weight': r === 1.28 ? 700 : 400 }); });
    tx(svg, off + 400, 258, 'ρ = π_θ / π_old', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' });
    const f = (r, e1, e2) => Math.min(r * A, Math.max(1 - e1, Math.min(1 + e2, r)) * A);
    const pts = eh => { const a = []; for (let r = R0; r <= R1 + 1e-9; r += 0.01) a.push(X(r) + ',' + Y(f(r, 0.2, eh))); return a.join(' '); };
    el('polyline', { points: pts(0.2), fill: 'none', stroke: 'var(--mute)', 'stroke-width': 3, 'stroke-dasharray': '6 5' }, svg);
    el('polyline', { points: pts(0.28), fill: 'none', stroke: '#0a5cff', 'stroke-width': 2.5 }, svg);
    if (A > 0) {
      tx(svg, X(1.29), Y(1.28) + 58, '上界放到 1.28，', { 'font-size': 12, fill: 'var(--blue)' });
      tx(svg, X(1.29), Y(1.28) + 75, '1.2–1.28 仍有梯度', { 'font-size': 12, fill: 'var(--blue)' });
      tx(svg, X(0.64), Y(0.95), '斜线段：有梯度', { 'font-size': 12, fill: 'var(--ink2)' });
    } else {
      tx(svg, X(0.62), Y(-0.8) - 10, '下界 0.8 不变', { 'font-size': 12, fill: 'var(--ink2)' });
      tx(svg, X(1.02), Y(-1.38), 'ρ 越大惩罚越重，不裁剪', { 'font-size': 12, fill: 'var(--ink2)' });
    }
  });
})();

/* ---------- 2.8 黄金难度区 ---------- */
(function () {
  const svg = $('#zoneSvg'); if (!svg) return;
  const C = [300, 118, 96, 88, 82, 76, 72, 90, 240], mx = 320;
  const X = k => 70 + k * 72, Y = v => 216 - v / mx * 170;
  el('rect', { x: X(1) - 6, y: 26, width: X(6) - X(1) + 52 + 12, height: 190, fill: 'var(--blue-s)' }, svg);
  tx(svg, (X(1) + X(6) + 52) / 2, 42, '可学区间：0.125 ≤ p̂ ≤ 0.75，RL 主力训练集', { 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, fill: 'var(--blue)' });
  C.forEach((c, k) => {
    const col = k === 0 ? 'var(--mute)' : k === 8 ? '#e6261f' : k === 7 ? 'var(--grey-s)' : '#0a5cff';
    el('rect', { x: X(k), y: Y(c), width: 52, height: 216 - Y(c), rx: 3, fill: col, 'fill-opacity': k === 0 ? .55 : 1, stroke: k === 7 ? 'var(--mute)' : 'none' }, svg);
    tx(svg, X(k) + 26, Y(c) - 6, String(c), { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--ink2)' });
    tx(svg, X(k) + 26, 234, k + '/8', { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink2)' });
  });
  tx(svg, X(0) + 26, 256, '挂起', { 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'var(--ink2)' });
  tx(svg, X(8) + 26, 256, '剔除', { 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'var(--red)' });
  tx(svg, X(7) + 26, 256, '少量保留', { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' });
  tx(svg, X(3.5) + 26, 256, '8 次里成功几次', { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' });
  const pts = []; for (let k = 0; k <= 8; k += 0.25) { const p = k / 8; pts.push((X(k) + 26) + ',' + (216 - 4 * p * (1 - p) * 140)); }
  el('polyline', { points: pts.join(' '), fill: 'none', stroke: '#ffb400', 'stroke-width': 3 }, svg);
  tx(svg, X(4) + 26, 216 - 140 - 8, 'p(1 − p)', { 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 700, fill: 'var(--amber)' });
})();
