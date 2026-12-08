/* 第 11 章的动手实验：论文对照检查表。 */
(function () {
  const list = $('#ckList'); if (!list) return;
  const ITEMS = [
    ['固定了基座模型和 SFT 起点', '提高可能来自换了更强的起点模型'],
    ['固定了 harness（工具描述、上下文策略）', '提高可能来自 harness 更适合这个 benchmark'],
    ['固定了工具', '提高可能来自工具本身变强了'],
    ['固定了评分器，或用独立的检查复核', '提高可能来自评分方式变了，或被 judge 偏好'],
    ['对齐了总成本（采样、教师推理、检索、分支都算进去）', '同样的额外算力给简单方法，可能也能达到'],
    ['和简单 baseline 比过（多采样、步数控制、轨迹检索）', '复杂部分可能不是必要的'],
    ['报告了多个 seed，或多种 harness 上的结果', '差距可能在随机波动或单一 harness 的范围内'],
    ['说清了指标口径（pass@1、pass@k、avg@k）', '提高可能只在某一个口径上成立'],
  ];
  const on = ITEMS.map(() => false);
  list.innerHTML = ITEMS.map((it, i) => `<label class="ck"><input type="checkbox" data-ck="${i}"><span>${it[0]}</span></label>`).join('');
  function draw() {
    const miss = ITEMS.filter((_, i) => !on[i]);
    const n = ITEMS.length - miss.length;
    $('#ckOut').innerHTML = miss.length === 0
      ? `8 项都做到了。这时可以比较有把握地说：在这个任务和设置下，提高来自被研究的那个方法。剩下的问题是它能推广到多远。`
      : `做到了 ${n} / ${ITEMS.length} 项。还不能排除的解释：<ul>${miss.map(m => `<li>${m[1]}</li>`).join('')}</ul>`;
  }
  list.addEventListener('change', e => { const i = e.target.dataset.ck; if (i == null) return; on[+i] = e.target.checked; draw(); });
  draw();
})();
