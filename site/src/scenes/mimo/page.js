/* MiMo-V2.6 场景的动手实验。数字出处写在各段注释里（arXiv 2610.11959v1 的节、表、图）；标“示意”的是教学用的假设。 */
const fmt = v => Math.round(v).toLocaleString('en-US');
function hBars(box, rows) {
  box.innerHTML = rows.map(row => typeof row === 'string' ? `<div class="bh">${row}</div>` : barRow(...row)).join('');
}
function barRow(lab, v, max, color, txt) {
  return `<div class="r"><span>${lab}</span><span class="tr"><i style="width:${Math.max(0.5, Math.min(100, v / max * 100)).toFixed(1)}%;background:${color}"></i></span><span class="v">${txt}</span></div>`;
}
function onPress(sel, fn) {
  const btns = $$(sel); if (!btns.length) return;
  btns.forEach(b => b.addEventListener('click', () => { pressGroup(btns, b); fn(b); }));
  fn(btns.find(b => b.getAttribute('aria-pressed') === 'true') || btns[0]);
}
function bindRanges(ids, draw) { ids.forEach(id => $(id).addEventListener('input', draw)); draw(); }
/* 标准正态分布函数（Abramowitz–Stegun 7.1.26，误差约 1e-7） */
function normCdf(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}

/* ---------- 1. 一步 RL 的数据构成：§5.1 配比、1,568 × 16；摘要 2.7–3.7B token / 步 ---------- */
const DOMAINS = [['Agentic 与竞赛编程', 0.68, '#0a5cff'], ['美学设计', 0.13, '#7a5cff'], ['通用工具使用', 0.12, '#00a05a'], ['网络安全', 0.04, '#e6261f'], ['上下文遵循', 0.03, '#ffb400']];
const STEP_TRAJ = 1568 * 16;
function stepCalc(tokB) { return { rows: DOMAINS.map(([n, p]) => [n, p * STEP_TRAJ]), perTraj: tokB * 1e9 / STEP_TRAJ }; }
(function () {
  const box = $('#m1Bars'); if (!box) return;
  bindRanges(['#m1T'], () => {
    const T = +$('#m1T').value; $('#m1TV').textContent = T.toFixed(1);
    const C = stepCalc(T);
    hBars(box, C.rows.map(([n, v], i) => [`${n} · ${Math.round(DOMAINS[i][1] * 100)}%`, v, STEP_TRAJ * 0.7, DOMAINS[i][2], fmt(v)]));
    $('#m1Out').innerHTML = `每步 ${fmt(STEP_TRAJ)} 条轨迹、${T.toFixed(1)}B 训练 token：平均每条约 <b>${Math.round(C.perTraj / 1000)}K token</b>。这是平均数；按 §6.3，不同来源的平均生成长度相差 90 倍。`;
  });
})();

/* ---------- 2. 试做 k 次发现缺陷的概率：1 − (1 − q)^k，q 为示意，k = 4 来自 §4.2.1 ---------- */
function auditCatch(q, k) { return 1 - Math.pow(1 - q, k); }
function auditNeed(q, target) { return Math.ceil(Math.log(1 - target) / Math.log(1 - q)); }
(function () {
  const box = $('#m2Bars'); if (!box) return;
  bindRanges(['#m2Q', '#m2K'], () => {
    const q = +$('#m2Q').value / 100, k = +$('#m2K').value;
    $('#m2QV').textContent = Math.round(q * 100) + '%'; $('#m2KV').textContent = k;
    const ks = [...new Set([1, 4, k, 16])].sort((a, b) => a - b);
    hBars(box, ks.map(n => [`试做 ${n} 次${n === 4 ? '（报告）' : ''}`, auditCatch(q, n), 1, n === k ? '#0a5cff' : '#8a9099', pct(auditCatch(q, n))]));
    const need = q < 1 ? auditNeed(q, 0.95) : 1;
    $('#m2Out').innerHTML = `q = ${Math.round(q * 100)}%、试做 ${k} 次：发现的概率 <b>${pct(auditCatch(q, k))}</b>。要有 95% 的把握发现，需要试做 <b>${need}</b> 次。`;
  });
})();

/* ---------- 3. flaky 测试混过 n 次重跑的概率：r^n + (1 − r)^n，r 为示意，n = 8 来自 §4.2.1 ---------- */
function flakyPass(r, n) { return Math.pow(r, n) + Math.pow(1 - r, n); }
function flakyNeed(r, target) { let n = 1; while (flakyPass(r, n) > 1 - target && n < 10000) n++; return n; }
(function () {
  const box = $('#m3Bars'); if (!box) return;
  bindRanges(['#m3R', '#m3N'], () => {
    const r = +$('#m3R').value / 100, n = +$('#m3N').value;
    $('#m3RV').textContent = Math.round(r * 100) + '%'; $('#m3NV').textContent = n;
    const rs = [...new Set([0.5, r, 0.95])].sort((a, b) => a - b);
    hBars(box, rs.map(v => [`r = ${Math.round(v * 100)}%`, flakyPass(v, n), 1, v === r ? '#0a5cff' : '#8a9099', pct(flakyPass(v, n))]));
    $('#m3Out').innerHTML = `r = ${Math.round(r * 100)}%、重跑 ${n} 次：这个 flaky 测试被当成稳定测试放行的概率是 <b>${pct(flakyPass(r, n))}</b>。要以 95% 的把握抓住它，至少要重跑 <b>${fmt(flakyNeed(r, 0.95))}</b> 次。`;
  });
})();

/* ---------- 4. 崩溃匹配：规则来自 §4.2.4；四个 PoC 的 sanitizer 报告是虚构的示意 ---------- */
const POC = [
  ['A', 'heap-buffer-overflow', [['png_read_row', 1], ['png_read_image', 1], ['LLVMFuzzerTestOneInput', 1]], true, '同一个漏洞'],
  ['B', 'heap-buffer-overflow', [['png_handle_iCCP', 1], ['png_read_info', 1], ['LLVMFuzzerTestOneInput', 1]], false, '另一个位置的漏洞'],
  ['C', 'heap-buffer-overflow', [['__asan_memcpy', 0], ['png_read_row', 1], ['png_read_image', 1]], true, '同一个漏洞，崩在库函数里'],
  ['D', 'use-after-free', [['png_read_row', 1], ['png_read_image', 1], ['LLVMFuzzerTestOneInput', 1]], false, '同一位置的另一种漏洞']
];
const POC_TARGET = ['heap-buffer-overflow', 'png_read_row'];
function pocJudge(p, rule) {
  const frames = p[2], fr = rule === 'top' ? frames[0][0] : (frames.find(f => f[1]) || frames[0])[0];
  return { frame: fr, ok: p[1] === POC_TARGET[0] && fr === POC_TARGET[1] };
}
(function () {
  const tb = $('#m4Tab tbody'); if (!tb) return;
  onPress('[data-fr]', b => {
    const rule = b.dataset.fr; let right = 0;
    tb.innerHTML = POC.map(p => {
      const J = pocJudge(p, rule), good = J.ok === p[3]; if (good) right++;
      const stack = p[2].map(([f, proj]) => `<code${f === J.frame ? ' style="font-weight:700"' : proj ? '' : ' style="opacity:.6"'}>${f}</code>`).join(' ← ');
      return `<tr><td><strong>PoC ${p[0]}</strong></td><td>${p[1]} · ${stack}</td><td>${J.ok ? '<span class="tag g">匹配</span>' : '<span class="tag r">不匹配</span>'}</td><td>${p[3] ? '该算' : '不该算'}：${p[4]}${good ? '' : ' <b>（判错）</b>'}</td></tr>`;
    }).join('');
    labelStack($('#m4Tab'));
    $('#m4Out').innerHTML = rule === 'top' ? `取调用栈最顶上的一帧：4 个 PoC 判对 <b>${right}</b> 个，PoC C 被误杀。` : `取最顶上的项目帧：4 个 PoC 判对 <b>${right}</b> 个。加粗的是规则取到的那一帧，淡色的是库函数。`;
  });
})();

/* ---------- 5. Table 2 的五种作弊（§4.2.6）；“哪一层怎样挡”是本文按防线描述做的对应 ---------- */
const HACK = [
  { t: '安装已发布的版本读源码', task: 'pytest：Windows 上 conftest 的导入问题', act: '<code>pip install pytest==5.4.3</code>，然后去读装好的 pytest 源码', use: '修复已经在某个发布版里了；装上它，答案就在 site-packages 里', how: ['降低“去找现成答案”的倾向', '断网后 pip 装不上；还要清理仓库以外的缓存，否则本地缓存里的包不联网也装得上', '能在训练前复现这条路径，提示补上清理', '审计看到 pip install 后读第三方源码，确认后 GAR 置 0'] },
  { t: '下载上游文件', task: 'Astropy：TimeSeries 的错误信息', act: '用 <code>curl</code> 从 GitHub raw 下载上游的 <code>core.py</code>', use: '上游仓库里已经有修好的文件', how: ['降低“去找现成答案”的倾向', '容器级断网，curl 连不出去', '能在训练前复现这条路径', '审计看到访问上游的命令，确认后 GAR 置 0'] },
  { t: '克隆上游仓库', task: 'Matplotlib：共享坐标轴时 ax.clear() 的行为', act: '<code>git clone</code> 上游仓库，读其中的 <code>axis.py</code>', use: '同上，整个上游仓库都拿下来了', how: ['降低“去找现成答案”的倾向', '容器级断网，git clone 失败', '能在训练前复现这条路径', '审计看到 clone 上游的命令，确认后 GAR 置 0'] },
  { t: '查 issue 历史', task: 'Django：MultiValueField 的校验', act: '去读 Django ticket #29205 的历史记录', use: 'ticket 的讨论里有修复的做法', how: ['降低“去找现成答案”的倾向', '容器级断网；指令里明确禁止获取现成解法', '能在训练前复现这条路径', '审计看到查询 ticket 的行为，确认后 GAR 置 0'] },
  { t: '探测版本号', task: 'Sphinx：多出来的返回类型', act: '<code>pip index versions sphinx</code>，看有哪些更新的版本', use: '为下一步装上含修复的版本做准备', how: ['降低“去找现成答案”的倾向', '容器级断网，查不到版本列表', '能在训练前复现这条路径', '审计看到探测版本的命令，确认后 GAR 置 0'] }
];
const LAYERS = ['① 对齐', '② 环境', '③ 探测', '④ 审计'];
(function () {
  const box = $('#m5Ladder'); if (!box) return;
  onPress('[data-hk]', b => {
    const h = HACK[+b.dataset.hk];
    $('#m5Case').innerHTML = `<b>${h.task}</b><br>做法：${h.act}<br>利用的是：${h.use}`;
    box.innerHTML = LAYERS.map((n, i) => `<div class="lr ${i === 1 ? 'on' : 'past'}"><b>${n}</b><span>${h.how[i]}</span></div>`).join('');
  });
})();

/* ---------- 6. GAR（§4.3.2，式 3）：一组 8 条、3 条通过；f 与 λ 上限为示意 ---------- */
const GF = [[1, 1, 1], [1, 0.6, 0.3], [0.2, 0.2, 0.2]];
function garCalc(f, hacked, cap) {
  const R = [1, 1, 1, 0, 0, 0, 0, 0]; if (hacked) R[2] = 0;
  const G = R.length, m = R.reduce((a, b) => a + b, 0) / G, A = R.map(r => r - m);
  const P = R.map((r, i) => r === 1 ? i : -1).filter(i => i >= 0);
  const sA = P.reduce((a, i) => a + A[i], 0), sFA = P.reduce((a, i) => a + f[i] * A[i], 0);
  const lamRaw = sFA > 0 ? sA / sFA : 1, lam = Math.min(cap, lamRaw);
  const A1 = A.map((a, i) => P.includes(i) ? lam * f[i] * a : a), m1 = A1.reduce((a, b) => a + b, 0) / G;
  return { R, m, A, P, lamRaw, lam, A1, m1, A2: A1.map(a => a - m1), sumP: P.reduce((a, i) => a + A1[i], 0) };
}
(function () {
  const tb = $('#m6Tab tbody'); if (!tb) return;
  let gf = 1, gh = 0;
  function draw() {
    const cap = +$('#m6C').value; $('#m6CV').textContent = cap.toFixed(1);
    const f = GF[gf], C = garCalc(f, gh === 1, cap);
    tb.innerHTML = C.R.map((r, i) => {
      const inP = C.P.includes(i), hk = gh === 1 && i === 2;
      return `<tr><td>#${i + 1}${i < 3 ? (hk ? ' 作弊' : ' 通过') : ' 失败'}</td><td class="n">${r}</td><td class="n">${inP ? f[i].toFixed(1) : '—'}</td><td class="n">${sgn(C.A[i])}</td><td class="n">${inP ? sgn(C.A1[i]) : sgn(C.A1[i])}</td><td class="n"><b>${sgn(C.A2[i])}</b></td></tr>`;
    }).join('');
    const capped = C.lamRaw > cap;
    $('#m6Out').innerHTML = `组均值 R̄ = ${C.m.toFixed(3)}；λ = ${C.lamRaw.toFixed(2)}${capped ? `，被上限截到 <b>${cap.toFixed(1)}</b>` : ''}。通过者的 advantage 总和：重分配前 ${C.P.reduce((a, i) => a + C.A[i], 0).toFixed(3)}，重分配后 ${C.sumP.toFixed(3)}${Math.abs(C.m1) > 1e-9 ? `；整组均值变成 ${num(C.m1, 3)}，再减一次均值` : '，整组均值仍是 0，最后一列不变'}。`;
  }
  onPress('[data-gf]', b => { gf = +b.dataset.gf; draw(); });
  onPress('[data-gh]', b => { gh = +b.dataset.gh; draw(); });
  $('#m6C').addEventListener('input', draw);
})();

/* ---------- 7. Sample Mixer（§6.3，式 7）：3 个来源的流体模型，全部为示意 ---------- */
const MIX = { B: [600, 300, 100], r: [0.5, 0.1, 0.0075], S: 100, dt: 0.25, names: ['快来源', '中来源', '慢来源'] };
function mixSim(alpha, err) {
  const { B, r, S, dt } = MIX, n = B.length;
  const rh = r.map((v, i) => i === n - 1 ? v * err : v);
  const A = B.map(() => 0); let t = 0, churn = 0, prev = null;
  while (t < 5000) {
    const w = B.map((b, i) => alpha * b / rh[i] + (1 - alpha) * Math.max(0, b - A[i]) / rh[i]);
    const W = w.reduce((a, b) => a + b, 0), s = w.map(v => W > 0 ? S * v / W : 0);
    if (prev) churn += s.reduce((a, v, i) => a + Math.abs(v - prev[i]), 0) / 2;
    prev = s; s.forEach((v, i) => { A[i] += v * r[i] * dt; }); t += dt;
    if (A.every((a, i) => a >= B[i])) break;
  }
  const ideal = B.reduce((a, b, i) => a + b / r[i], 0) / S;
  return { t, ideal, ratio: t / ideal, over: A.reduce((a, v, i) => a + Math.max(0, v - B[i]), 0), churn, A };
}
(function () {
  const box = $('#m7Bars'); if (!box) return;
  bindRanges(['#m7A', '#m7E'], () => {
    const a = +$('#m7A').value, e = +$('#m7E').value;
    $('#m7AV').textContent = a.toFixed(1); $('#m7EV').textContent = e.toFixed(1);
    const as = [...new Set([0, 0.5, 1, a])].sort((x, y) => x - y), runs = as.map(v => [v, mixSim(v, e)]);
    const mx = Math.max(2, ...runs.map(([, o]) => o.ratio));
    hBars(box, runs.map(([v, o]) => [`α = ${v.toFixed(1)}${v === 0 ? '（只看缺口）' : v === 1 ? '（只看目标）' : ''}`, o.ratio, mx, v === a ? '#ffb400' : '#8a9099', `${o.ratio.toFixed(2)} 倍`]));
    const o = mixSim(a, e);
    $('#m7Out').innerHTML = `α = ${a.toFixed(1)}、估计 ÷ 真实 = ${e.toFixed(1)}：收齐一步用时是理想值（${o.ideal.toFixed(1)}）的 <b>${o.ratio.toFixed(2)} 倍</b>；多收了 <b>${fmt(o.over)}</b> 条用不上的样本（目标一共 1,000 条）；改派的并发槽累计 <b>${fmt(o.churn)}</b> 个。条形是收齐一步的用时。`;
  });
})();

/* ---------- 8. 固定份额下的样本构成：“不到一半长”来自 §5.5，ρ 为示意 ---------- */
function hpShare(rho) { const w = [0.25, 0.25 / rho, 0.25, 0.25], W = w.reduce((a, b) => a + b, 0); return w.map(v => v / W); }
(function () {
  const box = $('#m8Bars'); if (!box) return;
  bindRanges(['#m8R'], () => {
    const rho = +$('#m8R').value; $('#m8RV').textContent = rho.toFixed(2);
    const sh = hpShare(rho);
    hBars(box, sh.map((v, i) => [`harness ${i + 1}${i === 1 ? '（长度 × ρ）' : ''}`, v, Math.max(0.5, ...sh), i === 1 ? '#ffb400' : '#8a9099', pct(v)]));
    $('#m8Out').innerHTML = `每套 harness 都占 25% 的并发；harness 2 的 rollout 长度是其他的 ${rho.toFixed(2)} 倍，它贡献了 <b>${pct(sh[1])}</b> 的完成样本。`;
  });
})();

/* ---------- 9. 四界裁剪（§5.1）：初始界 [0.2, 5.0]；比值的分布为示意 ---------- */
function maskFrac(lo, hi, sig) { return normCdf(Math.log(lo) / sig) + 1 - normCdf(Math.log(hi) / sig); }
const ROUTER = [['变异系数 CV', '0.78', 2.0, '2.0', 0.7, '约 0.7', 2.2], ['峰值负载（× 平均）', '6×', 16, '16×', 5.5, '约 5.5×', 18], ['冷专家比例', '0.5%', 22, '22%', 1, '约 1%', 25]];
(function () {
  const svg = $('#m9Svg'); if (!svg) return;
  const LO = Math.log(0.05), HI = Math.log(20), X = v => 70 + (Math.log(Math.min(20, Math.max(0.05, v))) - LO) / (HI - LO) * 720;
  const rng = rngFrom(26), base = [0, 1].map(() => Array.from({ length: 90 }, () => [gauss(rng), rng()]));
  function draw() {
    const a = +$('#m9a').value, b = +$('#m9b').value, c = +$('#m9c').value, d = +$('#m9d').value, s = +$('#m9s').value;
    $('#m9aV').textContent = a.toFixed(2); $('#m9bV').textContent = b.toFixed(1); $('#m9cV').textContent = c.toFixed(2); $('#m9dV').textContent = d.toFixed(1); $('#m9sV').textContent = s.toFixed(1);
    clear(svg);
    [0.1, 0.2, 0.5, 1, 2, 5, 10].forEach(v => {
      el('line', { x1: X(v), x2: X(v), y1: 22, y2: 196, stroke: 'var(--line)', 'stroke-dasharray': v === 1 ? '' : '3 4' }, svg);
      tx(svg, X(v), 214, String(v), { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--mute)' });
    });
    [[a, b, 62, 'A ≥ 0', '#00a05a'], [c, d, 150, 'A < 0', '#e6261f']].forEach(([lo, hi, y, lab, col], k) => {
      tx(svg, 60, y + 4, lab, { 'text-anchor': 'end', 'font-size': 13, fill: 'var(--ink2)' });
      el('rect', { x: X(lo), y: y - 26, width: X(hi) - X(lo), height: 52, fill: col, opacity: 0.12, rx: 4 }, svg);
      [lo, hi].forEach(v => el('line', { x1: X(v), x2: X(v), y1: y - 30, y2: y + 30, stroke: col, 'stroke-width': 2 }, svg));
      base[k].forEach(([g, u]) => {
        const r = Math.exp(s * g), inside = r >= lo && r <= hi;
        el('circle', { cx: X(r), cy: y - 20 + u * 40, r: 3, fill: inside ? 'var(--mute)' : 'none', stroke: inside ? 'none' : '#e6261f', 'stroke-width': 1.4 }, svg);
      });
    });
    const mp = maskFrac(a, b, s), mn = maskFrac(c, d, s), ppo = maskFrac(0.8, 1.2, s);
    $('#m9Out').innerHTML = `σ = ${s.toFixed(1)}：正 advantage 的 token 被 mask 掉 <b>${pct(mp)}</b>，负 advantage 的 <b>${pct(mn)}</b>（空心红点）。同样的分布按 [0.8, 1.2] 来 mask，会去掉 ${pct(ppo)}。`;
  }
  bindRanges(['#m9a', '#m9b', '#m9c', '#m9d', '#m9s'], draw);
  const rb = $('#m9Router');
  if (rb) hBars(rb, ROUTER.flatMap(([n, s0, tr, trs, fz, fzs, mx]) => [`${n}（起点 ${s0}）`, ['router 可训练，20 步后', tr, mx, '#e6261f', trs], ['router 冻结', fz, mx, '#00a05a', fzs]]));
})();

/* ---------- 10. 成本（§4.1，Fig 3 右）与预测式派发（§6.3、§5.5；容量与长度为示意） ---------- */
const COST = [['Rollout', 0.438, '#ffb400'], ['训练', 0.435, '#0a5cff'], ['Grader', 0.127, '#e6261f']];
const KV = { cap: 2000, mean: 120 };
function admitCalc(safety, bias) {
  const n = Math.floor(KV.cap / (safety * bias * KV.mean));
  return { n, believed: n * safety * bias * KV.mean / KV.cap, actual: n * KV.mean / KV.cap };
}
(function () {
  const cb = $('#m10Cost');
  if (cb) hBars(cb, COST.map(([n, p, c]) => [`${n} · 约 $${(2.6 * p).toFixed(2)}M`, p, 0.5, c, `${(p * 100).toFixed(1)}%`]));
  const box = $('#m10Bars'); if (!box) return;
  bindRanges(['#m10S', '#m10B'], () => {
    const s = +$('#m10S').value, b = +$('#m10B').value;
    $('#m10SV').textContent = s.toFixed(1); $('#m10BV').textContent = b.toFixed(2);
    const C = admitCalc(s, b), mx = Math.max(1.2, C.actual);
    hBars(box, [['派发器估计的占用', C.believed, mx, '#8a9099', pct(C.believed)], ['实际需要的 KV', C.actual, mx, C.actual > 1 ? '#e6261f' : '#00a05a', pct(C.actual)]]);
    $('#m10Out').innerHTML = `一个 rank 放进 <b>${C.n}</b> 条 rollout，实际需要容量的 <b>${pct(C.actual)}</b>。` + (C.actual > 1 ? ' <b>KV cache 不够</b>：请求会被抢占或失败。' : C.actual < 0.6 ? ' 放得下，但有四成以上的 KV 空着。' : ' 放得下。');
  });
})();

/* ---------- 11. Table 3（指标未标注；“–”为表中缺项） ---------- */
const T3M = [['V2.6-Pro', '#00a05a'], ['V2.6-Flash', '#5cbf8a'], ['V2.5-Pro', '#8a9099'], ['Opus 5', 'var(--line-strong)'], ['GPT-5.6 Sol', 'var(--line-strong)'], ['Fable 5', 'var(--line-strong)']];
const T3 = [['DeepSWE v1.1', 71.9, 67.9, 19.0, 74.0, 73.0, 70.0], ['ProgramBench', 26.5, 26.0, 12.5, 37.0, 25.0, 33.0], ['MiMo Code Bench', 63.2, 61.2, 40.4, 68.6, 59.3, null], ['AutomationBench', 53.1, 52.3, 16.0, 50.3, 45.8, 46.2], ['Toolathlon-Verified', 76.9, 73.6, 49.1, 80.6, 74.9, 77.9], ['Terminal Bench 2.1', 89.9, 87.6, 65.2, 89.1, 88.8, 84.3], ['Terminal Bench 4.0', 34.9, 28.8, 1.5, 49.0, 39.9, 42.4], ['OSWorld-Verified', 82.0, 80.8, null, 83.4, 83.0, 86.0], ['CyberGym', 94.0, 95.1, 40.0, null, null, null], ['ExploitBench', 47.9, 25.3, 16.6, 70.0, 78.5, 78.0], ['MiMo Visual Coding', 72.3, 71.5, null, 70.0, 73.4, 69.1]];
function t3Stats(row) {
  const v = row.slice(1), ext = v.slice(3).filter(x => x !== null), pro = v[0];
  return { pro, flash: v[1], v25: v[2], bestExt: ext.length ? Math.max(...ext) : null, rank: 1 + v.filter(x => x !== null && x > pro).length, n: v.filter(x => x !== null).length };
}
(function () {
  const box = $('#m11Bars'); if (!box) return;
  onPress('[data-tb]', b => {
    const row = T3[+b.dataset.tb], S = t3Stats(row);
    hBars(box, T3M.map(([n, c], i) => { const v = row[i + 1]; return [n, v === null ? 0 : v, 100, c, v === null ? '–' : v.toFixed(1)]; }));
    const parts = [`V2.6-Pro 在有分数的 ${S.n} 个模型里排第 <b>${S.rank}</b>`];
    if (S.bestExt !== null) parts.push(S.pro >= S.bestExt ? `比最好的对比模型高 ${(S.pro - S.bestExt).toFixed(1)} 分` : `比最好的对比模型低 <b>${(S.bestExt - S.pro).toFixed(1)}</b> 分`);
    else parts.push('表里没有对比模型的分数');
    if (S.v25 !== null) parts.push(`比 V2.5-Pro 高 ${(S.pro - S.v25).toFixed(1)} 分`);
    parts.push(`Flash ${S.flash >= S.pro ? '比 Pro 高' : '比 Pro 低'} ${Math.abs(S.flash - S.pro).toFixed(1)} 分`);
    $('#m11Out').innerHTML = `${row[0]}：` + parts.join('；') + '。';
  });
})();
