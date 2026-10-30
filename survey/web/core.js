(() => {
  const steps = [
    ['观察','模型拿到一份有限的视图','页面显示名称是 draft.txt，任务要求改名并保存。策略接收的是截图和任务，不会天然知道所有后台状态。','原始截图、任务、历史，以及实际进入模型的预处理结果。'],
    ['选择','模型生成动作，程序还没有执行','策略选择编辑名称并点击保存。生成一段正确格式的命令，与这条命令已经生效，是两件事。','动作 token、行为策略给这些 token 的 logprob、策略版本。'],
    ['执行','Harness 真正调用工具','这里按教学设定正常执行：页面名称和后台记录都改变，责任人保持不变。实际任务中还需要处理超时、重复执行和写入失败。','工具调用身份、参数、执行状态与返回结果。'],
    ['新观察','页面变了，但截图还不是全部证明','策略看到新名称，可以继续操作或结束。如果实际后台未写入，仅凭页面文字就宣布完成会过早。下一章会让这两种状态看起来一样。','操作后的真实截图；不要把旧图片路径当作不可变图片。'],
    ['反馈','Verifier 按明确条件检查结果','本例检查新名称已落盘、其他字段未改坏。检查结果可转成 reward；它告诉我们这次任务的结果，没有自动解释每一步贡献。','奖励值、检查了什么、环境错误还是有效任务失败。'],
    ['学习','Learner 使用这次经历改变策略','训练器将动作、概率、有效性和奖励组成损失，得到新参数 π₁。之后的 rollout 使用新策略。一次更新不保证变好，需要独立评测。','有效动作 mask、学习目标、样本去向与更新后独立任务表现。']
  ];
  const frameworks = [
    ['verl',['visual','async'],'从同步 AgentLoop 起步，再只改变训练异步这一项。','已读实现保留 response mask、行为 logprob 和多模态数据；视觉 processor 输入与外部环境恢复仍需自行验收。'],
    ['ROLL',['visual'],'已有 Qwen2.5-VL-3B Sokoban 示例，可先研究可控视觉游戏。','轨迹与步骤更新路径可查；游戏收益不能直接外推到真实 GUI，现成中间奖励也必须固定。'],
    ['slime',['async'],'适合追踪 training、rollout、buffer 以及暂停续写。','旧 prefix 保留后仍是后续条件；环境 abort hook 由应用负责，Geo3K 示例不是通用 GUI。'],
    ['AReaL',['async'],'适合把策略陈旧性作为研究变量。','版本约束与更新目标需要配套；后端、视觉型号和精度取实际支持交集，不能保证任意旧数据无损使用。'],
    ['SkyRL',['async'],'适合阅读统一服务、调度和数据恢复路径。','队列容量不严格限制极慢轨迹的版本差；VLM recipe 与 text-only FP8 recipe 不可混为一谈。'],
    ['verl-omni',['media'],'图像或视频生成需要自己的采样与评分记录。','媒体生成的中断续跑不是浏览器状态快照；diffusion 与 omni AR 的入口、布局和资源需求分别核对。'],
    ['UniRL',['media'],'统一表示可连接不同模型和训练域。','各 trainer 行为仍不同；原调研所读 AgenticTrainer 不跨 optimizer step 恢复 suspended 轨迹，不能由其他异步入口外推。'],
    ['rLLM',['existing'],'更接近已有 agent 的适配层，方便检查 Episode、Trajectory 与 Step。','experimental async 有固定旧后端和 patch 条件；少改应用不代表环境、mask 与奖励映射已自动正确。']
  ];
  const paradigms = [
    ['Harness','运行时与工作流','多个任务共享模型与工具，需要调度、权限、记录和恢复。MemGPT、AIOS 提供了具体先例。','大多数 harness 位于现有 OS 之上；上下文摘要会改变语义，不能像透明换页一样默认保持信息。','https://arxiv.org/html/2403.16971v5'],
    ['RL infra','系统结构与分布式计算','计算、通信和环境等待决定吞吐；actor 与 learner 分离后，需要解释旧经验。IMPALA、SEED RL 已把算法和系统放在一起。','调度还可能改变被学习的样本。只看速度而不看任务构成、策略版本和学习效果，会漏掉代价。','https://proceedings.mlr.press/v80/espeholt18a.html'],
    ['Memory','部分可观测下的状态估计','保存历史，是为了区分当前处境。摘要漏掉“尚未保存”，就可能让下一步动作改变。','存得多、检索命中，不代表保住了决策所需信息；完整棋盘也不必然部分可观测。','https://people.csail.mit.edu/lpk/papers/aij98-pomdp.pdf'],
    ['World model','模型学习与规划','预测行动后果，再比较候选动作。Dyna 把真实交互、环境模型与规划放入同一个学习过程。','画面连贯不等于动作排序正确；搜索可能利用模型错误。应以真实执行的同成本收益验收。','https://proceedings.neurips.cc/paper/1990/hash/d9fc5b73a8d78fad3d6dffe419384e70-Abstract.html'],
    ['Skill','时间抽象与 options','一段行为需要说明何时启动、内部怎样选动作、何时终止，才能讨论它怎样与下一段组合。','自然语言角色和步骤标题并不自动满足这些条件；复杂分工也需测组合后的成功与成本。','https://people.cs.umass.edu/~barto/courses/cs687/Sutton-Precup-Singh-AIJ99.pdf'],
    ['Verifier','任务规格与测量','先写清希望哪些条件成立，再检查实际结果，最后将检查变成训练信号。','局部调用成功不等于任务完成；程序 checker 也只覆盖写出的条件，多个同源判断未必独立。','https://web.mit.edu/saltzer/www/publications/endtoend/endtoend.pdf']
  ];
  const dimensions = ['执行与记录','状态与恢复','任务与反馈','长程学习','迁移与部署'];
  const maturity = {
    code:[['工具和调用记录已有基础，仍需保存实际文件与命令。','下一关：中断后是否重复操作，训练输入能否还原。'],['受控仓库与容器可能提供可重复起点。','下一关：网络、时间和外部服务状态是否也被固定。'],['测试提供明确但有限的成功条件。','下一关：防止改测试或读取答案，独立检查规格遗漏。'],['可验证反馈有助于组织尝试与更新。','下一关：同预算比较探索与更新，覆盖模型自己引发的错误状态。'],['同仓库高分不代表新项目也有效。','下一关：按任务、时间与依赖版本留出测试。']],
    gui:[['截图、工具执行和日志已有公开实现。','下一关：每次点击、截图和策略版本是否对应。'],['保存上下文不等于恢复网站。','下一关：确认后台写入、重复副作用与动态页面条件。'],['视觉 judge 与后台检查可以互补。','下一关：独立检查真实完成及其他字段，区分环境失败。'],['特定任务已有在线 RL 与细粒度反馈研究。','下一关：相似截图是否允许比较，新增反馈是否值得成本。'],['网站和工具会随时间变化。','下一关：追踪恢复、人工修补和长期失效率。']],
    robot:[['策略之外还需要实际控制器和动作执行。','下一关：将决策、物理时间与执行误差对应起来。'],['复位需要真实动作或额外装置。','下一关：重复起点是否足够相近，故障后如何恢复。'],['成功条件可由传感器与任务检查提供。','下一关：检查遮挡、接触状态和评价遗漏。'],['SERL 等展示了特定真实操作任务上的学习。','下一关：总交互、复位与人工工作都进入成本。'],['环境、物体和硬件变化增加迁移要求。','下一关：区分受控任务成功与长期自主运行。']]
  };
  window.SurveyModules.core = function(root) {
    let step=0;
    const $=id=>root.querySelector('#'+id);
    const draw=()=>{
      const max=$('core-learning').checked?5:4; step=Math.min(step,max);
      const s=steps[step]; ['kind','title','text'].forEach((k,i)=>$('core-step-'+k).textContent=s[i]);
      $('core-trace-text').textContent=s[3];
      $('core-name').textContent=step>=2?'report.txt':'draft.txt';
      $('core-disk-name').textContent=step>=2?'report.txt':'draft.txt';
      $('core-page-status').textContent=step<2?'尚未修改':step<4?'页面显示新名称':'例内任务检查通过';
      $('core-version').textContent=step===5?'更新后策略 π₁':'当前策略 π₀（固定）';
      $('core-step-count').textContent=`${step+1} / ${max+1}`;
      $('core-prev').disabled=step===0;$('core-next').disabled=step===max;
      root.querySelectorAll('[data-loop-node]').forEach((el,i)=>{el.classList.toggle('current',i===step);el.classList.toggle('disabled',i>max);});
    };
    $('core-next').addEventListener('click',()=>{step++;draw();});$('core-prev').addEventListener('click',()=>{step--;draw();});
    $('core-reset').addEventListener('click',()=>{step=0;draw();});$('core-learning').addEventListener('change',draw);draw();
    const renderFrameworks=()=>{const selection=$('core-framework-task').value;$('core-framework-list').innerHTML=frameworks.filter(f=>selection==='all'||f[1].includes(selection)).map(f=>`<div class="core-framework-item"><h3>${f[0]}</h3><div><p>${f[2]}</p><small>${f[3]}</small></div></div>`).join('');};
    $('core-framework-task').addEventListener('change',renderFrameworks);renderFrameworks();
    const renderParadigm=i=>{
      const p=paradigms[i];$('core-paradigm-panel').innerHTML=`<div class="core-mapping"><strong>${p[0]}</strong><span>对应的经典问题 →</span><strong>${p[1]}</strong></div><div><h4>类比让我们看见什么</h4><p>${p[2]}</p></div><div><h4>哪里需要停下来核对</h4><p>${p[3]}</p></div><p class="source-note"><a href="${p[4]}" target="_blank" rel="noopener noreferrer">相关一手来源 ↗</a> · 对应与边界是本文分析。</p>`;
      $('core-paradigm-buttons').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    };
    paradigms.forEach((p,i)=>{const b=document.createElement('button');b.type='button';b.textContent=p[0];b.addEventListener('click',()=>renderParadigm(i));$('core-paradigm-buttons').append(b);});renderParadigm(0);
    const renderMaturity=()=>{$('core-maturity').innerHTML=maturity[$('core-maturity-context').value].map((r,i)=>`<div class="core-maturity-row"><strong>${dimensions[i]}</strong><div><p>${r[0]}</p><small>${r[1]}</small></div></div>`).join('');};
    $('core-maturity-context').addEventListener('change',renderMaturity);renderMaturity();
  };
})();
