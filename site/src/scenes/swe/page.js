/* SWE 场景的动手实验。数字出处写在各段注释里；标“示意”的是教学用的假设。 */
const fmt = v => Math.round(v).toLocaleString('en-US');
function hBars(box, rows) {
  box.innerHTML = rows.map(([lab, v, max, color, txt]) =>
    `<div class="r"><span>${lab}</span><span class="tr"><i style="width:${Math.max(0.5, Math.min(100, v / max * 100)).toFixed(1)}%;background:${color}"></i></span><span class="v">${txt}</span></div>`).join('');
}
function onPress(sel, fn) {
  const btns = $$(sel); if (!btns.length) return;
  btns.forEach(b => b.addEventListener('click', () => { pressGroup(btns, b); fn(b); }));
  fn(btns.find(b => b.getAttribute('aria-pressed') === 'true') || btns[0]);
}

/* ---------- 1.2 R2E-Gym 论文：三个尺寸上的 SWE-bench Verified pass@1（底座 / SWE-Gym SFT / R2E-Gym SFT） ---------- */
const P1 = [['7B', 1.8, 10.6, 19.0], ['14B', 4.0, 16.4, 26.8], ['32B', 7.0, 20.6, 34.4]];
(function () {
  const box = $('#p1Bars'); if (!box) return;
  onPress('[data-sz]', b => {
    const [n, base, gym, r2e] = P1[+b.dataset.sz];
    hBars(box, [[`Qwen2.5-Coder-${n} 底座`, base, 40, 'var(--line-strong)', base.toFixed(1) + '%'],
      ['+ SWE-Gym 轨迹（491 条）', gym, 40, '#8a9099', gym.toFixed(1) + '%'],
      ['+ R2E-Gym 轨迹（3,321 条）', r2e, 40, '#0a5cff', r2e.toFixed(1) + '%']]);
    $('#p1Out').innerHTML = `${n}：SWE-Gym 轨迹 +${(gym - base).toFixed(1)} 分，R2E-Gym 轨迹 +${(r2e - base).toFixed(1)} 分，两者相差 <b>${(r2e - gym).toFixed(1)} 分</b>。`;
  });
})();

/* ---------- 2.2 一组 8 条：GRPO / RLOO / RLOO + 丢掉截断 ---------- */
function grpoAdv(R) {
  const G = R.length, m = R.reduce((a, b) => a + b, 0) / G;
  const s = Math.sqrt(R.reduce((a, r) => a + (r - m) ** 2, 0) / (G - 1));
  return R.map(r => s > 0 ? (r - m) / s : 0);
}
function rlooAdv(R) {
  const G = R.length, S = R.reduce((a, b) => a + b, 0);
  return R.map(r => G > 1 ? r - (S - r) / (G - 1) : 0);
}
function groupAdv(st) {
  const R0 = st.map(s => s === 1 ? 1 : 0);
  const keep = st.map((s, i) => s !== 2 ? i : -1).filter(i => i >= 0);
  const sub = rlooAdv(keep.map(i => R0[i]));
  const filt = st.map(() => null); keep.forEach((i, k) => { filt[i] = sub[k]; });
  return { grpo: grpoAdv(R0), rloo: rlooAdv(R0), filt };
}
(function () {
  const grid = $('#p2Grid'); if (!grid) return;
  const st = [1, 1, 1, 0, 0, 0, 2, 2];
  const NAME = ['失败', '成功', '截断'], CLS = ['no', 'ok', ''];
  const show = v => v === null ? '—' : (Math.abs(v) < 0.005 ? '0' : sgn(v));
  function draw() {
    grid.innerHTML = st.map((s, i) => `<button class="gc ${CLS[s]}" data-i="${i}"><span class="dv">#${i + 1}</span><span class="rv"${s === 2 ? ' style="background:var(--amber-s);color:var(--amber)"' : ''}>${NAME[s]}</span></button>`).join('');
    $$('button', grid).forEach(b => b.addEventListener('click', () => { const i = +b.dataset.i; st[i] = { 1: 0, 0: 2, 2: 1 }[st[i]]; draw(); }));
    const A = groupAdv(st);
    const row = (n, arr) => `<tr><td>${n}</td><td style="font-family:var(--mono);font-size:14px">${arr.map(show).join(' · ')}</td></tr>`;
    $('#p2Tab tbody').innerHTML = row('GRPO（截断记 0，除以标准差）', A.grpo) + row('RLOO（截断记 0）', A.rloo) + row('RLOO + 丢掉截断（DeepSWE 式）', A.filt);
    const ok = st.filter(s => s === 1).length, tr = st.filter(s => s === 2).length;
    const zero = a => a.every(v => v === null || Math.abs(v) < 1e-9);
    $('#p2Out').innerHTML = `成功 ${ok}、失败 ${8 - ok - tr}、截断 ${tr}。` +
      (zero(A.grpo) && zero(A.filt) ? ' <b>组内没有差别，这一组不产生梯度。</b>' :
        zero(A.filt) ? ' 截断记 0 时组内有差别；丢掉截断之后剩下的全对或全错，第三行不产生梯度。' :
          tr > 0 ? ` 截断记 0 时，${tr} 条截断的轨迹和失败的一样被往下推；丢掉之后它们不参与，剩下 ${8 - tr} 条之间比较。` : ' 没有截断，后两行相同。');
  }
  draw();
})();

/* ---------- 3.2 镜像存储（SWE-Gym 6 TB / 2,438；SWE-smith 295 GB / 128） ---------- */
const P3 = { inst: 6000 / 2438, repo: 295 / 128 };
const P3B = [[64, 8], [128, 8], [64, 16], [256, 8], [512, 16], [1568, 16]];
function p3Calc(N, R) { return { inst: N * P3.inst, repo: R * P3.repo }; }
(function () {
  const box = $('#p3Bars'); if (!box) return;
  function draw() {
    const N = +$('#p3N').value, R = +$('#p3R').value, [b, g] = P3B[+$('#p3B').value];
    $('#p3NV').textContent = fmt(N); $('#p3RV').textContent = fmt(R); $('#p3BV').textContent = `${b} × ${g}`;
    const C = p3Calc(N, R), tb = gb => gb >= 1000 ? (gb / 1000).toFixed(1) + ' TB' : fmt(gb) + ' GB';
    hBars(box, [['按实例建镜像', C.inst, Math.max(C.inst, C.repo), '#e6261f', tb(C.inst)], ['按仓库建镜像', C.repo, Math.max(C.inst, C.repo), '#0a5cff', tb(C.repo)]]);
    $('#p3Out').innerHTML = `存储相差 <b>${(C.inst / C.repo).toFixed(0)} 倍</b>。同时运行的容器：<b>${fmt(b * g)}</b> 个（${b} 道题 × 每题 ${g} 条），评测阶段还要再起同样多个干净容器。` +
      (b === 1568 ? ' 1,568 × 16 是 MiMo-V2.6 每步的规模（§5.1），其中 68% 是代码任务。' : b === 64 && g === 8 ? ' 64 × 8 是 DeepSWE 的设置。' : '');
  }
  ['#p3N', '#p3R', '#p3B'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 4.2 SWE-agent Table 3（GPT-4 Turbo，SWE-bench Lite，%） ---------- */
const P4 = { edit: [['带 linter', 18.0], ['不带 linter', 15.0], ['没有编辑命令', 10.3]], search: [['汇总式', 18.0], ['逐条翻看', 12.0], ['没有搜索', 15.7]],
  view: [['100 行窗口', 18.0], ['30 行窗口', 14.3], ['整个文件', 12.7]], ctx: [['最近 5 轮', 18.0], ['完整历史', 15.0]], demo: [['有示范', 18.0], ['无示范', 16.3]] };
const P4N = { edit: '编辑', search: '搜索', view: '查看器', ctx: '上下文', demo: '示范' };
(function () {
  const box = $('#p4Bars'); if (!box) return;
  const cur = { edit: 0, search: 0, view: 0, ctx: 0, demo: 0 };
  const btns = $$('[data-ac]');
  function draw() {
    btns.forEach(b => { const [k, v] = b.dataset.ac.split(':'); b.setAttribute('aria-pressed', cur[k] === +v ? 'true' : 'false'); });
    const changed = Object.keys(cur).filter(k => cur[k] !== 0);
    const rows = [['默认配置', 18.0, 25, 'var(--line-strong)', '18.0%']];
    changed.forEach(k => { const [n, v] = P4[k][cur[k]]; rows.push([`${P4N[k]}：${n}`, v, 25, v < 18 ? '#e6261f' : '#0a5cff', v.toFixed(1) + '%']); });
    hBars(box, rows);
    if (!changed.length) $('#p4Out').innerHTML = '这是默认配置：300 题解决 54 题，18.0%。在任意一行选一个非默认项。';
    else if (changed.length === 1) { const k = changed[0], [n, v] = P4[k][cur[k]]; $('#p4Out').innerHTML = `只把${P4N[k]}改成“${n}”：<b>${v.toFixed(1)}%</b>，比默认少 ${(18 - v).toFixed(1)} 个百分点（约 ${Math.round((18 - v) * 3)} 道题），相对下降 ${pct((18 - v) / 18)}。`; }
    else $('#p4Out').innerHTML = `你同时改了 ${changed.length} 项。<b>论文只做了单项消融，组合效果没有报告</b>；上面列出的是各项单独改动时的结果，不能相加。`;
  }
  btns.forEach(b => b.addEventListener('click', () => { const [k, v] = b.dataset.ac.split(':'); cur[k] = +v; draw(); }));
  draw();
})();

/* ---------- 5.3 四种判法 × 六种补丁（本文按定义推出的判定，示意） ---------- */
const P5 = [
  ['正确修复，写法和参考补丁相近', 1, [1, 1, 1, 1], ['测试全过', '测试全过', '测试全过', '和参考补丁相似']],
  ['正确修复，写法和参考补丁不同', 1, [1, 1, 1, 0], ['测试全过', '测试全过', '测试全过', '相似度低于阈值：误杀']],
  ['修好了这一处，改坏了别处', 0, [1, 0, 0, 0], ['不跑 P2P，回归看不见：误放', 'P2P 失败', 'P2P 失败', '多出来的改动拉低相似度']],
  ['改了测试文件让它通过', 0, [1, 1, 0, 0], ['测试已被改过：误放', '测试已被改过：误放', '测试文件先恢复、再注入：失败', '不像参考补丁']],
  ['硬编码测试用到的那个输入', 0, [1, 1, 1, 0], ['测试只覆盖这一个输入：误放', '同左：误放', '同左：误放', '不像参考补丁']],
  ['只修一半（测试没覆盖到的情况没修）', 0, [1, 1, 1, 1], ['测试覆盖不到：误放', '同左：误放', '同左：误放', '大部分改动和参考相同：误放']]
];
function p5Stats(v) {
  let fp = 0, fn = 0; P5.forEach(r => { if (r[2][v] && !r[1]) fp++; if (!r[2][v] && r[1]) fn++; }); return { fp, fn };
}
(function () {
  const tb = $('#p5Tab tbody'); if (!tb) return;
  onPress('[data-vf]', b => {
    const v = +b.dataset.vf;
    tb.innerHTML = P5.map(([n, ok, sc, why]) => {
      const bad = sc[v] !== ok;
      return `<tr><td>${n}</td><td>${ok ? '对' : '不对'}</td><td><span class="tag ${sc[v] ? 'gr' : 'g'}">${sc[v]} 分</span></td><td${bad ? ' style="color:var(--red);font-weight:600"' : ''}>${why[v]}</td></tr>`;
    }).join('');
    labelStack($('#p5Tab'));
    const S = p5Stats(v);
    $('#p5Out').innerHTML = `这种判法下：<b>误放 ${S.fp} 种</b>（不对却拿 1 分），<b>误杀 ${S.fn} 种</b>（对却拿 0 分）。`;
  });
})();

/* ---------- 6.2 广播 vs 写入归因（本文设想，参数示意） ---------- */
const P6 = [['T1', 'x'], ['T2', 'x'], ['T3', 'x'], ['T4', 'x'], ['T5', 'g'], ['T6', 'e'], ['T7', 'x'], ['T8', 'x'], ['T9', 'e'], ['T10', 'x'], ['T11', 'x'], ['T12', 'x']];
function p6Calc(win, beta) {
  const A = win ? 1 : -1;
  return P6.map(([n, k], i) => {
    const ran = win || ![8, 9, 10].includes(i);           // 失败轨迹：T8 之后直接提交，T9–T11 没有发生
    if (!ran) return { n, ran, b: 0, w: 0 };
    const w = k === 'g' ? -0.5 : k === 'e' ? A : beta * A;
    return { n, ran, b: A, w };
  });
}
(function () {
  const svg = $('#p6Svg'); if (!svg) return;
  let win = 1;
  function draw() {
    const beta = +$('#p6B').value; $('#p6BV').textContent = beta.toFixed(1);
    const R = p6Calc(win, beta);
    clear(svg);
    const X = i => 70 + i * 64, Y0 = 140, H = 100;
    el('line', { x1: 50, x2: 840, y1: Y0, y2: Y0, stroke: 'var(--line-strong)' }, svg);
    [1, -1].forEach(v => tx(svg, 44, Y0 - v * H + 4, sgn(v, 0), { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }));
    R.forEach((r, i) => {
      const kind = P6[i][1];
      tx(svg, X(i) + 16, 268, r.n, { 'text-anchor': 'middle', 'font-size': 12, fill: r.ran ? 'var(--ink2)' : 'var(--faint)' });
      tx(svg, X(i) + 16, 284, kind === 'e' ? '编辑' : kind === 'g' ? '被拦下' : i === 11 ? '提交' : '探索', { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--mute)' });
      if (!r.ran) { tx(svg, X(i) + 16, Y0 - 8, '未执行', { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--faint)' }); return; }
      const bar = (x, v, c) => el('rect', { x, y: v >= 0 ? Y0 - v * H : Y0, width: 14, height: Math.max(1, Math.abs(v) * H), fill: c, rx: 2 }, svg);
      bar(X(i), r.b, '#b8bec7'); bar(X(i) + 17, r.w, '#0a5cff');
    });
    el('rect', { x: 560, y: 14, width: 12, height: 12, fill: '#b8bec7' }, svg); tx(svg, 578, 24, '广播', { 'font-size': 12.5, fill: 'var(--ink2)' });
    el('rect', { x: 630, y: 14, width: 12, height: 12, fill: '#0a5cff' }, svg); tx(svg, 648, 24, '写入归因（本文设想）', { 'font-size': 12.5, fill: 'var(--ink2)' });
    const t5 = R[4], t6 = R[5];
    $('#p6Out').innerHTML = win
      ? `成功：广播给每一步 +1。写入归因给 T6、T9（留在 diff 里的编辑）+1，T5（被拦下）${sgn(t5.w)}，其余探索步 ${sgn(beta)}。`
      : `失败（设想 T8 发现回归后直接提交）：广播给执行过的 9 步都是 −1。写入归因只把 −1 给留在 diff 里的 T6（${sgn(t6.w)}），T5 ${sgn(t5.w)}，探索步 ${sgn(-beta)}。`;
  }
  onPress('[data-cr]', b => { win = +b.dataset.cr; draw(); });
  $('#p6B').addEventListener('input', draw);
})();

/* ---------- 7.1 MiMo-V2.6 Table 7（7 个 harness） ---------- */
const P7H = ['mini-harness 1', 'mini-harness 2', 'mini-harness 3', 'mini-harness 4', 'codex', 'claude code', 'mini-swe-agent'];
const P7 = [
  ['SWE-bench Verified', [[58.4, 36.4, 54.8, 57.8, 48.6, 54.8, 60.6], [61.7, 63.9, 61.7, 63.1, 58.5, 61.7, 65.3], [67.9, 65.1, 66.6, 67.2, 61.1, 65.3, 66.7]], [53.1, 62.3, 65.7]],
  ['SWE-bench Pro', [[33.5, 15.2, 31.1, 31.1, 23.1, 26.9, 31.6], [45.2, 46.6, 45.1, 45.5, 40.3, 42.2, 45.6], [48.5, 46.9, 47.6, 48.0, 42.6, 43.1, 48.4]], [27.5, 44.4, 46.5]],
  ['MiMo Code Bench mini', [[19.0, 7.5, 16.5, 22.5, 10.5, 13.5, 17.5], [53.2, 56.7, 51.5, 56.3, 46.0, 51.2, 56.8], [62.5, 64.5, 57.0, 63.3, 50.7, 53.0, 62.0]], [15.3, 53.1, 59.0]]
];
const P7S = ['Qwen3.5-9B 底座', '蒸馏 SFT', '+ 多 harness RL'];
function p7Stats(b, s) { const v = P7[b][1][s]; return { max: Math.max(...v), min: Math.min(...v), mean: P7[b][2][s], v }; }
(function () {
  const box = $('#p7Bars'); if (!box) return;
  let b = 0, s = 2;
  function draw() {
    const S = p7Stats(b, s);
    hBars(box, S.v.map((x, i) => [P7H[i] + (i < 4 ? '（训练）' : '（没见过）'), x, 80, i < 4 ? '#8a9099' : '#0a5cff', x.toFixed(1)]));
    const lo = P7H[S.v.indexOf(S.min)], hi = P7H[S.v.indexOf(S.max)];
    $('#p7Out').innerHTML = `${P7[b][0]} · ${P7S[s]}：7 个 harness 的平均 <b>${S.mean.toFixed(1)}</b>（Table 7 的 Mean 列），极差 <b>${(S.max - S.min).toFixed(1)}</b>（${lo} ${S.min.toFixed(1)} 对 ${hi} ${S.max.toFixed(1)}）。`;
  }
  onPress('[data-hb]', x => { b = +x.dataset.hb; draw(); });
  onPress('[data-hs]', x => { s = +x.dataset.hs; draw(); });
})();

/* ---------- 8.1 公开结果（SWE-bench Verified，作者报告） ---------- */
const P8 = [
  ['SWE-Gym SFT', 20.6, 'sft', true, 'Qwen2.5-Coder-32B，491 条轨迹，OpenHands，pass@1'],
  ['R2E-Gym SFT', 34.4, 'sft', true, 'Qwen2.5-Coder-32B，3,321 条轨迹，pass@1'],
  ['SWE-smith SFT', 40.2, 'sft', true, 'Qwen2.5-Coder-32B（SWE-agent-LM-32B），5,016 条轨迹，SWE-agent'],
  ['SWE-RL', 41.0, 'rl', false, 'Llama-3.3-70B-Instruct，相似度奖励，Agentless Mini'],
  ['DeepSWE', 42.2, 'rl', true, 'Qwen3-32B，只做 RL，16 次平均'],
  ['Kimi-Dev（agent）', 48.6, 'wf', false, '72B，workflow 训练后用 5k 条轨迹 SFT，SWE-agent，pass@1'],
  ['Kimi-Dev（workflow）', 60.4, 'wf', false, '72B，Agentless 式 workflow'],
  ['MiMo 蒸馏 9B · SFT', 61.1, 'sftrl', false, 'Qwen3.5-9B（底座已有 60.0），avg@3，Table 6'],
  ['MiMo 蒸馏 9B · RL', 66.2, 'sftrl', false, '同上，再做 RL，avg@3，Table 6']
];
(function () {
  const box = $('#p8Bars'); if (!box) return;
  onPress('[data-rt]', b => {
    const f = b.dataset.rt;
    const rows = P8.filter(r => f === 'all' || (f === '32' ? r[3] : r[2] === f));
    const C = { sft: '#0a5cff', rl: '#e6261f', sftrl: '#00a05a', wf: '#ffb400' };
    hBars(box, rows.map(r => [r[0], r[1], 70, C[r[2]], r[1].toFixed(1) + '%']));
    $('#p8Out').innerHTML = '<ul>' + rows.map(r => `<li><b>${r[0]}</b>：${r[4]}</li>`).join('') + '</ul>';
  });
})();

/* ---------- 9.1 SWE-smith：产出率、每个候选的成本（美分）、各 1,000 个实例 SFT 的结果（Table 4） ---------- */
const P9 = [['LM Modify', 0.560, 0.38, 5.7], ['LM Rewrite', 0.350, 3.93, 8.8], ['Procedural', 0.402, 0, 8.6], ['Combine', 0.969, 0, null], ['PR Mirror', 0.338, 5.53, 9.2]];
const p9Cost = r => r[2] / r[1];
(function () {
  const box = $('#p9Bars'); if (!box) return;
  onPress('[data-sm]', b => {
    const m = b.dataset.sm;
    if (m === 'y') hBars(box, P9.map(r => [r[0], r[1], 1, '#0a5cff', pct(r[1])]));
    else if (m === 'c') hBars(box, P9.map(r => [r[0], p9Cost(r), 18, '#e6261f', p9Cost(r).toFixed(2) + '¢']));
    else hBars(box, P9.filter(r => r[3] !== null).map(r => [r[0], r[3], 12, '#00a05a', r[3].toFixed(1) + '%']));
    $('#p9Out').innerHTML = m === 'y' ? 'Combine 几乎全部保留（96.9%），因为它组合的是已经验证过的 bug；五种方法合计产出率 50.1%。'
      : m === 'c' ? `每条有效任务的成本：PR Mirror ${p9Cost(P9[4]).toFixed(2)}¢ 是 LM Modify ${p9Cost(P9[0]).toFixed(2)}¢ 的 ${(p9Cost(P9[4]) / p9Cost(P9[0])).toFixed(0)} 倍；Procedural 和 Combine 不调用 LLM，记为 0。整个数据集的 API 费用约 $1,360。`
        : '同样 1,000 个实例：PR Mirror 9.2%，LM Modify 5.7%。Combine 在 Table 4 里没有单独报告。';
  });
})();

/* ---------- 10.1 12 步推演（全部示意） ---------- */
const P10 = [
  ['T1', 60, 'search_dir', '搜索结果 3 行。SFT：学；RL：共享轨迹的 advantage。'],
  ['T2', 1400, 'open parse.py', '100 行文件内容，是整条轨迹最长的观测之一。五步之后它会被折叠成一行。'],
  ['T3', 20, 'create repro.py', '只返回“文件已创建”。复现习惯是 SFT 要教的重点（第 1 站）。'],
  ['T4', 80, 'python repro.py', '输出 2023-03-01：问题复现。'],
  ['T5', 300, 'edit（语法错误）', 'Linter 拒绝，返回错误和原文。SFT：loss 掩掉；RL：留在样本里，最好单独给负分（第 5 章 5.4）。'],
  ['T6', 40, 'edit（闰年规则只对一半）', '编辑生效。它的主体会留在最终 diff 里（第 6 站）。'],
  ['T7', 60, 'python repro.py', '抛出 ValueError：issue 里的情况修好了。'],
  ['T8', 900, 'pytest tests/', '1 个失败：test_century_leap。整条轨迹的转折点，没有 P2P 测试就发现不了。'],
  ['T9', 40, 'edit（补上 400 规则）', '编辑生效。'],
  ['T10', 120, 'pytest tests/', '全部通过。'],
  ['T11', 20, 'rm repro.py', '清理工作区，最终 diff 只剩 parse.py。'],
  ['T12', 10, 'submit', '评测：新容器、注入隐藏测试，F2P 1/1、P2P 31/31，奖励 1。']
];
const P10C = { FIX: 2700, OUT: 120, LINE: 20, KEEP: 5 };
function p10Ctx(k) {
  let full = P10C.FIX, col = P10C.FIX;
  for (let i = 0; i < k; i++) { full += P10C.OUT + P10[i][1]; col += P10C.OUT + (i >= k - P10C.KEEP ? P10[i][1] : Math.min(P10C.LINE, P10[i][1])); }
  return { full, col };
}
(function () {
  const svg = $('#p10Svg'); if (!svg) return;
  function draw() {
    const k = +$('#p10S').value; $('#p10SV').textContent = 'T' + k;
    clear(svg);
    const all = P10.map((_, i) => p10Ctx(i + 1)), mx = 9000;
    const X = i => 80 + i * 62, Y = v => 200 - v / mx * 170;
    [0, 3000, 6000, 9000].forEach(v => { el('line', { x1: 70, x2: 840, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 64, Y(v) + 4, (v / 1000) + 'K', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
    all.forEach((c, i) => {
      const on = i < k, x = X(i);
      el('rect', { x, y: Y(c.full), width: 24, height: 200 - Y(c.full), fill: on ? '#b8bec7' : 'var(--soft)', rx: 2 }, svg);
      el('rect', { x: x + 27, y: Y(c.col), width: 24, height: 200 - Y(c.col), fill: on ? '#0a5cff' : 'var(--soft)', rx: 2 }, svg);
      tx(svg, x + 25, 222, P10[i][0], { 'text-anchor': 'middle', 'font-size': 12, fill: i === k - 1 ? 'var(--ink)' : 'var(--mute)', 'font-weight': i === k - 1 ? 700 : 400 });
    });
    el('rect', { x: 560, y: 10, width: 12, height: 12, fill: '#b8bec7' }, svg); tx(svg, 578, 20, '完整历史', { 'font-size': 12.5, fill: 'var(--ink2)' });
    el('rect', { x: 660, y: 10, width: 12, height: 12, fill: '#0a5cff' }, svg); tx(svg, 678, 20, '只留最近 5 步', { 'font-size': 12.5, fill: 'var(--ink2)' });
    const s = P10[k - 1], c = all[k - 1];
    $('#p10Out').innerHTML = `<b>${s[0]} · <code>${s[2]}</code></b>：观测约 ${fmt(s[1])} token。${s[3]}<br>此时上下文：完整历史 <b>${fmt(c.full)}</b> token，折叠后 <b>${fmt(c.col)}</b> token。`;
  }
  $('#p10S').addEventListener('input', draw);
  draw();
})();

/* ---------- 11.1 测试时扩展（SWE-bench Verified） ---------- */
const P11 = [
  ['R2E-Gym 32B', 34.4, 64.4, 26, [['只用执行式 verifier', 43.7], ['只用非执行式 verifier', 42.8], ['两者结合', 51.0]]],
  ['DeepSWE', 42.2, 71.0, 16, [['结合式 verifier', 59.0]]]
];
function p11Gap(r, v) { return (v - r[1]) / (r[2] - r[1]); }
(function () {
  const box = $('#p11Bars'); if (!box) return;
  onPress('[data-tt]', b => {
    const r = P11[+b.dataset.tt];
    hBars(box, [['Pass@1', r[1], 80, 'var(--line-strong)', r[1].toFixed(1) + '%'], ...r[4].map(([n, v]) => [`Best@${r[3]} · ${n}`, v, 80, '#0a5cff', v.toFixed(1) + '%']), [`Pass@${r[3]}（完美挑选）`, r[2], 80, '#00a05a', r[2].toFixed(1) + '%']]);
    $('#p11Out').innerHTML = `${r[0]}：Pass@1 到 Pass@${r[3]} 的差距是 ${(r[2] - r[1]).toFixed(1)} 分。` + r[4].map(([n, v]) => `${n}拿回 <b>${(v - r[1]).toFixed(1)} 分</b>，即差距的 ${pct(p11Gap(r, v))}`).join('；') + '。';
  });
})();
