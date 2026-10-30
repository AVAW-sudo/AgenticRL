(function (global) {
  'use strict';

  // Pure teaching models. No DOM access occurs until the module is initialized.
  function amdahl(waitPercent, speed) {
    if (!Number.isFinite(waitPercent) || waitPercent < 0 || waitPercent > 100 || !Number.isFinite(speed) || speed < 1) {
      throw new RangeError('Expected a waiting share in [0,100] and a speedup >= 1.');
    }
    var generation = 100 - waitPercent;
    var afterGeneration = generation / speed;
    var total = waitPercent + afterGeneration;
    return { waiting: waitPercent, generation: generation, afterGeneration: afterGeneration, total: total, speedup: 100 / total, saved: 100 - total };
  }

  function rolloutSchedule(mode, cutoff) {
    if (['all', 'window', 'timeout'].indexOf(mode) < 0 || !Number.isFinite(cutoff) || cutoff < 0) {
      throw new RangeError('Invalid scheduling scenario.');
    }
    var tasks = [2, 3, 4, 10].map(function (duration, i) { return { id: 'ABCD'[i], duration: duration }; });
    var accepted = tasks.filter(function (task) { return mode !== 'timeout' || task.duration <= cutoff; });
    var discarded = tasks.filter(function (task) { return mode === 'timeout' && task.duration > cutoff; }).map(function (task) { return task.id; });
    var barrier = mode === 'timeout' ? Math.min(10, cutoff) : 10;
    var sync = accepted.length ? [{ start: barrier, end: barrier + 1, ids: accepted.map(function (task) { return task.id; }) }] : [];
    var asyncUpdates = [];
    var trainerFree = 0;
    for (var i = 0; i < accepted.length; i += 2) {
      var batch = accepted.slice(i, i + 2);
      // A final singleton is flushed only once all scheduled jobs have ended or timed out.
      var ready = batch.length === 2 ? batch[1].duration : barrier;
      var start = Math.max(trainerFree, ready);
      asyncUpdates.push({ start: start, end: start + 1, ids: batch.map(function (task) { return task.id; }) });
      trainerFree = start + 1;
    }
    var end = Math.max(barrier, sync.length ? sync[sync.length - 1].end : 0, trainerFree);
    var horizon = mode === 'window' ? cutoff : end;
    function used(updates) {
      return updates.filter(function (update) { return update.end <= horizon; }).reduce(function (ids, update) { return ids.concat(update.ids); }, []);
    }
    return { mode: mode, cutoff: cutoff, tasks: tasks, accepted: accepted.map(function (task) { return task.id; }), discarded: discarded, barrier: barrier, horizon: horizon, end: end, sync: sync, async: asyncUpdates, syncUsed: used(sync), asyncUsed: used(asyncUpdates) };
  }

  function probabilityCase(scenario, currentProbability, prefixMasked, actionMasked) {
    if (['same', 'partial', 'changed'].indexOf(scenario) < 0 || !Number.isFinite(currentProbability) || currentProbability < 0 || currentProbability > 1) {
      throw new RangeError('Invalid probability scenario.');
    }
    var sameCondition = scenario !== 'changed';
    var quotient = currentProbability / 0.2;
    return { scenario: scenario, sameCondition: sameCondition, behaviorProbability: 0.2, currentProbability: currentProbability, ratio: sameCondition ? quotient : null, quotient: quotient, prefixMask: prefixMasked ? 0 : 1, actionMask: actionMasked ? 0 : 1, loss: actionMasked ? 0 : (sameCondition ? -quotient : null), behaviorVersion: scenario === 'partial' ? 1 : 0, trainingVersion: scenario === 'partial' ? 2 : 1 };
  }

  global.SurveyMath = global.SurveyMath || {};
  global.SurveyMath.systems = { amdahl: amdahl, rolloutSchedule: rolloutSchedule, probabilityCase: probabilityCase };
  global.SurveyModules = global.SurveyModules || {};
  global.SurveyModules.systems = function (root) {
    var page = root.matches && root.matches('#chapter-systems') ? root : root.querySelector('#chapter-systems');
    if (!page) return;
    if (page.__systemsCleanup) return page.__systemsCleanup;
    var doc = page.ownerDocument;
    var listeners = [];
    function el(id) { return page.querySelector('#sys-' + id); }
    function write(id, text) { el(id).textContent = text; }
    function number(n, digits) { return n.toFixed(digits === undefined ? 1 : digits).replace(/\.0$/, ''); }
    function node(tag, className, text) {
      var item = doc.createElement(tag);
      if (className) item.className = className;
      if (text !== undefined) item.textContent = text;
      return item;
    }
    function listen(id, event, callback) {
      var input = el(id);
      input.addEventListener(event, callback);
      listeners.push(function () { input.removeEventListener(event, callback); });
    }
    function width(id, value) { el(id).style.width = value + '%'; }

    function renderAmdahl() {
      var waiting = Number(el('wait').value);
      var speed = Number(el('speed').value);
      var result = amdahl(waiting, speed);
      write('wait-label', waiting + '%');
      write('speed-label', speed + ' 倍');
      write('after-label', '现在 · ' + number(result.total) + ' 秒');
      width('before-wait', result.waiting);
      width('before-gen', result.generation);
      width('after-wait', result.waiting);
      width('after-gen', result.afterGeneration);
      var reason = waiting === 100 ? '所有时间都在环境等待，本模型中加速生成不会节省时间。' : waiting === 0 ? '没有环境等待，全部时间都能被这次加速覆盖。' : '等待的 ' + waiting + ' 秒保持不变；只有生成部分被加速。';
      write('amdahl-result', '原生成 ' + number(result.generation) + ' 秒 → ' + number(result.afterGeneration) + ' 秒。总时间 ' + number(result.total) + ' 秒，省下 ' + number(result.saved) + ' 秒，整体加速 ' + result.speedup.toFixed(2) + ' 倍。' + reason);
    }

    function track(start, end, progressEnd, color, cutoff) {
      var row = node('div', 'sys-track');
      row.setAttribute('aria-hidden', 'true');
      var planned = node('span', 'sys-planned');
      planned.style.left = (start / 12 * 100) + '%';
      planned.style.width = ((end - start) / 12 * 100) + '%';
      row.appendChild(planned);
      var fill = node('span', 'sys-fill ' + color);
      fill.style.left = (start / 12 * 100) + '%';
      fill.style.width = (Math.max(0, Math.min(end, progressEnd) - start) / 12 * 100) + '%';
      row.appendChild(fill);
      if (cutoff !== null && cutoff <= 12) {
        var marker = node('span', 'sys-cutoff-marker');
        marker.style.left = (cutoff / 12 * 100) + '%';
        row.appendChild(marker);
      }
      return row;
    }

    function renderUpdates(id, updates, state) {
      var container = el(id);
      container.replaceChildren();
      if (!updates.length) {
        container.appendChild(node('p', 'sys-muted', '没有保留的轨迹，不执行更新。'));
        return;
      }
      var axis = node('div', 'sys-axis sys-mini-axis');
      axis.setAttribute('aria-hidden', 'true');
      ['0 秒', '4', '8', '12 秒'].forEach(function (label) { axis.appendChild(node('span', '', label)); });
      container.appendChild(axis);
      updates.forEach(function (update, i) {
        var status = update.end <= state.horizon ? '已完成' : update.start <= state.horizon ? '进行中' : '待开始';
        var row = node('div', 'sys-update');
        row.appendChild(node('p', 'sys-lane-label', '更新 ' + (i + 1) + ' · ' + update.start + '–' + update.end + ' 秒 · ' + status));
        row.appendChild(track(update.start, update.end, state.horizon, 'sys-generation', state.mode === 'all' ? null : state.cutoff));
        row.appendChild(node('p', 'sys-update-data', '数据：' + update.ids.join(' + ') + '；完成后 π' + i + ' → π' + (i + 1)));
        container.appendChild(row);
      });
    }

    function names(ids) { return ids.length ? ids.join('、') : '无'; }
    function renderSchedule() {
      var mode = el('timeline-mode').value;
      var cutoff = Number(el('cutoff').value);
      var state = rolloutSchedule(mode, cutoff);
      el('cutoff').disabled = mode === 'all';
      write('cutoff-label', cutoff + ' 秒');
      write('cutoff-help', mode === 'all' ? '完整运行使用全部任务；切换规则后可调时间。' : mode === 'window' ? '只统计此刻已经完成的更新，不把排队或运行中的轨迹记成失败。' : '阈值处停止未完成任务；剩余数据的更新可继续，所以总耗时可能超过阈值。');
      var container = el('task-lanes');
      container.replaceChildren();
      var accessible = [];
      state.tasks.forEach(function (task) {
        var dropped = state.discarded.indexOf(task.id) >= 0;
        var done = !dropped && task.duration <= state.horizon;
        var text = dropped ? cutoff + ' 秒超时排除' : done ? '完成' : '尚未完成';
        var row = node('div', 'sys-task-lane');
        row.setAttribute('aria-hidden', 'true');
        row.appendChild(node('p', 'sys-lane-label', task.id + ' · 原需 ' + task.duration + ' 秒 · ' + text + ' · π₀'));
        row.appendChild(track(0, task.duration, dropped ? cutoff : state.horizon, dropped ? 'sys-discard' : done ? 'sys-complete' : 'sys-pending', mode === 'all' ? null : cutoff));
        container.appendChild(row);
        accessible.push(task.id + ' 需 ' + task.duration + ' 秒，' + text);
      });
      container.setAttribute('aria-label', accessible.join('；'));
      renderUpdates('sync-lanes', state.sync, state);
      renderUpdates('async-lanes', state.async, state);
      var result = '已完成更新所用的数据：同步 ' + names(state.syncUsed) + '（' + state.syncUsed.length + '/4）；异步 ' + names(state.asyncUsed) + '（' + state.asyncUsed.length + '/4）。';
      if (mode === 'all') {
        result += '两者都在第 11 秒结束。异步在第 4 秒完成第一次更新，同步在第 11 秒完成；早更新 7 秒不等于全部工作完成得更快，也不证明学习更好。最终四条都被使用，任务数量比例没有改变。';
      } else if (mode === 'window') {
        result += '这里只观察前 ' + cutoff + ' 秒。窗口中未用到的数据可能仍在运行、排队或更新中，并未被丢弃。若继续到第 11 秒，两者最终都会各用四条一次；不能把暂时的数量差写成永久任务偏差。';
      } else {
        result += '超时排除：' + names(state.discarded) + '。在这个规则下，保留的数据处理到第 ' + number(state.end) + ' 秒结束。' + (state.discarded.length ? '这次最终数据构成真的改变了；“被排除”没有被本演示自动算成零奖励或策略失败。' : '所有任务都在阈值内完成，没有产生数据筛选。');
      }
      if (state.async.length > 1) {
        result += ' 所有任务仍由 π₀ 产生；异步第二次更新使用这些轨迹时，学习器已发布 π₁。这里只标出版本差，没有计算它对学习的影响。';
      }
      result += ' 任务耗时不是难度，不能由这四个数字断言快任务更容易。';
      write('timeline-result', result);
    }

    function renderProbability() {
      var state = probabilityCase(el('condition').value, Number(el('new-prob').value), el('prefix-mask').checked, el('action-mask').checked);
      write('new-prob-label', state.currentProbability.toFixed(2));
      write('prefix-status', state.prefixMask === 0 ? '前缀 mask = 0：自己的损失不计入，内容仍在。' : '前缀 mask = 1：自己的损失保留，内容仍在。');
      write('input-status', state.sameCondition ? '采样与训练都读截图 S₀' : '采样读 S₀；训练却读新截图 S₁');
      write('version-status', '动作实采概率来自 π' + state.behaviorVersion + '；用 π' + state.trainingVersion + ' 重算。');
      write('ratio-value', state.currentProbability.toFixed(2) + ' ÷ 0.20 = ' + state.quotient.toFixed(2) + (state.sameCondition ? '（同条件动作比率）' : '（仅是数值商，条件不匹配）'));
      write('loss-value', state.loss === null ? '不解释为有效更新：输入条件不同。' : '当前动作的说明性损失项 = ' + state.loss.toFixed(2) + (state.sameCondition ? '' : '；置零没有修复输入。'));
      el('input-status').closest('.stage').classList.toggle('sys-warning', !state.sameCondition);
      var result;
      if (!state.sameCondition) {
        result = '分母是 μ(a|h₀)，分子却是 π(a|h₁)。截图改变了输入，数字相除并没有补回采样时的观察。应先核对并恢复真实输入，再决定能否使用这条经验。';
      } else {
        result = '同一历史下，当前概率' + (state.ratio > 1 ? '更高' : state.ratio < 1 ? '更低' : '相同') + '，因此动作比率为 ' + state.ratio.toFixed(2) + '。这只是给定历史下的一个动作权重，不是整条轨迹分布已经校正的证明。';
        if (state.scenario === 'partial') result += ' 旧前缀来自 π₀，续写动作实际由 π₁ 产生，所以分母必须取 π₁ 当时保存的 0.20。屏蔽旧前缀并不会让它从后续条件中消失，也不会使整条轨迹都变成 π₁ 生成。';
      }
      result += state.actionMask === 0 ? ' 当前动作 mask=0，所展示的损失项归零；这只取消该项的直接贡献，没有恢复输入或改变历史。' : ' 当前动作 mask=1，未屏蔽这一个损失项。';
      result += ' 前缀开关只改变未在此计算的前缀自身损失；当前动作依然读取同样的前缀。当前项不变，不表示总损失不变。';
      write('ratio-result', result);
    }

    listen('wait', 'input', renderAmdahl);
    listen('speed', 'input', renderAmdahl);
    listen('timeline-mode', 'change', renderSchedule);
    listen('cutoff', 'input', renderSchedule);
    listen('condition', 'change', renderProbability);
    listen('new-prob', 'input', renderProbability);
    listen('prefix-mask', 'change', renderProbability);
    listen('action-mask', 'change', renderProbability);
    renderAmdahl();
    renderSchedule();
    renderProbability();
    page.__systemsCleanup = function () { listeners.forEach(function (remove) { remove(); }); delete page.__systemsCleanup; };
    return page.__systemsCleanup;
  };
})(window);
