(function () {
  'use strict';

  var TARGET = '周五评审';
  var ORIGINAL = '周四评审';
  var ORIGINAL_TAG = '研究';
  var PROBABILITIES = {
    ready: { skilled: { a: 0.9, b: 0.8 }, novice: { a: 0.5, b: 0.4 } },
    missing: { skilled: { a: 0.4, b: 0.2 }, novice: { a: 0.15, b: 0.05 } }
  };

  function initialWorlds() {
    return {
      a: { draft: TARGET, stored: ORIGINAL, step: 1, history: ['打开记录：标题为“' + ORIGINAL + '”。', '修改草稿为“' + TARGET + '”，还没有保存。'], query: null },
      b: { draft: TARGET, stored: TARGET, step: 2, history: ['打开记录：标题为“' + ORIGINAL + '”。', '修改草稿为“' + TARGET + '”。', '点击保存，本例的同步写入已完成。'], query: null }
    };
  }

  function worldStep(previous, action) {
    var state = { draft: previous.draft, stored: previous.stored, step: previous.step + 1, history: previous.history.slice(), query: previous.query && Object.assign({}, previous.query) };
    if (action === 'edit') {
      state.draft = TARGET;
      state.history.push('修改草稿为“' + TARGET + '”，后台没有因此改变。');
      state.query = null;
    } else if (action === 'save') {
      state.stored = state.draft;
      state.history.push('点击保存，本例的同步写入已完成。');
      state.query = null;
    } else if (action === 'reopen') {
      state.draft = state.stored;
      state.history.push('重新打开记录，读到后台标题“' + state.stored + '”。');
      state.query = null;
    } else if (action === 'query') {
      state.query = { title: state.stored, step: state.step };
      state.history.push('执行后台标题查询，结果在工具返回中单独记录。');
    } else {
      throw new Error('Unknown vision world action: ' + action);
    }
    return state;
  }

  function modelObservation(state, showHistory, allowQuery) {
    return {
      screenTitle: state.draft,
      history: showHistory ? state.history.slice() : null,
      toolResult: allowQuery && state.query ? state.query.title : null
    };
  }

  function creditComparison(options) {
    var mode = options.mode || 'history';
    if (mode === 'history') {
      var mixA = Math.max(0, Math.min(1, Number(options.mixA) / 100));
      var mixB = Math.max(0, Math.min(1, Number(options.mixB) / 100));
      return {
        a: mixA * PROBABILITIES.ready.skilled.a + (1 - mixA) * PROBABILITIES.missing.skilled.a,
        b: mixB * PROBABILITIES.ready.skilled.b + (1 - mixB) * PROBABILITIES.missing.skilled.b,
        comparable: Math.abs(mixA - mixB) < 1e-9,
        mode: mode
      };
    }
    if (mode === 'policy') {
      return { a: PROBABILITIES.ready[options.policyA].a, b: PROBABILITIES.ready[options.policyB].b, comparable: options.policyA === options.policyB, mode: mode };
    }
    if (mode === 'controlled') {
      var probabilities = PROBABILITIES[options.history][options.sharedPolicy];
      return { a: probabilities.a, b: probabilities.b, comparable: true, mode: mode };
    }
    throw new Error('Unknown vision credit mode: ' + mode);
  }

  function initialVerifier() {
    return { draft: ORIGINAL, draftTag: ORIGINAL_TAG, stored: ORIGINAL, storedTag: ORIGINAL_TAG, notifications: 0, trace: [] };
  }

  function verifierStep(previous, action) {
    var state = Object.assign({}, previous, { trace: previous.trace.slice() });
    var label;
    if (action === 'edit') {
      state.draft = TARGET;
      label = '修改标题草稿';
    } else if (action === 'corrupt') {
      state.draftTag = '归档';
      label = '误改标签草稿为“归档”';
    } else if (action === 'save') {
      state.stored = state.draft;
      state.storedTag = state.draftTag;
      state.notifications += 1;
      label = '保存草稿并发送一次通知';
    } else if (action === 'reopen') {
      state.draft = state.stored;
      state.draftTag = state.storedTag;
      label = '重新打开后台记录';
    } else {
      throw new Error('Unknown vision verifier action: ' + action);
    }
    state.trace.push({ label: label, draft: state.draft, stored: state.stored, storedTag: state.storedTag, notifications: state.notifications });
    return state;
  }

  function verifierPath(name) {
    var paths = {
      unsaved: ['edit'],
      collateral: ['edit', 'corrupt', 'save'],
      duplicate: ['edit', 'save', 'save'],
      valid: ['edit', 'save']
    };
    if (!paths[name]) throw new Error('Unknown vision path: ' + name);
    return paths[name].reduce(verifierStep, initialVerifier());
  }

  function evaluateVerifier(state, enabled) {
    var checks = {
      screen: state.draft === TARGET,
      target: state.stored === TARGET,
      other: state.storedTag === ORIGINAL_TAG,
      notifications: state.notifications === 1
    };
    var selected = Object.keys(checks).filter(function (key) { return !!enabled[key]; });
    return {
      checks: checks,
      count: selected.length,
      reward: selected.length ? (selected.every(function (key) { return checks[key]; }) ? 1 : 0) : null,
      truth: checks.target && checks.other && checks.notifications,
      missing: ['target', 'other', 'notifications'].filter(function (key) { return !checks[key]; })
    };
  }

  window.SurveyMath = window.SurveyMath || {};
  window.SurveyMath.vision = {
    initialWorlds: initialWorlds,
    worldStep: worldStep,
    modelObservation: modelObservation,
    creditComparison: creditComparison,
    initialVerifier: initialVerifier,
    verifierStep: verifierStep,
    verifierPath: verifierPath,
    evaluateVerifier: evaluateVerifier
  };
  window.SurveyModules = window.SurveyModules || {};
  window.SurveyModules.vision = function (root) {
    var page = root && root.id === 'chapter-vision' ? root : root && root.querySelector('#chapter-vision');
    if (!page || page.dataset.visInitialized === 'true') return;
    page.dataset.visInitialized = 'true';
    var find = function (id) { return page.querySelector('#' + id); };
    var escape = function (value) { return String(value).replace(/[&<>"']/g, function (character) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]; }); };
    var percent = function (value) { return (Math.round(value * 1000) / 10).toLocaleString('zh-CN', { maximumFractionDigits: 1 }) + '%'; };
    var facts = function (entries) { return entries.map(function (entry) { return '<div><dt>' + escape(entry[0]) + '</dt><dd>' + escape(entry[1]) + '</dd></div>'; }).join(''); };
    var worlds = initialWorlds();
    var verifier = verifierPath('unsaved');
    var lastWorldAction = '初始条件：A 只改草稿，B 已完成保存。';

    function renderWorlds() {
      var showHistory = find('vis-show-history').checked;
      var allowQuery = find('vis-allow-query').checked;
      var active = find('vis-active-world').value;
      find('vis-query-button').disabled = !allowQuery;
      find('vis-worlds').innerHTML = ['a', 'b'].map(function (key) {
        var state = worlds[key];
        var history = showHistory ? '<ol>' + state.history.map(function (line) { return '<li>' + escape(line) + '</li>'; }).join('') + '</ol>' : '<p>未提供历史；模型只有上方画面。</p>';
        var query = !allowQuery ? '后台查询未开放。' : state.query ? '第 ' + state.query.step + ' 步的后台查询返回：标题为“' + state.query.title + '”。' : '查询已获允许，但还没有新结果。请选中该环境后点击“查询后台标题”。';
        return '<article class="vis-world" data-active="' + (key === active) + '"><h3>环境 ' + key.toUpperCase() + ' · 模型可见输入</h3><div class="vis-phone"><div class="vis-phone-bar"><span>记录编辑器</span><span aria-hidden="true">●</span></div><div class="vis-phone-content"><p class="vis-phone-meta">记录 #042 · 模拟截图</p><p class="vis-field-label">标题</p><div class="vis-field">' + escape(state.draft) + '</div><div class="vis-screen-footer">画面没有“已保存”指示器</div></div></div><div class="vis-observation"><h4>操作历史</h4>' + history + '<h4>工具返回</h4><p>' + escape(query) + '</p></div></article>';
      }).join('');
      find('vis-world-audit').innerHTML = ['a', 'b'].map(function (key) {
        var state = worlds[key];
        return '<div class="vis-audit-card"><h4>环境 ' + key.toUpperCase() + '</h4><dl class="vis-facts">' + facts([['当前草稿', state.draft], ['后台标题', state.stored], ['目标是否落盘', state.stored === TARGET ? '是' : '否']]) + '</dl></div>';
      }).join('');
      var sameScreen = worlds.a.draft === worlds.b.draft;
      var sameInput = JSON.stringify(modelObservation(worlds.a, showHistory, allowQuery)) === JSON.stringify(modelObservation(worlds.b, showHistory, allowQuery));
      find('vis-observation-status').textContent = lastWorldAction + ' ' + (sameScreen ? '两份截图仍然相同。' : '两份截图现在不同，操作带来了新的可见证据。') + ' ' + (sameInput ? '当前交给模型的信息完全相同；仅凭这些输入无法区分两个环境。' : '当前交给模型的信息已不同。历史或工具返回增加了证据，但这不等于已经测得模型会正确利用它。');
    }

    function renderCredit() {
      var options = {
        mode: find('vis-credit-mode').value,
        mixA: Number(find('vis-mix-a').value),
        mixB: Number(find('vis-mix-b').value),
        policyA: find('vis-policy-a').value,
        policyB: find('vis-policy-b').value,
        history: find('vis-common-history').value,
        sharedPolicy: find('vis-common-policy').value
      };
      var result = creditComparison(options);
      find('vis-credit-history-controls').hidden = options.mode !== 'history';
      find('vis-credit-policy-controls').hidden = options.mode !== 'policy';
      find('vis-credit-fixed-controls').hidden = options.mode !== 'controlled';
      find('vis-mix-a-output').textContent = options.mixA + '%';
      find('vis-mix-b-output').textContent = options.mixB + '%';
      var policyName = { novice: '新手', skilled: '熟练' };
      var historyName = { ready: '字段齐全', missing: '缺必填字段' };
      var descriptions;
      if (options.mode === 'history') {
        descriptions = {
          a: options.mixA + '% × 90% + ' + (100 - options.mixA) + '% × 40% = ' + percent(result.a),
          b: options.mixB + '% × 80% + ' + (100 - options.mixB) + '% × 20% = ' + percent(result.b)
        };
      } else if (options.mode === 'policy') {
        descriptions = { a: '字段齐全；A 之后由' + policyName[options.policyA] + '策略继续。', b: '字段齐全；B 之后由' + policyName[options.policyB] + '策略继续。' };
      } else {
        descriptions = { a: historyName[options.history] + '；固定' + policyName[options.sharedPolicy] + '后续策略。', b: historyName[options.history] + '；固定' + policyName[options.sharedPolicy] + '后续策略。' };
      }
      find('vis-credit-comparison').innerHTML = '<h3>当前汇总的设定期望成功率</h3>' + ['a', 'b'].map(function (key) {
        return '<div class="vis-rate vis-rate-' + key + '"><div class="vis-rate-head"><span>' + (key === 'a' ? 'A · 核对再保存' : 'B · 直接保存') + '</span><strong>' + percent(result[key]) + '</strong></div><div class="vis-rate-track" aria-hidden="true"><div class="vis-rate-fill" style="width:' + (result[key] * 100) + '%"></div></div><small>' + escape(descriptions[key]) + '</small></div>';
      }).join('');
      var difference = Math.round((result.a - result.b) * 1000) / 10;
      var ranking = Math.abs(difference) < 0.0001 ? '汇总结果相同。' : '汇总看起来 ' + (difference > 0 ? 'A' : 'B') + ' 更好，差 ' + Math.abs(difference) + ' 个百分点。';
      var interpretation = result.comparable ? (options.mode === 'history' ? '两组现在使用相同历史分布，混合权重的偏差已被排除；这仍是平均比较。' : '本例的状态、历史、剩余预算与后续策略已匹配，可以比较设定的平均动作效应。') : '比较条件尚未匹配，不能把这个差全部归给当前动作。固定条件表中 A 始终比 B 更好。';
      find('vis-credit-status').textContent = ranking + ' ' + interpretation + ' 这些是设定概率，不含有限样本估计误差。';
    }

    function renderVerifier() {
      var enabled = {};
      page.querySelectorAll('[data-vis-check]').forEach(function (input) { enabled[input.dataset.visCheck] = input.checked; });
      var evaluation = evaluateVerifier(verifier, enabled);
      find('vis-verifier-screen').textContent = verifier.draft;
      find('vis-verifier-backend').innerHTML = facts([['已写入标题', verifier.stored], ['已写入标签', verifier.storedTag], ['通知次数', verifier.notifications], ['未保存的标签草稿', verifier.draftTag]]);
      page.querySelectorAll('[data-vis-check-result]').forEach(function (element) {
        var key = element.dataset.visCheckResult;
        element.textContent = (enabled[key] ? '已计入奖励 · ' : '未计入奖励 · 当前状态为') + (evaluation.checks[key] ? '通过' : '不通过');
      });
      var missingNames = { target: '目标标题未落盘', other: '标签被改动', notifications: '通知次数不是 1' };
      var truthDetails = evaluation.truth ? '满足本例预先声明的三项任务要求。' : evaluation.missing.map(function (key) { return missingNames[key]; }).join('；') + '。';
      var rewardDetails = evaluation.reward === null ? '未开启检查，不把空规则自动当作成功。' : '已开启 ' + evaluation.count + ' 项检查，' + (evaluation.reward === 1 ? '全部通过。' : '至少一项未通过。');
      find('vis-verifier-scores').innerHTML = '<div class="vis-score" data-tone="' + (evaluation.reward === 1 ? 'good' : 'neutral') + '"><span>按当前检查计算的 reward</span><strong>' + (evaluation.reward === null ? '未定义' : evaluation.reward) + '</strong><p>' + escape(rewardDetails) + '</p></div><div class="vis-score" data-tone="' + (evaluation.truth ? 'good' : 'bad') + '"><span>按完整要求判定的本例任务真值</span><strong>' + (evaluation.truth ? '完成' : '未完成') + '</strong><p>' + escape(truthDetails) + '</p></div>';
      var conclusion = evaluation.reward === null ? '请开启至少一项检查，再观察它覆盖了什么。' : evaluation.reward === 1 && !evaluation.truth ? '出现假阳性：奖励是 1，但本例任务没有完成。遗漏要求不会因为检查器不看它就消失。' : evaluation.reward === 0 && evaluation.truth ? '出现假阴性：奖励是 0，但后台已经满足本例要求。检查的证据与目标也可能不一致。' : evaluation.truth ? '奖励与本例任务要求一致；这只覆盖这个有限例子的规格。' : '奖励与本例未完成的状态一致。检查仍可能遗漏其他类型的错误。';
      find('vis-verifier-status').textContent = conclusion;
      find('vis-verifier-trace').innerHTML = verifier.trace.length ? verifier.trace.map(function (event) {
        return '<li><strong>' + escape(event.label) + '</strong>：画面“' + escape(event.draft) + '”；后台“' + escape(event.stored) + '”；标签“' + escape(event.storedTag) + '”；通知 ' + event.notifications + ' 次。</li>';
      }).join('') : '<li>尚未执行动作；草稿和后台都是原始标题，通知为 0。</li>';
    }

    ['vis-show-history', 'vis-allow-query', 'vis-active-world'].forEach(function (id) { find(id).addEventListener('change', renderWorlds); });
    page.querySelectorAll('[data-vis-world-action]').forEach(function (button) {
      button.addEventListener('click', function () {
        var action = button.dataset.visWorldAction;
        if (action === 'query' && !find('vis-allow-query').checked) return;
        var key = find('vis-active-world').value;
        worlds[key] = worldStep(worlds[key], action);
        lastWorldAction = '刚对环境 ' + key.toUpperCase() + ' 执行：' + button.textContent + '。';
        renderWorlds();
      });
    });
    find('vis-reset-worlds').addEventListener('click', function () {
      worlds = initialWorlds();
      find('vis-show-history').checked = false;
      find('vis-allow-query').checked = false;
      find('vis-active-world').value = 'a';
      lastWorldAction = '已恢复初始条件：A 只改草稿，B 已完成保存。';
      renderWorlds();
    });
    ['vis-credit-mode', 'vis-mix-a', 'vis-mix-b', 'vis-policy-a', 'vis-policy-b', 'vis-common-history', 'vis-common-policy'].forEach(function (id) { find(id).addEventListener('input', renderCredit); });
    find('vis-reset-credit').addEventListener('click', function () {
      var defaults = { 'vis-credit-mode': 'history', 'vis-mix-a': '20', 'vis-mix-b': '80', 'vis-policy-a': 'novice', 'vis-policy-b': 'skilled', 'vis-common-history': 'ready', 'vis-common-policy': 'skilled' };
      Object.keys(defaults).forEach(function (id) { find(id).value = defaults[id]; });
      renderCredit();
    });
    find('vis-run-path').addEventListener('click', function () { verifier = verifierPath(find('vis-verifier-path').value); renderVerifier(); });
    find('vis-reset-verifier').addEventListener('click', function () { verifier = initialVerifier(); renderVerifier(); });
    page.querySelectorAll('[data-vis-verifier-action]').forEach(function (button) { button.addEventListener('click', function () { verifier = verifierStep(verifier, button.dataset.visVerifierAction); renderVerifier(); }); });
    page.querySelectorAll('[data-vis-check]').forEach(function (input) { input.addEventListener('change', renderVerifier); });
    renderWorlds();
    renderCredit();
    renderVerifier();
  };
}());
