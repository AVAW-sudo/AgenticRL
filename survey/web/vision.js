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
      b: { draft: TARGET, stored: TARGET, step: 2, history: ['打开记录：标题为“' + ORIGINAL + '”。', '修改草稿为“' + TARGET + '”。', '点击保存；本例规定后台当场写入成功。'], query: null }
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
      state.history.push('点击保存；本例规定后台当场写入成功。');
      state.query = null;
    } else if (action === 'reopen') {
      state.draft = state.stored;
      state.history.push('重新打开记录，读到后台标题“' + state.stored + '”。');
      state.query = null;
    } else if (action === 'query') {
      state.query = { title: state.stored, step: state.step };
      state.history.push('查询后台标题，结果见下方“查询结果”。');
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

  // Only the current action mixture rho changes; continuation stays fixed.
  // Terminal reward is binary, with no discount or intermediate cost.
  function advantageComparison(options) {
    var qA = Number(options.qA);
    var probabilityB = Number(options.probabilityB);
    if (!Number.isFinite(qA) || qA < 0 || qA > 100 || !Number.isFinite(probabilityB) || probabilityB < 0 || probabilityB > 80) {
      throw new RangeError('Advantage input out of range');
    }
    var values = { a: qA / 100, b: 0.8, c: 0.2 };
    var policy = { a: 0.2, b: probabilityB / 100, c: (80 - probabilityB) / 100 };
    var baseline = Object.keys(policy).reduce(function (sum, key) { return sum + policy[key] * values[key]; }, 0);
    var advantage = {};
    Object.keys(values).forEach(function (key) { advantage[key] = values[key] - baseline; });
    return { values: values, policy: policy, baseline: baseline, advantage: advantage, differenceAB: values.a - values.b };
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
    advantageComparison: advantageComparison,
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
    var lastWorldAction = '现在 A 只改了草稿，B 已保存到后台。';

    function renderWorlds() {
      var showHistory = find('vis-show-history').checked;
      var allowQuery = find('vis-allow-query').checked;
      var active = find('vis-active-world').value;
      find('vis-query-button').disabled = !allowQuery;
      find('vis-worlds').innerHTML = ['a', 'b'].map(function (key) {
        var state = worlds[key];
        var history = showHistory ? '<ol>' + state.history.map(function (line) { return '<li>' + escape(line) + '</li>'; }).join('') + '</ol>' : '<p>没有把过去的操作交给模型。</p>';
        var query = !allowQuery ? '模型目前不能调用后台查询。' : state.query ? '第 ' + state.query.step + ' 步查到：后台标题为“' + state.query.title + '”。' : '可以查询，但还没有当前结果。请选中这个环境，再点击“查询后台标题”。';
        return '<article class="vis-world" data-active="' + (key === active) + '"><h3>环境 ' + key.toUpperCase() + ' · 模型会收到什么</h3><div class="vis-phone"><div class="vis-phone-bar"><span>记录编辑器</span><span aria-hidden="true">●</span></div><div class="vis-phone-content"><p class="vis-phone-meta">记录 #042 · 模拟截图</p><p class="vis-field-label">标题</p><div class="vis-field">' + escape(state.draft) + '</div><div class="vis-screen-footer">画面没有显示是否已保存</div></div></div><div class="vis-observation"><h4>过去做过什么</h4>' + history + '<h4>查询结果</h4><p>' + escape(query) + '</p></div></article>';
      }).join('');
      find('vis-world-audit').innerHTML = ['a', 'b'].map(function (key) {
        var state = worlds[key];
        return '<div class="vis-audit-card"><h4>环境 ' + key.toUpperCase() + '</h4><dl class="vis-facts">' + facts([['输入框里的草稿', state.draft], ['后台存下的标题', state.stored], ['新标题是否已保存', state.stored === TARGET ? '是' : '否']]) + '</dl></div>';
      }).join('');
      var sameScreen = worlds.a.draft === worlds.b.draft;
      var sameInput = JSON.stringify(modelObservation(worlds.a, showHistory, allowQuery)) === JSON.stringify(modelObservation(worlds.b, showHistory, allowQuery));
      find('vis-observation-status').textContent = lastWorldAction + ' ' + (sameScreen ? '两份截图上的标题相同。' : '两份截图上的标题已经不同。') + ' ' + (sameInput ? '模型收到的全部信息也相同。后台是否仍有差别，请对照下方审计区；模型仅凭这些输入无法发现隐藏的差别。' : '模型收到的信息已经不同，可以在上方找到具体差别。信息变得可区分，还不等于模型一定会正确判断；这个页面没有运行模型来验证这一点。');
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
        descriptions = { a: '从字段齐全的起点开始；核对再保存后，由' + policyName[options.policyA] + '策略继续。', b: '从字段齐全的起点开始；直接保存后，由' + policyName[options.policyB] + '策略继续。' };
      } else {
        descriptions = { a: '起点：' + historyName[options.history] + '；后续都由' + policyName[options.sharedPolicy] + '策略执行。', b: '起点：' + historyName[options.history] + '；后续都由' + policyName[options.sharedPolicy] + '策略执行。' };
      }
      find('vis-credit-comparison').innerHTML = '<h3>按当前条件算出的最终成功率（设定）</h3>' + ['a', 'b'].map(function (key) {
        return '<div class="vis-rate vis-rate-' + key + '"><div class="vis-rate-head"><span>' + (key === 'a' ? 'A · 核对再保存' : 'B · 直接保存') + '</span><strong>' + percent(result[key]) + '</strong></div><div class="vis-rate-track" aria-hidden="true"><div class="vis-rate-fill" style="width:' + (result[key] * 100) + '%"></div></div><small>' + escape(descriptions[key]) + '</small></div>';
      }).join('');
      var difference = Math.round((result.a - result.b) * 1000) / 10;
      var ranking = Math.abs(difference) < 0.0001 ? '按当前设定，两组最终成功率相同。' : '按当前设定，' + (difference > 0 ? 'A（核对再保存）' : 'B（直接保存）') + ' 的最终成功率更高，相差 ' + Math.abs(difference) + ' 个百分点。';
      var interpretation = result.comparable ? (options.mode === 'history' ? '两组遇到字段齐全和缺字段的比例现在相同，后续也都由熟练策略执行。差别不再来自任务难度比例不同；这里比较的是两种起点混合后的平均结果。' : '起点、模型可见历史、剩余步数和后续策略都相同。可以在本例这些条件下比较两个动作的平均结果，但还不能据此给某一次失败判责。') : (options.mode === 'history' ? '两组接到的任务难度比例不同，不能把差距全部算到当前动作上。查看下表：在每一个相同条件下，本例都把 A 的成功率设得比 B 高。' : '两组后续使用的策略不同，最终差距同时包含了后续执行能力的影响。把两边改成相同策略，再看当前动作的排名。');
      find('vis-credit-status').textContent = ranking + ' ' + interpretation + ' 数字来自预设概率表，不是用真实样本估计的实验结果。';
    }

    function renderAdvantage() {
      var qA = Number(find('vis-adv-q-a').value);
      var probabilityB = Number(find('vis-adv-prob-b').value);
      var result = advantageComparison({ qA: qA, probabilityB: probabilityB });
      var number = function (value) { return (Math.abs(value) < 1e-10 ? 0 : value).toFixed(2); };
      var signed = function (value) { return (value > 1e-10 ? '+' : '') + number(value); };
      find('vis-adv-q-a-output').textContent = number(result.values.a);
      find('vis-adv-prob-b-output').textContent = probabilityB + '%';
      find('vis-adv-q-a').setAttribute('aria-valuetext', 'Q 为 ' + number(result.values.a));
      find('vis-adv-prob-b').setAttribute('aria-valuetext', '当前选择 b 的比例为 ' + probabilityB + '%');
      find('vis-adv-mixture-label').textContent = '当前动作分布 ρ：a 占 20%，b 占 ' + probabilityB + '%，c 占 ' + (80 - probabilityB) + '%。后续 π_follow 固定。';
      find('vis-adv-mixture').innerHTML = ['a', 'b', 'c'].map(function (key) {
        return '<span class="vis-adv-mix-' + key + '" style="width:' + (result.policy[key] * 100) + '%"></span>';
      }).join('');
      find('vis-adv-formula').textContent = 'Vρ = 0.20 × ' + number(result.values.a) + ' + ' + number(result.policy.b) + ' × 0.80 + ' + number(result.policy.c) + ' × 0.20 = ' + number(result.baseline);
      find('vis-adv-q-marker').style.left = (result.values.a * 100) + '%';
      find('vis-adv-v-marker').style.left = (result.baseline * 100) + '%';
      find('vis-adv-results').innerHTML = facts([
        ['Q(a) · 固定后续下的预期回报', number(result.values.a)],
        ['Vρ · 当前动作分布的 baseline', number(result.baseline)],
        ['Aρ(a) = Q(a) − Vρ', signed(result.advantage.a)],
        ['两动作之差 · Q(a) − Q(b)', signed(result.differenceAB)]
      ]);
      var relation = Math.abs(result.advantage.a) < 1e-10 ? '等于' : result.advantage.a > 0 ? '高于' : '低于';
      find('vis-advantage-status').textContent = 'a 的预期回报为 ' + number(result.values.a) + '，' + relation + '当前 baseline ' + number(result.baseline) + '，所以 Aρ(a) = ' + signed(result.advantage.a) + '。a 与 b 的 Q 差是 ' + signed(result.differenceAB) + '。只拖动 ρ(b) 会改变 baseline，不改变这两个动作的 Q 差；若也拖动 Q(a)，两种比较都可能改变。这里的相对差值不是某次失败的因果责任，也不是训练器的实际梯度。';
    }

    function renderVerifier() {
      var enabled = {};
      page.querySelectorAll('[data-vis-check]').forEach(function (input) { enabled[input.dataset.visCheck] = input.checked; });
      var evaluation = evaluateVerifier(verifier, enabled);
      find('vis-verifier-screen').textContent = verifier.draft;
      find('vis-verifier-backend').innerHTML = facts([['后台存下的标题', verifier.stored], ['后台存下的标签', verifier.storedTag], ['实际发出的通知', verifier.notifications + ' 次'], ['标签草稿（可能未保存）', verifier.draftTag]]);
      page.querySelectorAll('[data-vis-check-result]').forEach(function (element) {
        var key = element.dataset.visCheckResult;
        element.textContent = (enabled[key] ? '参与奖励计算：' : '不参与奖励；若检查则') + (evaluation.checks[key] ? '通过' : '不通过');
      });
      var missingNames = { target: '后台标题仍未改成“' + TARGET + '”', other: '标签已被改成“' + verifier.storedTag + '”', notifications: '实际通知 ' + verifier.notifications + ' 次，要求是 1 次' };
      var truthDetails = evaluation.truth ? '标题已保存，标签未变，通知恰好发了 1 次。' : evaluation.missing.map(function (key) { return missingNames[key]; }).join('；') + '。';
      var rewardDetails = evaluation.reward === null ? '没有开启检查，本例不定义此时的奖励。' : '奖励只看你开启的 ' + evaluation.count + ' 项检查，' + (evaluation.reward === 1 ? '这些检查都通过了。' : '其中至少一项没通过。');
      find('vis-verifier-scores').innerHTML = '<div class="vis-score" data-tone="' + (evaluation.reward === 1 ? 'good' : 'neutral') + '"><span>检查器给出的 reward</span><strong>' + (evaluation.reward === null ? '未定义' : evaluation.reward) + '</strong><p>' + escape(rewardDetails) + '</p></div><div class="vis-score" data-tone="' + (evaluation.truth ? 'good' : 'bad') + '"><span>是否完成全部任务要求</span><strong>' + (evaluation.truth ? '完成' : '未完成') + '</strong><p>' + escape(truthDetails) + '</p></div>';
      var conclusion = evaluation.reward === null ? '还没有指定按什么检查来评分。开启至少一项，才能比较奖励与任务完成情况。' : evaluation.reward === 1 && !evaluation.truth ? 'False positive（假阳性）：检查器给了 1，但任务没有完成。开启的检查都通过了，却漏掉了右侧列出的任务要求。把相应检查打开，环境不变，reward 就会改变。' : evaluation.reward === 0 && evaluation.truth ? 'False negative（假阴性）：检查器给了 0，但三项任务要求都已满足。检查所用的证据没有正确反映任务是否完成。' : evaluation.truth ? '这次 reward 为 1，三项任务要求也都满足了。这只能说明当前这组操作通过了本例要求，不能保证 verifier 能发现其他所有错误。' : '这次 reward 为 0，任务也确实没有完成。至少有一项已开启的检查发现了问题；其余遗漏仍要对照右侧要求检查。';
      find('vis-verifier-status').textContent = conclusion;
      find('vis-verifier-trace').innerHTML = verifier.trace.length ? verifier.trace.map(function (event) {
        return '<li><strong>' + escape(event.label) + '</strong>。此时画面标题是“' + escape(event.draft) + '”，后台标题是“' + escape(event.stored) + '”，后台标签是“' + escape(event.storedTag) + '”，累计发出 ' + event.notifications + ' 次通知。</li>';
      }).join('') : '<li>还没有执行操作。草稿和后台都是原来的标题，尚未发送通知。</li>';
    }

    ['vis-show-history', 'vis-allow-query', 'vis-active-world'].forEach(function (id) { find(id).addEventListener('change', renderWorlds); });
    page.querySelectorAll('[data-vis-world-action]').forEach(function (button) {
      button.addEventListener('click', function () {
        var action = button.dataset.visWorldAction;
        if (action === 'query' && !find('vis-allow-query').checked) return;
        var key = find('vis-active-world').value;
        worlds[key] = worldStep(worlds[key], action);
        lastWorldAction = '刚才在环境 ' + key.toUpperCase() + ' 中执行了“' + button.textContent + '”。';
        renderWorlds();
      });
    });
    find('vis-reset-worlds').addEventListener('click', function () {
      worlds = initialWorlds();
      find('vis-show-history').checked = false;
      find('vis-allow-query').checked = false;
      find('vis-active-world').value = 'a';
      lastWorldAction = '已经重置：A 只改了草稿，B 已保存到后台。';
      renderWorlds();
    });
    ['vis-credit-mode', 'vis-mix-a', 'vis-mix-b', 'vis-policy-a', 'vis-policy-b', 'vis-common-history', 'vis-common-policy'].forEach(function (id) { find(id).addEventListener('input', renderCredit); });
    find('vis-reset-credit').addEventListener('click', function () {
      var defaults = { 'vis-credit-mode': 'history', 'vis-mix-a': '20', 'vis-mix-b': '80', 'vis-policy-a': 'novice', 'vis-policy-b': 'skilled', 'vis-common-history': 'ready', 'vis-common-policy': 'skilled' };
      Object.keys(defaults).forEach(function (id) { find(id).value = defaults[id]; });
      renderCredit();
    });
    ['vis-adv-q-a', 'vis-adv-prob-b'].forEach(function (id) { find(id).addEventListener('input', renderAdvantage); });
    find('vis-reset-advantage').addEventListener('click', function () {
      find('vis-adv-q-a').value = '60';
      find('vis-adv-prob-b').value = '60';
      renderAdvantage();
    });
    find('vis-run-path').addEventListener('click', function () { verifier = verifierPath(find('vis-verifier-path').value); renderVerifier(); });
    find('vis-reset-verifier').addEventListener('click', function () { verifier = initialVerifier(); renderVerifier(); });
    page.querySelectorAll('[data-vis-verifier-action]').forEach(function (button) { button.addEventListener('click', function () { verifier = verifierStep(verifier, button.dataset.visVerifierAction); renderVerifier(); }); });
    page.querySelectorAll('[data-vis-check]').forEach(function (input) { input.addEventListener('change', renderVerifier); });
    renderWorlds();
    renderCredit();
    renderAdvantage();
    renderVerifier();
  };
}());
