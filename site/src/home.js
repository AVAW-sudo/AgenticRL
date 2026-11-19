/* 首页的示意轨迹：高亮条逐行走过一次 rollout，走到 verifier 时显示 reward。静止状态下所有行都可读。 */
(() => {
  'use strict';
  const rows = [...document.querySelectorAll('.tape tr.row')];
  const status = document.getElementById('tape-status');
  if (!rows.length || !status) return;
  const text = status.querySelector('span');
  const show = i => {
    const last = i === rows.length - 1;
    rows.forEach((r, k) => r.classList.toggle('on', k === i));
    status.classList.toggle('done', last);
    text.textContent = last ? 'reward 1.0' : '执行中';
  };
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { show(rows.length - 1); return; }
  let i = 0;
  const tick = () => {
    if (!document.hidden) { show(i); i = (i + 1) % rows.length; }
    setTimeout(tick, i === 0 ? 2600 : 1100);
  };
  tick();
})();
