(() => {
  const steps = [
  [
    "观察",
    "模型先看到任务和页面",
    "页面上显示 draft.txt，用户要求改名并保存。此时模型拿到的是任务、截图和提供给它的历史；页面没有展示的后台状态，不会因为模型很强就自动成为已知信息。",
    "保存这次实际收到的截图、任务和历史，还要记录图片经过了怎样的处理，才能在训练时还原相同输入。"
  ],
  [
    "选择",
    "模型写出了操作指令，浏览器还没有动",
    "策略生成“编辑名称并点击保存”的命令。命令正确，只说明选出了一个可能有效的动作；它是否真的执行，还要看下一步工具返回。",
    "记录生成的动作 token，也就是指令拆分后的文本单位；保存当时模型给它们的概率对数 logprob，以及使用的模型版本。"
  ],
  [
    "执行",
    "Harness 把指令交给浏览器",
    "本例假设工具正常工作：名称框改成 report.txt，保存后后台记录也变了，责任人仍是 Lin。真实系统还可能遇到超时或写入失败，因此不能把“调用已发出”直接记录为“任务已完成”。",
    "记录调用的是哪个工具、参数是什么、是否收到回复。回复丢失时，仍要核对实际操作是否已经发生。"
  ],
  [
    "新观察",
    "新截图给出了线索，还需要确认保存",
    "模型看到页面出现 report.txt，可以据此决定下一步。但是输入框里的文字变了，后台未必已经写入。第三章会让你实际操作这两种看起来相同的情况。",
    "保留操作后收到的那张截图。如果只记文件路径，后来图片被覆盖，训练时就可能读到另一张图。"
  ],
  [
    "反馈",
    "Verifier 检查用户要求是否满足",
    "本例确认后台名称已经改变，其他字段没有被误改，因此给出成功奖励。这个分数评价的是整次尝试；它没有单独证明刚才每个动作都好，更没有告诉我们换一个动作会怎样。",
    "保存分数和检查条件。还要区分任务确实失败与环境失联：后者可能根本没有给出可用的任务结果。"
  ],
  [
    "学习",
    "Learner 用记录和奖励更新模型",
    "训练器把哪些动作得到什么反馈写成损失，也就是用于调整参数的计算目标，再更新出策略 π₁。以后可以用 π₁ 重新尝试任务。这里仅演示版本变化，没有真实训练，也没有证明 π₁ 优于 π₀。",
    "记录哪些动作参与更新、用了哪些轨迹，以及更新后的模型在独立任务上表现如何；仅看训练奖励上涨还不够。"
  ]
];
  const frameworks = [
  [
    "verl",
    [
      "visual",
      "async"
    ],
    "可以先用 AgentLoop 组织一个同步网页任务：等一批尝试完成后再更新，便于核对每条记录。之后研究异步时，只改变采样与更新怎样重叠。",
    "已读代码保存动作位置的 response mask、生成时的 logprob 和多模态数据。我们仍需检查实际图片处理是否一致，以及浏览器中断后能否恢复；框架保存了字段，不代表我们的接入已经正确。"
  ],
  [
    "ROLL",
    [
      "visual"
    ],
    "若希望先在规则可控的视觉游戏里研究，已有 Qwen2.5-VL-3B 的 Sokoban 示例可以作为阅读起点。",
    "Sokoban 是推箱子任务。源码中可以追踪整条轨迹和分步骤更新；但游戏里的规则与奖励不能直接证明真实网页也有效。实验中还要固定现有中间奖励，避免把奖励变化误当算法收益。"
  ],
  [
    "slime",
    [
      "async"
    ],
    "适合检查生成与训练如何分开、未完成的生成怎样暂停和继续，以及数据在队列里等待多久。",
    "旧版本生成的前缀仍会成为后续生成的输入。暂停生成时怎样中止或保留外部工具操作，需要应用实现 abort hook，即暂停时调用的处理函数。Geo3K 的几何题示例不等于通用网页操作已验证。"
  ],
  [
    "AReaL",
    [
      "async"
    ],
    "若要研究“数据比当前模型旧几个版本时还能怎样使用”，可以从它的版本限制与训练目标一起读起。",
    "版本限制决定哪些旧数据能进入更新，训练目标决定怎样使用它们，两者需要配合。实际能跑哪种视觉模型、数值精度和推理后端，要查对应组合；不能把支持清单理解为任意组合都成立。"
  ],
  [
    "SkyRL",
    [
      "async"
    ],
    "适合追踪请求怎样进入生成服务，轨迹如何排队，以及中断后怎样恢复数据。",
    "队列只容纳有限条记录，不代表每条记录都足够新：一个极慢任务仍可能跨过多次更新。视觉语言模型的训练示例，与仅处理文本、使用 FP8 数值格式的示例，也不能拼成已验证的组合。"
  ],
  [
    "verl-omni",
    [
      "media"
    ],
    "如果动作本身是生成图片或视频，需要查媒体怎样采样、如何评分和保存；verl-omni 更接近这类任务。",
    "恢复一段媒体生成过程，与恢复一个浏览器的后台状态不同。Diffusion 模型通过逐步去噪生成，omni AR 模型按序列逐步生成；二者的入口和资源需求应分别核对。"
  ],
  [
    "UniRL",
    [
      "media"
    ],
    "可以读它怎样用统一数据表示连接不同模型与训练任务，再进入具体 trainer，确认实际支持的操作。",
    "统一接口不代表内部行为完全相同。原调研读到的 AgenticTrainer 并不在一次优化更新之后恢复之前暂停的轨迹；其他入口有异步能力，不能替这个入口作保证。"
  ],
  [
    "rLLM",
    [
      "existing"
    ],
    "若已有可以执行任务的 agent，可以从适配层入手，看一次任务怎样变成 Episode、Trajectory 和 Step 这些训练记录。",
    "这些结构分别组织任务经历、轨迹与步骤，字段含义仍要逐一核对。原调研中的实验性异步路径依赖特定旧后端和补丁；应用少改几行，不等于环境恢复、动作标记和奖励已经自动正确。"
  ]
];
  const paradigms = [
  [
    "Harness",
    "运行时与工作流",
    "一个任务可以靠简单循环运行；多个任务同时使用模型和工具，就要决定谁先执行、谁有权限、中断后保留哪些记录。这与 runtime（运行时支持程序）和 workflow engine（工作流程执行器）处理的问题相近。AIOS 已提供把若干管理功能组织成共享服务的具体先例。",
    "一般 harness 仍运行在操作系统之上，并未替代内核或文件系统。还要注意：把历史压成摘要会丢信息，例如漏掉“尚未保存”；它不像透明地把内存搬到磁盘，不能默认程序获得的信息保持不变。",
    "https://arxiv.org/html/2403.16971v5"
  ],
  [
    "RL infra",
    "系统结构与分布式计算",
    "RL infra 指让采样、存储、通信和训练反复运行的基础设施。执行策略的 actor 与更新参数的 learner 分开后，前者可能还在用旧模型。IMPALA 已把这种系统安排和旧数据的学习校正放在同一设计中。",
    "更快拿到数据，不保证在学相同的任务。如果系统先使用快任务，或者丢弃超时任务，就要同时检查任务构成和模型版本。吞吐与学习效果应该一起报告，不能用一项替另一项。",
    "https://proceedings.mlr.press/v80/espeholt18a.html"
  ],
  [
    "Memory",
    "根据有限观察判断当前状态",
    "Memory 在这里指保存和取回过去的信息。它的用途是帮助判断现在的处境：同样一个名称框，之前点过保存还是没点过，会改变下一步该做什么。经典的部分可观测决策研究，也在问历史怎样帮助区分当前状态。",
    "记录存在数据库里，不代表模型取到了正确记录，更不代表它保留了决策需要的细节。应检查漏掉哪段历史会让动作改变、补回后是否有效。如果当前观察已经足够，例如规则所需的完整棋盘，就没有必要凭图片输入臆造隐藏状态。",
    "https://people.csail.mit.edu/lpk/papers/aij98-pomdp.pdf"
  ],
  [
    "World model",
    "预测动作后果，再比较行动",
    "World model 预测执行一个动作后环境会怎样变化；planning（规划）利用这些预测比较候选动作，再决定执行哪一个。Dyna 把真实交互、学习环境模型和规划放进同一过程，说明“在预测中获得经验”有明确先例。",
    "预测保存后出现成功提示，与真实文件已保存，是两件事。若模型把失败动作预测得更好，搜索反而可能偏爱它。因此要看预测能否改善真实任务中的动作选择，并把预测和搜索的成本计入比较。",
    "https://proceedings.neurips.cc/paper/1990/hash/d9fc5b73a8d78fad3d6dffe419384e70-Abstract.html"
  ],
  [
    "Skill",
    "把持续多个步骤的行为当成一个选择",
    "将“填写并保存”封装为 skill，意在复用一整段行为。经典 options 框架要求说明三件事：什么时候能启动，执行期间怎样选动作，什么时候结束。这样才能讨论一段行为结束后，下一段能否接上。",
    "把提示分成 planner、executor、reviewer 三个角色，没有自动定义这些条件。前一段留下弹窗，后一段是否能处理？一句“完成”是否代表后台已写入？需要检查组合后的成功与成本，而不只是数有几个角色。",
    "https://people.cs.umass.edu/~barto/courses/cs687/Sutton-Precup-Singh-AIJ99.pdf"
  ],
  [
    "Verifier",
    "把用户要求写成可检查的条件",
    "Verifier 负责判断任务是否完成。首先得说清“完成”是什么：名称正确、写入指定位置、其他字段未损坏；然后选择能够检查这些条件的方法，最后才把结果转成奖励。这与系统中的任务规格和端到端检查有关。",
    "工具说调用成功，只覆盖了局部步骤。程序 checker（检查程序）也只检查写进代码的条件，可能漏掉副作用；多个评分器若依赖同一张截图，也可能一起错。要核对检查到底覆盖了用户要求的哪一部分。",
    "https://web.mit.edu/saltzer/www/publications/endtoend/endtoend.pdf"
  ]
];
  const dimensions = ['执行与记录','状态与恢复','任务与反馈','长程学习','迁移与部署'];
  const maturity = {
  "code": [
    [
      "代码 agent 已能调用工具并记录命令，但仅保存对话不足以还原一次尝试，还需要当时的文件和命令结果。",
      "接下来检查：中断后重试是否会重复修改文件，训练时能否读到当时真正使用的输入。"
    ],
    [
      "受控仓库与容器可以提供重复的初始文件，便于从同一起点尝试不同动作。",
      "接下来检查：网络服务、当前时间和外部数据库是否也会影响结果。文件相同，不代表所有条件都相同。"
    ],
    [
      "测试能提供明确的通过或失败信号，但它只覆盖写出来的要求。",
      "接下来检查：agent 是否改动测试、是否能够读到答案，以及通过测试后功能是否仍有遗漏。"
    ],
    [
      "能自动检查结果，就有机会批量收集尝试，并用反馈更新模型。",
      "接下来检查：花同样预算多尝试几次，与用部分预算更新模型，哪个更有效；还要覆盖模型犯错后会遇到的情况。"
    ],
    [
      "同一仓库里得分高，只说明在这套任务上表现较好。",
      "接下来检查：换仓库、换依赖版本或使用后来出现的任务时，效果是否保留；评测集不能只重复训练中的问题。"
    ]
  ],
  "gui": [
    [
      "公开项目已能记录截图、调用工具和执行点击，基本交互过程可以复用。",
      "接下来检查：每张截图对应哪次动作，动作由哪个模型版本生成。若记录错位，就无法判断模型为何这样选。"
    ],
    [
      "保存聊天历史，不会把远端网站恢复到点击之前。",
      "接下来检查：修改是否写入后台，重试是否重复提交，网页动态内容是否改变了下一步条件。"
    ],
    [
      "用模型判断截图与用程序查后台，可以提供不同的证据。",
      "接下来检查：用户要求的其他字段和副作用是否也被覆盖；网站失联不能直接当成模型做错任务。"
    ],
    [
      "已有工作在特定视觉任务上使用 RL 和步骤反馈；这为继续实验提供了起点。",
      "接下来检查：两张相似截图背后是否有不同历史；多算步骤反馈的成本，能否换来同预算下的实际收益。"
    ],
    [
      "真实网站和工具会变，今天能执行的流程以后可能失效。",
      "接下来检查：持续使用时有多少任务需要人工修补，故障如何恢复；一次固定评测不能回答长期可靠性。"
    ]
  ],
  "robot": [
    [
      "模型选出动作以后，还需要控制器将它变成真实运动，执行本身也可能有误差。",
      "接下来检查：命令何时发出、设备实际怎样运动、传感器何时读到结果。先对应这些记录，才能区分选择错误与执行错误。"
    ],
    [
      "失败后常需要把物体和机器人重新放回起点，这要消耗真实动作或人工工作。",
      "接下来检查：每次复位是否足够相近。若物体位置和接触状态不同，动作效果的比较就可能混入起点差别。"
    ],
    [
      "传感器和任务检查可以提供成功信号，但遮挡和接触状态可能让信号不完整。",
      "接下来检查：同一个传感器读数能否对应成功与失败两种情况，以及任务要求有没有未被检查的部分。"
    ],
    [
      "SERL 等系统展示了在特定真实操作任务上进行学习的可行性，不能据此认定所有机器人任务都已解决。",
      "接下来检查：总成本中是否包含实际交互、环境复位和人工帮助。只报更新次数，无法比较完整训练过程。"
    ],
    [
      "换物体、场地或硬件，会改变策略面对的条件。",
      "接下来检查：在受控任务中成功的方法能否长期运行，遇到变化时需要多少重新训练或人工干预。"
    ]
  ]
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
      $('core-page-status').textContent=step<2?'尚未修改':step<4?'页面显示新名称':'本例的任务检查通过';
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
      const p=paradigms[i];$('core-paradigm-panel').innerHTML=`<div class="core-mapping"><strong>${p[0]}</strong><span>对应的经典问题 →</span><strong>${p[1]}</strong></div><div><h4>先看它在任务里负责什么</h4><p>${p[2]}</p></div><div><h4>为什么这个类比还不够</h4><p>${p[3]}</p></div><p class="source-note"><a href="${p[4]}" target="_blank" rel="noopener noreferrer">相关一手来源 ↗</a> · 上面的对应关系是我们的分析；原文提供相关机制与先例。</p>`;
      $('core-paradigm-buttons').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
    };
    paradigms.forEach((p,i)=>{const b=document.createElement('button');b.type='button';b.textContent=p[0];b.addEventListener('click',()=>renderParadigm(i));$('core-paradigm-buttons').append(b);});renderParadigm(0);
    const renderMaturity=()=>{$('core-maturity').innerHTML=maturity[$('core-maturity-context').value].map((r,i)=>`<div class="core-maturity-row"><strong>${dimensions[i]}</strong><div><p>${r[0]}</p><small>${r[1]}</small></div></div>`).join('');};
    $('core-maturity-context').addEventListener('change',renderMaturity);renderMaturity();
  };
})();
