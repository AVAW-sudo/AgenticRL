
/* ---------- 5.3 误放行与误杀 ---------- */
function drawNoise() {
  const svg = $('#nzSvg'); if (!svg) return;
  const a = +$('#nzA').value, b = +$('#nzB').value;
  $('#nzAV').textContent = a.toFixed(2); $('#nzBV').textContent = b.toFixed(2);
  clear(svg);
  const X = p => 60 + p * 320, Y = v => 210 - v * 180;
  [0, 0.5, 1].forEach(v => { el('line', { x1: 60, x2: 380, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 52, Y(v) + 4, String(v), { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
  [0, 0.5, 1].forEach(p => tx(svg, X(p), 228, String(p), { 'text-anchor': 'middle', 'font-size': 11.5, fill: 'var(--mute)' }));
  tx(svg, 220, 246, '真实成功率 P(成功)', { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink2)' });
  tx(svg, 60, 18, '奖励的期望 E[R̃]', { 'font-size': 12, fill: 'var(--ink2)' });
  el('line', { x1: X(0), y1: Y(0), x2: X(1), y2: Y(1), stroke: 'var(--mute)', 'stroke-width': 1.5, 'stroke-dasharray': '5 4' }, svg);
  el('line', { x1: X(0), y1: Y(a), x2: X(1), y2: Y(1 - b), stroke: '#0a5cff', 'stroke-width': 3 }, svg);
  el('circle', { cx: X(0), cy: Y(a), r: 4.5, fill: '#0a5cff' }, svg); el('circle', { cx: X(1), cy: Y(1 - b), r: 4.5, fill: '#0a5cff' }, svg);
  tx(svg, X(0) + 10, Y(a) + 18, 'α = ' + a.toFixed(2), { 'font-size': 12, fill: 'var(--blue)', 'font-weight': 700 });
  tx(svg, X(1) + 8, Y(1 - b) + 4, '1 − β = ' + (1 - b).toFixed(2), { 'font-size': 12, fill: 'var(--blue)', 'font-weight': 700 });
  tx(svg, X(0.62), Y(0.62) - 10, '无噪声', { 'font-size': 11.5, fill: 'var(--mute)', 'text-anchor': 'end' });
  // 右侧：成功与失败轨迹的平均奖励
  const bx = [500, 610], bw = 72, vals = [1 - b, a], cols = ['#0a5cff', '#e6261f'], labs = ['实际成功的轨迹', '实际失败的轨迹'];
  el('line', { x1: 470, x2: 740, y1: Y(0), y2: Y(0), stroke: 'var(--ink2)' }, svg);
  el('line', { x1: 470, x2: 740, y1: Y(1), y2: Y(1), stroke: 'var(--line)', 'stroke-dasharray': '3 4' }, svg);
  tx(svg, 466, Y(1) + 4, '1', { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' });
  vals.forEach((v, i) => {
    el('rect', { x: bx[i], y: Y(v), width: bw, height: Math.max(0.5, Y(0) - Y(v)), rx: 4, fill: cols[i], opacity: 0.85 }, svg);
    tx(svg, bx[i] + bw / 2, Y(v) - 6, v.toFixed(2), { 'text-anchor': 'middle', 'font-size': 12.5, 'font-weight': 700, fill: 'var(--ink)' });
    tx(svg, bx[i] + bw / 2, 228, labs[i], { 'text-anchor': 'middle', 'font-size': 12, fill: 'var(--ink2)' });
  });
  const gap = 1 - a - b;
  el('path', { d: `M700 ${Y(1 - b)} H712 V${Y(a)} H700`, fill: 'none', stroke: 'var(--ink)', 'stroke-width': 1.5 }, svg);
  tx(svg, 718, (Y(1 - b) + Y(a)) / 2 - 4, '信号', { 'font-size': 12, fill: 'var(--ink)', 'font-weight': 700 });
  tx(svg, 718, (Y(1 - b) + Y(a)) / 2 + 12, gap.toFixed(2), { 'font-size': 12, fill: 'var(--ink)', 'font-weight': 700 });
  tx(svg, 470, 18, '平均奖励：成功与失败之差就是剩下的信号', { 'font-size': 12, fill: 'var(--ink2)' });
  const need = gap > 0.02 ? (1 / (gap * gap)) : Infinity;
  $('#nzOut').innerHTML = `奖励里还剩 <strong>${gap.toFixed(2)}</strong> 的信号（无噪声时为 1）。要得到和无噪声时相同的梯度信噪比，样本量大约要乘以 1/(1 − α − β)² ≈ <strong>${isFinite(need) ? need.toFixed(1) : '∞'}</strong> 倍。换成一组 8 条、其中 4 条真实成功来理解：平均有 ${(4 * b).toFixed(1)} 条成功被判失败，${(4 * a).toFixed(1)} 条失败被判成功。` + (gap < 0.5 ? ' <span class="neg">α + β 已经超过 0.5，这样的奖励用来训练前应先修脚本。</span>' : '');
}
['#nzA', '#nzB'].forEach(s => { const i = $(s); if (i) i.addEventListener('input', drawNoise); });
drawNoise();

/* ---------- 5.6 PBRS：实时状态与磁盘文件 ---------- */
const PHI = {
  live: [0.2, 0.3, 0.3, 0.3, 0.3, 0.3, 0.1, 0.3, 0.3, 0.7, 0.7, 0.9, 0.9, 1.0],
  disk: [0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.2, 0.9]
};
const PHI_ACT = ['打开文件', '非法动作', '点击被对话框吞掉', '关闭对话框', '点偏，选中 C1', '输入，覆盖了 C1', '撤销', '选中 D1', '写入 D1、D2', '选中 D2', '双击填充柄', 'Ctrl+S', '保持 xlsx 格式', 'finished()'];
function phiRewards(arr) { const out = []; for (let k = 1; k <= 14; k++) { const cur = k === 14 ? 0 : arr[k]; out.push(+((k === 14 ? 1 : 0) + cur - arr[k - 1]).toFixed(2)); } return out; }
function drawPhi(mode) {
  const svg = $('#phiSvg'); if (!svg) return;
  clear(svg);
  const X = k => 66 + k * 50, Y = v => 150 - v * 120;
  [0, 0.5, 1].forEach(v => { el('line', { x1: 60, x2: 780, y1: Y(v), y2: Y(v), stroke: 'var(--line)' }, svg); tx(svg, 52, Y(v) + 4, String(v), { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' }); });
  tx(svg, 10, 18, 'Φ(s_k)', { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--ink2)' });
  const other = mode === 'live' ? 'disk' : 'live';
  const line = (arr, col, w, dash) => {
    el('polyline', { points: arr.map((v, k) => X(k) + ',' + Y(v)).join(' '), fill: 'none', stroke: col, 'stroke-width': w, 'stroke-dasharray': dash || '' }, svg);
    el('line', { x1: X(13), y1: Y(arr[13]), x2: X(14), y2: Y(0), stroke: col, 'stroke-width': Math.max(1.2, w - 1), 'stroke-dasharray': '3 4' }, svg);
  };
  line(PHI[other], 'var(--mute)', 1.5, '5 4');
  line(PHI[mode], '#0a5cff', 3);
  PHI[mode].forEach((v, k) => el('circle', { cx: X(k), cy: Y(v), r: k === 6 && mode === 'live' ? 5.5 : 3.5, fill: k === 6 && mode === 'live' ? '#e6261f' : '#0a5cff' }, svg));
  el('circle', { cx: X(14), cy: Y(0), r: 4.5, fill: 'var(--paper)', stroke: '#0a5cff', 'stroke-width': 2 }, svg);
  tx(svg, X(14) + 10, Y(0) + 4, '终止 Φ = 0', { 'font-size': 11.5, fill: 'var(--ink2)' });
  tx(svg, 820, 24, (mode === 'live' ? '蓝：应用实时状态　灰虚线：只读磁盘' : '蓝：只读磁盘　灰虚线：应用实时状态'), { 'text-anchor': 'end', 'font-size': 11.5, fill: 'var(--mute)' });
  for (let k = 0; k <= 14; k++) tx(svg, X(k), 174, k === 0 ? '开始' : 'T' + k, { 'text-anchor': 'middle', 'font-size': 11.5, fill: k === 6 || k === 7 ? 'var(--ink)' : 'var(--mute)', 'font-weight': k === 6 || k === 7 ? 700 : 400 });
  const rs = phiRewards(PHI[mode]);
  const B0 = 262, S = 90;
  tx(svg, 10, 200, 'r_k + F_k', { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--ink2)' });
  el('line', { x1: 60, x2: 780, y1: B0, y2: B0, stroke: 'var(--ink2)' }, svg);
  rs.forEach((v, i) => {
    const k = i + 1;
    if (Math.abs(v) < 1e-9) { tx(svg, X(k), B0 - 6, '0', { 'text-anchor': 'middle', 'font-size': 11, fill: 'var(--mute)' }); return; }
    const h = Math.abs(v) * S;
    el('rect', { x: X(k) - 13, y: v > 0 ? B0 - h : B0, width: 26, height: h, rx: 3, fill: v > 0 ? '#0a5cff' : '#e6261f' }, svg);
    tx(svg, X(k), v > 0 ? B0 - h - 6 : B0 + h + 14, (v > 0 ? '+' : '−') + Math.abs(v).toFixed(1), { 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 700, fill: v > 0 ? 'var(--blue)' : 'var(--red)' });
  });
  const nz = rs.map((v, i) => [i + 1, v]).filter(([, v]) => Math.abs(v) > 1e-9);
  const sum = rs.reduce((s, v) => s + v, 0);
  const list = nz.map(([k, v]) => `T${k}（${PHI_ACT[k - 1]}，${sgn(v, 1)}）`).join('、');
  $('#phiOut').innerHTML = mode === 'live'
    ? `读实时状态时，拿到非零奖励的步有：${list}。T6 覆盖 C1 立刻得到 −0.2，T7 撤销拿回 +0.2，<strong>一来一回净收益为 0</strong>：撤销只是回到原处，不能白拿分。T14 的 r + F = 1 − 1.0 = 0，终局的成功已经沿途提前兑现。全部加起来是 ${sum.toFixed(1)} = R − Φ(s<sub>0</sub>)，和读法无关。`
    : `只读磁盘文件时，拿到非零奖励的步只有：${list}。保存之前的所有修改都只在内存里，T1–T12 的势能一动不动，<strong>T6 的破坏完全看不见</strong>；进度在 T13 保存时一次兑现。总和同样是 ${sum.toFixed(1)}，但信号全部集中在保存这一步，过程奖励退化成了终局奖励。`;
}
const phiBtns = $$('[data-phi]');
phiBtns.forEach(b => b.addEventListener('click', () => { pressGroup(phiBtns, b); drawPhi(b.dataset.phi); }));
drawPhi('live');
