/* 第 4 章的两个动手实验：抽题方式与题库被做空（教学模型）、规模阶梯。 */

/* ---------- 4.3 Curriculum 教学模型 ---------- */
(function () {
  const svg = $('#cuSvg'); if (!svg) return;
  const N = 400, T = 400, ETA = 0.03, S0 = -2;
  const D = Array.from({ length: N }, (_, i) => -4 + 8 * (i + 0.5) / N);
  const sig = x => 1 / (1 + Math.exp(-x));
  const ST = [['u', '均匀抽', '#8a9099', ''], ['f', '按历史正确率抽', '#0a5cff', ''], ['h', '偏难抽', '#e6261f', '7 5']];
  let cache = {};
  function run(st, G) {
    const mix = p => 1 - p ** G - (1 - p) ** G;
    let s = S0; const out = [];
    for (let t = 0; t < T; t++) {
      const P = D.map(d => sig(s - d));
      const w = P.map(p => st === 'u' ? 1 : st === 'h' ? 1 - p : mix(p));
      const W = w.reduce((a, b) => a + b, 0);
      const m = P.reduce((a, p, i) => a + w[i] / W * mix(p), 0);
      out.push([P.reduce((a, b) => a + b, 0) / N, m]);
      s += ETA * m;
    }
    return out;
  }
  function draw() {
    const G = +$('#cuG').value, t = +$('#cuT').value;
    $('#cuGV').textContent = G; $('#cuTV').textContent = t;
    if (!cache[G]) cache[G] = Object.fromEntries(ST.map(s => [s[0], run(s[0], G)]));
    const R = cache[G];
    clear(svg);
    const X = i => 80 + i * (710 / (T - 1));
    const panel = (y0, h, k, title) => {
      const Y = v => y0 + h - v * h;
      [0, 0.5, 1].forEach(v => { el('line', { x1: 80, x2: 790, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 72, Y(v) + 4, (v * 100) + '%', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
      tx(svg, 80, y0 - 8, title, { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--ink)' });
      ST.forEach(s => el('path', { d: R[s[0]].map((r, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(r[k]).toFixed(1)).join(''), fill: 'none', stroke: s[2], 'stroke-width': 2.4, 'stroke-dasharray': s[3] }, svg));
      ST.forEach(s => el('circle', { cx: X(t), cy: Y(R[s[0]][t][k]), r: 4, fill: s[2] }, svg));
    };
    panel(52, 100, 0, '题库平均正确率');
    panel(196, 100, 1, '有信号的组占比');
    el('line', { x1: X(t), x2: X(t), y1: 40, y2: 300, stroke: 'var(--hl-edge)', 'stroke-width': 2, 'stroke-dasharray': '4 4' }, svg);
    [0, 100, 200, 300, 399].forEach(i => tx(svg, X(i), 320, '第 ' + i + ' 步', { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
    let lx = 330;
    ST.forEach(s => { el('line', { x1: lx, x2: lx + 22, y1: 40, y2: 40, stroke: s[2], 'stroke-width': 3, 'stroke-dasharray': s[3] }, svg); tx(svg, lx + 28, 44, s[1], { 'font-size': 12.5, fill: 'var(--ink)' }); lx += 44 + s[1].length * 13; });
    const v = k => ST.map(s => `${s[1]} <b>${pct(R[s[0]][t][k])}</b>`).join('，');
    const best = ST.slice().sort((a, b) => R[b[0]][t][1] - R[a[0]][t][1])[0];
    $('#cuOut').innerHTML = `第 ${t} 步：平均正确率 ${v(0)}；有信号的组占比 ${v(1)}。此刻生成算力最有效的是“${best[1]}”。` +
      (R.u[t][0] > 0.9 ? ' 题库已经被做得差不多了：大多数题稳定做对，三种抽法的信号都在下降。' : '');
  }
  ['#cuG', '#cuT'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 4.5 规模阶梯 ---------- */
(function () {
  const box = $('#scLadder'); if (!box) return;
  const C = [1, 10, 100, 1000, 10000, 100000];
  const TXT = [
    'rollout 函数里直接 docker run，一个任务一个容器。没有问题，后面的复杂性在这里都看不见。',
    '镜像拉取开始主导墙钟；端口冲突；异常路径不清理容器，留下僵尸进程；日志开始占磁盘。',
    '单机的磁盘和 CPU 先满：可写层乘以 100，还和推理引擎抢 CPU。沙箱被迫搬到独立的 CPU 节点；需要启动并发上限、全局超时、输出截断（一个 yes 命令能写出几十 GB）。',
    '单机放不下，需要调度器。镜像仓库成为瓶颈，需要节点级缓存或懒加载；网络出口要有白名单；失败率乘以 1,000 之后，“把基础设施故障当成 0 分”开始污染梯度。',
    '进入多租户平台：准入与配额、放置策略、分层镜像加懒加载、内存超售、配合 GPU 抢占的暂停与恢复、心跳与健康检查。KwaiEnv 的数万并发、MiniMax 的“10 秒起 5,000+ 环境”在这一级。',
    'DSec 的量级：峰值约 38 万并发、日均 300 万个沙箱。新问题出在内核与宿主本身：agent 触发内核漏洞让节点崩溃、文件系统元数据损坏；需要 CPU QoS、页缓存共享、溢出到云、定期重建集群。',
  ];
  const size = gb => gb >= 1e6 ? (gb / 1e6).toFixed(1) + ' PB' : gb >= 1e3 ? (gb / 1e3).toFixed(1) + ' TB' : gb.toFixed(gb < 10 ? 1 : 0) + ' GB';
  function draw() {
    const k = +$('#scS').value, c = C[k];
    $('#scV').textContent = c.toLocaleString() + (k === 5 ? '+' : '');
    box.innerHTML = C.map((n, i) => `<div class="lr${i === k ? ' on' : i < k ? ' past' : ''}"><b>${n.toLocaleString()}${i === 5 ? '+' : ''}</b><span>${TXT[i]}</span></div>`).join('');
    const full = c * 3.1;
    $('#scOut').innerHTML = `${c.toLocaleString()} 个沙箱如果各自完整拉一次镜像：约 <b>${size(full)}</b>；懒加载只读运行时用到的部分：约 <b>${size(full * 0.042)}–${size(full * 0.133)}</b>。` +
      (k >= 3 ? ` 这就是镜像分层、懒加载和节点级缓存在这一级变成必需品的原因。` : ` 这一级还可以靠本机缓存硬扛。`);
  }
  $('#scS').addEventListener('input', draw);
  draw();
})();
