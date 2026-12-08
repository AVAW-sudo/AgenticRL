
/* ---------- 1.3 loss mask：三种模式 ---------- */
const MASK = [
  ['System', 800, 0, '系统提示 + 动作空间说明'], ['User', 60, 0, '任务描述'], ['截图', 1200, 0, '初始截图'], ['T1', 70, 1, 'T1 双击打开文件'],
  ['截图', 1200, 0, 'T1 之后的截图'], ['T2', 60, 2, 'T2 select_range（动作空间外）'], ['报错', 30, 0, 'INVALID_ACTION'], ['T3', 60, 1, 'T3 点名称框（被弹窗吞掉）'],
  ['截图', 1200, 0, 'T3 之后：弹窗'], ['T4', 50, 1, 'T4 关闭弹窗'], ['截图', 1200, 0, 'T4 之后的截图'], ['T5', 70, 2, 'T5 点偏到 C1'],
  ['截图', 1200, 0, 'T5 之后：名称框显示 C1'], ['T6', 50, 2, 'T6 覆盖 C1'], ['截图', 1200, 0, 'T6 之后：C1 变成“总价”'], ['T7', 90, 1, 'T7 发现并撤销'],
  ['截图 ×7', 8400, 0, 'T7–T13 之后的 7 张截图'], ['T8–T14', 470, 1, 'T8–T14 共 7 步']
];
function drawMask(mode) {
  const strip = $('#maskStrip'); if (!strip) return;
  clear(strip);
  let tot = 0, on = 0, gen = 0;
  MASK.forEach(([lab, n, k, full]) => {
    const s = document.createElement('span');
    s.textContent = lab; s.style.flex = (n / 100) + ' 1 0'; s.title = (full || lab) + '：约 ' + n.toLocaleString() + ' token';
    if (k === 1) s.className = 'l1';
    if (k === 2 && mode === 'rl') s.className = 'l1';
    if (k === 2 && mode === 'rlc') s.className = 'ln';
    strip.appendChild(s);
    tot += n; if (k) gen += n; if (k === 1 || (k === 2 && mode !== 'sft')) on += n;
  });
  const share = (on / tot * 100).toFixed(1);
  $('#maskOut').innerHTML = mode === 'sft'
    ? `<strong>SFT：T2、T5、T6 掩码为 0，但保留在上下文里。</strong>SFT 只有“提高概率”一个方向，对错误步算 loss 就是在教模型犯错；它们留在上下文里，是为了让 T7 的撤销有据可依。T3 动作正确，掩码为 1。参与 loss 的约 ${on.toLocaleString()} / ${tot.toLocaleString()} 个 token（${share}%），其余几乎全是截图。`
    : mode === 'rl'
      ? `<strong>RL（轨迹级优势）：所有生成的 token 掩码为 1，共享同一个正优势。</strong>这条轨迹最终成功了，GRPO 给它的每一步相同的正优势，T5 的点偏、T6 的覆盖也被一起强化。生成 token 只占整条序列的 ${(gen / tot * 100).toFixed(1)}%，但梯度全部来自它们。`
      : `<strong>RL（加步级信用分配）：T2、T5、T6 拿到负优势，其余为正。</strong>这需要第 6 部分的方法：T2 由 Harness 直接判违规；T5、T6 由验证脚本的分项和状态写入记录反向定位。轨迹整体成功，不代表其中每一步都该被强化。`;
}
const maskBtns = $$('[data-gm2]');
maskBtns.forEach(b => b.addEventListener('click', () => { pressGroup(maskBtns, b); drawMask(b.dataset.gm2); }));
drawMask('sft');

/* ---------- 2.4 定位奖励：命中 vs 高斯 ---------- */
const GOFF = [-22, -15, -9, -5, 4, 8, 14, 25];
function drawGround() {
  const svg = $('#gSvg'); if (!svg) return;
  const w = +$('#gw').value; $('#gwV').textContent = w + ' px';
  clear(svg);
  const sig = w / 2, R = 40;
  const X = d => 60 + (d + R) / (2 * R) * 640, Y = v => 180 - v * 150;
  el('rect', { x: X(-w / 2), y: 22, width: X(w / 2) - X(-w / 2), height: 158, fill: 'var(--blue-s)' }, svg);
  tx(svg, X(0), 16, '目标元素（宽 ' + w + ' px）', { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--blue)', 'font-weight': 700 });
  el('line', { x1: 60, x2: 700, y1: 180, y2: 180, stroke: 'var(--ink)' }, svg);
  [-40, -20, 0, 20, 40].forEach(d => { el('line', { x1: X(d), x2: X(d), y1: 180, y2: 185, stroke: 'var(--ink)' }, svg); tx(svg, X(d), 198, (d > 0 ? '+' : '') + d, { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }); });
  [0, 0.5, 1].forEach(v => tx(svg, 52, Y(v) + 4, v.toFixed(1), { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }));
  const hit = d => Math.abs(d) <= w / 2 ? 1 : 0, gau = d => Math.exp(-d * d / (2 * sig * sig));
  el('path', { d: `M${X(-R)} ${Y(0)}H${X(-w / 2)}V${Y(1)}H${X(w / 2)}V${Y(0)}H${X(R)}`, fill: 'none', stroke: '#0a5cff', 'stroke-width': 2.5 }, svg);
  const pts = []; for (let d = -R; d <= R; d += 0.5) pts.push(X(d) + ',' + Y(gau(d)));
  el('polyline', { points: pts.join(' '), fill: 'none', stroke: '#ffb400', 'stroke-width': 2.5 }, svg);
  GOFF.forEach(d => { el('line', { x1: X(d), x2: X(d), y1: 180, y2: Y(gau(d)), stroke: 'var(--mute)', 'stroke-dasharray': '2 3' }, svg); el('circle', { cx: X(d), cy: Y(gau(d)), r: 4, fill: '#ffb400' }, svg); el('circle', { cx: X(d), cy: 180, r: 4.5, fill: hit(d) ? '#0a5cff' : 'var(--paper)', stroke: '#0a5cff', 'stroke-width': 1.5 }, svg); });
  tx(svg, 700, 214, '点击位置相对元素中心的偏移（px）', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' });
  tx(svg, 66, 40, '— 命中奖励', { 'font-size': 12, fill: 'var(--blue)', 'font-weight': 700 }); tx(svg, 66, 58, '— 高斯奖励', { 'font-size': 12, fill: 'var(--amber)', 'font-weight': 700 });
  const sd = a => { const m = a.reduce((s, v) => s + v, 0) / a.length; return Math.sqrt(a.reduce((s, v) => s + (v - m) * (v - m), 0) / a.length); };
  const H = GOFF.map(hit), G = GOFF.map(gau), k = H.reduce((s, v) => s + v, 0);
  const verdict = k === 0 ? '<span class="neg">全部落在框外，组内优势全为 0，这道样本不产生任何梯度</span>' : k === 8 ? '<span class="neg">全部落在框内，组内优势全为 0，模型学不到“往中心靠”</span>' : '组内有方差，可以学习';
  $('#gOut').innerHTML = `<strong>命中奖励</strong>：8 个点里 ${k} 个命中，组内标准差 ${sd(H).toFixed(3)}，${verdict}。<br><strong>高斯奖励</strong>：组内标准差 ${sd(G).toFixed(3)}，离中心越近奖励越高；元素再宽或再窄，组内都仍有方差，梯度不会消失。`;
}
const gw = $('#gw'); if (gw) { gw.addEventListener('input', drawGround); drawGround(); }

/* ---------- 2.5 经验回放 ---------- */
function drawReplay(mode) {
  const box = $('#rpBars'); if (!box) return;
  const R = [0, 0, 0, 0, 0, 0, 0, mode === 'on' ? 1 : 0];
  const m = R.reduce((a, b) => a + b, 0) / 8, A = R.map(r => r - m);
  box.innerHTML = R.map((r, i) => `<div class="r"><span>τ<sub>${i + 1}</sub>　R = ${r}${i === 7 && mode === 'on' ? '（回放）' : ''}</span><div class="dv"><i class="${A[i] >= 0 ? 'p' : 'n'}" style="width:${Math.abs(A[i]) * 50}%"></i></div><span class="v">${sgn(A[i], 3)}</span></div>`).join('');
  $('#rpOut').innerHTML = mode === 'on'
    ? '组均值变为 0.125。回放的成功轨迹拿到 +0.875，把它的每一步推高；7 条失败轨迹各拿到 −0.125，把“当前策略在这道题上的常见走法”轻微压低。这道题第一次产生了梯度。回放轨迹来自旧策略，需要按它被采样时的策略版本计算重要性比率。'
    : '8 条全失败，组内优势全为 0。Dynamic Sampling 会把这一组丢掉补采；如果这道题对当前模型太难，补采多少次结果都一样，这道题永远进不了训练。';
}
const rpBtns = $$('[data-rp]');
rpBtns.forEach(b => b.addEventListener('click', () => { pressGroup(rpBtns, b); drawReplay(b.dataset.rp); }));
drawReplay('off');

/* ---------- 2.8 Turn-level GAE ---------- */
const GAE = [
  ['T5 点偏，选中 C1', 0.62], ['T6 输入，覆盖了 C1', 0.45], ['T7 撤销，C1 恢复', 0.28],
  ['T8–T9 写入 D1、D2', 0.66], ['T10–T13 填充并保存', 0.84], ['T14 finished()，验证通过', 0.95]
];
function drawGAE() {
  const tb = $('#gaeTab tbody'); if (!tb) return;
  const g = +$('#gG').value, l = +$('#gL').value;
  $('#gGv').textContent = g.toFixed(2); $('#gLv').textContent = l.toFixed(2);
  const K = GAE.length, r = GAE.map((_, k) => k === K - 1 ? 1 : 0), d = [], A = new Array(K).fill(0);
  for (let k = 0; k < K; k++) d[k] = r[k] + g * (k + 1 < K ? GAE[k + 1][1] : 0) - GAE[k][1];
  for (let k = K - 1; k >= 0; k--) A[k] = d[k] + (k + 1 < K ? g * l * A[k + 1] : 0);
  const m = Math.max(...A.map(Math.abs), 1e-6);
  tb.innerHTML = GAE.map((row, k) => `<tr><td>${k + 1}</td><td>${row[0]}</td><td class="n">${row[1].toFixed(2)}</td><td class="n">${r[k]}</td><td class="n">${num(d[k], 3)}</td><td class="n"><strong>${num(A[k], 3)}</strong></td><td><div class="dv"><i class="${A[k] >= 0 ? 'p' : 'n'}" style="width:${Math.abs(A[k]) / m * 50}%"></i></div></td></tr>`).join('');
  labelStack($('#gaeTab'));
  const best = A.indexOf(Math.max(...A));
  const neg = [0, 1].filter(k => A[k] < 0).map(k => GAE[k][0].split(' ')[0]);
  $('#gaeOut').innerHTML = `当前 γλ = ${(g * l).toFixed(3)}。优势最大的是“${GAE[best][0]}”（${num(A[best], 3)}）。` +
    (neg.length === 2 ? `T5、T6 的优势为负：Critic 在它们之后明显下调了预期，这个下调没有被后面的成功完全抵消。` : `T5、T6 的优势${neg.length ? '只有 ' + neg.join('、') + ' 为负' : '都为正'}：λ 越大，A<sub>k</sub> 越接近“终局回报 − 当时预期”，而这条轨迹最后被救回来了，后面的成功沿 γλ 传回，盖过了它们当步的负值。`) +
    `<br>λ 越小，每一步的优势越接近它自己造成的价值变化 δ<sub>k</sub>，分得越清楚，但也越依赖 Critic 估得准；λ = 1 退化为蒙特卡洛回报减基线。朴素 GRPO 则给这 6 步完全相同的优势。`;
}
['#gG', '#gL'].forEach(s => { const n = $(s); if (n) n.addEventListener('input', drawGAE); });
drawGAE();

/* ---------- 3.2 甘特图（单位：分钟） ---------- */
const GT = 40, GP = 12;
const WORK = [
  [2.4, 5, 3.6, 6, 4.4, 8, 3, 4, 3.6], [3.6, 4.4, 7, 3, 5.6, 4, 6, 5], [5, 3, 4, 8, 3.6, 4.4, 6, 4], [6, 5.6, 3, 4.4, 7, 3.6, 5, 4],
  [4.4, 8, 3.6, 5, 3, 6, 4.4, 4], [8, 3.6, 4.4, 3, 6, 5, 4, 4], [3, 6, 5, 3.6, 4.4, 7, 4, 5], [36, 4]
];
const VCOL = ['#0a5cff', '#7aa7ff', '#00a05a', '#ffb400'];
const VNAME = ['θ<sub>k</sub>', 'θ<sub>k+1</sub>', 'θ<sub>k+2</sub>', 'θ<sub>k+3</sub>'];
function gbar(tk, s, e, col, extra) {
  const i = document.createElement('i');
  i.style.left = (s / GT * 100) + '%'; i.style.width = ((e - s) / GT * 100) + '%'; i.style.background = col;
  if (extra && extra.sep) i.className = 'sep';
  if (extra && extra.stale) i.style.boxShadow = 'inset 0 0 0 2px #e6261f';
  if (extra && extra.title) i.title = extra.title;
  tk.appendChild(i);
}
function grow(g, lab) { const r = document.createElement('div'); r.className = 'row'; r.innerHTML = `<span>${lab}</span><div class="tk"></div>`; g.appendChild(r); return $('.tk', r); }
const f1 = v => (Math.round(v * 10) / 10).toLocaleString();
function drawGantt(mode) {
  const g = $('#gantt'); if (!g) return;
  clear(g);
  let busy = 0, staleNote = '';
  const RO = 36;
  if (mode === 'sync') {
    WORK.forEach((w, i) => { const tk = grow(g, 'VM ' + (i + 1)); gbar(tk, 0, w[0], VCOL[0], { title: w[0] + ' 分钟' }); gbar(tk, RO, GT, 'var(--ink)', { title: '训练' }); busy += w[0]; });
    $('#gkey').innerHTML = `<span><i style="background:#0a5cff"></i><em>rollout（θ<sub>k</sub>）</em></span><span><i style="background:var(--ink)"></i>训练</span><span><i style="background:repeating-linear-gradient(135deg,var(--grey-s) 0 4px,transparent 4px 7px)"></i>空转</span>`;
    $('#gout').innerHTML = `rollout 阶段（0–${RO} 分钟）8 台虚拟机的有效工作时间合计 ${f1(busy)} 分钟，占 8 × ${RO} = ${8 * RO} 分钟的 <strong>${pct(busy / (8 * RO))}</strong>。其余时间都在等 VM 8 上那条 ${RO} 分钟的长尾：一条卡在死循环里、直到步数上限才结束的失败轨迹。等它结束，所有卡再一起切去训练。`;
  } else {
    const tr = grow(g, 'trainer');
    [[0, GP - 0.4], [GP, 2 * GP - 0.4], [2 * GP, 3 * GP - 0.4], [3 * GP, GT]].forEach(([s, e], k) => gbar(tr, s, e, 'var(--ink)', { sep: k > 0, title: '训练，产出 θk+' + (k + 1) }));
    WORK.forEach((w, i) => {
      const tk = grow(g, 'VM ' + (i + 1));
      let t = 0, first = true;
      for (const dur of w) {
        if (t >= GT) break;
        const s = t, e = Math.min(GT, t + dur);
        if (mode === 'async') {
          const v = Math.min(3, Math.floor(s / GP)), vEnd = Math.min(3, Math.floor(Math.min(e, GT - 0.01) / GP));
          const stale = vEnd - v;
          gbar(tk, s, e, VCOL[v], { sep: !first, stale: stale > 2, title: `${dur} 分钟，采样版本 θk+${v}，结束时已落后 ${stale} 版` });
          if (stale > 2) staleNote = `VM ${i + 1} 的 ${dur} 分钟轨迹从 θ<sub>k</sub> 开始采样，结束时训练侧已经到 θ<sub>k+${vEnd}</sub>，陈旧度 ${stale} 超过常见的上限 η = 2（红框），只能丢弃或做重要性修正。`;
        } else {
          let a = s, piece = 0;
          while (a < e) { const b = Math.min(e, (Math.floor(a / GP) + 1) * GP); gbar(tk, a, b, VCOL[Math.min(3, Math.floor(a / GP))], { sep: !first || piece > 0, title: piece ? '在步边界换上新权重续跑' : dur + ' 分钟' }); a = b; piece++; }
        }
        busy += e - s; t = e; first = false;
      }
    });
    $('#gkey').innerHTML = VNAME.map((n, k) => `<span><i style="background:${VCOL[k]}"></i><em>${n} 采样</em></span>`).join('') + `<span><i style="background:var(--ink)"></i>训练</span>` + (mode === 'async' ? `<span><i style="background:var(--paper);box-shadow:inset 0 0 0 2px #e6261f"></i>超过陈旧度上限</span>` : '');
    $('#gout').innerHTML = mode === 'async'
      ? `推理池与训练池分开，虚拟机一直在跑，${GT} 分钟内利用率 <strong>${pct(busy / (8 * GT))}</strong>。代价是 off-policy：每 ${GP} 分钟更新一次权重，颜色表示采样时的版本。${staleNote}`
      : `每到权重更新点（${GP} / ${2 * GP} / ${3 * GP} 分钟），未完成的轨迹在下一步开始前换上新权重继续跑，不需要中断正在生成的 token。利用率同样约 <strong>${pct(busy / (8 * GT))}</strong>，VM 8 的长轨迹被切成 4 段，每段都用当时最新的权重，版本滞后不超过 1。新的代价：一条轨迹由多个版本拼成，必须逐步记录行为策略的版本与概率（3.3、4.8）。`;
  }
}
const gBtns = $$('[data-gm]');
gBtns.forEach(b => b.addEventListener('click', () => { pressGroup(gBtns, b); drawGantt(b.dataset.gm); }));
drawGantt('sync');

/* ---------- 4.5 截图高水位折叠 ---------- */
(function () {
  const svg = $('#wmSvg'); if (!svg) return;
  const N = 24, HI = 8, LO = 3;
  const A = [], fold = [], B = [];
  let k = 0;
  for (let t = 0; t < N; t++) {
    let f = false;
    if (k >= HI) { k = LO - 1; f = true; }
    k += 1; A.push(k); fold.push(f); B.push(Math.min(t + 1, LO));
  }
  const X = t => 50 + (t + 0.5) * (690 / N), Y = v => 190 - v / 10 * 170;
  [0, 2, 4, 6, 8, 10].forEach(v => { el('line', { x1: 50, x2: 740, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 44, Y(v) + 4, String(v), { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
  el('line', { x1: 50, x2: 740, y1: Y(HI), y2: Y(HI), stroke: '#e6261f', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }, svg);
  tx(svg, 56, Y(HI) - 6, '高水位：8 张', { 'font-size': 12, fill: 'var(--red)', 'font-weight': 700 });
  el('polyline', { points: B.map((v, t) => X(t) + ',' + Y(v)).join(' '), fill: 'none', stroke: 'var(--mute)', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, svg);
  el('polyline', { points: A.map((v, t) => X(t) + ',' + Y(v)).join(' '), fill: 'none', stroke: '#0a5cff', 'stroke-width': 2.5 }, svg);
  A.forEach((v, t) => el('circle', { cx: X(t), cy: Y(v), r: fold[t] ? 5 : 3, fill: fold[t] ? '#ffb400' : '#0a5cff' }, svg));
  for (let t = 0; t < N; t++) if (t % 3 === 0 || t === N - 1) tx(svg, X(t), 210, 'T' + (t + 1), { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' });
  tx(svg, 54, 16, '上下文中保留的截图张数', { 'font-size': 12, fill: 'var(--mute)' });
  tx(svg, X(13), Y(LO) + 18, '滑动窗口：始终 3 张，但每步都在改历史', { 'font-size': 11.5, fill: 'var(--ink2)', 'text-anchor': 'middle' });
  const ca = $('#wmA'), cb = $('#wmB');
  let hitA = 0, missB = 0;
  for (let t = 0; t < N; t++) {
    const i = document.createElement('i'); if (fold[t]) i.className = 'f'; else hitA++; i.title = 'T' + (t + 1) + (fold[t] ? '：批量折叠，重算一次' : '：前缀命中'); ca.appendChild(i);
    const j = document.createElement('i'); if (t >= LO) { j.className = 'm'; missB++; } j.title = 'T' + (t + 1) + (t >= LO ? '：最早的截图被换成文字，重算' : '：前缀命中'); cb.appendChild(j);
  }
  $('#wmOut').innerHTML = `高水位批量折叠：24 步里只有 <strong>${N - hitA}</strong> 步（T${fold.map((f, t) => f ? t + 1 : 0).filter(Boolean).join('、T')}）需要重算前缀，其余 ${hitA} 步全部命中。滑动窗口：从第 4 步起每一步都在改历史，<strong>${missB}</strong> 步需要重算，每次约 3 张截图（约 3,600 个视觉 token）加其后的全部文本。批量折叠的代价是上下文峰值更高（8 张截图约 9,600 个视觉 token）。`;
})();
