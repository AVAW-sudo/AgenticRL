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
    function explain(id, paragraphs) {
      var container = el(id);
      container.replaceChildren();
      paragraphs.forEach(function (text) { container.appendChild(node('p', '', text)); });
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
      var reason = waiting === 100 ? '你把全部 100 秒都设成了等待，没有模型生成时间可缩短。因此，无论把生成速度调到多少，这次任务都仍需 100 秒。' : waiting === 0 ? '你把等待时间设成了零，100 秒全用于生成。因此，这次任务能完整获得生成提速的收益。' : '网页和工具仍要等 ' + waiting + ' 秒，这一段没有被加速。等待占比越大，只提速模型生成能省下的时间就越少。';
      if (speed === 1 && waiting < 100) reason = '生成速度仍是原来的 1 倍，所以生成和等待都没有缩短。提高第二个滑块，才会开始节省生成时间。';
      explain('amdahl-result', ['模型生成从 ' + number(result.generation) + ' 秒变成 ' + number(result.afterGeneration) + ' 秒。整项任务现在需要 ' + number(result.total) + ' 秒，比原来少 ' + number(result.saved) + ' 秒；整体速度是原来的 ' + result.speedup.toFixed(2) + ' 倍。', reason]);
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
        container.appendChild(node('p', 'sys-muted', '没有任务在规定时间内完成，因此没有轨迹可用于更新。'));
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
        row.appendChild(node('p', 'sys-update-data', '使用轨迹 ' + update.ids.join(' + ') + '；更新完成后，策略从 π' + i + ' 变为 π' + (i + 1) + '。'));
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
      write('cutoff-help', mode === 'all' ? '现在会等完四个任务；换一种规则后，可以调节时间。' : mode === 'window' ? '把过程暂停在这一秒观察。任务以后仍会继续，没赶上这一刻不等于失败。' : '到这一秒还没完成的任务会被丢弃。已完成任务的数据仍要训练，因此更新可能稍后才结束。');
      var container = el('task-lanes');
      container.replaceChildren();
      var accessible = [];
      state.tasks.forEach(function (task) {
        var dropped = state.discarded.indexOf(task.id) >= 0;
        var done = !dropped && task.duration <= state.horizon;
        var text = dropped ? '第 ' + cutoff + ' 秒被丢弃' : done ? '已完成' : '仍在执行';
        var row = node('div', 'sys-task-lane');
        row.setAttribute('aria-hidden', 'true');
        row.appendChild(node('p', 'sys-lane-label', task.id + ' · 需要 ' + task.duration + ' 秒 · ' + text + ' · 全程使用 π₀'));
        row.appendChild(track(0, task.duration, dropped ? cutoff : state.horizon, dropped ? 'sys-discard' : done ? 'sys-complete' : 'sys-pending', mode === 'all' ? null : cutoff));
        container.appendChild(row);
        accessible.push(task.id + ' 需 ' + task.duration + ' 秒，' + text);
      });
      container.setAttribute('aria-label', accessible.join('；'));
      renderUpdates('sync-lanes', state.sync, state);
      renderUpdates('async-lanes', state.async, state);
      var result = ['到第 ' + number(state.horizon) + ' 秒，已经完成的参数更新用到了这些轨迹：同步方案为 ' + names(state.syncUsed) + '（共 ' + state.syncUsed.length + ' 条），异步方案为 ' + names(state.asyncUsed) + '（共 ' + state.asyncUsed.length + ' 条）。正在进行的更新还不计入这里。'];
      if (mode === 'all') {
        result.push('异步方案在第 4 秒就完成第一次更新，同步方案要到第 11 秒。但两者把全部数据处理完，都是第 11 秒：异步提前开始了学习，并没有在本例中提前完成全部工作。最后四条轨迹各用一次，没有因为异步而永久少掉某个任务。');
      } else if (mode === 'window') {
        result.push('你只是把观察停在第 ' + cutoff + ' 秒，没有丢掉任何任务。此刻还没用于完成更新的轨迹，可能仍在执行、等待训练，或正在更新中。沿时间线继续看到第 11 秒，两种方案都会把四条轨迹各用一次。因此，这一刻看不到某个任务，并不表示训练永远不学它。');
      } else {
        result.push(state.discarded.length ? '到第 ' + cutoff + ' 秒，任务 ' + names(state.discarded) + ' 被丢弃，以后也不会进入更新。这次最终使用的任务确实变少了。' + (state.accepted.length ? '剩余数据的更新到第 ' + number(state.end) + ' 秒结束。' : '没有任务被保留，所以两种方案都不更新。') + '这里没有把丢弃当成模型做错，也没有自动给它零奖励。' : '四个任务都赶在设定时间内完成，没有任务被丢弃。两种方案都在第 ' + number(state.end) + ' 秒处理完数据。');
      }
      if (state.async.length > 1) {
        result.push('再看第二次异步更新：等它开始时，learner 已经更新到 π₁，但交来的轨迹仍由 π₀ 产生。这就是图里可以直接看到的策略新旧差距。版本号只标出这件事，没有算出它会让学习变好还是变坏。');
      }
      explain('timeline-result', result);
    }

    function renderProbability() {
      var state = probabilityCase(el('condition').value, Number(el('new-prob').value), el('prefix-mask').checked, el('action-mask').checked);
      write('new-prob-label', state.currentProbability.toFixed(2));
      write('prefix-status', state.prefixMask === 0 ? '前缀 mask = 0：不计它自己的损失，这段话仍是输入。' : '前缀 mask = 1：计入它自己的损失，这段话也是输入。');
      write('input-status', state.sameCondition ? '行动和训练都读原截图 S₀' : '行动时读 S₀，训练却读了另一张 S₁');
      write('version-status', 'π' + state.behaviorVersion + ' 选了“保存”，当时概率为 0.20；现在由 π' + state.trainingVersion + ' 重新计算。');
      write('ratio-value', state.currentProbability.toFixed(2) + ' ÷ 0.20 = ' + state.quotient.toFixed(2) + (state.sameCondition ? '（同一输入下的新旧概率比）' : '（能做除法，但不是这里所需的概率比）'));
      write('loss-value', state.loss === null ? '输入已改变，不把这个数用于图中的损失计算。' : '“保存”的简化损失 = ' + state.loss.toFixed(2) + (state.sameCondition ? '' : '；只是不使用这一项，截图仍然不对。'));
      el('input-status').closest('.stage').classList.toggle('sys-warning', !state.sameCondition);
      var result = [];
      if (!state.sameCondition) {
        result.push('两个概率现在来自不同页面：分母 0.20 是旧模型看原截图时的概率，分子 ' + state.currentProbability.toFixed(2) + ' 是当前模型看另一张截图时的概率。数字能相除，但无法据此分清差异来自模型更新，还是页面已经变了。要使用上面讲的概率比，先得找回行动时的真实输入。');
      } else {
        result.push('截图和历史相同。行动时，“保存”的概率是 0.20；现在是 ' + state.currentProbability.toFixed(2) + '，' + (state.ratio > 1 ? '比当时更常被选中' : state.ratio < 1 ? '比当时更少被选中' : '与当时一样') + '，所以比值为 ' + state.ratio.toFixed(2) + '。滑块改变的是这个动作在当前模型中的概率，没有改变记录中的旧概率。');
        if (state.scenario === 'partial') result.push('在续写情景中，π₀ 写了前缀，π₁ 才选择“保存”，之后 π₂ 用它训练。因此分母 0.20 来自 π₁ 当时的记录。旧前缀仍来自 π₀；不计算它自己的损失，并不会让这条轨迹都变成 π₁ 生成的。');
      }
      result.push((state.actionMask === 0 ? '你关掉了“保存”这个动作的直接损失，因此图中这一项是 0。概率和输入都没有因此改变。' : state.sameCondition ? '你保留了“保存”这一项，按 −1 × ' + state.ratio.toFixed(2) + ' × 1 计算，损失为 ' + state.loss.toFixed(2) + '。' : '你没有关闭“保存”的损失，但由于截图不一致，图中不把这个数解释为有效的更新。') + ' 前缀开关决定前面那些位置是否计损失；无论开关怎样，当前动作都仍读到同一段前缀，所以图中当前这一项不会因它而改变。前缀自己的损失未在此展示，不能据此说总损失也不变。');
      explain('ratio-result', result);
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
