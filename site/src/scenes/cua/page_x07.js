
/* ---------- 7.5 域随机化：六种变体 ---------- */
(function () {
  const svg = $('#drSvg'); if (!svg) return;
  const W = 268, H = 124;
  const LIGHT = { bg: 'var(--soft)', bar: 'var(--grey-s)', dlg: 'var(--paper)', stroke: 'var(--mute)', ink: 'var(--ink)', ink2: 'var(--ink2)', b1: 'var(--blue-s)', b1s: '#0a5cff', b1t: 'var(--blue)', b2: 'var(--paper)' };
  const DARK = { bg: '#1b2029', bar: '#2a313c', dlg: '#2b3240', stroke: '#5a6475', ink: '#e9ecf1', ink2: '#aab3c0', b1: '#1d3a7a', b1s: '#7aa5ff', b1t: '#dbe6ff', b2: '#2b3240' };
  const ZH = { title: '保持当前格式', body: '此文档可能包含无法保存的格式', b1: '使用 Excel 2007-365!', b2: '使用 ODF 格式!', w1: 82, w2: 58, dw: 166 };
  const EN = { title: 'Keep current format', body: 'This document may contain formatting…', b1: 'Use Excel 2007-365!', b2: 'Use ODF Format!', w1: 86, w2: 68, dw: 172 };
  const V = [
    { c: LIGHT, t: ZH, s: 1, dx: 0, dy: 0, cap: '① 默认：1920×1080、浅色、中文' },
    { c: DARK, t: ZH, s: 1, dx: 0, dy: 0, cap: '② 深色主题' },
    { c: LIGHT, t: EN, s: 1, dx: 0, dy: 0, cap: '③ 英文界面：按钮文字更长' },
    { c: LIGHT, t: ZH, s: 1.4, dx: 0, dy: 4, cap: '④ 150% 缩放：坐标和尺寸都变了' },
    { c: LIGHT, t: ZH, s: 0.9, dx: -58, dy: -14, cap: '⑤ 窗口与对话框位置不同' },
    { c: LIGHT, t: ZH, s: 1, dx: 0, dy: 0, popup: true, cap: '⑥ 意外弹窗挡住了一部分' }
  ];
  V.forEach((v, i) => {
    const x = 10 + (i % 3) * 286, y = 10 + Math.floor(i / 3) * 156, c = v.c, t = v.t, s = v.s;
    el('rect', { x, y, width: W, height: H, rx: 8, fill: c.bg, stroke: 'var(--line)' }, svg);
    el('rect', { x, y, width: W, height: 16, rx: 8, fill: c.bar }, svg);
    el('rect', { x, y: y + 8, width: W, height: 8, fill: c.bar }, svg);
    tx(svg, x + 8, y + 12, t === EN ? 'sales.xlsx — LibreOffice Calc' : 'sales.xlsx — Calc', { 'font-size': 9, fill: c.ink2 });
    const dw = t.dw * s, dh = 72 * s, dx = x + W / 2 - dw / 2 + v.dx, dy = y + 16 + (H - 16) / 2 - dh / 2 + v.dy;
    el('rect', { x: dx, y: dy, width: dw, height: dh, rx: 5, fill: c.dlg, stroke: c.stroke }, svg);
    tx(svg, dx + 8 * s, dy + 15 * s, t.title, { 'font-size': 10 * s, 'font-weight': 700, fill: c.ink });
    tx(svg, dx + 8 * s, dy + 31 * s, t.body, { 'font-size': 7.5 * s, fill: c.ink2 });
    const by = dy + dh - 24 * s, bh = 16 * s, w1 = t.w1 * s, w2 = t.w2 * s, gap = 6 * s, bx = dx + dw - 8 * s - w1 - gap - w2;
    el('rect', { x: bx, y: by, width: w1, height: bh, rx: 3, fill: c.b1, stroke: c.b1s }, svg);
    tx(svg, bx + w1 / 2, by + 11 * s, t.b1, { 'font-size': 7.5 * s, fill: c.b1t, 'text-anchor': 'middle' });
    el('rect', { x: bx + w1 + gap, y: by, width: w2, height: bh, rx: 3, fill: c.b2, stroke: c.stroke }, svg);
    tx(svg, bx + w1 + gap + w2 / 2, by + 11 * s, t.b2, { 'font-size': 7.5 * s, fill: c.ink, 'text-anchor': 'middle' });
    if (v.popup) {
      el('rect', { x: x + 140, y: y + 22, width: 120, height: 36, rx: 5, fill: 'var(--amber-s)', stroke: '#ffb400', 'stroke-width': 1.5 }, svg);
      tx(svg, x + 148, y + 36, '有可用的系统更新', { 'font-size': 9, 'font-weight': 700, fill: 'var(--ink)' });
      tx(svg, x + 148, y + 50, '立即重启 · 稍后提醒', { 'font-size': 8.5, fill: 'var(--ink2)' });
    }
    tx(svg, x + 2, y + H + 20, v.cap, { 'font-size': 12.5, fill: 'var(--ink)', 'font-weight': 600 });
  });
})();
