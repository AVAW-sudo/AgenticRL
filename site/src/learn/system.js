/* 第 7 章的两个动手实验：每张训练卡的模型状态、三种训推安排的时间线。 */

/* ---------- 7.2 显存账本 ---------- */
(function () {
  const svg = $('#mmSvg'); if (!svg) return;
  const POW = [1, 2, 4, 8, 16, 32, 64], CAP = 80;
  let zs = 1, cpu = false;
  const PARTS = [['BF16 权重', 2, '#0a5cff'], ['FP32 梯度', 4, '#0f8a7d'], ['FP32 master 权重', 4, '#ffb400'], ['Adam 两份动量', 8, '#e6261f']];
  function draw() {
    const P = +$('#mmP').value, M = POW[+$('#mmM').value], D = POW[+$('#mmD').value];
    $('#mmPV').textContent = P; $('#mmMV').textContent = M; $('#mmDV').textContent = D;
    // 每类状态在每张卡上的 GB：先按模型并行切，再按 ZeRO 阶段在 D 个副本间分片
    const shard = i => (i === 0 ? zs >= 3 : i === 1 ? zs >= 2 : zs >= 1) ? D : 1;
    const gb = PARTS.map((p, i) => (cpu && i >= 2) ? 0 : p[1] * P / M / shard(i));
    const host = cpu ? 12 * P / M / (zs >= 1 ? D : 1) : 0;
    const tot = gb.reduce((a, b) => a + b, 0);
    clear(svg);
    const xmax = Math.max(CAP * 1.25, tot * 1.05), X = v => 20 + v / xmax * 780;
    let x = 0;
    gb.forEach((g, i) => {
      if (g <= 0) return;
      el('rect', { x: X(x), y: 40, width: Math.max(1, X(x + g) - X(x)), height: 40, fill: PARTS[i][2] }, svg);
      if (X(x + g) - X(x) > 56) tx(svg, (X(x) + X(x + g)) / 2, 65, g.toFixed(g < 10 ? 1 : 0) + ' GB', { 'text-anchor': 'middle', 'font-size': 12, fill: i === 2 ? '#111' : '#fff', 'font-weight': 700 });
      x += g;
    });
    el('line', { x1: X(CAP), x2: X(CAP), y1: 26, y2: 92, stroke: 'var(--ink)', 'stroke-width': 2, 'stroke-dasharray': '5 4' }, svg);
    tx(svg, X(CAP) + 6, 24, '80 GB', { 'font-size': 12, 'font-weight': 700, fill: 'var(--ink)' });
    let lx = 20;
    PARTS.forEach((p, i) => {
      const off = cpu && i >= 2;
      el('rect', { x: lx, y: 112, width: 14, height: 14, rx: 3, fill: p[2], opacity: off ? 0.25 : 1 }, svg);
      const s = p[0] + '（' + p[1] + 'P）' + (off ? '→ 主机' : '');
      tx(svg, lx + 20, 124, s, { 'font-size': 12.5, fill: off ? 'var(--mute)' : 'var(--ink)' });
      lx += 44 + s.length * 11.5;
    });
    const fit = tot <= CAP;
    $('#mmOut').innerHTML = `每张卡的模型状态约 <b>${tot.toFixed(1)} GB</b>，${fit ? '放得进' : '<b class="neg">放不进</b>'} 80 GB 的卡` +
      (fit ? `，剩 ${(CAP - tot).toFixed(1)} GB 给激活、通信缓冲和（共卡时）KV cache。` : '。') +
      (cpu ? ` CPU Adam 把 ${host.toFixed(1)} GB 的 master 权重和动量放到了主机内存，每一步更新都要经 PCIe 搬运梯度和参数。` : '') +
      ` 共 ${M * D} 张卡：${M} 路模型并行 × ${D} 路数据并行。`;
  }
  ['#mmP', '#mmM', '#mmD'].forEach(s => $(s).addEventListener('input', draw));
  const zb = $$('[data-zs]');
  zb.forEach(b => b.addEventListener('click', () => { zs = +b.dataset.zs; pressGroup(zb, b); draw(); }));
  $('#mmCpu').addEventListener('click', e => { cpu = !cpu; e.currentTarget.setAttribute('aria-pressed', cpu ? 'true' : 'false'); draw(); });
  draw();
})();

/* ---------- 7.5 共卡同步、分离同步、分离异步 ---------- */
(function () {
  const svg = $('#plSvg'); if (!svg) return;
  const ROUNDS = 3;
  const IDS = ['plR', 'plL', 'plT', 'plW', 'plS'];
  function draw() {
    const [R, L, T, W, S] = IDS.map(id => +$('#' + id).value);
    IDS.forEach(id => { $('#' + id + 'V').textContent = $('#' + id).value; });
    const col = R + L + S + T + S, sep = R + L + T + W, asy = Math.max(R, T) + W;
    const span = Math.max(col, sep, asy) * ROUNDS;
    clear(svg);
    const defs = el('defs', null, svg);
    const pat = el('pattern', { id: 'plHatch', width: 6, height: 6, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(45)' }, defs);
    el('rect', { width: 6, height: 6, fill: 'var(--soft)' }, pat);
    el('line', { x1: 0, y1: 0, x2: 0, y2: 6, stroke: '#0a5cff', 'stroke-width': 2 }, pat);
    const X0 = 150, X = t => X0 + t / span * (800 - X0), H = 22;
    const FILL = { r: '#0a5cff', t: '#7a4cd9', l: 'url(#plHatch)', s: '#b8bec6' };
    const bar = (y, t0, d, kind) => { if (d <= 0) return; el('rect', { x: X(t0), y, width: Math.max(0.8, X(t0 + d) - X(t0)), height: H, fill: FILL[kind], rx: 2 }, svg); };
    const lab = (y, s, sub) => { tx(svg, 10, y + 15, s, { 'font-size': 12.5, fill: 'var(--ink)', 'font-weight': 700 }); tx(svg, 10, y + 31, sub, { 'font-size': 11, fill: 'var(--mute)' }); };
    let y = 20; lab(y, '共卡 · 同步', '一个池');
    for (let k = 0; k < ROUNDS; k++) { const t = k * col; bar(y + 6, t, R, 'r'); bar(y + 6, t + R, L, 'l'); bar(y + 6, t + R + L, S, 's'); bar(y + 6, t + R + L + S, T, 't'); bar(y + 6, t + R + L + S + T, S, 's'); }
    y = 80; lab(y, '分离 · 同步', '生成池 / 训练池');
    for (let k = 0; k < ROUNDS; k++) { const t = k * sep; bar(y, t, R, 'r'); bar(y, t + R, L, 'l'); bar(y, t + R + L + T, W, 's'); bar(y + H + 4, t + R + L, T, 't'); bar(y + H + 4, t + R + L + T, W, 's'); }
    y = 160; lab(y, '分离 · 异步', '生成池 / 训练池');
    const M = Math.max(R, T);
    for (let k = 0; k < ROUNDS; k++) { const t = k * asy; bar(y, t, R, 'r'); bar(y, t + M, W, 's'); bar(y + H + 4, t + M - T, T, 't'); bar(y + H + 4, t + M, W, 's'); }
    el('line', { x1: X0, x2: 800, y1: 222, y2: 222, stroke: 'var(--line)' }, svg);
    const key = [['#0a5cff', '生成'], ['url(#plHatch)', '长尾（几乎空转）'], ['#7a4cd9', '训练'], ['#b8bec6', '换班 / 同步权重']];
    let lx = X0;
    key.forEach(k => { el('rect', { x: lx, y: 236, width: 16, height: 12, rx: 2, fill: k[0] }, svg); tx(svg, lx + 22, 246, k[1], { 'font-size': 12, fill: 'var(--ink2)' }); lx += 40 + k[1].length * 12.5; });
    tx(svg, X0, 280, '每种安排画三轮；横轴刻度相同，一轮越短，同样时间里跑的轮数越多。', { 'font-size': 12, fill: 'var(--mute)' });
    const u = (busy, r) => pct(busy / r);
    $('#plOut').innerHTML = `每轮耗时：共卡同步 <b>${col}</b>，分离同步 <b>${sep}</b>，分离异步 <b>${asy}</b>（比共卡同步快 ${(col / asy).toFixed(1)} 倍）。` +
      `真正干活的时间占比：共卡 ${u(R + T, col)}；分离同步的生成池 ${u(R, sep)}、训练池 ${u(T, sep)}；异步的生成池 ${u(R, asy)}、训练池 ${u(T, asy)}。` +
      (L > R ? ' 长尾已经比正常生成还长：同步安排的一大半时间在等最慢的轨迹。' : '');
  }
  IDS.forEach(id => $('#' + id).addEventListener('input', draw));
  draw();
})();
