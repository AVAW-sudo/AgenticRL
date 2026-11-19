/* 图解页的纯计算：组内 advantage、概率比、TIS 权重、PPO clip 与样本平均损失。
   不碰 DOM，浏览器里挂在 window.RolloutMath，Node 测试里用 require 读取（tests/site_rollout.cjs）。
   公式与 LLM 强化学习精读 §7、§12、§14 一致；页面上的 token 与概率是示意数值。 */
(function (root) {
  'use strict';

  /** GRPO 组内 advantage：A_i = (R_i − mean) / (std + eps)，std 用样本标准差（除以 G − 1，与 slime 的 tensor.std() 一致）。 */
  function groupAdvantage(rewards, options) {
    const opts = Object.assign({ normalizeStd: true, eps: 1e-6 }, options);
    const G = rewards.length;
    const mean = rewards.reduce((s, r) => s + r, 0) / G;
    const centered = rewards.map(r => r - mean);
    const std = G > 1 ? Math.sqrt(centered.reduce((s, c) => s + c * c, 0) / (G - 1)) : 0;
    const useStd = opts.normalizeStd && G > 1;
    const adv = centered.map(c => (useStd ? c / (std + opts.eps) : c));
    return { mean, centered, std, adv, usedStd: useStd, signal: centered.some(c => Math.abs(c) > 1e-12) };
  }

  /** 由对数概率之差得到概率比：exp(log a − log b)。 */
  function ratio(logNew, logOld) {
    return Math.exp(logNew - logOld);
  }

  /** TIS 权重：把 ρ 截断在 [low, high]，默认 [0, 2]。 */
  function tisWeight(rho, low, high) {
    const lo = low === undefined ? 0 : low;
    const hi = high === undefined ? 2 : high;
    return Math.min(Math.max(rho, lo), hi);
  }

  /** PPO 裁剪目标 min(rA, clip(r, 1−ε₋, 1+ε₊)A)；clipped 为真时该 token 的梯度为 0。 */
  function clipObjective(r, A, epsLow, epsHigh) {
    const lo = 1 - (epsLow === undefined ? 0.2 : epsLow);
    const hi = 1 + (epsHigh === undefined ? 0.28 : epsHigh);
    const clippedRatio = Math.min(Math.max(r, lo), hi);
    const unclipped = r * A;
    const bounded = clippedRatio * A;
    const term = Math.min(unclipped, bounded);
    // 取到裁剪分支、且裁剪真的改变了比值时，目标对 r 不再可导。
    const clipped = bounded < unclipped && clippedRatio !== r;
    return { term, clipped, clippedRatio, lo, hi };
  }

  /** 一条轨迹的样本平均损失：只对 mask = 1 的位置取平均；weights 为可选的 TIS 权重。 */
  function sampleMeanLoss(terms, mask, weights) {
    let total = 0, count = 0;
    terms.forEach((t, i) => {
      if (!mask[i]) return;
      total += -(weights ? weights[i] : 1) * t;
      count += 1;
    });
    return count ? total / count : 0;
  }

  const api = { groupAdvantage, ratio, tisWeight, clipObjective, sampleMeanLoss };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RolloutMath = api;
})(typeof window !== 'undefined' ? window : this);
