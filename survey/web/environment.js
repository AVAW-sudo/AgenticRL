(function (global) {
  'use strict';

  // Deterministic teaching models. No real service, model, reward or training.
  function defaults() {
    return { scope: 'browser', executed: false, slowWorkers: 3, windowSeconds: 120, successProbability: 0.1, groupSize: 8 };
  }

  function groupSignal(p, n) {
    if (!Number.isFinite(p) || p < 0 || p > 1 || !Number.isInteger(n) || n < 1 || n > 64) {
      throw new RangeError('Expected a success probability in [0,1] and an integer group size in [1,64].');
    }
    var allFailure = Math.pow(1 - p, n);
    var allSuccess = Math.pow(p, n);
    return { successProbability: p, groupSize: n, allFailure: allFailure, allSuccess: allSuccess,
      mixed: Math.max(0, 1 - allFailure - allSuccess) };
  }

  function restoreScope(scope, executed) {
    if (executed === undefined) executed = true;
    if (['browser', 'local', 'all'].indexOf(scope) < 0 || typeof executed !== 'boolean') {
      throw new RangeError('Expected browser/local/all and a boolean execution state.');
    }
    var before = { browser: '商品页', files: 0, database: 10, queue: 0 };
    var current = executed ? { browser: '订单确认页', files: 1, database: 9, queue: 1 } : Object.assign({}, before);
    var restored = Object.assign({}, current);
    restored.browser = before.browser;
    if (scope === 'local' || scope === 'all') restored.files = before.files;
    if (scope === 'all') { restored.database = before.database; restored.queue = before.queue; }
    var labels = { browser: '浏览器页面', files: '本地发票', database: '数据库库存', queue: '待发通知队列' };
    var checks = Object.keys(before).map(function (key) { return { id: key, label: labels[key], pass: restored[key] === before[key] }; });
    var passed = checks.filter(function (check) { return check.pass; }).length;
    return { scope: scope, executed: executed, before: before, current: current, restored: restored, checks: checks,
      passed: passed, total: checks.length, equivalent: passed === checks.length, remainingSideEffects: restored.queue };
  }

  function supplySchedule(slowWorkers, windowSeconds) {
    if (windowSeconds === undefined) windowSeconds = 120;
    if (!Number.isInteger(slowWorkers) || slowWorkers < 0 || slowWorkers > 6 ||
        !Number.isFinite(windowSeconds) || windowSeconds < 0 || windowSeconds > 240) {
      throw new RangeError('Expected 0..6 slow workers and a finite window in [0,240] seconds.');
    }
    var workers = 6;
    var fastWorkers = workers - slowWorkers;
    var fastDuration = 10;
    var slowDuration = 40;
    var completedFast = fastWorkers * Math.floor(windowSeconds / fastDuration);
    var completedSlow = slowWorkers * Math.floor(windowSeconds / slowDuration);
    var totalCompleted = completedFast + completedSlow;
    var suppliedPerFamily = 200 + Math.floor(windowSeconds / 10);
    // At T>0 we observe just after dispatch; a completion exactly at T counts.
    var inFlightFast = windowSeconds > 0 ? fastWorkers : 0;
    var inFlightSlow = windowSeconds > 0 ? slowWorkers : 0;
    return { workers: workers, fastWorkers: fastWorkers, slowWorkers: slowWorkers, windowSeconds: windowSeconds,
      fastDuration: fastDuration, slowDuration: slowDuration, completedFast: completedFast, completedSlow: completedSlow,
      totalCompleted: totalCompleted, slowShare: totalCompleted ? completedSlow / totalCompleted : null,
      throughputPerMinute: windowSeconds > 0 ? totalCompleted / windowSeconds * 60 : null,
      suppliedPerFamily: suppliedPerFamily, waitingFast: suppliedPerFamily - completedFast - inFlightFast,
      waitingSlow: suppliedPerFamily - completedSlow - inFlightSlow, inFlightFast: inFlightFast, inFlightSlow: inFlightSlow };
  }

  global.SurveyMath = global.SurveyMath || {};
  global.SurveyMath.environment = { defaults: defaults, restoreScope: restoreScope, supplySchedule: supplySchedule, groupSignal: groupSignal };
  global.SurveyModules = global.SurveyModules || {};
  global.SurveyModules.environment = function (root) {
    var pages = [];
    ['chapter-environments', 'chapter-env-infra'].forEach(function (id) {
      var page = root.matches && root.matches('#' + id) ? root : root.querySelector('#' + id);
      if (page) pages.push(page);
    });
    var cleanups = [];
    pages.forEach(function (page) {
      if (page.__environmentCleanup) { cleanups.push(page.__environmentCleanup); return; }
      var doc = page.ownerDocument;
      var listeners = [];
      function el(id) { return page.querySelector('#env-' + id); }
      function node(tag, className, text) {
        var item = doc.createElement(tag);
        if (className) item.className = className;
        if (text !== undefined) item.textContent = text;
        return item;
      }
      function listen(id, event, callback) {
        var element = el(id);
        element.addEventListener(event, callback);
        listeners.push(function () { element.removeEventListener(event, callback); });
      }
      function explain(id, paragraphs) {
        var container = el(id);
        container.replaceChildren();
        paragraphs.forEach(function (text) { container.appendChild(node('p', '', text)); });
      }
      function percentage(value) {
        if (value === null) return '无完成任务，比例未定义';
        if (value > 0 && value < 0.0005) return '< 0.1%';
        return (value * 100).toFixed(1).replace(/\.0$/, '') + '%';
      }

      if (page.id === 'chapter-environments') {
        var executed = false;
        var applied = false;
        function renderRestore() {
          var result = restoreScope(el('restore-scope').value, executed);
          var visibleState = applied ? result.restored : result.current;
          var labels = { browser: 'Browser', files: 'Local files', database: 'Database', queue: 'Message queue' };
          function value(key, state) {
            if (key === 'browser') return state.browser;
            if (key === 'files') return state.files + ' 份发票';
            if (key === 'database') return state.database + ' 件库存';
            return state.queue + ' 条待发通知';
          }
          var cards = el('state-cards');
          cards.replaceChildren();
          [ { title: '① 初始条件', state: result.before }, { title: '② 执行后的状态', state: result.current },
            { title: '③ 还原后的状态', state: visibleState, pending: !applied } ].forEach(function (entry, index) {
            var card = node('section', 'env-state-card' + (index === 2 && applied ? ' env-state-restored' : ''));
            card.appendChild(node('h3', '', entry.title));
            if (entry.pending) card.appendChild(node('p', 'env-state-pending', '尚未还原，仍显示当前状态。'));
            var list = node('dl');
            Object.keys(labels).forEach(function (key) {
              var row = node('div', entry.state[key] !== result.before[key] ? 'env-state-changed' : '');
              row.appendChild(node('dt', '', labels[key]));
              var field = node('dd', '', value(key, entry.state));
              if (index === 2) { field.id = 'env-restored-' + key; field.setAttribute('data-env-value', String(entry.state[key])); }
              row.appendChild(field); list.appendChild(row);
            });
            card.appendChild(list); cards.appendChild(card);
          });
          var checkList = el('state-checks');
          checkList.replaceChildren();
          var passed = 0;
          result.checks.forEach(function (check) {
            var pass = visibleState[check.id] === result.before[check.id];
            if (pass) passed++;
            checkList.appendChild(node('li', pass ? '' : 'env-failed', (pass ? '✓ 一致 · ' : '✕ 不一致 · ') + check.label));
          });
          el('execute').disabled = executed;
          el('execute').textContent = executed ? '已下单一次' : '执行一次下单';
          el('restore').disabled = !executed;
          var paragraphs;
          if (!executed) paragraphs = ['当前还没有执行下单，四项条件都与初态一致。点“执行一次下单”，再选恢复范围；这里的重置实验会清空整个教学场景。'];
          else if (!applied) paragraphs = ['下单已经发生：库存从 10 件变成 9 件，队列多了 1 条待发通知。现在还没有还原；选好范围，再点“按所选范围还原”。'];
          else if (result.equivalent) paragraphs = ['四项检查全部通过（4 / 4）。本例连数据库和待发队列都在控制范围内，因此可以恢复任务初态。重复点击还原不会再次下单，也不会增加消息。', '这不意味着真实系统能撤回已经发送的邮件。需要先列清全部任务相关状态，再确认每一项确实可以恢复。'];
          else paragraphs = ['已完成所选范围的还原，' + passed + ' / 4 项与初态一致。' + (result.scope === 'browser' ? '浏览器回到了商品页，但本地发票、数据库库存和队列仍保留下单后的变化。' : '浏览器和文件已恢复，数据库仍只有 9 件库存，队列仍有 1 条待发通知。'), '因此 snapshot 的覆盖范围还不足以完成本任务的 reset。下一次尝试若直接开始，就继承了上次的副作用。换成“全部任务状态”可以对比；没有再次执行下单。'];
          explain('restore-result', paragraphs);
          var verdict = node('p', '', applied ? (passed === 4 ? '恢复检查：等价（4 / 4）' : '恢复检查：不等价（' + passed + ' / 4）') : '恢复检查：尚未执行还原');
          verdict.id = 'env-equivalent'; el('restore-result').appendChild(verdict);
        }
        listen('execute', 'click', function () { executed = true; applied = false; renderRestore(); });
        listen('restore-scope', 'change', function () { applied = false; renderRestore(); });
        listen('restore', 'click', function () { applied = true; renderRestore(); });
        listen('restore-reset', 'click', function () { executed = false; applied = false; el('restore-scope').value = defaults().scope; renderRestore(); });
        renderRestore();
        function renderGroup() {
          var result = groupSignal(Number(el('success-prob').value) / 100, Number(el('group-size').value));
          el('success-prob-label').textContent = percentage(result.successProbability);
          el('group-size-label').textContent = String(result.groupSize);
          [ ['all-failure', 'failure-bar', result.allFailure], ['mixed', 'mixed-bar', result.mixed], ['all-success', 'success-bar', result.allSuccess] ].forEach(function (entry) {
            var label = entry[2] > 0 && entry[2] < 0.0005 ? '< 0.1%' : percentage(entry[2]);
            el(entry[0]).textContent = label;
            el(entry[0]).setAttribute('data-env-value', String(entry[2]));
            el(entry[1]).style.width = entry[2] * 100 + '%';
          });
          var reason;
          if (result.groupSize === 1) reason = '每组只有一次尝试，整组必然全成功或全失败，不可能成败混合。单个奖励减去它自己的组平均值后就是 0。';
          else if (result.successProbability === 0) reason = '当前每次都失败，增加同样的独立尝试也无法产生成功候选；组内二元奖励没有差异。';
          else if (result.successProbability === 1) reason = '当前每次都成功，组内二元奖励同样没有差异；这和“任务已经学会”可以同时成立。';
          else reason = '在这个独立同分布的二元模型里，成败混合的组才提供组内差异。更大的组更容易同时看到成功与失败，但需要更多次尝试。';
          explain('group-result', ['单次成功率 ' + percentage(result.successProbability) + '，每组 ' + result.groupSize + ' 次：全失败概率 ' + percentage(result.allFailure) + '，成败混合 ' + percentage(result.mixed) + '，全成功 ' + percentage(result.allSuccess) + '。', reason, '绿色部分只表示存在组内 reward 差异，不是有用梯度、迁移收益或最终成功率的测量。']);
        }
        listen('success-prob', 'input', renderGroup);
        listen('group-size', 'input', renderGroup);
        listen('group-reset', 'click', function () { var state = defaults(); el('success-prob').value = state.successProbability * 100; el('group-size').value = state.groupSize; renderGroup(); });
        renderGroup();
      } else {
        function renderSchedule() {
          var result = supplySchedule(Number(el('slow-workers').value), Number(el('window').value));
          var baseline = supplySchedule(3, result.windowSeconds);
          el('slow-workers-label').textContent = result.slowWorkers + ' / 6（快任务 ' + result.fastWorkers + '）';
          el('window-label').textContent = result.windowSeconds + ' 秒';
          el('axis-end').textContent = result.windowSeconds + ' 秒';
          var lanes = el('worker-lanes');
          lanes.replaceChildren();
          for (var i = 0; i < result.workers; i++) {
            var slow = i >= result.fastWorkers;
            var duration = slow ? result.slowDuration : result.fastDuration;
            var completed = Math.floor(result.windowSeconds / duration);
            var row = node('div', 'env-worker-row');
            row.appendChild(node('span', 'env-worker-label', 'Worker ' + (i + 1) + '\n' + (slow ? '慢' : '快') + ' · 完成 ' + completed));
            var track = node('div', 'env-worker-track');
            track.setAttribute('role', 'img');
            track.setAttribute('aria-label', (slow ? '慢任务' : '快任务') + ' worker，在 ' + result.windowSeconds + ' 秒完成 ' + completed + ' 条，' + (result.windowSeconds > 0 ? '1 条正在执行' : '尚未派发'));
            if (result.windowSeconds === 0) track.appendChild(node('span', 'env-worker-empty', '尚未派发'));
            for (var start = 0; start < result.windowSeconds; start += duration) {
              var finished = start + duration <= result.windowSeconds;
              var segment = node('span', 'env-task-segment ' + (slow ? 'env-slow' : 'env-fast') + (finished ? '' : ' env-unfinished'));
              segment.style.width = Math.min(duration, result.windowSeconds - start) / result.windowSeconds * 100 + '%';
              segment.setAttribute('aria-hidden', 'true');
              track.appendChild(segment);
            }
            row.appendChild(track); lanes.appendChild(row);
          }
          var metrics = el('schedule-metrics');
          metrics.replaceChildren();
          [ { id: 'completed-fast', value: result.completedFast, label: '快任务完成；待执行 ' + result.waitingFast + '，执行中 ' + result.inFlightFast },
            { id: 'completed-slow', value: result.completedSlow, label: '慢任务完成；待执行 ' + result.waitingSlow + '，执行中 ' + result.inFlightSlow },
            { id: 'throughput', value: result.throughputPerMinute === null ? '未定义' : result.throughputPerMinute.toFixed(1).replace(/\.0$/, ''), label: '条 / 分钟；按当前窗口已完成总数计算' } ].forEach(function (entry) {
            var box = node('div', 'env-metric'); var valueNode = node('strong', '', entry.value); valueNode.id = 'env-' + entry.id;
            box.appendChild(valueNode); box.appendChild(node('span', '', entry.label)); metrics.appendChild(box);
          });
          var comparison = el('share-comparison');
          comparison.replaceChildren();
          [ { title: '对照 · 快 / 慢各 3 个 worker', value: baseline }, { title: '当前 · 快 ' + result.fastWorkers + ' / 慢 ' + result.slowWorkers + ' 个', value: result, current: true } ].forEach(function (entry) {
            var box = node('div', 'env-share-row');
            var heading = node('div', 'env-share-heading'); heading.appendChild(node('strong', '', entry.title));
            var shareLabel = node('span', '', '慢任务 ' + entry.value.completedSlow + ' / ' + entry.value.totalCompleted + ' · ' + percentage(entry.value.slowShare));
            if (entry.current) { shareLabel.id = 'env-slow-share'; shareLabel.setAttribute('data-env-value', entry.value.slowShare === null ? 'null' : String(entry.value.slowShare)); }
            heading.appendChild(shareLabel);
            box.appendChild(heading);
            var bar = node('div', 'env-share-track'); bar.setAttribute('aria-hidden', 'true');
            if (entry.value.totalCompleted) {
              var fastBar = node('span', 'env-fast'); fastBar.style.width = (1 - entry.value.slowShare) * 100 + '%';
              var slowBar = node('span', 'env-slow'); slowBar.style.width = entry.value.slowShare * 100 + '%'; bar.appendChild(fastBar); bar.appendChild(slowBar);
            }
            box.appendChild(bar); comparison.appendChild(box);
          });
          var paragraphs;
          if (result.windowSeconds === 0) paragraphs = ['观察窗口为 0 秒，还没有派发或完成任务。两类各有 200 条待执行；完成比例与每分钟吞吐都没有可用分母，不把它们写成 0% 或 0 条 / 分钟。'];
          else {
            paragraphs = ['固定 6 个 worker，在 ' + result.windowSeconds + ' 秒内完成快任务 ' + result.completedFast + ' 条、慢任务 ' + result.completedSlow + ' 条，共 ' + result.totalCompleted + ' 条。' + (result.totalCompleted ? '慢任务占已完成数据的 ' + percentage(result.slowShare) + '。' : '目前没有完成任务，比例未定义。') + '每类已供给 ' + result.suppliedPerFamily + ' 条，尚未断供。'];
            if (!result.totalCompleted) paragraphs.push('这个窗口内还没有任务完成，所以完成比例未定义；每分钟已完成吞吐为 0。时间继续向前，第一条完成后才有数据构成可以比较。');
            else if (result.slowWorkers === 3) paragraphs.push('两类各拿到一半 worker，但每个快任务 worker 会更频繁地领新题。资源分配相等，不代表完成数据各占一半。试着把 5 个 worker 分给慢任务，再和同样 6 个 worker 的对照比较。');
            else if (result.slowWorkers === 0 || result.slowWorkers === 6) paragraphs.push('有一类任务没有分到 worker，因此这一类不会产生经验，它的队列还在继续增长。总吞吐或某一类的占比再好看，也不代表任务覆盖完整。');
            else paragraphs.push('对照仍然使用 6 个 worker，在相同时间完成 ' + baseline.totalCompleted + ' 条，其中慢任务占 ' + percentage(baseline.slowShare) + '。当前调整同时改变总完成数和任务比例；它不是没有代价的提速。');
            paragraphs.push('这里没有超时丢弃，也没有训练更新：差异单纯来自持续供给下的资源分配与任务耗时。真实训练应另外核对哪些完成轨迹最终进入 learner。');
          }
          explain('schedule-result', paragraphs);
        }
        listen('slow-workers', 'input', renderSchedule);
        listen('window', 'input', renderSchedule);
        listen('schedule-reset', 'click', function () { var state = defaults(); el('slow-workers').value = state.slowWorkers; el('window').value = state.windowSeconds; renderSchedule(); });
        renderSchedule();
      }
      page.__environmentCleanup = function () { listeners.forEach(function (remove) { remove(); }); delete page.__environmentCleanup; };
      cleanups.push(page.__environmentCleanup);
    });
    return function () { cleanups.forEach(function (cleanup) { cleanup(); }); };
  };
})(window);
