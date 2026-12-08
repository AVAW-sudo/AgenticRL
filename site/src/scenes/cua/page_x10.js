
/* ---------- 10.3 46 步轨迹时间轴 ---------- */
(function () {
  const svg = $('#capSvg'); if (!svg) return;
  const x0 = 96, w = (890 - x0) / 46, X = t => x0 + (t - 1) * w;
  const band = (t1, t2, y, h, fill, label, col) => {
    el('rect', { x: X(t1) + 0.5, y, width: (t2 - t1 + 1) * w - 1, height: h, rx: 4, fill }, svg);
    if (label) tx(svg, X(t1) + 5, y + h / 2 + 4.5, label, { 'font-size': 11.5, fill: col || 'var(--ink)', 'font-weight': 600 });
  };
  const lab = (y, s) => tx(svg, 4, y, s, { 'font-size': 12.5, fill: 'var(--ink2)', 'font-weight': 700 });
  [1, 9, 15, 22, 27, 33, 39, 46].forEach(t => tx(svg, X(t) + w / 2, 12, 'T' + t, { 'text-anchor': 'middle', 'font-size': 10.5, fill: 'var(--mute)' }));
  lab(36, '阶段');
  band(1, 12, 20, 24, 'var(--grey-s)', 'A 邮件与附件'); band(13, 22, 20, 24, 'var(--soft)', 'B 读发票'); band(23, 38, 20, 24, 'var(--grey-s)', 'C 填表、求和、保存'); band(39, 46, 20, 24, 'var(--soft)', 'D 回复');
  lab(70, '训练段');
  [[1, 8], [9, 14], [15, 20], [21, 26], [27, 32], [33, 38], [39, 44], [45, 46]].forEach(([a, b], i) => band(a, b, 54, 24, 'var(--blue-s)', 'S' + (i + 1), 'var(--blue)'));
  lab(104, '策略版本');
  band(1, 17, 88, 24, '#0a5cff', 'θk', '#fff'); band(18, 35, 88, 24, '#7aa7ff', 'θk+1', '#06215c'); band(36, 46, 88, 24, '#00a05a', 'θk+2', '#fff');
  [9, 15, 21, 27, 33, 39, 45].forEach(t => { const x = X(t); el('line', { x1: x, x2: x, y1: 50, y2: 82, stroke: '#ffb400', 'stroke-width': 3 }, svg); el('path', { d: `M${x - 4} 46 L${x + 4} 46 L${x} 51 Z`, fill: '#ffb400' }, svg); });
  [18, 36].forEach(t => { const x = X(t); el('path', { d: `M${x} 84 L${x} 118`, stroke: 'var(--ink)', 'stroke-width': 2 }, svg); tx(svg, x + 3, 130, '↻ Partial Rollout', { 'font-size': 11, fill: 'var(--ink2)' }); });
  lab(160, '事件');
  const cx = t => X(t) + w / 2;
  const dot = (t, y, col, s, anchor) => { el('circle', { cx: cx(t), cy: y, r: 5.5, fill: col }, svg); if (s) tx(svg, cx(t) + (anchor === 'end' ? -9 : 9), y + 4, s, { 'font-size': 11.5, fill: 'var(--ink)', 'text-anchor': anchor || 'start' }); };
  const diamond = (t, y, s) => { const c = cx(t); el('path', { d: `M${c} ${y - 7}L${c + 7} ${y}L${c} ${y + 7}L${c - 7} ${y}Z`, fill: '#ffb400' }, svg); tx(svg, c + 10, y + 4, s, { 'font-size': 11.5, fill: 'var(--ink)', 'font-weight': 700 }); };
  const cross = (t, y, s, anchor) => { const c = cx(t); el('path', { d: `M${c - 6} ${y - 6}L${c + 6} ${y + 6}M${c - 6} ${y + 6}L${c + 6} ${y - 6}`, stroke: '#e6261f', 'stroke-width': 3 }, svg); tx(svg, c + (anchor === 'end' ? -10 : 10), y + 4, s, { 'font-size': 11.5, fill: 'var(--red)', 'font-weight': 700, 'text-anchor': anchor || 'start' }); };
  dot(7, 156, '#ffb400', 'T7 注入的通知，T8 关闭'); diamond(22, 156, 'T22 快照'); dot(39, 156, '#0a5cff', 'T39 回复（不是全部回复）', 'end');
  band(14, 21, 176, 20, 'var(--grey-s)', '放大后读数', 'var(--ink2)');
  cross(26, 186, 'T26 打错 2054', 'end'); dot(29, 186, '#00a05a', 'T29 核对后改正');
  band(33, 35, 206, 20, 'var(--grey-s)', '设格式', 'var(--ink2)'); dot(37, 216, '#0a5cff', 'T37 存为 xlsx');
  dot(46, 238, 'var(--ink)', 'finished()', 'end');
  lab(272, '分组');
  el('line', { x1: X(1), x2: X(46) + w, y1: 266, y2: 266, stroke: 'var(--ink)', 'stroke-width': 3 }, svg);
  tx(svg, X(46) + w, 258, 'Traj #1 → R = 1.00', { 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700 });
  const fx = X(22) + w;
  el('path', { d: `M${fx} 266 C${fx + 20} 266, ${fx + 10} 300, ${fx + 40} 300 H${X(43) + w}`, fill: 'none', stroke: '#0a5cff', 'stroke-width': 3, 'stroke-dasharray': '7 5' }, svg);
  tx(svg, X(43) + w, 320, 'Traj #2：从 T22 的快照分叉，金额输成文本 → R = 0.15', { 'text-anchor': 'end', 'font-size': 12, 'font-weight': 700, fill: 'var(--blue)' });
  tx(svg, fx - 4, 296, '前 22 步完全相同', { 'text-anchor': 'end', 'font-size': 11, fill: 'var(--ink2)' });
})();
