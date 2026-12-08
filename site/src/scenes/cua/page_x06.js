
/* ---------- 6.3 写入归因 ---------- */
const WA_STEPS = [['T5', 'T5 click(512,198)'], ['T6', 'T6 type("总价")'], ['T7′', 'T7′ click D2'], ['T8′', 'T8′ type("=B2*C2")'], ['T9′', 'T9′ click D2'], ['T10′', 'T10′ 双击填充柄'], ['T11′', 'T11′ Ctrl+S'], ['T12′', 'T12′ 保持 xlsx']];
const WA_SY = k => 44 + WA_STEPS.findIndex(s => s[0] === k) * 34;
const WA_OBJ = { D1: { y: 44, w: null, lab: 'D1' }, C1: { y: 78, w: 'T6', lab: 'C1' }, D2: { y: 146, w: 'T8′', lab: 'D2' }, 'D3:D20': { y: 214, w: 'T10′', lab: 'D3:D20' }, fmt: { y: 282, w: 'T12′', lab: 'sales.xlsx 的格式' } };
const WA_SEL = { 'T6': 'T5', 'T8′': 'T7′', 'T10′': 'T9′', 'T12′': 'T11′' };
const WA_R = {
  R1: { lab: 'R1 D1 是“总价”', obj: ['D1'], ok: false, w: 1, A: -1.2, y: 44 },
  R2: { lab: 'R2 A–C 列完好', obj: ['C1'], ok: false, w: 1, A: -1.5, y: 78 },
  R3: { lab: 'R3 D2:D20 正确', obj: ['D2', 'D3:D20'], ok: true, w: 1, A: 0.4, y: 180 },
  R4: { lab: 'R4 xlsx 格式', obj: ['fmt'], ok: true, w: 0.5, A: 0.3, y: 282 }
};
const WA_TXT = {
  R1: 'R1 检查 D1。写入记录里<strong>没有任何一步写过 D1</strong>：这是遗漏型错误，写入图里找不到负责的步，R1 的 −1.2 只能进入全局项，由控制步分摊。补位要靠 6.4：T5 的 thought 写着“点击 D1”，坐标却落在 C1，定位不一致检查把 R1 连到 T5 的坐标 token 上。',
  R2: 'R2 检查 A–C 列。C1 的最后写入者是 <strong>T6</strong>（depth 1），T6 写在哪里由 <strong>T5</strong> 的选区决定（depth 2）。R2 的 −1.5 全额记给 T6，一半记给 T5。写公式、填充、保存的步与 C1 无关，不受牵连。',
  R3: 'R3 检查 D2:D20。D2 由 <strong>T8′</strong> 写入、位置由 <strong>T7′</strong> 选定；D3:D20 由 <strong>T10′</strong> 填充、起点由 <strong>T9′</strong> 选定。四步都拿到 R3 的 +0.4（depth 2 的拿一半），哪怕整条轨迹最终失败。',
  R4: 'R4 检查文件格式。格式由 <strong>T12′</strong> 点击“保持当前格式”决定，这个对话框由 <strong>T11′</strong> 的 Ctrl+S 打开。权重 0.5，两步分别拿到 +0.15 和 +0.075。'
};
function waTrace(rk) {
  const res = [];
  WA_R[rk].obj.forEach(o => { const w = WA_OBJ[o].w; if (!w) return; res.push([w, 1]); if (WA_SEL[w]) res.push([WA_SEL[w], 2]); });
  return res;
}
function drawWrite(rk) {
  const svg = $('#waSvg'); if (!svg) return;
  clear(svg);
  const R = WA_R[rk], tr = waTrace(rk), dep = {}; tr.forEach(([s, d]) => { dep[s] = d; });
  const defs = el('defs', null, svg);
  const mk = (id, col) => { const m = el('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, defs); el('path', { d: 'M0,0L10,5L0,10z', fill: col }, m); };
  mk('waOn', '#0a5cff'); mk('waOff', '#9aa3af');
  const H = 28, SX = 34, SW = 170, OX = 340, OW = 150, AX = 630, AW = 220;
  [[SX, '步（τ′）'], [OX, '被检查的对象'], [AX, '断言 · 组内优势']].forEach(([x, s]) => tx(svg, x, 24, s, { 'font-size': 12.5, 'font-weight': 700, fill: 'var(--mute)' }));
  const onObj = new Set(R.obj);
  // 选区依赖（左侧弧线）
  Object.entries(WA_SEL).forEach(([w, s]) => {
    const on = dep[w] && dep[s], y1 = WA_SY(s) + H / 2, y2 = WA_SY(w) + H / 2;
    el('path', { d: `M${SX} ${y1}C${SX - 22} ${y1},${SX - 22} ${y2},${SX - 2} ${y2}`, fill: 'none', stroke: on ? '#0a5cff' : '#9aa3af', 'stroke-width': on ? 2.2 : 1.2, 'stroke-dasharray': '4 3', 'marker-end': `url(#${on ? 'waOn' : 'waOff'})` }, svg);
  });
  // 写入：步 → 对象
  Object.entries(WA_OBJ).forEach(([o, n]) => {
    if (!n.w) return;
    const on = onObj.has(o), y1 = WA_SY(n.w) + H / 2, y2 = n.y + H / 2, mx = (SX + SW + OX) / 2;
    el('path', { d: `M${SX + SW} ${y1}C${mx} ${y1},${mx} ${y2},${OX - 2} ${y2}`, fill: 'none', stroke: on ? '#0a5cff' : '#9aa3af', 'stroke-width': on ? 2.5 : 1.3, 'marker-end': `url(#${on ? 'waOn' : 'waOff'})` }, svg);
  });
  // 对象 → 断言
  Object.entries(WA_R).forEach(([k, a]) => a.obj.forEach(o => {
    const on = k === rk, y1 = WA_OBJ[o].y + H / 2, y2 = a.y + H / 2, mx = (OX + OW + AX) / 2;
    el('path', { d: `M${OX + OW} ${y1}C${mx} ${y1},${mx} ${y2},${AX - 2} ${y2}`, fill: 'none', stroke: on ? '#0a5cff' : '#9aa3af', 'stroke-width': on ? 2.5 : 1.3, 'marker-end': `url(#${on ? 'waOn' : 'waOff'})` }, svg);
  }));
  // 步
  WA_STEPS.forEach(([k, lab]) => {
    const d = dep[k], y = WA_SY(k);
    el('rect', { x: SX, y, width: SW, height: H, rx: 7, fill: d === 1 ? '#0a5cff' : d === 2 ? 'var(--blue-s)' : 'var(--soft)', stroke: d ? '#0a5cff' : 'var(--line)', 'stroke-width': d ? 1.6 : 1, 'stroke-dasharray': d === 2 ? '5 3' : '' }, svg);
    tx(svg, SX + 9, y + 18.5, lab, { class: 'mono', 'font-size': 11.5, fill: d === 1 ? '#fff' : 'var(--ink)', 'font-weight': d ? 700 : 400 });
  });
  // 对象
  Object.entries(WA_OBJ).forEach(([o, n]) => {
    const on = onObj.has(o), miss = on && !n.w;
    el('rect', { x: OX, y: n.y, width: OW, height: H, rx: 7, fill: miss ? 'var(--red-s)' : on ? 'var(--blue-s)' : 'var(--soft)', stroke: miss ? '#e6261f' : on ? '#0a5cff' : 'var(--line)', 'stroke-width': on ? 1.6 : 1 }, svg);
    tx(svg, OX + OW / 2, n.y + 18.5, n.lab, { 'text-anchor': 'middle', 'font-size': 12, 'font-weight': on ? 700 : 400, fill: 'var(--ink)' });
    if (!n.w) {
      el('line', { x1: SX + SW + 14, x2: OX - 8, y1: n.y + H / 2, y2: n.y + H / 2, stroke: on ? '#e6261f' : '#9aa3af', 'stroke-width': 1.5, 'stroke-dasharray': '3 4' }, svg);
      tx(svg, (SX + SW + OX) / 2 + 3, n.y + 8, '无写入者', { 'text-anchor': 'middle', 'font-size': 11.5, 'font-weight': 700, fill: on ? 'var(--red)' : 'var(--mute)' });
    }
  });
  // 断言
  Object.entries(WA_R).forEach(([k, a]) => {
    const on = k === rk;
    el('rect', { x: AX, y: a.y, width: AW, height: H, rx: 7, fill: on ? '#0a5cff' : 'var(--soft)', stroke: on ? '#0a5cff' : 'var(--line)' }, svg);
    tx(svg, AX + 10, a.y + 18.5, (a.ok ? '✓ ' : '✗ ') + a.lab, { 'font-size': 12, 'font-weight': on ? 700 : 400, fill: on ? '#fff' : a.ok ? 'var(--ink)' : 'var(--red)' });
    tx(svg, AX + AW - 10, a.y + 18.5, sgn(a.A, 1), { 'text-anchor': 'end', 'font-size': 12, 'font-weight': 800, fill: on ? '#fff' : a.A >= 0 ? 'var(--blue)' : 'var(--red)' });
  });
  tx(svg, 14, 332, '虚线弧：这一步决定了右边那一步写在哪里', { 'font-size': 11.5, fill: 'var(--mute)' });
  $('#waOut').innerHTML = WA_TXT[rk];
  drawWriteTable(rk);
}
function drawWriteTable(sel) {
  const tab = $('#waTab'); if (!tab) return;
  const keys = Object.keys(WA_R), per = {};
  keys.forEach(k => waTrace(k).forEach(([s, d]) => { per[s] = per[s] || {}; per[s][k] = (per[s][k] || 0) + WA_R[k].w / d * WA_R[k].A; }));
  const glob = keys.reduce((s, k) => s + WA_R[k].w * WA_R[k].A, 0) / keys.reduce((s, k) => s + WA_R[k].w, 0);
  const rows = [['T1', '打开文件', 'ctrl'], ['T2', '非法动作', 'fmt'], ['T3', '点击被对话框吞掉', 'env'], ['T4', '关闭对话框', 'ctrl'], ['T5', '点偏，选中 C1'], ['T6', '输入，覆盖 C1'], ['T7′', '选中 D2'], ['T8′', '写入公式'], ['T9′', '选中 D2'], ['T10′', '填充 D3:D20'], ['T11′', 'Ctrl+S'], ['T12′', '保持 xlsx'], ['T13′', 'finished()', 'ctrl']];
  const hl = k => k === sel ? ' style="background:var(--blue-s)"' : '';
  let h = `<thead><tr><th>步</th><th>动作</th>${keys.map(k => `<th class="n"${hl(k)}>${k}</th>`).join('')}<th class="n">A<sup>write</sup></th><th class="n">朴素做法</th></tr></thead><tbody>`;
  rows.forEach(([s, act, kind]) => {
    const row = per[s] || {};
    const cells = keys.map(k => `<td class="n"${hl(k)}>${row[k] !== undefined ? num(row[k], 3) : '—'}</td>`).join('');
    let total;
    if (kind === 'ctrl') total = '全局 ' + num(glob, 2);
    else if (kind === 'fmt') total = 'L1 / L3 扣分';
    else if (kind === 'env') total = '置 0（6.5）';
    else { const v = keys.reduce((a, k) => a + (row[k] || 0), 0); total = `<strong class="${v >= 0 ? 'pos' : 'neg'}">${num(v, 3)}</strong>`; }
    h += `<tr><td>${s}</td><td>${act}</td>${cells}<td class="n">${total}</td><td class="n">${num(glob, 2)}</td></tr>`;
  });
  tab.className = 'stack';
  tab.innerHTML = h + '</tbody>';
  labelStack(tab);
}
const waBtns = $$('[data-wa]');
waBtns.forEach(b => b.addEventListener('click', () => { pressGroup(waBtns, b); drawWrite(b.dataset.wa); }));
drawWrite('R2');

/* ---------- 6.4 thought 与坐标分开记账 ---------- */
const TK = {
  ground: { toks: ['&lt;thought&gt;', '名称框显示 A1；', 'C 列是数量，', '表头写在 D1，', '点击 D1', '&lt;/thought&gt;', 'click(', '512', ',', '198', ')'], neg: [7, 9],
    out: 'a11y 树查到坐标 (512, 198) 落在 <strong>C1</strong>，而 thought 的目标是 <strong>D1</strong>，两者不一致，判为定位错误。T5 的优势 −0.75 只分给两个坐标 token；thought 和动作类型 <code>click</code> 的优势置 0，正确的推理不被压低。同时生成一条单步定位样本：（这一步的截图，“D1 单元格”，D1 的真实边框），送进 2.4 的定位训练池。' },
  plan: { toks: ['&lt;thought&gt;', '名称框显示 A1；', '表头应该写在', '最后一列 C1，', '点击 C1', '&lt;/thought&gt;', 'click(', '512', ',', '198', ')'], neg: [2, 3, 4],
    out: 'thought 的目标是 <strong>C1</strong>，坐标也准确落在 C1，两者一致：执行没有问题，错在决策。T5 的优势 −0.75 分给 thought 里做出决定的 token；坐标置 0，避免模型学到“不要准确地点 C1”。前半句对画面的描述是对的，同样置 0。这一步是否真的错，由写入归因（R2：C1 被覆盖）或事后判断确认。' }
};
function drawToken(mode) {
  const box = $('#tkStrip'); if (!box) return;
  const d = TK[mode];
  box.innerHTML = d.toks.map((t, i) => `<span class="${d.neg.includes(i) ? 'ln' : ''}" style="flex:0 1 auto">${t}</span>`).join('');
  $('#tkOut').innerHTML = d.out;
}
const tkBtns = $$('[data-tk]');
tkBtns.forEach(b => b.addEventListener('click', () => { pressGroup(tkBtns, b); drawToken(b.dataset.tk); }));
drawToken('ground');
