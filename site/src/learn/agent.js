/* 第 3 章的三个动手实验：一条多轮轨迹的三种记录、前缀复用与 prefill 开销、最大轮数与截断。 */

/* ---------- 3.3 一条多轮轨迹在训练器眼里 ---------- */
(function () {
  const strip = $('#mkStrip'); if (!strip) return;
  const PROMPT = 1000;
  let view = 'src';
  const COL = { x: 'var(--grey-s)', a: '#0a5cff', o: '#ffb400' };
  function draw() {
    const K = +$('#mkK').value, A = +$('#mkA').value, O = +$('#mkO').value;
    $('#mkKV').textContent = K; $('#mkAV').textContent = A; $('#mkOV').textContent = O;
    const segs = [['x', PROMPT, '题面']];
    for (let k = 1; k <= K; k++) { segs.push(['a', A, 'a' + k]); if (k < K && O > 0) segs.push(['o', O, 'o' + k]); }
    const pol = K * A, env = (K - 1) * O, tot = PROMPT + pol + env;
    const fill = s => {
      if (view === 'src') return COL[s[0]];
      if (view === 'mask') return s[0] === 'a' ? 'var(--ink)' : 'var(--soft)';
      return s[0] === 'a' ? '#0a5cff' : s[0] === 'o' ? '#e6261f' : 'var(--soft)';
    };
    const ink = s => (view === 'src' && s[0] === 'a') || (view === 'mask' && s[0] === 'a') || (view === 'nomask' && s[0] !== 'x') ? '#fff' : (view === 'src' && s[0] === 'o' ? '#111' : 'var(--ink2)');
    strip.innerHTML = segs.map(s => {
      const lab = view === 'mask' ? (s[0] === 'a' ? '1' : '0') : s[2];
      return `<span style="flex:${s[1]} 1 0;background:${fill(s)};color:${ink(s)}" title="${s[2]} · ${s[1]} token">${s[1] / tot > 0.035 ? lab : ''}</span>`;
    }).join('');
    const key = {
      src: [['var(--grey-s)', '题面与模板'], ['#0a5cff', '模型写的（a）'], ['#ffb400', '工具返回（o）']],
      mask: [['var(--ink)', 'mask = 1：进梯度'], ['var(--soft)', 'mask = 0：只作上下文']],
      nomask: [['#0a5cff', '本该进梯度'], ['#e6261f', '错误地进了梯度'], ['var(--soft)', '题面（通常仍被 mask）']],
    }[view];
    $('#mkKey').innerHTML = key.map(k => `<span><i style="background:${k[0]};border:1px solid var(--line)"></i><em>${k[1]}</em></span>`).join('');
    const out = $('#mkOut');
    if (view === 'src') out.innerHTML = `这条轨迹共 <b>${tot.toLocaleString()}</b> 个 token：模型写的 ${pol.toLocaleString()}（${pct(pol / tot)}），工具返回 ${env.toLocaleString()}（${pct(env / tot)}），题面与模板 ${PROMPT.toLocaleString()}。不是模型写的 token 占 <b>${pct((tot - pol) / tot)}</b>。`;
    else if (view === 'mask') out.innerHTML = `mask 为 1 的只有 <b>${pol.toLocaleString()}</b> 个 token（${pct(pol / tot)}）。策略梯度只从这些位置来；其余 ${pct((tot - pol) / tot)} 的 token 模型要读，但不对它们求梯度。log q 也只在这些位置有意义，观测位置填 0 占位。`;
    else out.innerHTML = env ? `如果忘了 mask 观测，梯度里 <b>${pct(env / (pol + env))}</b> 的项来自工具返回。它们和模型自己的 token 一样被乘上轨迹的 advantage：高奖励轨迹里的工具输出被当成“该多写的内容”，模型被推着去模仿工具的输出。` : `工具返回长度为 0，忘不忘 mask 没有区别。把“每轮工具返回”拉大看看。`;
  }
  ['#mkK', '#mkA', '#mkO'].forEach(s => $(s).addEventListener('input', draw));
  const vb = $$('[data-mv]');
  vb.forEach(b => b.addEventListener('click', () => { view = b.dataset.mv; pressGroup(vb, b); draw(); }));
  draw();
})();

/* ---------- 3.4 前缀复用与 prefill 开销 ---------- */
(function () {
  const svg = $('#pfSvg'); if (!svg) return;
  const KMAX = 60, A = 300, KM = 40;
  const fmt = v => v >= 1e6 ? +(v / 1e6).toFixed(2) + 'M' : Math.round(v / 1e3) + 'k';
  function draw() {
    const P = +$('#pfP').value, O = +$('#pfO').value;
    $('#pfPV').textContent = P; $('#pfOV').textContent = O;
    const full = [], reuse = []; let f = 0, r = 0;
    for (let k = 1; k <= KMAX; k++) { f += P + (k - 1) * (A + O); r += k === 1 ? P : O; full.push(f); reuse.push(r); }
    clear(svg);
    const ymax = full[KMAX - 1], X = k => 80 + (k - 1) * (710 / (KMAX - 1)), Y = v => 220 - v / ymax * 190;
    const step = [1e4, 2e4, 5e4, 1e5, 2e5, 5e5, 1e6, 2e6, 5e6, 1e7].find(s => ymax / s <= 5);
    for (let v = 0; v <= ymax; v += step) { el('line', { x1: 80, x2: 790, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 72, Y(v) + 4, v ? fmt(v) : '0', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); }
    [1, 10, 20, 30, 40, 50, 60].forEach(k => tx(svg, X(k), 240, '第 ' + k + ' 轮', { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
    el('line', { x1: X(KM), x2: X(KM), y1: 24, y2: 220, stroke: 'var(--hl-edge)', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, svg);
    const path = (arr, col) => el('path', { d: arr.map((v, i) => (i ? 'L' : 'M') + X(i + 1).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''), fill: 'none', stroke: col, 'stroke-width': 2.6 }, svg);
    path(full, '#8a9099'); path(reuse, '#0a5cff');
    el('circle', { cx: X(KM), cy: Y(full[KM - 1]), r: 4.5, fill: '#8a9099' }, svg);
    el('circle', { cx: X(KM), cy: Y(reuse[KM - 1]), r: 4.5, fill: '#0a5cff' }, svg);
    el('rect', { x: 92, y: 16, width: 20, height: 4, fill: '#8a9099' }, svg); tx(svg, 118, 22, '每轮从头 prefill', { 'font-size': 12.5, fill: 'var(--ink)' });
    el('rect', { x: 250, y: 16, width: 20, height: 4, fill: '#0a5cff' }, svg); tx(svg, 276, 22, '复用前缀，只 prefill 新增观测', { 'font-size': 12.5, fill: 'var(--ink)' });
    const a = full[KM - 1], b = reuse[KM - 1];
    $('#pfOut').innerHTML = `到第 40 轮（黄色虚线），从头 prefill 累计 <b>${fmt(a)}</b> token，复用前缀累计 <b>${fmt(b)}</b>，相差 <b>${(a / b).toFixed(1)}</b> 倍。第 40 轮这一个请求的输入就有 ${fmt(P + 39 * (A + O))} token。（每轮模型输出按 ${A} token 计；它在解码时已经进了 KV cache，复用时不必再 prefill。）`;
  }
  ['#pfP', '#pfO'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 3.5 最大轮数与截断 ---------- */
(function () {
  const svg = $('#bgSvg'); if (!svg) return;
  const SIG = 0.6, OK = 0.7, NMAX = 70;
  function erf(x) { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; }
  const cdf = (x, med) => x <= 0 ? 0 : 0.5 * (1 + erf(Math.log(x / med) / (SIG * Math.SQRT2)));
  function draw() {
    const M = +$('#bgM').value, med = +$('#bgN').value;
    $('#bgMV').textContent = M; $('#bgNV').textContent = med;
    const pr = []; for (let n = 1; n <= NMAX; n++) pr.push(cdf(n, med) - cdf(n - 1, med));
    const trunc = 1 - cdf(M, med);
    clear(svg);
    const pmax = Math.max(...pr), bw = 710 / NMAX, X = n => 80 + (n - 1) * bw, Y = v => 210 - v / pmax * 175;
    el('line', { x1: 80, x2: 790, y1: 210, y2: 210, stroke: 'var(--ink2)' }, svg);
    pr.forEach((p, i) => { const n = i + 1; el('rect', { x: X(n) + 0.8, y: Y(p), width: bw - 1.6, height: Math.max(0, 210 - Y(p)), rx: 1.5, fill: n <= M ? '#0f8a7d' : '#e6261f', opacity: n <= M ? 0.85 : 0.75 }, svg); });
    [1, 10, 20, 30, 40, 50, 60, 70].forEach(n => tx(svg, X(n) + bw / 2, 230, n + ' 轮', { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
    const lx = X(M) + bw;
    el('line', { x1: lx, x2: lx, y1: 24, y2: 214, stroke: 'var(--ink)', 'stroke-width': 2 }, svg);
    const right = lx < 600;
    tx(svg, right ? lx + 8 : lx - 8, 40, '上限 ' + M + ' 轮', { 'text-anchor': right ? 'start' : 'end', 'font-size': 12.5, 'font-weight': 700, fill: 'var(--ink)' });
    tx(svg, right ? lx + 8 : lx - 8, 58, '右边被截断：' + pct(trunc), { 'text-anchor': right ? 'start' : 'end', 'font-size': 12, fill: '#c4392e' });
    const succ = OK * (1 - trunc), lost = OK * trunc;
    $('#bgOut').innerHTML = `上限 ${M} 轮、中位数 ${med} 轮：<b>${pct(trunc)}</b> 的轨迹被截断，成功率 <b>${pct(succ)}</b>。被截断的轨迹里，如果让它做完，有 70% 本来会成功，相当于每 100 条轨迹里有 <b>${(lost * 100).toFixed(1)}</b> 条“本来能对”的被记成 0 分。` +
      (trunc > 0.3 ? ` 截断已经是主要的失败来源：训练信号主要在说“快一点”，而不是“做对”。` : trunc < 0.03 ? ` 截断几乎不影响奖励，代价是少数长轨迹会拖住整批（第 8 章的长尾）。` : '');
  }
  ['#bgM', '#bgN'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();
