/* 站点共用脚本：深浅色切换，并在窄屏时把当前导航项滚到可见处。偏好只存在本机浏览器里。 */
(() => {
  'use strict';
  const root = document.documentElement;
  const KEY = 'agenticrl-theme';
  const button = document.getElementById('theme-toggle');
  const prefersDark = () => window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : prefersDark();
  const label = () => {
    if (!button) return;
    const text = isDark() ? '切换到浅色' : '切换到深色';
    button.setAttribute('aria-label', text);
    button.title = text;
  };
  if (button) {
    button.addEventListener('click', () => {
      const next = isDark() ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem(KEY, next); } catch (e) { /* 存不下就只对本页生效 */ }
      label();
    });
  }
  label();
  const bar = document.querySelector('.site-nav-inner');
  const current = document.querySelector('.site-nav .nav-link[aria-current="page"]');
  if (bar && current && bar.scrollWidth > bar.clientWidth) {
    bar.scrollLeft = current.offsetLeft - (bar.clientWidth - current.offsetWidth) / 2;
  }
})();
