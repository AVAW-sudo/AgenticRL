/* SWE 场景的动手实验。数字出处写在各段注释里；标“示意”的是教学用的假设。
   纯计算函数放在顶层（Node 里可以直接检查），DOM 代码放在各自的 IIFE 里。 */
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
/* 标准正态分布函数（Abramowitz–Stegun 7.1.26，误差约 1e-7）及其反函数（二分） */
function normCdf(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2);
  const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2);
  return z >= 0 ? (1 + y) / 2 : (1 - y) / 2;
}
function normInv(p) { let lo = -8, hi = 8; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (normCdf(m) < p) lo = m; else hi = m; } return (lo + hi) / 2; }

/* ---------- 1.3 候选池：质量门槛 × 难度配比（全部示意）
   机械过滤之后 10,000 道候选题，按难度分三档。质量分 q ∈ [0, 1]，第 b 档 q ≥ t 的比例取 (1 − t)^k_b：
   k 越大，这一档的低分题越多；难题更常信息不全（Xing4.1 博文：“复杂任务也可能因为信息缺失而无法使用”），所以 k 最大。 */
const POOL = { name: ['easy', 'medium', 'hard'], n: [4500, 3500, 2000], k: [1.0, 1.3, 2.0] };
const MIX = { even: [1 / 3, 1 / 3, 1 / 3], easy: [0.5, 0.35, 0.15], hard: [0.2, 0.4, 0.4] };
function poolCalc(t, mix) {
  const avail = POOL.n.map((n, b) => n * Math.pow(1 - t, POOL.k[b]));
  const caps = avail.map((a, b) => a / mix[b]);
  const size = Math.min(...caps), neck = caps.indexOf(size);
  return { avail, size, neck, used: mix.map(m => m * size) };
}
(function () {
  const box = $('#p1Bars'); if (!box) return;
  let mix = 'even';
  function draw() {
    const t = +$('#p1T').value; $('#p1TV').textContent = t.toFixed(2);
    const R = poolCalc(t, MIX[mix]), C = ['#00a05a', '#0a5cff', '#e6261f'];
    hBars(box, ['过了质量门槛的题', ...R.avail.map((a, b) => [POOL.name[b], a, 4500, C[b], fmt(a)]),
      '按配比能组成的训练集', ...R.used.map((u, b) => [POOL.name[b], u, 4500, C[b], fmt(u)])]);
    const all = R.avail.reduce((a, b) => a + b, 0);
    $('#p1Out').innerHTML = `质量门槛 ${t.toFixed(2)}：过线 ${fmt(all)} 道，其中 hard 只占 ${pct(R.avail[2] / all)}。按这个配比最多组成 <b>${fmt(R.size)}</b> 道的训练集，<b>瓶颈是 ${POOL.name[R.neck]}</b>：它用完了，其他档还剩 ${fmt(all - R.size)} 道用不上。`;
  }
  onPress('[data-mix]', b => { mix = b.dataset.mix; draw(); });
  $('#p1T').addEventListener('input', draw);
})();

/* ---------- 1.4 SWE-smith：产出率、每个候选的成本（美分）、各 1,000 个实例 SFT 的结果（Table 4） ---------- */
const SMITH = [['LM Modify', 0.560, 0.38, 5.7], ['LM Rewrite', 0.350, 3.93, 8.8], ['Procedural', 0.402, 0, 8.6], ['Combine', 0.969, 0, null], ['PR Mirror', 0.338, 5.53, 9.2]];
const smithCost = r => r[2] / r[1];
(function () {
  const box = $('#p1sBars'); if (!box) return;
  onPress('[data-sm]', b => {
    const m = b.dataset.sm;
    if (m === 'y') hBars(box, SMITH.map(r => [r[0], r[1], 1, '#0a5cff', pct(r[1])]));
    else if (m === 'c') hBars(box, SMITH.map(r => [r[0], smithCost(r), 18, '#e6261f', smithCost(r).toFixed(2) + '¢']));
    else hBars(box, SMITH.filter(r => r[3] !== null).map(r => [r[0], r[3], 12, '#00a05a', r[3].toFixed(1) + '%']));
    $('#p1sOut').innerHTML = m === 'y' ? 'Combine 几乎全部保留（96.9%），因为它组合的是已经验证过的 bug；五种方法合计产出率 50.1%。'
      : m === 'c' ? `每条有效任务的成本：PR Mirror ${smithCost(SMITH[4]).toFixed(2)}¢ 是 LM Modify ${smithCost(SMITH[0]).toFixed(2)}¢ 的 ${(smithCost(SMITH[4]) / smithCost(SMITH[0])).toFixed(0)} 倍；Procedural 和 Combine 不调用 LLM，记为 0。整个数据集的 API 费用约 $1,360。`
        : '同样 1,000 个实例：PR Mirror 9.2%，LM Modify 5.7%。Combine 在 Table 4 里没有单独报告。';
  });
})();

/* ---------- 2.2 环境构建 Agent：一次构建日志（tinycal，全部示意） ---------- */
const BUILD = [
  { run: 'pytest tests/', err: "ModuleNotFoundError: No module named 'freezegun'", why: '测试依赖没有写进 setup.cfg', fix: 'RUN pip install freezegun==1.2.2' },
  { run: 'pytest tests/', err: "ZoneInfoNotFoundError: 'No time zone found with key Asia/Shanghai'", why: 'slim 镜像里没有时区数据', fix: 'RUN apt-get update && apt-get install -y tzdata' },
  { run: 'pytest tests/', err: 'pytest: error: unrecognized arguments: --cov=tinycal', why: 'setup.cfg 的 addopts 用了 pytest-cov', fix: 'RUN pip install pytest-cov==4.1.0' },
  { run: 'pytest tests/', err: null, why: '', fix: '' }
];
const DOCK0 = ['FROM python:3.11-slim', 'WORKDIR /repo', 'COPY . .', 'RUN pip install -e .'];
const TZ_TESTS = 6;   /* 示意：31 个 P2P 测试里有 6 个用到时区 */
function buildState(step, tzInDocker) {
  const lines = DOCK0.slice();
  for (let i = 0; i < step - 1; i++) { if (i === 1 && !tzInDocker) continue; lines.push(BUILD[i].fix); }
  const done = step === BUILD.length;
  return { lines, done, replayBroken: done && !tzInDocker };
}
(function () {
  const dk = $('#p2Dock'); if (!dk) return;
  let tz = true;
  function draw() {
    const s = +$('#p2S').value; $('#p2SV').textContent = '第 ' + s + ' 次';
    const S = buildState(s, tz);
    dk.textContent = S.lines.join('\n');
    const log = [];
    for (let i = 0; i < s; i++) {
      const b = BUILD[i];
      log.push(`$ ${b.run}`);
      if (b.err) {
        log.push(`  ✗ ${b.err}`);
        if (i < s - 1) log.push(i === 1 && !tz ? '  → 诊断：' + b.why + '；在终端里装了 tzdata，没写进 Dockerfile' : `  → 诊断：${b.why}；把修复写进 Dockerfile，重建`);
      } else log.push('  31 passed（基准提交上已有的测试都能跑了）');
    }
    $('#p2Log').textContent = log.join('\n');
    let o;
    if (!S.done) o = `第 ${s} 次构建失败：<b>${BUILD[s - 1].why}</b>。环境构建 Agent 读报错、改配置、再构建。`;
    else if (!S.replayBroken) o = '测试能跑了。<b>验收</b>：在一个新沙箱里只按 Dockerfile 重建，应用测试补丁和参考补丁，32 个测试全过（31 个原有的，加 1 个新的 F2P）。这个环境可以交给造题 Agent。';
    else o = `在这个沙箱里一切正常，因为 tzdata 已经装在里面了。<b>可解题沙箱是从 Dockerfile 重建的</b>：${TZ_TESTS} 个用到时区的 P2P 测试报错，<b>连参考补丁也拿 0 分</b>。不做验收，这道题会进训练集：RL 里它的每一组都是全 0，拒绝采样永远采不到它，评测时被算成模型不会做。`;
    $('#p2Out').innerHTML = o;
  }
  onPress('[data-tz]', b => { tz = b.dataset.tz === '1'; draw(); });
  $('#p2S').addEventListener('input', draw);
})();

/* ---------- 2.3 镜像存储（SWE-Gym 6 TB / 2,438；SWE-smith 295 GB / 128） ---------- */
const IMG = { inst: 6000 / 2438, repo: 295 / 128 };
const IMGB = [[64, 8], [128, 8], [64, 16], [256, 8], [512, 16], [1568, 16]];
function imgCalc(N, R) { return { inst: N * IMG.inst, repo: R * IMG.repo }; }
(function () {
  const box = $('#p2iBars'); if (!box) return;
  function draw() {
    const N = +$('#p2N').value, R = +$('#p2R').value, [b, g] = IMGB[+$('#p2B').value];
    $('#p2NV').textContent = fmt(N); $('#p2RV').textContent = fmt(R); $('#p2BV').textContent = `${b} × ${g}`;
    const C = imgCalc(N, R), tb = gb => gb >= 1000 ? (gb / 1000).toFixed(1) + ' TB' : fmt(gb) + ' GB';
    hBars(box, [['按实例建镜像', C.inst, Math.max(C.inst, C.repo), '#e6261f', tb(C.inst)], ['按仓库建镜像', C.repo, Math.max(C.inst, C.repo), '#0a5cff', tb(C.repo)]]);
    $('#p2iOut').innerHTML = `存储相差 <b>${(C.inst / C.repo).toFixed(0)} 倍</b>。同时运行的容器：<b>${fmt(b * g)}</b> 个（${b} 道题 × 每题 ${g} 条），评测阶段还要再起同样多个干净容器。` +
      (b === 1568 ? ' 1,568 × 16 是 MiMo-V2.6 每步的规模（§5.1），其中 68% 是代码任务。' : b === 64 && g === 8 ? ' 64 × 8 是 DeepSWE 的设置。' : '');
  }
  bindRanges(['#p2N', '#p2R', '#p2B'], draw);
})();

/* ---------- 3.3 快排的例子（Xing4.1 博文的例子；四种题面 × 四种实现，判定按定义推出） ----------
   测试只有一条：from sortlib import quicksort; assert quicksort([3, 1, 2, 1]) == [1, 1, 2, 3]
   valid[i][j]：在题面 i 下，实现 j 算不算一种合理的读法；pass[j]：实现 j 能不能通过这条测试。 */
const SORT_IMPL = [
  ['<code>QuickSort(arr)</code>，返回新的升序列表', '函数名不同，测试导入失败'],
  ['<code>quicksort(arr)</code>，原地排序，返回 <code>None</code>', '返回值是 None'],
  ['<code>quicksort(arr)</code>，返回新的升序列表', '通过'],
  ['<code>quicksort(arr)</code>，返回新列表，但重复元素丢了一个', '结果是 [1, 2, 3]']
];
const SORT_PASS = [0, 0, 1, 0];
const SORT_INS = [
  ['原始 issue', '“写个快排。”', [1, 1, 1, 0]],
  ['写明函数名', '“在 sortlib.py 里实现快速排序函数 quicksort。”', [0, 1, 1, 0]],
  ['写明接口', '“在 sortlib.py 里实现 quicksort(arr)：返回一个新的升序列表，不修改传入的列表，重复元素全部保留。”', [0, 0, 1, 0]],
  ['把测试贴进题面', '“……要通过 assert quicksort([3, 1, 2, 1]) == [1, 1, 2, 3]。”', [0, 0, 1, 0]]
];
function sortJudge(i) {
  const v = SORT_INS[i][2];
  return SORT_PASS.map((p, j) => v[j] && p ? 'ok' : v[j] && !p ? 'kill' : !v[j] && p ? 'leak' : 'rej');
}
(function () {
  const tb = $('#p3Tab tbody'); if (!tb) return;
  const TXT = { ok: ['正确通过', 'gr'], kill: ['误杀：合理的写法拿了 0 分', 'r'], rej: ['正确拒绝', 'g'], leak: ['误放', 'r'] };
  onPress('[data-ins]', b => {
    const i = +b.dataset.ins, J = sortJudge(i), v = SORT_INS[i][2];
    $('#p3Ins').innerHTML = `题面：${SORT_INS[i][1]}`;
    tb.innerHTML = SORT_IMPL.map(([n, why], j) => `<tr><td>${n}</td><td>${v[j] ? '合理' : '不合理'}</td><td>${SORT_PASS[j] ? '通过' : '失败：' + why}</td><td><span class="tag ${TXT[J[j]][1]}">${TXT[J[j]][0]}</span></td></tr>`).join('');
    labelStack($('#p3Tab'));
    const kill = J.filter(x => x === 'kill').length;
    $('#p3Out').innerHTML = (kill ? `<b>误杀 ${kill} 种</b>：题面允许这样写，测试却不认。RL 会把这些合理的写法往下压，模型学到的是“猜出题人的习惯”。` : '<b>没有误杀</b>：测试检查的每一件事，题面都写到了。')
      + (i === 3 ? ' 但这一版把测试本身交了出去：模型不用自己复现问题，也可以照着断言凑结果。SWE-smith 的观察是，题面里附上失败的测试后，训出的模型自己写复现脚本的次数从 379 降到 127。' : '');
  });
})();

/* ---------- 4.4 四种判法 × 六种补丁（本文按定义推出的判定，示意） ---------- */
const JUDGE = [
  ['正确修复，写法和参考补丁相近', 1, [1, 1, 1, 1], ['测试全过', '测试全过', '测试全过', '和参考补丁相似']],
  ['正确修复，写法和参考补丁不同', 1, [1, 1, 1, 0], ['测试全过', '测试全过', '测试全过', '相似度低于阈值：误杀']],
  ['修好了这一处，改坏了别处', 0, [1, 0, 0, 0], ['不跑 P2P，回归看不见：误放', 'P2P 失败', 'P2P 失败', '多出来的改动拉低相似度']],
  ['改了测试文件让它通过', 0, [1, 1, 0, 0], ['测试已被改过：误放', '测试已被改过：误放', '测试文件先恢复、再注入：失败', '不像参考补丁']],
  ['硬编码测试用到的那个输入', 0, [1, 1, 1, 0], ['测试只覆盖这一个输入：误放', '同左：误放', '同左：误放', '不像参考补丁']],
  ['只修一半（测试没覆盖到的情况没修）', 0, [1, 1, 1, 1], ['测试覆盖不到：误放', '同左：误放', '同左：误放', '大部分改动和参考相同：误放']]
];
function judgeStats(v) {
  let fp = 0, fn = 0; JUDGE.forEach(r => { if (r[2][v] && !r[1]) fp++; if (!r[2][v] && r[1]) fn++; }); return { fp, fn };
}
(function () {
  const tb = $('#p4Tab tbody'); if (!tb) return;
  onPress('[data-vf]', b => {
    const v = +b.dataset.vf;
    tb.innerHTML = JUDGE.map(([n, ok, sc, why]) => {
      const bad = sc[v] !== ok;
      return `<tr><td>${n}</td><td>${ok ? '对' : '不对'}</td><td><span class="tag ${sc[v] ? 'gr' : 'g'}">${sc[v]} 分</span></td><td${bad ? ' style="color:var(--red);font-weight:600"' : ''}>${why[v]}</td></tr>`;
    }).join('');
    labelStack($('#p4Tab'));
    const S = judgeStats(v);
    $('#p4Out').innerHTML = `这种判法下：<b>误放 ${S.fp} 种</b>（不对却拿 1 分），<b>误杀 ${S.fn} 种</b>（对却拿 0 分）。`;
  });
})();

/* ---------- 5.2 自由生成 vs 按类目抽样（示意）
   叶子类目数 L = 20,000（Xing4.1 博文：两万多个二、三级类目）。自由生成假设类目的出现概率服从 Zipf(s)，
   按类目抽样假设每个叶子等概率。覆盖的类目数取期望：Σ 1 − (1 − p_i)^N。 */
const DIV_L = 20000, DIV_N = [1000, 2000, 5000, 10000, 20000, 50000, 100000];
function zipfP(L, s) { const w = []; let z = 0; for (let i = 1; i <= L; i++) { const x = Math.pow(i, -s); w.push(x); z += x; } return w.map(x => x / z); }
function divCalc(N, s) {
  const p = zipfP(DIV_L, s);
  let cz = 0; for (const q of p) cz += 1 - Math.pow(1 - q, N);
  const top = p.slice(0, 100).reduce((a, b) => a + b, 0);
  const cu = DIV_L * (1 - Math.pow(1 - 1 / DIV_L, N));
  return { zipf: cz, uni: cu, top, topU: 100 / DIV_L };
}
(function () {
  const box = $('#p5Bars'); if (!box) return;
  let s = 1.1;
  function draw() {
    const N = DIV_N[+$('#p5N').value]; $('#p5NV').textContent = fmt(N);
    const D = divCalc(N, s);
    hBars(box, ['覆盖到的叶子类目（共 20,000 个）', ['自由生成', D.zipf, DIV_L, '#e6261f', fmt(D.zipf)], ['按类目抽样', D.uni, DIV_L, '#0a5cff', fmt(D.uni)],
      '最常见的 100 个类目占全部题目的比例', ['自由生成', D.top, 1, '#e6261f', pct(D.top)], ['按类目抽样', D.topU, 1, '#0a5cff', pct(D.topU)]]);
    $('#p5Out').innerHTML = `生成 ${fmt(N)} 道题：自由生成只碰到 <b>${fmt(D.zipf)}</b> 个类目，按类目抽样碰到 <b>${fmt(D.uni)}</b> 个。自由生成时，最常见的 100 个类目占了 <b>${pct(D.top)}</b> 的题，这个比例不随题数下降：<b>多生成只会多出更多相似的题</b>。`;
  }
  onPress('[data-zs]', b => { s = +b.dataset.zs; draw(); });
  $('#p5N').addEventListener('input', draw);
})();

/* ---------- 6.2 R2E-Gym 论文：三个尺寸上的 SWE-bench Verified pass@1（底座 / SWE-Gym SFT / R2E-Gym SFT） ---------- */
const SFT = [['7B', 1.8, 10.6, 19.0], ['14B', 4.0, 16.4, 26.8], ['32B', 7.0, 20.6, 34.4]];
(function () {
  const box = $('#p6Bars'); if (!box) return;
  onPress('[data-sz]', b => {
    const [n, base, gym, r2e] = SFT[+b.dataset.sz];
    hBars(box, [[`Qwen2.5-Coder-${n} 底座`, base, 40, 'var(--line-strong)', base.toFixed(1) + '%'],
      ['+ SWE-Gym 轨迹（491 条）', gym, 40, '#8a9099', gym.toFixed(1) + '%'],
      ['+ R2E-Gym 轨迹（3,321 条）', r2e, 40, '#0a5cff', r2e.toFixed(1) + '%']]);
    $('#p6Out').innerHTML = `${n}：SWE-Gym 轨迹 +${(gym - base).toFixed(1)} 分，R2E-Gym 轨迹 +${(r2e - base).toFixed(1)} 分，两者相差 <b>${(r2e - gym).toFixed(1)} 分</b>。`;
  });
})();

/* ---------- 7.2 一组 8 条：GRPO / RLOO / RLOO + 丢掉截断 ---------- */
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
  const grid = $('#p7Grid'); if (!grid) return;
  const st = [1, 1, 1, 0, 0, 0, 2, 2];
  const NAME = ['失败', '成功', '截断'], CLS = ['no', 'ok', ''];
  const show = v => v === null ? '—' : (Math.abs(v) < 0.005 ? '0' : sgn(v));
  function draw() {
    grid.innerHTML = st.map((s, i) => `<button class="gc ${CLS[s]}" data-i="${i}"><span class="dv">#${i + 1}</span><span class="rv"${s === 2 ? ' style="background:var(--amber-s);color:var(--amber)"' : ''}>${NAME[s]}</span></button>`).join('');
    $$('button', grid).forEach(b => b.addEventListener('click', () => { const i = +b.dataset.i; st[i] = { 1: 0, 0: 2, 2: 1 }[st[i]]; draw(); }));
    const A = groupAdv(st);
    const row = (n, arr) => `<tr><td>${n}</td><td style="font-family:var(--mono);font-size:14px">${arr.map(show).join(' · ')}</td></tr>`;
    $('#p7Tab tbody').innerHTML = row('GRPO（截断记 0，除以标准差）', A.grpo) + row('RLOO（截断记 0）', A.rloo) + row('RLOO + 丢掉截断（DeepSWE 式）', A.filt);
    const ok = st.filter(s => s === 1).length, tr = st.filter(s => s === 2).length;
    const zero = a => a.every(v => v === null || Math.abs(v) < 1e-9);
    $('#p7Out').innerHTML = `成功 ${ok}、失败 ${8 - ok - tr}、截断 ${tr}。` +
      (zero(A.grpo) && zero(A.filt) ? ' <b>组内没有差别，这一组不产生梯度。</b>' :
        zero(A.filt) ? ' 截断记 0 时组内有差别；丢掉截断之后剩下的全对或全错，第三行不产生梯度。' :
          tr > 0 ? ` 截断记 0 时，${tr} 条截断的轨迹和失败的一样被往下推；丢掉之后它们不参与，剩下 ${8 - tr} 条之间比较。` : ' 没有截断，后两行相同。');
  }
  draw();
})();

/* ---------- 7.4 公开结果（SWE-bench Verified，作者报告） ---------- */
const ROUTE = [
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
  const box = $('#p7rBars'); if (!box) return;
  onPress('[data-rt]', b => {
    const f = b.dataset.rt;
    const rows = ROUTE.filter(r => f === 'all' || (f === '32' ? r[3] : r[2] === f));
    const C = { sft: '#0a5cff', rl: '#e6261f', sftrl: '#00a05a', wf: '#ffb400' };
    hBars(box, rows.map(r => [r[0], r[1], 70, C[r[2]], r[1].toFixed(1) + '%']));
    $('#p7rOut').innerHTML = '<ul>' + rows.map(r => `<li><b>${r[0]}</b>：${r[4]}</li>`).join('') + '</ul>';
  });
})();

/* ---------- 8.2 广播 vs 写入归因（本文设想，参数示意） ---------- */
const CR = [['T1', 'x'], ['T2', 'x'], ['T3', 'x'], ['T4', 'x'], ['T5', 'g'], ['T6', 'e'], ['T7', 'x'], ['T8', 'x'], ['T9', 'e'], ['T10', 'x'], ['T11', 'x'], ['T12', 'x']];
function crCalc(win, beta) {
  const A = win ? 1 : -1;
  return CR.map(([n, k], i) => {
    const ran = win || ![8, 9, 10].includes(i);           // 失败轨迹：T8 之后直接提交，T9–T11 没有发生
    if (!ran) return { n, ran, b: 0, w: 0 };
    const w = k === 'g' ? -0.5 : k === 'e' ? A : beta * A;
    return { n, ran, b: A, w };
  });
}
(function () {
  const svg = $('#p8Svg'); if (!svg) return;
  let win = 1;
  function draw() {
    const beta = +$('#p8B').value; $('#p8BV').textContent = beta.toFixed(1);
    const R = crCalc(win, beta);
    clear(svg);
    const X = i => 70 + i * 64, Y0 = 140, H = 100;
    el('line', { x1: 50, x2: 840, y1: Y0, y2: Y0, stroke: 'var(--line-strong)' }, svg);
    [1, -1].forEach(v => tx(svg, 44, Y0 - v * H + 4, sgn(v, 0), { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }));
    R.forEach((r, i) => {
      const kind = CR[i][1];
      tx(svg, X(i) + 16, 268, r.n, { 'text-anchor': 'middle', 'font-size': 12, fill: r.ran ? 'var(--ink2)' : 'var(--faint)' });
      tx(svg, X(i) + 16, 284, kind === 'e' ? '编辑' : kind === 'g' ? '被拦下' : i === 11 ? '提交' : '探索', { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--mute)' });
      if (!r.ran) { tx(svg, X(i) + 16, Y0 - 8, '未执行', { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--faint)' }); return; }
      const bar = (x, v, c) => el('rect', { x, y: v >= 0 ? Y0 - v * H : Y0, width: 14, height: Math.max(1, Math.abs(v) * H), fill: c, rx: 2 }, svg);
      bar(X(i), r.b, '#b8bec7'); bar(X(i) + 17, r.w, '#0a5cff');
    });
    el('rect', { x: 560, y: 14, width: 12, height: 12, fill: '#b8bec7' }, svg); tx(svg, 578, 24, '广播', { 'font-size': 12.5, fill: 'var(--ink2)' });
    el('rect', { x: 630, y: 14, width: 12, height: 12, fill: '#0a5cff' }, svg); tx(svg, 648, 24, '写入归因（本文设想）', { 'font-size': 12.5, fill: 'var(--ink2)' });
    const t5 = R[4], t6 = R[5];
    $('#p8Out').innerHTML = win
      ? `成功：广播给每一步 +1。写入归因给 T6、T9（留在 diff 里的编辑）+1，T5（被拦下）${sgn(t5.w)}，其余探索步 ${sgn(beta)}。`
      : `失败（设想 T8 发现回归后直接提交）：广播给执行过的 9 步都是 −1。写入归因只把 −1 给留在 diff 里的 T6（${sgn(t6.w)}），T5 ${sgn(t5.w)}，探索步 ${sgn(-beta)}。`;
  }
  onPress('[data-cr]', b => { win = +b.dataset.cr; draw(); });
  $('#p8B').addEventListener('input', draw);
})();

/* ---------- 9.2 SWE-agent Table 3（GPT-4 Turbo，SWE-bench Lite，%） ---------- */
const ACI = { edit: [['带 linter', 18.0], ['不带 linter', 15.0], ['没有编辑命令', 10.3]], search: [['汇总式', 18.0], ['逐条翻看', 12.0], ['没有搜索', 15.7]],
  view: [['100 行窗口', 18.0], ['30 行窗口', 14.3], ['整个文件', 12.7]], ctx: [['最近 5 轮', 18.0], ['完整历史', 15.0]], demo: [['有示范', 18.0], ['无示范', 16.3]] };
const ACIN = { edit: '编辑', search: '搜索', view: '查看器', ctx: '上下文', demo: '示范' };
(function () {
  const box = $('#p9Bars'); if (!box) return;
  const cur = { edit: 0, search: 0, view: 0, ctx: 0, demo: 0 };
  const btns = $$('[data-ac]');
  function draw() {
    btns.forEach(b => { const [k, v] = b.dataset.ac.split(':'); b.setAttribute('aria-pressed', cur[k] === +v ? 'true' : 'false'); });
    const changed = Object.keys(cur).filter(k => cur[k] !== 0);
    const rows = [['默认配置', 18.0, 25, 'var(--line-strong)', '18.0%']];
    changed.forEach(k => { const [n, v] = ACI[k][cur[k]]; rows.push([`${ACIN[k]}：${n}`, v, 25, v < 18 ? '#e6261f' : '#0a5cff', v.toFixed(1) + '%']); });
    hBars(box, rows);
    if (!changed.length) $('#p9Out').innerHTML = '这是默认配置：300 题解决 54 题，18.0%。在任意一行选一个非默认项。';
    else if (changed.length === 1) { const k = changed[0], [n, v] = ACI[k][cur[k]]; $('#p9Out').innerHTML = `只把${ACIN[k]}改成“${n}”：<b>${v.toFixed(1)}%</b>，比默认少 ${(18 - v).toFixed(1)} 个百分点（约 ${Math.round((18 - v) * 3)} 道题），相对下降 ${pct((18 - v) / 18)}。`; }
    else $('#p9Out').innerHTML = `你同时改了 ${changed.length} 项。<b>论文只做了单项消融，组合效果没有报告</b>；上面列出的是各项单独改动时的结果，不能相加。`;
  }
  btns.forEach(b => b.addEventListener('click', () => { const [k, v] = b.dataset.ac.split(':'); cur[k] = +v; draw(); }));
  draw();
})();

/* ---------- 9.3 MiMo-V2.6 Table 7（7 个 harness） ---------- */
const HN = ['mini-harness 1', 'mini-harness 2', 'mini-harness 3', 'mini-harness 4', 'codex', 'claude code', 'mini-swe-agent'];
const HT = [
  ['SWE-bench Verified', [[58.4, 36.4, 54.8, 57.8, 48.6, 54.8, 60.6], [61.7, 63.9, 61.7, 63.1, 58.5, 61.7, 65.3], [67.9, 65.1, 66.6, 67.2, 61.1, 65.3, 66.7]], [53.1, 62.3, 65.7]],
  ['SWE-bench Pro', [[33.5, 15.2, 31.1, 31.1, 23.1, 26.9, 31.6], [45.2, 46.6, 45.1, 45.5, 40.3, 42.2, 45.6], [48.5, 46.9, 47.6, 48.0, 42.6, 43.1, 48.4]], [27.5, 44.4, 46.5]],
  ['MiMo Code Bench mini', [[19.0, 7.5, 16.5, 22.5, 10.5, 13.5, 17.5], [53.2, 56.7, 51.5, 56.3, 46.0, 51.2, 56.8], [62.5, 64.5, 57.0, 63.3, 50.7, 53.0, 62.0]], [15.3, 53.1, 59.0]]
];
const HS = ['Qwen3.5-9B 底座', '蒸馏 SFT', '+ 多 harness RL'];
function hnStats(b, s) { const v = HT[b][1][s]; return { max: Math.max(...v), min: Math.min(...v), mean: HT[b][2][s], v }; }
(function () {
  const box = $('#p9hBars'); if (!box) return;
  let b = 0, s = 2;
  function draw() {
    const S = hnStats(b, s);
    hBars(box, S.v.map((x, i) => [HN[i] + (i < 4 ? '（训练）' : '（没见过）'), x, 80, i < 4 ? '#8a9099' : '#0a5cff', x.toFixed(1)]));
    const lo = HN[S.v.indexOf(S.min)], hi = HN[S.v.indexOf(S.max)];
    $('#p9hOut').innerHTML = `${HT[b][0]} · ${HS[s]}：7 个 harness 的平均 <b>${S.mean.toFixed(1)}</b>（Table 7 的 Mean 列），极差 <b>${(S.max - S.min).toFixed(1)}</b>（${lo} ${S.min.toFixed(1)} 对 ${hi} ${S.max.toFixed(1)}）。`;
  }
  onPress('[data-hb]', x => { b = +x.dataset.hb; draw(); });
  onPress('[data-hs]', x => { s = +x.dataset.hs; draw(); });
})();

/* ---------- 9.5 12 步里的上下文（全部示意） ---------- */
const STEP = [
  ['T1', 60, 'search_dir', '搜索结果 3 行。SFT：学；RL：共享轨迹的 advantage。'],
  ['T2', 1400, 'open parse.py', '100 行文件内容，是整条轨迹最长的观测之一。五步之后它会被折叠成一行。'],
  ['T3', 20, 'create repro.py', '只返回“文件已创建”。复现习惯是 SFT 要教的重点（第 6 站）。'],
  ['T4', 80, 'python repro.py', '输出 2023-03-01：问题复现。'],
  ['T5', 300, 'edit（语法错误）', 'Linter 拒绝，返回错误和原文。SFT：loss 掩掉；RL：留在样本里，最好单独给负分（第 5 章 5.4）。'],
  ['T6', 40, 'edit（闰年规则只对一半）', '编辑生效。它的主体会留在最终 diff 里（第 8 站）。'],
  ['T7', 60, 'python repro.py', '抛出 ValueError：issue 里的情况修好了。'],
  ['T8', 900, 'pytest tests/', '1 个失败：test_century_leap。整条轨迹的转折点，没有 P2P 测试就发现不了。'],
  ['T9', 40, 'edit（补上 400 规则）', '编辑生效。'],
  ['T10', 120, 'pytest tests/', '全部通过。'],
  ['T11', 20, 'rm repro.py', '清理工作区，最终 diff 只剩 parse.py。'],
  ['T12', 10, 'submit', '评测：新容器、注入隐藏测试，F2P 1/1、P2P 31/31，奖励 1。']
];
const CTX = { FIX: 2700, OUT: 120, LINE: 20, KEEP: 5 };
function ctxAt(k) {
  let full = CTX.FIX, col = CTX.FIX;
  for (let i = 0; i < k; i++) { full += CTX.OUT + STEP[i][1]; col += CTX.OUT + (i >= k - CTX.KEEP ? STEP[i][1] : Math.min(CTX.LINE, STEP[i][1])); }
  return { full, col };
}
(function () {
  const svg = $('#p9cSvg'); if (!svg) return;
  function draw() {
    const k = +$('#p9S').value; $('#p9SV').textContent = 'T' + k;
    clear(svg);
    const all = STEP.map((_, i) => ctxAt(i + 1)), mx = 9000;
    const X = i => 80 + i * 62, Y = v => 200 - v / mx * 170;
    [0, 3000, 6000, 9000].forEach(v => { el('line', { x1: 70, x2: 840, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 64, Y(v) + 4, (v / 1000) + 'K', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
    all.forEach((c, i) => {
      const on = i < k, x = X(i);
      el('rect', { x, y: Y(c.full), width: 24, height: 200 - Y(c.full), fill: on ? '#b8bec7' : 'var(--soft)', rx: 2 }, svg);
      el('rect', { x: x + 27, y: Y(c.col), width: 24, height: 200 - Y(c.col), fill: on ? '#0a5cff' : 'var(--soft)', rx: 2 }, svg);
      tx(svg, x + 25, 222, STEP[i][0], { 'text-anchor': 'middle', 'font-size': 12, fill: i === k - 1 ? 'var(--ink)' : 'var(--mute)', 'font-weight': i === k - 1 ? 700 : 400 });
    });
    el('rect', { x: 560, y: 10, width: 12, height: 12, fill: '#b8bec7' }, svg); tx(svg, 578, 20, '完整历史', { 'font-size': 12.5, fill: 'var(--ink2)' });
    el('rect', { x: 660, y: 10, width: 12, height: 12, fill: '#0a5cff' }, svg); tx(svg, 678, 20, '只留最近 5 步', { 'font-size': 12.5, fill: 'var(--ink2)' });
    const s = STEP[k - 1], c = all[k - 1];
    $('#p9cOut').innerHTML = `<b>${s[0]} · <code>${s[2]}</code></b>：观测约 ${fmt(s[1])} token。${s[3]}<br>此时上下文：完整历史 <b>${fmt(c.full)}</b> token，折叠后 <b>${fmt(c.col)}</b> token。`;
  }
  $('#p9S').addEventListener('input', draw);
  draw();
})();

/* ---------- 10.3 有界超额采样（时长分布示意）
   Xing4.1 博文：约 80% 的任务 10 分钟内完成，少数要几个小时；一次更新要 100 条，系统提前启动 130 个。
   这里把任务时长设成对数正态，满足 P(T ≤ 10 分钟) = 0.8、P(T > 120 分钟) = 1%（后一条是示意）。
   一次启动 N 个、凑够 B 条就更新：第 B 条完成的时间约为时长分布的 B / (N + 1) 分位数。 */
const DUR = (function () {
  const z80 = normInv(0.8), z99 = normInv(0.99);
  const sigma = (Math.log(120) - Math.log(10)) / (z99 - z80), mu = Math.log(10) - z80 * sigma;
  return { mu, sigma };
})();
const durQ = q => Math.exp(DUR.mu + DUR.sigma * normInv(q));
const durCdf = t => normCdf((Math.log(t) - DUR.mu) / DUR.sigma);
function overCalc(B, N) {
  const wait = durQ(B / (N + 1));
  return { wait, extra: N - B, longShare: 1 - durCdf(wait), base: durQ(B / (B + 1)) };
}
(function () {
  const box = $('#p10Bars'); if (!box) return;
  const mm = m => m >= 60 ? (m / 60).toFixed(1) + ' 小时' : m.toFixed(1) + ' 分钟';
  function draw() {
    const N = +$('#p10N').value; $('#p10NV').textContent = fmt(N);
    const O = overCalc(100, N);
    hBars(box, ['凑够 100 条要等多久', ['启动 100 个', O.base, O.base, '#8a9099', mm(O.base)], [`启动 ${N} 个`, O.wait, O.base, '#0a5cff', mm(O.wait)]]);
    $('#p10Out').innerHTML = N === 100 ? `不超额：要等这 100 个里最慢的那个，约 <b>${mm(O.base)}</b>。大部分任务几分钟就跑完了，训练侧和它们占着的推理资源在剩下的时间里空等。`
      : `启动 ${N} 个：第 100 条约在 <b>${mm(O.wait)}</b> 完成，比不超额快 ${(O.base / O.wait).toFixed(0)} 倍。代价是多占 <b>${O.extra}</b> 个沙箱和对应的推理。`
        + ` 另一面：凑进这一批的都是 ${mm(O.wait)} 内跑完的任务，而全部任务里有 <b>${pct(O.longShare)}</b> 比这更慢，<b>这一批偏向快的题</b>。没跑完的 ${O.extra} 个要么丢掉，要么用 partial rollout 接着跑、进入后面的批次。`;
  }
  $('#p10N').addEventListener('input', draw);
  draw();
})();

/* ---------- 11.3 半开放域：两类用户 × 三种训练数据（全部示意）
   share：这类用户的请求落在各类目的比例；cov：训练数据里有相近任务的程度（0–1）。 */
const OPEN_CAT = ['修 bug', '实现新功能', '重构', '排查线上问题', '数据处理脚本', '前端页面', 'SVG / 3D 画图'];
const OPEN_POP = { office: [0.25, 0.25, 0.12, 0.13, 0.15, 0.08, 0.02], tester: [0.10, 0.10, 0.05, 0.03, 0.12, 0.25, 0.35] };
const OPEN_SRC = [
  ['榜单式数据（SWE + Terminal）', [0.9, 0.5, 0.4, 0.2, 0.8, 0.1, 0.0]],
  ['+ 办公用户回流的模拟任务', [0.9, 0.85, 0.75, 0.7, 0.85, 0.4, 0.05]],
  ['+ 针对弱项补的模拟任务', [0.9, 0.85, 0.75, 0.7, 0.85, 0.75, 0.7]]
];
function openCov(pop, src) { const sh = OPEN_POP[pop], cv = OPEN_SRC[src][1]; return sh.reduce((a, s, i) => a + s * cv[i], 0); }
(function () {
  const box = $('#p11Bars'); if (!box) return;
  let pop = 'office', src = 1;
  function draw() {
    const sh = OPEN_POP[pop], cv = OPEN_SRC[src][1];
    hBars(box, OPEN_CAT.map((c, i) => [`${c} · ${Math.round(sh[i] * 100)}%`, cv[i], 1, cv[i] >= 0.7 ? '#0a5cff' : cv[i] >= 0.4 ? '#ffb400' : '#e6261f', cv[i].toFixed(2)]));
    const o = openCov('office', src), t = openCov('tester', src);
    $('#p11Out').innerHTML = `${OPEN_SRC[src][0]}：按请求加权的覆盖度，办公开发者 <b>${o.toFixed(2)}</b>，尝鲜测评者 <b>${t.toFixed(2)}</b>。` +
      (src === 1 ? ' 同一个模型、同一份数据，换一群用户就差了一大截：回流数据只代表在用它的那群人。' : src === 0 ? ' 只训榜单式的题，两群用户的覆盖都低；办公场景里新功能、重构、排查线上问题这几类请求占了一半，这些恰好是榜单覆盖最弱的地方。' : ' 针对弱项补题之后，两群用户的差距才缩小。前提是先知道弱项在哪：这正是回流数据和失败分析给的。');
  }
  onPress('[data-pop]', b => { pop = b.dataset.pop; draw(); });
  onPress('[data-src]', b => { src = +b.dataset.src; draw(); });
})();

/* ---------- 11.5 测试时扩展（SWE-bench Verified） ---------- */
const TTS = [
  ['R2E-Gym 32B', 34.4, 64.4, 26, [['只用执行式 verifier', 43.7], ['只用非执行式 verifier', 42.8], ['两者结合', 51.0]]],
  ['DeepSWE', 42.2, 71.0, 16, [['结合式 verifier', 59.0]]]
];
function ttsGap(r, v) { return (v - r[1]) / (r[2] - r[1]); }
(function () {
  const box = $('#p11tBars'); if (!box) return;
  onPress('[data-tt]', b => {
    const r = TTS[+b.dataset.tt];
    hBars(box, [['Pass@1', r[1], 80, 'var(--line-strong)', r[1].toFixed(1) + '%'], ...r[4].map(([n, v]) => [`Best@${r[3]} · ${n}`, v, 80, '#0a5cff', v.toFixed(1) + '%']), [`Pass@${r[3]}（完美挑选）`, r[2], 80, '#00a05a', r[2].toFixed(1) + '%']]);
    $('#p11tOut').innerHTML = `${r[0]}：Pass@1 到 Pass@${r[3]} 的差距是 ${(r[2] - r[1]).toFixed(1)} 分。` + r[4].map(([n, v]) => `${n}拿回 <b>${(v - r[1]).toFixed(1)} 分</b>，即差距的 ${pct(ttsGap(r, v))}`).join('；') + '。';
  });
})();
