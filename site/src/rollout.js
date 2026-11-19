/* 图解页交互：九个步骤共用一份状态，任何开关改变后重画全部表格。
   计算交给 rollout-math.js；这里只负责数据、表格和“这一格怎么来”的说明。所有数值是示意值。 */
(() => {
  'use strict';
  const M = window.RolloutMath;
  const main = document.getElementById('walk-main');
  if (!M || !main) return;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = (x, d = 2) => {
    const v = Math.abs(x) < 0.5 * Math.pow(10, -d) ? 0 : x;
    return (v < 0 ? '−' : '') + Math.abs(v).toFixed(d);
  };
  const signed = (x, d = 2) => (x > 0 && Math.abs(x) >= 0.5 * Math.pow(10, -d) ? '+' : '') + num(x, d);

  const SRC = { template: '模板与任务', policy: '模型采样', env: '环境返回' };
  // d：训练引擎重算时与推理引擎的对数概率差（倍数 1 时）；delta：前一个 minibatch 让 log p_θ 移动的量（幅度 1 时）。
  const COLS = [
    { key: 'x', label: '任务 + 截图₀', src: 'template', seg: 'x' },
    { key: 'a1a', label: 'edit(名称,', src: 'policy', seg: 'a₁', logq: -0.29, d: 0.02, delta: 0.15 },
    { key: 'a1b', label: '"report.txt"', src: 'policy', seg: 'a₁', logq: -0.06, d: -0.01, delta: 0.05 },
    { key: 'a1c', label: ')', src: 'policy', seg: 'a₁', logq: -0.03, d: 0.005, delta: 0.02 },
    { key: 'o1', label: '输入框显示 report.txt', src: 'env', seg: 'o₁' },
    { key: 'a2a', label: 'click(保存', src: 'policy', seg: 'a₂', logq: -0.11, d: -0.03, delta: 0.30 },
    { key: 'a2b', label: ')', src: 'policy', seg: 'a₂', logq: -0.01, d: 0, delta: 0.01 },
    { key: 'o2', label: '页面提示“已保存”', src: 'env', seg: 'o₂' },
    { key: 'a3', label: 'done()', src: 'policy', seg: 'a₃', logq: -0.05, d: 0.015, delta: 0.08 },
  ];
  const ACTION_SEGS = ['a₁', 'a₂', 'a₃'];
  const state = { rewards: [1, 0, 1, 0], std: true, maskEnv: false, k: 1, s: 1, sign: 'pos', tis: false };
  const explain = {};          // explain[step][key] = 说明文字
  let selected = {};           // 每一步当前选中的格子

  function compute() {
    const group = M.groupAdvantage(state.rewards, { normalizeStd: state.std });
    const A1 = group.adv[0];
    const negative = Math.min(...group.adv);
    const A = state.sign === 'pos' ? A1 : negative;
    const dir = state.sign === 'pos' ? 1 : -1;
    const cols = COLS.map(c => {
      const policy = c.src === 'policy';
      const out = { ...c, m: policy ? 1 : 0, shownMask: policy || (state.maskEnv && c.src === 'env') ? 1 : 0 };
      if (!policy) return out;
      out.logp0 = c.logq + state.k * c.d;
      out.rho = M.ratio(out.logp0, c.logq);
      out.w = M.tisWeight(out.rho);
      out.drift = dir * state.s * c.delta;
      out.r = Math.exp(out.drift);
      out.clip = M.clipObjective(out.r, A);
      out.weight = state.tis ? out.w : 1;
      out.loss = -out.weight * out.clip.term;
      return out;
    });
    const policyCols = cols.filter(c => c.src === 'policy');
    const L1 = M.sampleMeanLoss(policyCols.map(c => c.clip.term), policyCols.map(() => 1), state.tis ? policyCols.map(c => c.w) : null);
    return { group, A1, A, cols, policyCols, L1 };
  }

  function table(step, rows, cols) {
    explain[step] = explain[step] || {};
    const head = cols.map(c => {
      explain[step]['h-' + c.key] = headExplain(c);
      return `<th scope="col"><button type="button" class="tok-head src-${c.src}" data-ex="h-${c.key}">${esc(c.label)}</button></th>`;
    }).join('');
    const body = rows.map(row => `<tr><th scope="row" class="rowlab">${row.label}</th>${cols.map(c => {
      const cell = row.cell(c);
      if (!cell) return '<td><span class="tok-val tok-empty">—</span></td>';
      const key = row.id + '-' + c.key;
      explain[step][key] = cell.ex;
      return `<td><button type="button" class="tok-val ${cell.cls || ''}" data-ex="${key}">${cell.text}</button></td>`;
    }).join('')}</tr>`).join('');
    return `<div class="tok-scroll" tabindex="0" role="region" aria-label="可横向滚动的表格"><table class="tok"><thead><tr><th class="rowlab" scope="col"><span class="sr-only">项目</span></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  function headExplain(c) {
    if (c.src === 'policy') return `「${c.label}」属于动作 ${c.seg}：模型在当时的上下文下采样出这个 token，harness 再把整段动作交给浏览器执行。`;
    if (c.src === 'env') return `「${c.label}」是浏览器执行上一个动作后写回上下文的内容。它由环境产生，模型没有选择它。`;
    return '任务说明和第一张截图由模板拼好，作为整条轨迹的开头 x。模型从这里开始读。';
  }

  const panels = {
    trajectory(c) {
      return table('trajectory', [
        { id: 'src', label: '来源', cell: col => ({ text: SRC[col.src], cls: 'src-' + col.src, ex: headExplain(col) }) },
        { id: 'seg', label: '片段', cell: col => ({ text: col.seg, ex: col.src === 'policy' ? `${col.seg} 是第 ${col.seg.slice(1)} 次模型动作的一部分。` : col.src === 'env' ? `${col.seg} 是第 ${col.seg.slice(1)} 次环境返回。` : 'x 是任务输入：任务说明加第一张截图，由模板拼好，不属于任何一次动作。' }) },
      ], c.cols);
    },
    mask(c) {
      const html = table('mask', [
        { id: 'm', label: 'm<sub>t</sub>', cell: col => {
          const wrong = col.src === 'env' && state.maskEnv;
          const ex = col.src === 'policy' ? 'm = 1：这是模型采样出来的动作 token，策略梯度在这个位置计算。'
            : wrong ? `m 被错误地设成 1：损失里会多出 R · ∇log p(「${col.label}」| h)。奖励越高，越把模型推向“预测工具会返回什么”，它会学会自己写出像工具输出的文字。后面几步仍按正确的 mask 计算。`
            : col.src === 'env' ? 'm = 0：环境返回留在上下文里，下一次动作仍会读到它；只是它不是模型的选择，不在这里计算损失。'
            : 'm = 0：模板和任务说明不是模型生成的。';
          return { text: String(col.shownMask), cls: wrong ? 'is-wrong' : col.shownMask ? 'is-on' : 'is-off', ex };
        } },
      ], c.cols);
      const warn = state.maskEnv ? '<p class="walk-status is-warn">环境返回被算进了损失：模型开始学“工具会返回什么”。这在数学上对应一项不属于目标函数的梯度，后面几步不采用这个设定。</p>'
        : '<p class="walk-status">6 个动作 token 计入损失；模板和两次环境返回只作为上下文。</p>';
      return html + warn;
    },
    logq(c) {
      const html = table('logq', [
        { id: 'm', label: 'm<sub>t</sub>', cell: col => ({ text: String(col.m), cls: col.m ? 'is-on' : 'is-off', ex: col.m ? 'm = 1，这个位置记录了 behavior log q。' : '不是模型采样的位置，没有 behavior log q。' }) },
        { id: 'lq', label: 'log q', cell: col => col.src !== 'policy' ? null : ({ text: num(col.logq), ex: `log q = ${num(col.logq)}，即 q ≈ ${num(Math.exp(col.logq), 3)}：推理引擎生成「${col.label}」时给出的概率，随 token 一起返回、存进 rollout_log_probs。以后重算得到的是新条件下的数，不能替换它。` }) },
      ], c.cols);
      const sums = ACTION_SEGS.map(seg => {
        const s = c.policyCols.filter(p => p.seg === seg).reduce((t, p) => t + p.logq, 0);
        return `${seg} 合计 ${num(s)}（q ≈ ${num(Math.exp(s), 2)}）`;
      }).join(' · ');
      return html + `<p class="walk-status">${sums}</p>`;
    },
    reward() {
      const checks = [
        ['name', '后台名称 = report.txt', '读后台记录确认名称已改。只看截图会把“改了输入框但没保存”误判成成功。'],
        ['owner', '责任人仍是 Lin', '检查其他字段没被顺手改坏。只检查目标字段的 verifier 放过这种副作用。'],
        ['saved', '记录已写入后台', '确认保存真的发生。模型点了保存、页面显示成功，后台写入仍可能失败。'],
      ];
      explain.reward = {};
      checks.forEach(([k, , ex]) => { explain.reward[k] = ex; });
      explain.reward.R = 'R = 1：三项都通过。这个 1 属于整条轨迹，不属于其中任何一个动作。';
      return `<div class="walk-checks">${checks.map(([k, label]) => `<button type="button" class="walk-check" data-ex="${k}"><span aria-hidden="true">✓</span>${label}</button>`).join('')}<button type="button" class="walk-check walk-r" data-ex="R">R = 1</button></div>`;
    },
    group(c) {
      const g = c.group;
      explain.group = {
        mean: `mean = (${state.rewards.join(' + ')}) / 4 = ${num(g.mean, 3)}`,
        std: `std = √(Σ(R − mean)² / (G − 1)) = √(${num(g.centered.reduce((s, x) => s + x * x, 0), 3)} / 3) = ${num(g.std, 3)}`,
      };
      const cards = state.rewards.map((r, i) => {
        explain.group['A' + i] = g.usedStd
          ? `A${i + 1} = (R${i + 1} − mean) / (std + ε) = (${r} − ${num(g.mean, 3)}) / (${num(g.std, 3)} + 10⁻⁶) = ${signed(g.adv[i], 3)}`
          : `A${i + 1} = R${i + 1} − mean = ${r} − ${num(g.mean, 3)} = ${signed(g.adv[i], 3)}（只减平均，不除以标准差）`;
        explain.group['R' + i] = i === 0 ? 'R₁ 来自第 4 步的 verifier，这里不能切换。' : `第 ${i + 1} 次尝试${r ? '成功' : '失败'}，点一下切换。`;
        return `<div class="attempt${i === 0 ? ' is-followed' : ''}"><p class="attempt-title">第 ${i + 1} 次${i === 0 ? ' · 正在跟踪' : ''}</p>
          <button type="button" class="attempt-r ${r ? 'is-ok' : 'is-fail'}" data-reward="${i}" data-ex="R${i}" ${i === 0 ? 'aria-disabled="true"' : ''} aria-label="第 ${i + 1} 次尝试的 reward：${r}">R = ${r}</button>
          <p class="attempt-a"><span>A</span><button type="button" class="tok-val" data-ex="A${i}">${signed(g.adv[i], 3)}</button></p></div>`;
      }).join('');
      const status = g.signal
        ? `<p class="walk-status">mean = <button type="button" class="inline-val" data-ex="mean">${num(g.mean, 3)}</button>，std = <button type="button" class="inline-val" data-ex="std">${num(g.std, 3)}</button>。高于平均的尝试被鼓励，低于平均的被抑制。</p>`
        : '<p class="walk-status is-warn">四次全对：减去平均后每条都是 0，这一组不提供学习信号，后面几步的 A 也都是 0。DAPO 的 dynamic sampling 会直接丢掉这类组。</p>';
      return `<div class="attempts">${cards}</div>${status}`;
    },
    broadcast(c) {
      return table('broadcast', [
        { id: 'm', label: 'm<sub>t</sub>', cell: col => ({ text: String(col.m), cls: col.m ? 'is-on' : 'is-off', ex: col.m ? 'm = 1：模型采样的动作 token，下一行的 A_t 取这条轨迹的 A₁。' : 'm = 0：这个位置不计算损失，下一行的 A_t 记为 0。' }) },
        { id: 'A', label: 'A<sub>t</sub>', cell: col => ({ text: col.m ? signed(c.A1, 3) : '0', cls: col.m ? (c.A1 > 0 ? 'is-pos' : c.A1 < 0 ? 'is-neg' : 'is-off') : 'is-off',
          ex: col.m ? `A_t = A₁ · m_t = ${signed(c.A1, 3)} × 1。编辑、保存、完成拿到同一个值，不分哪次动作更关键。` : 'm = 0，所以 A_t = 0。' }) },
      ], c.cols);
    },
    mismatch(c) {
      const html = table('mismatch', [
        { id: 'lq', label: 'log q', cell: col => col.src !== 'policy' ? null : ({ text: num(col.logq, 3), ex: `log q = ${num(col.logq, 3)}：推理引擎采样时记下的值（第 3 步）。` }) },
        { id: 'lp', label: 'log p₀', cell: col => col.src !== 'policy' ? null : ({ text: num(col.logp0, 3), ex: `log p₀ = ${num(col.logp0, 3)}：训练引擎用同一份权重、同一段输入重算的值。与 log q 差 ${signed(col.logp0 - col.logq, 3)}。` }) },
        { id: 'rho', label: 'ρ', cell: col => col.src !== 'policy' ? null : ({ text: num(col.rho, 3), cls: col.rho > 2 ? 'is-neg' : '',
          ex: `ρ = exp(log p₀ − log q) = exp(${num(col.logp0, 3)} − (${num(col.logq, 3)})) = exp(${signed(col.logp0 - col.logq, 3)}) = ${num(col.rho, 3)}${col.rho > 2 ? '。超过 2，TIS 把权重截到 2。' : col.rho < 1 ? '。小于 1：训练引擎认为这个 token 比采样时更不可能。' : '。'}` }) },
        { id: 'w', label: 'TIS w', cell: col => col.src !== 'policy' ? null : ({ text: num(col.w, 3), cls: col.w !== col.rho ? 'is-neg' : '', ex: `w = clip(ρ, 0, 2) = ${num(col.w, 3)}${col.w !== col.rho ? '：被截断，偏差为 ρ − 2 的那一部分。' : '：在区间内，保持原值。'}` }) },
      ], c.cols);
      const absDiff = c.policyCols.reduce((s, p) => s + Math.abs(p.logp0 - p.logq), 0) / c.policyCols.length;
      const cut = c.policyCols.filter(p => p.w !== p.rho).length;
      return html + `<p class="walk-status${cut ? ' is-warn' : ''}">平均 |log p₀ − log q| = ${num(absDiff, 3)}（slime 记作 train_rollout_logprob_abs_diff）· 被 TIS 截断 ${cut} / 6</p>`;
    },
    clip(c) {
      const html = table('clip', [
        { id: 'dr', label: 'log p<sub>θ</sub> − log p₀', cell: col => col.src !== 'policy' ? null : ({ text: signed(col.drift, 3), ex: `前一个 minibatch 更新后，这个 token 的对数概率移动了 ${signed(col.drift, 3)}。` }) },
        { id: 'r', label: 'r', cell: col => col.src !== 'policy' ? null : ({ text: num(col.r, 3), ex: `r = exp(${signed(col.drift, 3)}) = ${num(col.r, 3)}；裁剪区间是 [${num(col.clip.lo, 2)}, ${num(col.clip.hi, 2)}]。` }) },
        { id: 't', label: '目标项', cell: col => col.src !== 'policy' ? null : ({ text: signed(col.clip.term, 3), cls: col.clip.clipped ? 'is-clipped' : '',
          ex: `A = ${signed(c.A, 3)}，r = ${num(col.r, 3)}。r·A = ${signed(col.r * c.A, 3)}，clip(r)·A = ${signed(col.clip.clippedRatio * c.A, 3)}，取较小者 ${signed(col.clip.term, 3)}。` +
            (c.A === 0 ? 'A = 0，这个 token 不贡献梯度。' : col.clip.clipped ? '取到了裁剪分支：这个 token 已经朝有利方向走过头，本次不再贡献梯度。' : '没有被裁剪，梯度照常。') }) },
        { id: 'g', label: '梯度', cell: col => col.src !== 'policy' ? null : ({ text: c.A === 0 ? '无' : col.clip.clipped ? '裁剪' : '有', cls: col.clip.clipped ? 'is-clipped' : c.A === 0 ? 'is-off' : 'is-on',
          ex: col.clip.clipped ? '裁剪分支对 r 是常数，这一项对参数的梯度为 0。' : c.A === 0 ? 'A = 0，乘出来的梯度为 0。' : '目标项随 r 变化，梯度照常回传。' }) },
      ], c.cols);
      const n = c.policyCols.filter(p => p.clip.clipped).length;
      const note = state.s === 0 ? '更新幅度为 0：p_θ = p₀，r 恒为 1，裁剪不会触发。这就是每批数据只做一次优化器更新时的情形。'
        : `当前 A = ${signed(c.A, 3)}${state.sign === 'neg' ? '（取组里失败尝试的 advantage；token 沿用第 1 条，只为演示裁剪方向）' : ''} · 被裁剪 ${n} / 6`;
      return html + `<p class="walk-status${n ? ' is-warn' : ''}">${note}</p>`;
    },
    loss(c) {
      const rows = [
        { id: 't', label: '目标项', cell: col => col.src !== 'policy' ? null : ({ text: signed(col.clip.term, 3), cls: col.clip.clipped ? 'is-clipped' : '', ex: `第 8 步的目标项 ${signed(col.clip.term, 3)}。` }) },
      ];
      if (state.tis) rows.push({ id: 'w', label: 'TIS w', cell: col => col.src !== 'policy' ? null : ({ text: num(col.w, 3), ex: `第 7 步的截断权重 ${num(col.w, 3)}，不参与求导。` }) });
      rows.push({ id: 'l', label: '损失 ℓ<sub>t</sub>', cell: col => col.src !== 'policy' ? null : ({ text: signed(col.loss, 3), cls: col.clip.clipped ? 'is-clipped' : '',
        ex: `ℓ = −${state.tis ? 'w · ' : ''}目标项 = −${state.tis ? num(col.w, 3) + ' × ' : ''}(${signed(col.clip.term, 3)}) = ${signed(col.loss, 3)}${col.clip.clipped ? '。数值还在，但这一项不回传梯度。' : '。'}` }) });
      const html = table('loss', rows, c.cols);
      const direction = c.A > 0 ? '最小化这个损失会提高没有被裁剪的动作 token 的概率。' : c.A < 0 ? '最小化这个损失会降低没有被裁剪的动作 token 的概率。' : 'A = 0，这条轨迹不改变参数。';
      return html + `<p class="walk-status">L₁ = −(1/6) Σ ${state.tis ? 'w · ' : ''}目标项 = <strong>${signed(c.L1, 3)}</strong>。${direction}组损失 L 是 4 条轨迹 L<sub>i</sub> 的平均，其余三条的 token 没有展开。</p>`;
    },
  };

  function render() {
    const c = compute();
    main.querySelectorAll('[data-panel]').forEach(el => { el.innerHTML = panels[el.dataset.panel](c); });
    // 重画后保持每一步已选中的格子和说明。
    Object.entries(selected).forEach(([step, key]) => {
      const box = main.querySelector(`[data-explain="${step}"]`);
      const btn = main.querySelector(`#${step} [data-ex="${key}"]`);
      if (box && btn && explain[step] && explain[step][key]) { btn.classList.add('is-selected'); box.textContent = explain[step][key]; }
    });
    $('walk-k-out').textContent = '×' + state.k;
    $('walk-s-out').textContent = '×' + state.s.toFixed(1);
  }

  main.addEventListener('click', e => {
    const reward = e.target.closest('[data-reward]');
    if (reward && reward.dataset.reward !== '0') {
      const i = Number(reward.dataset.reward);
      state.rewards[i] = state.rewards[i] ? 0 : 1;
    }
    const sign = e.target.closest('[data-sign]');
    if (sign) {
      state.sign = sign.dataset.sign;
      main.querySelectorAll('[data-sign]').forEach(b => b.setAttribute('aria-pressed', String(b === sign)));
    }
    const cell = e.target.closest('[data-ex]');
    if (cell) selected[cell.closest('.walk-step').id] = cell.dataset.ex;
    if (reward || sign || cell) render();
  });
  $('walk-mask-env').addEventListener('change', e => { state.maskEnv = e.target.checked; render(); });
  $('walk-std').addEventListener('change', e => { state.std = e.target.checked; render(); });
  $('walk-tis').addEventListener('change', e => { state.tis = e.target.checked; render(); });
  $('walk-k').addEventListener('input', e => { state.k = Number(e.target.value); render(); });
  $('walk-s').addEventListener('input', e => { state.s = Number(e.target.value); render(); });

  // 左侧步骤列表跟随滚动高亮；窄屏上列表是一行横向滚动的标签，把当前一项滚到中间。
  const strip = document.querySelector('.walk-steps');
  const links = new Map([...document.querySelectorAll('.walk-steps a')].map(a => [a.hash.slice(1), a]));
  const activate = id => {
    links.forEach((a, key) => { if (key === id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
    const a = links.get(id);
    if (a && strip && strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: a.offsetLeft - (strip.clientWidth - a.offsetWidth) / 2, behavior: 'smooth' });
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => { if (entry.isIntersecting) activate(entry.target.id); });
    }, { rootMargin: '-25% 0px -65% 0px' });
    main.querySelectorAll('.walk-step').forEach(s => io.observe(s));
  }
  render();
})();
