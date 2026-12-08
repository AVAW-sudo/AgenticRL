/* 站点共用脚本：深浅色切换、窄屏菜单、全站搜索。偏好只存在本机浏览器里；搜索索引 search-index.json 第一次打开搜索时才加载。 */
(() => {
  'use strict';
  const root = document.documentElement;

  // ---------- 深浅色 ----------
  const KEY = 'agenticrl-theme';
  const themeButton = document.getElementById('theme-toggle');
  const prefersDark = () => window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark = () => root.dataset.theme ? root.dataset.theme === 'dark' : prefersDark();
  const label = () => {
    if (!themeButton) return;
    const text = isDark() ? '切换到浅色' : '切换到深色';
    themeButton.setAttribute('aria-label', text);
    themeButton.title = text;
  };
  if (themeButton) {
    themeButton.addEventListener('click', () => {
      const next = isDark() ? 'light' : 'dark';
      root.dataset.theme = next;
      try { localStorage.setItem(KEY, next); } catch (e) { /* 存不下就只对本页生效 */ }
      label();
    });
  }
  label();

  // ---------- 窄屏菜单 ----------
  const header = document.getElementById('site-nav');
  const menuButton = document.getElementById('nav-toggle');
  const menuOpen = () => !!header && header.classList.contains('open');
  const setMenu = open => {
    if (!header || !menuButton) return;
    header.classList.toggle('open', open);
    root.classList.toggle('nav-open', open);
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? '关闭站点导航' : '打开站点导航');
  };
  if (menuButton) {
    menuButton.addEventListener('click', () => setMenu(!menuOpen()));
    document.getElementById('site-nav-links').addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
    const wide = window.matchMedia && window.matchMedia('(min-width: 861px)');
    if (wide && wide.addEventListener) wide.addEventListener('change', e => { if (e.matches) setMenu(false); });
  }

  // ---------- 全站搜索 ----------
  const searchButton = document.getElementById('search-toggle');
  const LIMIT = 40;
  let overlay = null, input, list, status, closeButton;
  let entries = null, loading = null, hits = [], active = -1, lastFocus = null, terms = [];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pattern = () => terms.length ? new RegExp('(' + terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi') : null;
  const mark = text => {
    const re = pattern();
    if (!re) return esc(text);
    return String(text).split(re).map((part, i) => (i % 2 ? `<mark>${esc(part)}</mark>` : esc(part))).join('');
  };
  const excerpt = text => {
    if (!text) return '';
    const lower = text.toLowerCase();
    const at = Math.min(...terms.map(t => lower.indexOf(t)).filter(i => i >= 0), Infinity);
    const start = at === Infinity || at < 36 ? 0 : at - 30;
    return (start ? '…' : '') + text.slice(start, start + 120) + (start + 120 < text.length ? '…' : '');
  };

  const load = () => {
    if (!loading) {
      loading = fetch('search-index.json')
        .then(r => { if (!r.ok) throw new Error(String(r.status)); return r.json(); })
        .then(data => { entries = data.map(e => Object.assign({}, e, { hay: `${e.t} ${e.x} ${e.p}`.toLowerCase(), title: e.t.toLowerCase() })); })
        .catch(error => { loading = null; throw error; });
    }
    return loading;
  };

  const rank = () => {
    const full = terms.join(' ');
    const scored = [];
    entries.forEach((e, i) => {
      if (!terms.every(t => e.hay.includes(t))) return;
      let score = e.w || 0;
      if (e.title.includes(full)) score += 8;
      if (e.title.startsWith(terms[0])) score += 3;
      terms.forEach(t => { if (e.title.includes(t)) score += 2; });
      scored.push([score, i, e]);
    });
    return scored.sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, LIMIT).map(s => s[2]);
  };

  const select = i => {
    active = i;
    list.querySelectorAll('[role="option"]').forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
    const li = document.getElementById('search-hit-' + i);
    if (li) { input.setAttribute('aria-activedescendant', li.id); li.scrollIntoView({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  };

  const render = () => {
    const query = input.value.trim().toLowerCase();
    terms = query.split(/\s+/).filter(Boolean);
    hits = entries && terms.length ? rank() : [];
    list.innerHTML = hits.map((e, i) => `<li role="option" id="search-hit-${i}" aria-selected="false"><a href="${esc(e.u)}" tabindex="-1">` +
      `<span class="search-hit-top"><span class="search-hit-title">${mark(e.t)}</span><span class="search-hit-page">${esc(e.p)}</span></span>` +
      (e.x ? `<span class="search-hit-text">${mark(excerpt(e.x))}</span>` : '') + '</a></li>').join('');
    list.hidden = !hits.length;
    input.setAttribute('aria-expanded', String(hits.length > 0));
    select(hits.length ? 0 : -1);
    status.textContent = !terms.length ? '可以搜课程的每一节、路线图知识点、精读和原文的小节。↑↓ 选择，Enter 打开，Esc 关闭。'
      : hits.length ? (hits.length >= LIMIT ? `显示前 ${LIMIT} 条，加一个词可以缩小范围。` : `${hits.length} 条结果`)
      : '没有找到。换个说法，或者试试英文术语（例如 GRPO、staleness、loss mask）。';
  };

  const go = i => {
    const link = list.querySelector(`#search-hit-${i} a`);
    if (!link) return;
    close(false);
    link.click();
  };

  const build = () => {
    overlay = document.createElement('div');
    overlay.className = 'site-search';
    overlay.hidden = true;
    overlay.innerHTML = '<div class="search-panel" role="dialog" aria-modal="true" aria-label="搜索全站">' +
      '<div class="search-field"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m15.2 15.2 5.3 5.3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' +
      '<input type="search" role="combobox" aria-expanded="false" aria-controls="search-hits" aria-autocomplete="list" aria-label="搜索全站" placeholder="搜索知识点、章节、精读小节…" autocomplete="off" spellcheck="false">' +
      '<button type="button" class="search-close" aria-label="关闭搜索">Esc</button></div>' +
      '<ul class="search-hits" id="search-hits" role="listbox" aria-label="搜索结果" hidden></ul>' +
      '<p class="search-status" aria-live="polite"></p></div>';
    document.body.appendChild(overlay);
    input = overlay.querySelector('input');
    list = overlay.querySelector('.search-hits');
    status = overlay.querySelector('.search-status');
    closeButton = overlay.querySelector('.search-close');
    input.addEventListener('input', render);
    closeButton.addEventListener('click', () => close(true));
    overlay.addEventListener('mousedown', e => { if (e.target === overlay) close(true); });
    list.addEventListener('click', e => {
      const li = e.target.closest('[role="option"]');
      if (!li) return;
      e.preventDefault();
      go(Number(li.id.replace('search-hit-', '')));
    });
    list.addEventListener('mousemove', e => {
      const li = e.target.closest('[role="option"]');
      if (li) { const i = Number(li.id.replace('search-hit-', '')); if (i !== active) select(i); }
    });
  };

  const open = () => {
    if (!overlay) build();
    setMenu(false);
    const from = document.activeElement;
    lastFocus = !from || from === document.body || overlay.contains(from) ? searchButton : from;
    overlay.hidden = false;
    root.classList.add('search-open');
    input.focus();
    input.select();
    if (entries) { render(); return; }
    status.textContent = '正在加载索引…';
    load().then(render, () => { status.textContent = '搜索索引没有加载成功，稍后再试一次。'; });
  };
  function close(restoreFocus) {
    if (!overlay || overlay.hidden) return;
    if (overlay.contains(document.activeElement)) document.activeElement.blur();
    overlay.hidden = true;
    root.classList.remove('search-open');
    if (restoreFocus && lastFocus && lastFocus.focus) lastFocus.focus();
  }
  if (searchButton) searchButton.addEventListener('click', open);

  document.addEventListener('keydown', e => {
    const searching = overlay && !overlay.hidden;
    if (searching) {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (e.key === 'ArrowDown' && hits.length) { e.preventDefault(); select((active + 1) % hits.length); }
      else if (e.key === 'ArrowUp' && hits.length) { e.preventDefault(); select((active - 1 + hits.length) % hits.length); }
      else if (e.key === 'Enter' && e.target === input && active >= 0) { e.preventDefault(); go(active); }
      else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === input ? closeButton : input).focus(); }
      return;
    }
    if (e.key === 'Escape' && menuOpen()) { setMenu(false); menuButton.focus(); return; }
    const typing = e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]');
    if (!searchButton || typing || e.altKey) return;
    if ((e.key === '/' && !e.ctrlKey && !e.metaKey) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      open();
    }
  }, true);
})();
