/* 第 5 章的四个动手实验：工具返回与可走轮数、上下文策略、守卫与错误累积、compaction 与训练分段。 */
const fmt = v => Math.round(v).toLocaleString('en-US');
function hBars(box, rows) {
  box.innerHTML = rows.map(([lab, v, max, color, txt]) =>
    `<div class="r"><span>${lab}</span><span class="tr"><i style="width:${Math.max(0.5, Math.min(100, v / max * 100)).toFixed(1)}%;background:${color}"></i></span><span class="v">${txt}</span></div>`).join('');
}

/* ---------- 5.2 工具返回格式与可走轮数 ---------- */
(function () {
  const box = $('#tkBars'); if (!box) return;
  const FIX = 3000, OPTS = [[72, 'CONCISE'], [206, 'DETAILED'], [2000, '原始输出（示意）'], [25000, '打满上限']];
  let tk = 72;
  const btns = $$('[data-tk]');
  function draw() {
    const W = +$('#tkW').value * 1000, a = +$('#tkA').value;
    $('#tkWV').textContent = $('#tkW').value; $('#tkAV').textContent = a;
    const turns = t => Math.max(0, Math.floor((W - FIX) / (a + t)));
    const best = turns(OPTS[0][0]);
    hBars(box, OPTS.map(([t, n]) => [n + ' · ' + fmt(t), turns(t), best, t === tk ? '#0a5cff' : 'var(--line-strong)', fmt(turns(t)) + ' 轮']));
    const n = turns(tk);
    $('#tkOut').innerHTML = `窗口 ${fmt(W)} token，扣掉固定开销 ${fmt(FIX)} 后，每轮占 ${fmt(a)} + ${fmt(tk)} = ${fmt(a + tk)} token，最多 <b>${fmt(n)} 轮</b>。` +
      (tk === 25000 ? ' 这已经短于一条普通 SWE 轨迹（SWE-Gym 的成功轨迹平均约 19 轮）。' : n < 100 ? ' 少于 100 轮：长任务会在做完之前撞上窗口。' : '');
  }
  btns.forEach(b => b.addEventListener('click', () => { tk = +b.dataset.tk; pressGroup(btns, b); draw(); }));
  ['#tkW', '#tkA'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 5.3 三种上下文策略 ---------- */
const CTX = { W: 128000, FIX: 3000, A: 150, LINE: 20, SUM: 2000, T: 100 };
function ctxCurves(o, k, thr) {
  const { W, FIX, A, LINE, SUM, T } = CTX;
  const full = [], col = [], cmp = [];
  let L = FIX, nComp = 0, over = null;
  for (let t = 1; t <= T; t++) {
    const f = FIX + t * (A + o);
    full.push(f); if (over === null && f > W) over = t;
    col.push(FIX + t * A + Math.min(t, k) * o + Math.max(0, t - k) * LINE);
    L += A + o;
    if (L > thr * W) { cmp.push(L); L = FIX + SUM; nComp++; } else cmp.push(L);
  }
  return { full, col, cmp, over, nComp };
}
(function () {
  const svg = $('#cxSvg'); if (!svg) return;
  function draw() {
    const o = +$('#cxO').value, k = +$('#cxK').value, thr = +$('#cxT').value / 100;
    $('#cxOV').textContent = fmt(o); $('#cxKV').textContent = k; $('#cxTV').textContent = Math.round(thr * 100) + '%';
    const R = ctxCurves(o, k, thr), { W, T } = CTX;
    const top = Math.max(W * 1.15, ...R.full.slice(0, 40));
    const yMax = Math.min(top, W * 1.6);
    clear(svg);
    const X = t => 80 + (t - 1) * (700 / (T - 1)), Y = v => 260 - Math.min(v, yMax) / yMax * 220;
    [0, 0.25, 0.5, 0.75, 1].forEach(f => { const v = f * yMax; el('line', { x1: 80, x2: 780, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 72, Y(v) + 4, Math.round(v / 1000) + 'K', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
    [1, 25, 50, 75, 100].forEach(t => tx(svg, X(t), 280, '第 ' + t + ' 轮', { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
    el('line', { x1: 80, x2: 780, y1: Y(W), y2: Y(W), stroke: '#e6261f', 'stroke-width': 1.6, 'stroke-dasharray': '6 4' }, svg);
    tx(svg, 776, Y(W) - 6, '窗口 128K', { 'text-anchor': 'end', 'font-size': 12, fill: 'var(--red)', 'font-weight': 700 });
    el('line', { x1: 80, x2: 780, y1: Y(thr * W), y2: Y(thr * W), stroke: '#ffb400', 'stroke-width': 1.2, 'stroke-dasharray': '3 4' }, svg);
    const line = (arr, c, dash) => el('path', { d: arr.map((v, i) => (i ? 'L' : 'M') + X(i + 1).toFixed(1) + ' ' + Y(v).toFixed(1)).join(''), fill: 'none', stroke: c, 'stroke-width': 2.4, 'stroke-dasharray': dash || '' }, svg);
    line(R.full, '#8a9099'); line(R.col, '#0a5cff'); line(R.cmp, '#00a05a', '7 4');
    [['完整历史', '#8a9099'], ['折叠到最近 ' + k + ' 轮', '#0a5cff'], ['Compaction', '#00a05a']].forEach(([n, c], i) => {
      el('rect', { x: 96 + i * 190, y: 14, width: 14, height: 4, fill: c }, svg); tx(svg, 116, 20, n, { 'font-size': 12.5, fill: 'var(--ink2)', transform: `translate(${i * 190},0)` });
    });
    const last = R.col[T - 1];
    $('#cxOut').innerHTML = `完整历史：${R.over ? `<b>第 ${R.over} 轮</b>超出窗口` : '一百轮内没有超出窗口'}，第 100 轮时 ${fmt(R.full[T - 1])} token。` +
      `<br>折叠到最近 ${k} 轮：第 100 轮时 <b>${fmt(last)}</b> token，超过 ${k} 轮后每轮只多 ${fmt(CTX.A + CTX.LINE)} token。` +
      `<br>Compaction（满 ${Math.round(thr * 100)}% 触发）：一百轮里压缩 <b>${R.nComp} 次</b>，每次都改写前缀，之前的 KV cache 作废（5.5）。`;
  }
  ['#cxO', '#cxK', '#cxT'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 5.4 守卫与错误累积 ---------- */
function guardCalc(e, n, c) {
  const none = 1 - (1 - e) ** n, landed = 1 - (1 - e * (1 - c)) ** n, retries = n * e * c / (1 - e * c);
  return { none, landed, retries };
}
(function () {
  const box = $('#gdBars'); if (!box) return;
  function draw() {
    const e = +$('#gdE').value / 100, n = +$('#gdN').value, c = +$('#gdC').value / 100;
    $('#gdEV').textContent = Math.round(e * 100) + '%'; $('#gdNV').textContent = n; $('#gdCV').textContent = Math.round(c * 100) + '%';
    const R = guardCalc(e, n, c);
    hBars(box, [['没有守卫', R.none, 1, '#e6261f', pct(R.none)], ['有守卫', R.landed, 1, '#0a5cff', pct(R.landed)]]);
    $('#gdOut').innerHTML = `一条轨迹里至少有一次坏编辑落地的概率：没有守卫 <b>${pct(R.none)}</b>，拦下 ${Math.round(c * 100)}% 之后 <b>${pct(R.landed)}</b>。` +
      `<br>代价：平均多 <b>${R.retries.toFixed(2)} 轮</b>重试（每次重试同样可能出错）。拦截率为 0 时守卫只是摆设；e 很小时，n 一大照样不可忽略。`;
  }
  ['#gdE', '#gdN', '#gdC'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 5.5 Compaction 与训练分段 ---------- */
const SEQ = { FIX: 3000, T: 1350, SUM: 2000 };
function seqCalc(N, K) {
  const { FIX, T, SUM } = SEQ;
  let noCache = 0; for (let i = 1; i <= N; i++) noCache += FIX + i * T;
  const append = FIX + N * T;
  const segs = K > 0 ? Math.ceil(N / K) : 1;
  const comp = N * T + segs * FIX + (segs - 1) * SUM;
  return { noCache, append, comp, segs };
}
(function () {
  const box = $('#sqBars'); if (!box) return;
  function draw() {
    const N = +$('#sqN').value, K = +$('#sqK').value;
    $('#sqNV').textContent = N; $('#sqKV').textContent = K;
    const R = seqCalc(N, K);
    const strip = $('#sqStrip'); strip.innerHTML = '';
    const per = K > 0 ? K : N;
    for (let s = 0; s < R.segs; s++) {
      const turns = Math.min(per, N - s * per);
      const row = document.createElement('div'); row.className = 'strip';
      const add = (t, cls, flex, title) => { const sp = document.createElement('span'); sp.textContent = t; sp.className = cls; sp.style.flex = flex + ' 1 0'; sp.title = title; row.appendChild(sp); };
      add('段 ' + (s + 1), '', 0.6, '第 ' + (s + 1) + ' 段');
      add('固定', '', SEQ.FIX / 1350, '固定开销 3,000 token');
      if (s > 0) add('摘要', 'la', SEQ.SUM / 1350, '摘要 2,000 token');
      add(`第 ${s * per + 1}–${s * per + turns} 轮`, 'l1', turns, turns + ' 轮，' + fmt(turns * SEQ.T) + ' token');
      strip.appendChild(row);
    }
    const mx = R.noCache;
    hBars(box, [['无缓存，每轮重算', R.noCache, mx, '#e6261f', fmt(R.noCache)], ['前缀缓存，只追加', R.append, mx, '#8a9099', fmt(R.append)], ['前缀缓存 + compaction', R.comp, mx, '#0a5cff', fmt(R.comp)]]);
    $('#sqOut').innerHTML = (K > 0 && K < N ? `这条轨迹变成 <b>${R.segs} 段</b>训练样本，共享一个奖励。` : '没有 compaction：整条轨迹是 <b>1 段</b>，一次前向训完。') +
      `<br>推理要处理的 token：只追加 ${fmt(R.append)}；加上 compaction ${fmt(R.comp)}（多 ${fmt(R.comp - R.append)}，来自 ${R.segs - 1} 次重建）；不用前缀缓存、每轮重算则是 ${fmt(R.noCache)}，约为前者的 ${(R.noCache / R.comp).toFixed(0)} 倍。`;
  }
  ['#sqN', '#sqK'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();
