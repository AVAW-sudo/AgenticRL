/* 第 7 章的两个动手实验：基础设施故障记 0 分还是剔除、三种做法在四种塑形下的回报。 */

/* ---------- 7.4 故障记 0 分 vs 剔除 ---------- */
(function () {
  const bars = $('#nzBars'); if (!bars) return;
  const NG = 20000;
  function grpo(R) {
    const n = R.length; if (n < 2) return R.map(() => 0);
    const m = R.reduce((a, b) => a + b, 0) / n;
    const s = Math.sqrt(R.reduce((a, r) => a + (r - m) ** 2, 0) / (n - 1));
    return R.map(r => s > 0 ? (r - m) / (s + 1e-6) : 0);
  }
  function draw() {
    const p = +$('#nzP').value, f = +$('#nzF').value, G = +$('#nzG').value;
    $('#nzPV').textContent = p.toFixed(2); $('#nzFV').textContent = Math.round(f * 100) + '%'; $('#nzGV').textContent = G;
    const rng = rngFrom(20261208);
    let okN = 0, okNegZ = 0, okNegM = 0, hitN = 0, hitA = 0, zeroN = 0, zeroOk = 0;
    for (let g = 0; g < NG; g++) {
      const ok = [], fail = [];
      for (let i = 0; i < G; i++) { ok.push(rng() < p); fail.push(rng() < f); }
      const Rz = ok.map((o, i) => (o && !fail[i]) ? 1 : 0);
      const Az = grpo(Rz);
      const keep = ok.map((o, i) => i).filter(i => !fail[i]);
      const Am = grpo(keep.map(i => ok[i] ? 1 : 0));
      const Amap = {}; keep.forEach((i, j) => { Amap[i] = Am[j]; });
      for (let i = 0; i < G; i++) {
        if (Rz[i] === 0) { zeroN++; if (ok[i]) zeroOk++; }
        if (!ok[i]) continue;
        okN++;
        if (Az[i] < -1e-9) okNegZ++;
        if (!fail[i] && Amap[i] < -1e-9) okNegM++;
        if (fail[i]) { hitN++; hitA += Az[i]; }
      }
    }
    const negZ = okNegZ / okN, negM = okNegM / okN, avgHit = hitN ? hitA / hitN : 0, falseZero = zeroN ? zeroOk / zeroN : 0;
    const row = (n, v, max, lab, col) => `<div class="r"><span>${n}</span><span class="tr"><i style="width:${Math.min(100, Math.abs(v) / max * 100).toFixed(1)}%;background:${col}"></i></span><span class="v">${lab}</span></div>`;
    bars.innerHTML = `<div class="bh">真正做对的样本里，拿到负 advantage 的比例</div>` +
      row('记 0 分', negZ, 0.5, pct(negZ), '#e6261f') + row('剔除', negM, 0.5, pct(negM), '#0a5cff') +
      `<div class="bh">被判 0 分的样本里，其实做对了的比例</div>` +
      row('记 0 分', falseZero, 0.5, pct(falseZero), '#e6261f') +
      `<div class="bh">做对了却撞上故障的样本，平均 advantage</div>` +
      row('记 0 分', avgHit, 2.5, sgn(avgHit), '#e6261f');
    $('#nzOut').innerHTML = f === 0 ? '没有故障时两种做法完全相同。把故障率拉上去看看。' :
      `故障率 ${Math.round(f * 100)}%、真实通过率 ${p.toFixed(2)}：记 0 分时，<b>${pct(negZ)}</b> 的正确样本被推低，平均 advantage 约 <b>${sgn(avgHit)}</b>；被判 0 分的样本里有 ${pct(falseZero)} 其实是对的。剔除时，留下的正确样本没有一条拿到负 advantage。代价是 batch 变小了 ${Math.round(f * 100)}% 左右。`;
  }
  ['#nzP', '#nzF', '#nzG'].forEach(s => $(s).addEventListener('input', draw));
  draw();
})();

/* ---------- 7.6 奖励塑形 ---------- */
(function () {
  const bars = $('#shBars'); if (!bars) return;
  let mode = 1;
  // 三种做法：步数、工具调用次数、通过数上升次数；势函数差的总和恒为 5b
  const PLANS = [['① 直接修（5 步）', 5, 5], ['② 先调 30 次无关工具再修', 35, 5], ['③ 改坏再修好 10 次，再做完', 25, 15]];
  const NAMES = ['不塑形', '每次工具调用 +b', '通过数上升 +b', '势函数差'];
  function draw() {
    const b = +$('#shB').value; $('#shBV').textContent = b.toFixed(3).replace(/0$/, '');
    const ret = PLANS.map(p => 1 + (mode === 0 ? 0 : mode === 1 ? p[1] * b : mode === 2 ? p[2] * b : 5 * b));
    const best = Math.max(...ret), max = Math.max(2, best);
    bars.innerHTML = PLANS.map((p, i) => `<div class="r"><span>${p[0]}</span><span class="tr"><i style="width:${(ret[i] / max * 100).toFixed(1)}%;background:${Math.abs(ret[i] - best) < 1e-9 ? '#0f8a7d' : '#b8bec6'}"></i></span><span class="v">${ret[i].toFixed(3)}</span></div>`).join('');
    const winners = PLANS.filter((p, i) => Math.abs(ret[i] - best) < 1e-9).map(p => p[0].slice(0, 1));
    let s = `“${NAMES[mode]}”下的回报（绿色为最优）：`;
    if (winners.length === 3) s += mode === 3 ? '三种做法打平。势函数差沿任何路径的总和都是 Φ(终点) − Φ(起点) = 5b，绕圈和反复刷分的净收益是零，最优策略和不塑形时一样。' : '三种做法打平：只看结果的奖励不区分做法。';
    else if (b === 0) s += '过程分为 0，等于不塑形。';
    else s += `最优的是 ${winners.join('、')}。` + (mode === 1 ? '奖励跟着调用次数涨，模型被推向“多调工具、把预算用满”。' : '“上升”这个事件可以反复制造：改坏再修好，每一轮都能再拿一次分。');
    $('#shOut').innerHTML = s;
  }
  $('#shB').addEventListener('input', draw);
  const sb = $$('[data-sh]');
  sb.forEach(btn => btn.addEventListener('click', () => { mode = +btn.dataset.sh; pressGroup(sb, btn); draw(); }));
  draw();
})();
