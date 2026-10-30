(function () {
  'use strict';
  const works = {
    lightning: {
      name: 'Agent Lightning v1.0', date: '首投 2026-08-18 PDT；阅读 v1（08-18）。这是已有项目的新版本论文。',
      authors: 'Zhiyuan He、Siwei Zhang、Zhiwen Zhou 等', paper: '2608.17528', version: 'v1', code: 'https://github.com/microsoft/agent-lightning',
      read: '读 §2 的重分词、合并、组身份与 loss 归一化，以及 §3.1 调度和编码实验。', steps: ['input', 'update'],
      method: '部署 harness 仍控制工具和上下文，训练器读取每次真实模型请求。重分词、请求合并、组身份和按请求还是按 episode 加权，都会改变实际优化目标。因此它处理的不只是接入 API，而是训练是否保留原来那次选择的条件。',
      change: '共卡异步在参数更新时暂停后续模型请求，不要求所有环境 episode 同时结束；这不代表可以不记录策略版本。',
      scope: '约 3,500 行框架、6K 编码训练样本；Qwen3.5-9B 在 SWE-bench Verified 从 41.8% 到 56.4%。约 2 倍调度加速属于作者的特定负载，不能外推为我们 8 卡视觉任务的收益。',
      limit: '14.6 个百分点支持完整 recipe，并未隔离每一种接口修复的贡献。代码可访问也不代表我们已运行复现。',
      impact: 'B 不能把“保存版本号、把 agent 接入 RL”当作新意。先审计自然负载里仍存在什么输入或任务分布失配；A 从第一天就保存原始视觉请求。',
      chart: {title: '完整编码 recipe 的成绩', groups: [{title: 'SWE-bench Verified · 百分比，轴 0–100', rows: [['训练前', 41.8, '41.8%'], ['训练后', 56.4, '56.4%']]}], note: '相同报告内的前后比较；接口、训练配方与调度的贡献不能由这两个数单独分开。'}
    },
    vera: {
      name: 'VERA', date: '首投 2026-10-05 PDT；阅读 v1（10-05）。', authors: 'Junqi Liu、Yongyang Pan、Zhuosong Jiang 等', paper: '2610.05923', version: 'v1', code: 'https://github.com/AutoMedBench/VERA',
      read: '读 §2 环境构建与共演化、表2–3和实验设置。', steps: ['environment', 'feedback', 'update'],
      method: '从初始轨迹构建分项评价标准、可执行检查和可在中间阶段恢复的隔离环境。先通过 judge 与检查验收，再进入 9,000+ 环境库；扩大的是经过准入检查的训练供给。',
      change: '训练权重时固定 harness，编辑 harness 的文本技能时固定模型；候选更新经过开发集门控。交替冻结让两个改动更容易区分，但不自动证明诊断抓住了真正原因。',
      scope: '9B 系统在 AutoCoWork 的 Overall 为 31.0，对照 20.7；AutoMed 为 69.1，对照 56.1。两组分别是本 benchmark 的指标。',
      limit: 'Overall 是组合指标，不是跨域通用成功率。部分昂贵工具由 LLM 代理模拟，学习后的 harness 也参与收益；不能把全部差值记到权重或奖励头上。',
      impact: 'C 不再声称首次组合程序 checker、模型 judge 和环境生成。更窄的问题是视觉表面与后台状态冲突何时出现，补查是否在相同成本下改善真实任务选择。',
      chart: {title: '两套评价，各自在内部比较', groups: [{title: 'AutoCoWork Overall · 轴 0–100', rows: [['最强基线', 20.7, '20.7'], ['VERA 9B', 31, '31.0']]}, {title: 'AutoMed · 轴 0–100', rows: [['最强基线', 56.1, '56.1'], ['VERA 9B', 69.1, '69.1']]}], note: '分别相差 10.3 与 13.0 分；不把不同 benchmark 的分数混成统一成功率。'}
    },
    mimo: {
      name: 'MiMo-V2.6', date: '首投 2026-10-08 PDT；阅读 v1（10-08）。这是模型系列的新报告。', authors: 'Xiaomi LLM-Core Team；作者表前三位个人：Zongming Qiao、Ziyue Hua、Zirui Ou', paper: '2610.11959', version: 'v1', code: 'https://mimo.xiaomi.com/mimo-v2-6', codeLabel: '官方项目',
      read: '读 §4、§5.1/5.4/5.5、§6，重点为 Sample Mixer；项目入口不等于完整训练源码已审计。', steps: ['environment', 'action', 'update'],
      method: '代码、一般工具和视觉任务的耗时不同。在有限窗口、持续补任务或超时筛除的设置下，只取先完成的轨迹可能改变任务比例；固定一批任务全部完成、各用一次则不必改变总体比例。Sample Mixer 根据完成时间、接受率和缺额管理供给，并在限定条件下有限重放。',
      change: '异步 partial rollout 允许未完成轨迹后续续接，训练记录陈旧度。调度器不仅维持 GPU 利用率，也维护训练题目的分布。',
      scope: '作者配置每步 1,568 个 prompt，每个 16 条 rollout，共约 25K 轨迹，2.7–3.7B tokens/step，陈旧度配置为 4。',
      limit: '这是大型组合系统的配置，包含 grader、MoE 路由与训推一致性处理；这些数量不是小团队资源估算，也不是某一调度策略的因果增益。',
      impact: 'B 可以先用两类不同耗时、预定比例固定的任务检验分布偏移。主指标应包括达到同一成功率所需时间与慢任务表现，不能只报告 rollout/s。',
      chart: {title: '配置规模，不是效果排行榜', metrics: [['每步 prompt', '1,568'], ['每 prompt rollout', '16'], ['每步 tokens', '2.7–3.7B'], ['陈旧度配置', '4']], note: '1,568 × 16 = 25,088 条轨迹。它解释系统为何面对异质负载，不预测我们的吞吐或收益。'}
    },
    t1: {
      name: 'T1', date: '首投 2026-09-09 PDT（UTC 09-10）；阅读 v1。', authors: 'Junyao Yang、Yucheng Shi、Zhongzhi Li 等', paper: '2609.11042', version: 'v1', code: 'https://jyyang26.github.io/t1/', codeLabel: '官方项目',
      read: '读 §4–7、§9–10及附录 §12；完整训练实现原调研未核实。', steps: ['feedback', 'update'],
      method: '终局按通过断言数给部分完成度，再由 PPO 的 critic 预测未来回报、用 GAE 将预测误差传给早期动作。critic 是回报预测器，不是对每个步骤提供真值的裁判。',
      change: '所谓 dense verification 仍把分级奖励放在末尾 token；数值更细，时间上仍是终局反馈。另有 critic warm-up、原始 token 对齐与 routing replay；生产训练是一步前瞻的推理/训练分卡流水线。',
      scope: '122B MoE 在 T1-15k 训练，Terminal-Bench 2.1 的 89 个任务：SFT 49.4%，RL 64.0%。base 的 43.8% 到最终成绩还包含 SFT。',
      limit: '14.6 个百分点没有完全隔离数据、奖励、critic 和稳定化。讨论 fully async 路径不等于这组生产实验采用无界异步；critic 预测更准也不保证策略更好。',
      impact: 'A 应区分部分完成度和步骤责任；D 必须把预测改进连到实际动作选择。两者都不能把“信号更细、更准”直接当作最终研究收益。',
      chart: {title: '先分开 SFT 与 RL 的增量', groups: [{title: 'Terminal-Bench 2.1 · 百分比，轴 0–100', rows: [['Base', 43.8, '43.8%'], ['SFT', 49.4, '49.4%'], ['RL', 64, '64.0%']]}], note: 'SFT → RL 是 +14.6 个百分点。Base → RL 包含两个阶段，不能全算成 RL 的贡献。'}
    },
    actobs: {
      name: "Don't Mask the Environment / ActObs", date: '首投 2026-09-17 PDT；阅读 v1。', authors: 'Juzheng Zhang、Disha Makhija、Manoj Ghuhan Arivazhagan 等', paper: '2609.20715', version: 'v1',
      read: '读 §2–3、表1与统计设置；独立官方代码/项目原调研未核实。', steps: ['input', 'update'],
      method: 'SFT 通常只监督 agent 动作，工具观察作为上下文出现。ActObs 把轨迹中已有 observation token 也纳入监督，再做 GRPO，让初始化同时学习行为与行动后果。',
      change: '没有新增轨迹、参数或 forward，改变的是哪些已有 token 参与监督。部署时仍由环境产生观察；这不是在环境 token 上施加策略梯度。',
      scope: '4B 在 aider-polyglot 的 pass@1 提高 4.2 个百分点；8B 在 Terminal-Bench 的 pass@16 提高 3.4 个百分点，但 pass@1 退步。',
      limit: 'pass@1 是单次成功，pass@16 是 16 次尝试覆盖成功解，不能互换。误差估计在固定任务内重采样 attempts；文本工具结果也没有证明同法在视觉输入有效。',
      impact: 'A 先排除初始化与后果预测不足。若更好的观察摘要或 SFT 已解决动作比较错误，应把贡献归给信息与探索，而非继续添加信用权重。',
      chart: {title: '探索覆盖与单次可靠性分开', metrics: [['4B · aider-polyglot pass@1', '+4.2 pp'], ['8B · Terminal-Bench pass@16', '+3.4 pp']], note: 'pp 表示百分点。8B 的 pass@1 同时退步，原稿未给出这里的幅度，不补造。不同模型、任务和尝试预算不能横向比较。'}
    },
    feedback: {
      name: 'Design the Feedback, Not Just the Reward', date: '首投 2026-08-27 PDT（UTC 08-28）；v2 08-31；阅读 v3，10-14 PDT（UTC 10-15）。未逐版归因新增实验。', authors: 'Rui Jin、Jikai Chen、Chengyue Yu 等', paper: '2608.27906', version: 'v3',
      read: '读 v3 §3–4、诊断流程和表3；独立官方代码/项目原调研未核实。', steps: ['feedback', 'update'],
      method: '网页应用生成先经过格式、源码、运行时与 rubric 分层评价，再用诊断找可能负责的源码片段，结合源码关系扩展相关区域，将诊断变成 GRPO token 权重。',
      change: '原来一个终局分数影响整段输出，现在不同源码位置受到不同程度的更新。改变的是反馈组织和更新位置，并不是增加真实 GUI 动作的反事实标签。',
      scope: '同一 SFT 起点，MiniAppBench 二元奖励 27.00，层级奖励 33.00，完整诊断反馈 41.25；作者平均 8 次评测。',
      limit: '33.00 → 41.25 更接近诊断的额外作用，但 8 次评测不是 8 次独立训练。合理源码定位仍非干预证明；GUI 的隐藏状态与后续动作会引入不同归因问题。',
      impact: '直接收窄 A：“局部诊断后只惩罚那里”已有近邻。我们需要定位何种观察歧义使诊断误判，并证明修复比等成本多采样更好。',
      chart: {title: '同起点，逐层加入反馈', groups: [{title: 'MiniAppBench · 原文分数，轴 0–100', rows: [['二元奖励', 27, '27.00'], ['层级奖励', 33, '33.00'], ['完整诊断', 41.25, '41.25']]}], note: '层级 → 诊断为 +8.25 分。它支持这个设置下的增量，不等于局部定位具有因果真值。'}
    },
    scad: {
      name: 'SCAD', date: '首投 2026-10-02 PDT；v2 10-04；阅读 v3，10-06。原页标注附录小勘误。', authors: 'Shangyang Wu、Shuai Zhao、Ziyue Zhu 等', paper: '2610.03372', version: 'v3', code: 'https://github.com/shangyangwu2002/SCAD',
      read: '读 v3 §3–4、表2–3与数据/评测设置。', steps: ['action', 'feedback', 'update'],
      method: '先把交互拆成规划子任务与有界执行。跨 rollout 的子任务前缀树组织规划结果；局部执行收到教师指导，即用教师模型的行为信号训练学生。结构本身让比较条件更明确。',
      change: '规划获得完整终局信用，执行结合正向终局信用与教师反馈。层次结构、上下文范围和信用来源一起改变。',
      scope: 'Qwen3-VL-2B 学生、4B 教师；八个数据集宏平均 33.13±1.5，对照 HyperEyes 28.94±2.6；三个 seeds，全部 510 题。',
      limit: '宏平均先平均每个数据集，不能当 510 题的合并准确率。+4.19 个百分点包含结构、教师和信用设计，且没有用额外反事实分支提供动作因果真值。',
      impact: 'A 必须保留“改善历史/子任务结构”的基线。如果结构一改错误就消失，应把问题定位为信息组织，不继续把所有收益归给新 advantage。',
      chart: {title: '组合方法的宏平均', groups: [{title: '八数据集宏平均 · 轴 0–100', rows: [['HyperEyes', 28.94, '28.94 ± 2.6'], ['SCAD', 33.13, '33.13 ± 1.5']]}], note: '原文的 ± 数值随标签保留；三 seeds。差值支持组合方法，不能单独归因给信用分配。'}
    },
    elastic: {
      name: 'Elastic Horizon', date: '首投 2026-09-07 PDT；阅读 v1。代码初次发布 08-25，不能替代论文日期。', authors: 'Gangyi Zhang、Junjie Meng、Letian Zhang 等', paper: '2609.07247', version: 'v1', code: 'https://github.com/junjie-meng/ElasticHorizon',
      read: '读 §4–5、成本图与 Limitations。', steps: ['action', 'update'],
      method: '用近期成功轨迹长度的 P90，再平滑并保留余量，调整最大交互长度。预算既可以扩张，也可以收缩，避免固定小上限截断机会、固定大上限支付无效尾部。',
      change: '控制信号来自成功轨迹统计，不需要先训练昂贵的价值网络。但 P90 不是“超过此长度必定没用”的证明。',
      scope: 'AgentEvolver，AppWorld/BFCL，Qwen2.5-7B/14B，GRPO 200 steps。某阶段每步轨迹 tokens 最多少 25%；AppWorld-14B 收敛时约少 11%。',
      limit: '两种节省对应不同阶段，不是整段训练快 25%。环境等待与并发使 tokens 不等于墙钟；难题成功少，可能无法充分影响全局预算统计。',
      impact: 'D 的复杂成功预测器必须比较这个便宜控制器。B 也要按难度报告成功率，排除“省成本只是少尝试难题”。',
      chart: {title: '节省的是轨迹 tokens', metrics: [['某阶段 · 每步最多减少', '25%'], ['AppWorld-14B 收敛时', '约 11%']], note: '不是两个可相减的成绩，也不是 GPU-hour 节省承诺。任务分层与实际耗时仍需另报。'}
    },
    grse: {
      name: 'GRSE · Which Agent’s Skill Should Change?', date: '首投 2026-10-19 PDT；阅读 v1。', authors: 'Yanan Ma、Yang Wang、David Le 等', paper: '2610.27227', version: 'v1', code: 'https://github.com/yananma1029/GRSE-Skills',
      read: '读 §3、§5.3–5.4；不是只读摘要。', steps: ['feedback', 'update'],
      method: '不更新模型权重，而是修改可复用文本技能。在同一问题和技能库下多次执行，比较行为差异，诊断哪个 agent 或 skill 有益、哪个有害，再编辑技能。',
      change: '经验存入文本，也需要信用判断：成功轨迹出现过某条技能，不代表它有贡献；后续补救可能掩盖了有害建议。',
      scope: 'LoCoMo 污染技能库实验：起点 F1 60.6，GRSE 66.9，MASkills 58.4；干净库参考 66.7。453 个 single-hop 问题，每方法一次运行。',
      limit: '这个污染实验支持恢复能力，不保证任意污染和任务都可靠。行为诊断不自动构成干预因果真值；单次运行不足覆盖训练或编辑随机性。',
      impact: 'D 不能先假定经验必须写进新价值网络。技能库、轨迹检索与近邻成功比例都应是保留的对照，最终看同成本动作选择。',
      chart: {title: '污染技能库的一次实验', groups: [{title: 'LoCoMo F1 · 轴 0–100', rows: [['污染起点', 60.6, '60.6'], ['MASkills', 58.4, '58.4'], ['GRSE', 66.9, '66.9'], ['干净库参考', 66.7, '66.7']]}], note: '干净库是参考条件，不是同起点的另一项算法。不要把单次运行包装成稳定优越性。'}
    },
    videogen: {
      name: 'VideoGen-Agent', date: '首投 2026-09-21 PDT；v2 09-29；阅读 v3，10-05。未逐版归因新增内容。', authors: 'Binxu Li、Haoyi Duan、Yuhui Zhang 等', paper: '2609.24997', version: 'v3', code: 'https://andyca111.github.io/VideoGen_Agent/', codeLabel: '官方项目',
      read: '读 v3 §2–3、表3–4、judge 验证与附录配置；完整训练代码发布原调研未核实。', steps: ['action', 'feedback', 'update'],
      method: 'Qwen3-VL-8B 学习选择、调用、检查视频工具。先用 16K 教师轨迹做 SFT，再用 8K prompts 做 RL，每题六条 rollout。训练的是工具策略，生成器作为工具，不是同步训练 diffusion model。',
      change: '因此策略变强和工具变强是两个变量。先固定 Toolset 1 检查 RL，再保持 agent 策略不变升级工具，才能区分这两段增量。',
      scope: 'Toolset 1：SFT 69.2，RL 75.6；固定 RL 策略换 Toolset 2：86.1。训练用 8 H200 策略加 8 H200 工具，共 16 张。',
      limit: '主 VABench 与训练使用相同 judge/rubric。600 对人评比较整体一致 92%，程序知识类仅 72%。基础生成器 56.5 到 75.6 的总差混入工具、workflow、SFT 和 RL。',
      impact: '视频可作为已有经验的后续迁移场景，首轮先固定生成工具和独立检查。不能同时升级策略、工具、judge 后把总提升称作信用机制收益。',
      chart: {title: '策略改进与工具改进分开', groups: [{title: 'VABench · 原分数，轴 0–100', rows: [['SFT / 工具1', 69.2, '69.2'], ['RL / 工具1', 75.6, '75.6'], ['同策略 / 工具2', 86.1, '86.1', 'tool']]}], note: '前两行差 +6.4 分是固定工具后的 RL 增量。棕色第三行改变工具，不能继续累计为 RL 收益。'}
    }
  };

  const option = (label, next, note) => ({ label, next, note });
  const node = (short, title, text, control, choices) => ({ short, title, text, control, choices });
  const end = (short, title, text, control, kind) => ({ short, title, text, control, kind, choices: [] });
  const flows = {
    a: {
      name: 'A · 观察歧义与步骤信用', start: 'a0', source: 'https://arxiv.org/html/2610.13755v1', sourceLabel: '近邻：MCGPO',
      intro: 'A 的首问：恢复同一决策条件以后，动作排序错误还会出现吗？先查环境和比较条件，再讨论新信用算法。',
      nodes: {
        a0: node('验收恢复', '先排除：你比较的是不是同一个决策条件', '在可检查内部状态的视觉环境，固定模型和动作前缀，重复核对内部状态、观察、奖励及随机数状态。重新打开外观相似的一局不算恢复；恢复失败时，换动作也同时换了环境。', '首对照：每环境约 100 个种子及前缀，各重放三次。先验收外围适配器，不假定 Gym-V 有通用 snapshot/restore。', [option('恢复和原始输入均能可靠核对', 'a1', '下一步才估计两种动作在相同条件下的后续结果。'), option('恢复不稳定，或原始输入已经丢失', 'aRepair', '先修实验条件，不能把轨迹差别解释成动作影响。')]),
        a1: node('确认排序错误', '固定策略后，能否可靠判断哪个动作更好', '在全图、受控遮挡、仅改外观三种条件下采样。固定后续策略和剩余预算，让两个动作分别继续。四次分支只是筛查；2/4 与 3/4 不能直接判为真实排序。', '首对照：约 400 个前缀，两个动作各四次；决定结论的样本追加独立重复。差异区间包含零就标“不确定”，并另外审计自然轨迹发生率。', [option('自然轨迹中有稳定的动作排序错误', 'a2', '继续区分视觉信息缺失、历史组织和比较方法。'), option('主要差异仍在统计不确定范围内', 'aMore', '增加能改变判断的独立证据，暂不算作算法错误。'), option('只有人工遮挡出现，自然轨迹中很少', 'aRare', '保留受控机制结论，暂不升级为普遍瓶颈。')]),
        a2: node('分离替代解释', '是比较规则错了，还是可用信息本来不足', '比较当前截图配对、可见历史与进度配对、内部状态配对。内部状态是诊断参考，部署方法不能获得它。同时保留更完整观察和更好监督初始化的对照。', '估计对象先是 Q(a)−Q(b)：固定后续策略与预算后的成功概率差。它不自动等于 Q(a)−V(h) 的 advantage 符号；进入训练前须另写清参照。', [option('可见历史能稳定修复一部分，仍有剩余错误', 'a3', '有理由测试“依据充分才做局部比较”。'), option('只有模拟器内部真状态能修复', 'aInfo', '得到的是信息限制，尚没有部署方案。'), option('更好观察或 SFT 已基本消除错误', 'aInput', '接受输入或探索解释，不强行保留信用算法。')]),
        a3: node('同成本学习', '少做无依据比较，是否真的学得更好', '比较终局 GRPO、固定粗匹配的局部信用、根据历史支持程度选择局部信用。选择比较的数据与评价比较的数据分开；原始生成历史和概率不拼接成假轨迹。', '首对照：固定模型、任务、harness、独立 checker。新增分支成本全部计入，普通终局基线得到等量额外环境采样；同时看机制错误与独立成功率。', [option('排序错误减少，同成本真实成功率也提高', 'aGui', '进入第二环境和一种真实 GUI 的外部检验。'), option('离线解释改善，决策或学习没有改善', 'aTool', '成果限于诊断，不宣称训练方法更好。'), option('等成本普通采样已得到同样收益', 'aCost', '复杂机制没有显示额外价值，先不扩大。')]),
        aRepair: end('先修实验条件', '下一步是验收恢复，不是跑新算法', '恢复、随机数或真实观察无法核对时，反事实比较的前提不成立。把修复做成独立工程交付，然后重新进入恢复检查。', '下一项可审查产物：固定前缀重复执行的状态/观察/奖励差异报告；不把修复前数据混入正式比较。', 'hold'),
        aMore: end('证据不足', '重复更多，不等于自动获得结论', '只对可能改变决定的样本增加独立重复，并报告不确定区间。若差异依然无法判定，结论就是证据不足；不要把区间跨零的样本算成错误率。', '继续条件：可靠参考能分清动作排序，而且自然发生率足以支持后续投入。', 'hold'),
        aRare: end('暂缓主线', '受控反例成立，普遍重要性尚未成立', '人工遮挡可解释机制，但不能代表真实 GUI 或默认游戏任务。保留环境变体和反例；自然错误很少时，不因已有代码投入就扩大训练。', '下一步可转 B/C 的已有线索，或在另一种自然观察受限任务检验发生率。', 'stop'),
        aInfo: end('信息限制', '内部状态证明了什么，也限制了什么', '真状态有效说明不同决策条件确实被混淆；可见历史无效则说明当前部署信息不足。不能把诊断上界当成可部署收益。', '下一项对照：正常额外观察是否能恢复足够信息，成本是否可接受；否则缩小或停止方法主张。', 'hold'),
        aInput: end('接受替代解释', '把贡献归给更好的信息或初始化', '若简单历史、准确描述或 SFT 已解决错误，优先交付这个更简单的结果。它不支持额外信用机制仍是主要瓶颈。', '停止当前算法扩张；保留对照作为现有方法适用条件的证据。', 'stop'),
        aGui: end('有条件继续', '真实 GUI 是外部检验，不是第二个项目', '在第二类环境重复机制，再选有独立文件/数据库检查的 GUI 任务。后台状态只评价，方法使用真实可见历史与工具；恢复不可靠时改用经证明等价的前缀或成对任务。', '下一张候选工单只检验迁移：同样的误判是否自然存在，校正是否仍同成本有效。正式设置需另行确定。', 'continue'),
        aTool: end('诊断工具', '解释更清楚有价值，但学习收益未证实', '交付可复查的比较工具和失败条件，明确尚未提高策略。只有后续证据连起动作选择与成功率，才重新提出训练方法主张。', '不要用更漂亮的信用分数替代独立任务成功率。', 'stop'),
        aCost: end('采用便宜基线', '更多普通采样已经解释了收益', '在这个预算和任务范围，新增机制尚未显示值得支付的额外成本。保留朴素方案，不扩大复杂网络或反事实分支。', '只有发现普通采样无法解释的稳定机制差异，才重启算法比较。', 'stop')
      }
    },
    b: {
      name: 'B · 视觉轨迹与异步训练', start: 'b0', source: 'https://arxiv.org/html/2608.17528v1', sourceLabel: '近邻：Agent Lightning §2',
      intro: 'B 的首问：输入换了、权重旧了，还是同输入的数值不同？先把三种失配拆开，最后才看系统是否更快学会原任务。',
      nodes: {
        b0: node('核对原始条件', '概率不同之前，先问两边看到的是不是同一张图', '固定权重，保存原图、处理配置、实际 token、位置、训练 mask、生成 log probability 与版本。hash 用于检查内容，不能替代原图。', '首对照：约 1,000 个动作片段，逐项改变 batch 形状、图像处理和恢复方式。输入改变不能靠普通同条件 importance sampling 比率补回。', [option('发现图片、历史或工具返回内容改变', 'bRepair', '修输入保真，再测自然发生率。'), option('输入一致，权重相同，概率仍不同', 'bNumeric', '定位计算路径与精度，不先称为 off-policy。'), option('输入一致，差异只随权重版本变化', 'bStale', '这是旧策略数据问题；进入版本和任务配额对照。'), option('输入与概率可解释，主要怀疑慢任务变少', 'b2', '检查异步调度是否换了训练题目。')]),
        bRepair: node('验证自然发生', '故障能被检测，不等于自然负载经常故障', '重拍截图、重复动作、丢失返回三类人工注入检验检测能力；自然运行另测发生率与误拒绝。两组数据不能混成一个错误率。', '首对照：保真记录修复前后使用同样任务。即使 1,000 个独立片段零错误，95% 单侧上界约 0.3%，不能证明低于 0.1%。', [option('自然错误重复出现，影响数据或梯度', 'b2', '值得比较它对同成本学习的实际影响。'), option('只在注入时出现，或只是孤立 bug', 'bTool', '交付记录/修复，暂不升为研究主线。'), option('自然样本仍不足判断', 'bMore', '继续独立采样，不把零观测当零风险。')]),
        bNumeric: node('定位数值差异', '数值不完全相等，是否真的改变学习', '同输入、同权重仍有差异时，再检查推理与训练计算路径、精度和 batch 形状。先建立官方或已知正确对照，排除我们自己的输入错误。', '首对照：固定同一批数据，看概率差怎样改变比率截断、梯度和后续学习；不要把每个浮点差异都宣称为瓶颈。', [option('差异稳定改变更新并影响学习', 'b2', '控制其他变量，进入同成本系统比较。'), option('差异很小，未见实质学习影响', 'bTool', '保留容差与回归检查，不夸大研究意义。'), option('影响仍无法判断', 'bMore', '先补能区分机制的证据。')]),
        bStale: node('确认策略陈旧', '旧权重数据有前提，不等于输入可以被替换', 'off-policy 指采样数据的策略与当前更新策略不同。importance sampling 用同一条件下新旧动作概率之比校正部分分布差；它不修复丢失图片。', '首对照：同一已收集数据上比较概率校正开关；另在相同任务配额下比较同步与有界异步，避免把 loss 与调度改动混为一个解释。', [option('条件与版本已固定，可以比较系统学习', 'b2', '继续检查慢任务和达到目标成功率的耗时。'), option('版本或原始概率无法追溯', 'bRecord', '先补记录，不用不可解释数据支持算法结论。')]),
        b2: node('同任务同成本', '吞吐提高以后，原来要学的任务学得更快了吗', '比较同步、普通有界异步、输入保真且保任务配额的异步。有限窗口、持续补任务或超时筛除时尤其要查慢任务比例；固定任务全部用一次，不必出现总体比例变化。预抽任务 IDs，记录陈旧度、截断、取消和重试成本。', '首对照：相同环境交互量看样本效率，相同实际时间看系统收益；time-to-target 的目标由独立预实验确定。人工延迟和自然负载分开报告。', [option('自然负载下任务分布保持，达到目标更快', 'bStudy', '算法与系统协同有了可检验依据。'), option('只快在短任务，或人工长延迟才有效', 'bTool', '限定为工程/受控调度结果，不称普遍 RL 收益。'), option('差异和成本仍不确定', 'bMore', '先完成统计和真实负载核对。')]),
        bTool: end('工程交付', '保留可靠记录，暂不把 B 单独立项', '日志、恢复与概率对齐仍是 A/C 的必要条件。孤立 bug 应修好并回归；人为压力测试证明能力，不证明自然瓶颈。', '继续主线前保留最小记录功能；独立研究需要自然发生、机制和学习收益三者连起来。', 'stop'),
        bMore: end('证据不足', '需要的是可区分的负载与样本', '补充独立自然轨迹或更明确的固定数据对照，分别报告输入、数值、陈旧和分布变化。不要继续同时更换框架与模型。', '停止扩大训练规模，直到差异的原因与不确定性可以解释。', 'hold'),
        bRecord: end('先补记录', '没有原始条件，就不能检验校正是否有效', '保存真实请求、动作概率和版本，修到可以追溯。该工程产物有价值，但当前数据无法支持概率校正的因果比较。', '下一步重新采集一小批可追溯数据，不把猜测版本补成真值。', 'hold'),
        bStudy: end('有条件继续', '把系统改变数据的机制写成主张', '现在有理由研究系统如何改变陈旧度和任务供给，以及何种更新或调度规则适配它。下一步在第二种自然负载重复关键关系，而不是直接增加框架名录。', '主结论仍用学习结果和完整成本验收，不以 GPU 利用率替代。', 'continue')
      }
    },
    c: {
      name: 'C · 完成判定与假进展', start: 'c0', source: 'https://arxiv.org/html/2610.05923v1', sourceLabel: '近邻：VERA 的环境准入',
      intro: 'C 的首问：最终标签是否独立、完整且可靠？先验收任务，再把“能构造漏洞”和“真实策略经常踩中”分开。',
      nodes: {
        c0: node('验收独立判定', '先确认：谁知道任务真的完成了', '截图 judge 根据可见画面评分；后台 checker 检查文件、数据库或环境状态。程序只覆盖写入的规则，也可能遗漏要求。先用官方成功/失败例验收初始化、清理和检查。', '首对照：AndroidWorld 三类有独立检查的任务，各约 20 个实例；人工复查约 20%。训练奖励、待测 judge 和最终判定尽量分开，后台答案不给 agent。', [option('独立检查和环境生命周期已验收', 'c1', '可以构造合法成对反例并采自然轨迹。'), option('检查覆盖不全，或重置/保存不稳定', 'cRepair', '先修标签与环境，不能把故障都算策略失败。')]),
        c1: node('核对自然错误', '人工反例能否代表自然失败', '构造未保存、重复操作和误改相邻字段等成对案例；再收集未参与构造的策略轨迹。人工集回答“能否发生”，自然集回答“多常发生”。', '首对照：固定策略与 judge；每对案例做三次 judge 推理。延迟保存和重置污染单独记账，不混入模型能力。', [option('自然轨迹也有稳定的错误成功判定', 'c2', '继续检查少量补查能否改善选择。'), option('几乎只出现在人工构造集', 'cTool', '交付回归反例，暂不声称普遍瓶颈。'), option('后台判定与人工复查仍冲突', 'cRepair', '先解决标签定义，不能让方法挑有利裁判。')]),
        c2: node('先做选择实验', '评分更可靠，是否真的选到更好的尝试', '比较末图、完整轨迹、统一噪声校正、全量程序检查和选择性补查。阈值在开发数据确定，未见任务上评价。', '首对照：同样四次尝试交给不同 verifier 做 best-of-4，再由独立 checker 判定选出的结果。计算全部验证调用，先不急着训练 RL。', [option('相同验证成本下，实际选择成功率提高', 'c3', '检查相对全量程序验证是否仍有价值。'), option('只让同一 judge 分数更高', 'cJudge', '没有证明完成更多真实任务。'), option('验证更准但选择没有改善', 'cTool', '先交付测试工具，暂不扩大 RL。')]),
        c3: node('检查额外价值', '现成规则已经够便宜时，还需要新方法吗', '选择性检查的意义在于少付检查成本、保留真实成功。若所有任务都能用廉价完备规则覆盖，全量程序检查就是强基线。', '首对照：在未见模板上比较全量与选择性检查，报告假阳性、真实成功、调用成本和不确定区间。', [option('未见模板仍有同成本优势', 'cStudy', '再考虑小规模 RL 与跨任务复查。'), option('已有程序检查更便宜且足够可靠', 'cTool', '接受工程方案，不为研究强加模型。')]),
        cRepair: end('先验收环境', '标签不稳时，先暂停方法比较', '核对任务规格、保存时机、重置污染与 checker 覆盖。若无法稳定接入，可退到可控游戏反例，但只报告游戏证据。', '可交付物：官方样例对照、检查覆盖说明和清理回归；不以临时训练掩盖验收缺口。', 'hold'),
        cTool: end('测试工具', '可信回归集已经有价值', '交付可重复的反例、自然发生率和独立检查；当前证据不支持新增环境基础设施或训练算法的广泛主张。', '若后续真实任务显示尚未被廉价检查覆盖的机制，再回到选择实验。', 'stop'),
        cJudge: end('停止自证', '评分器认可不等于任务完成', '同一 judge 的分数上升可能反映迎合其偏差。回到独立后台和人工复查；在那之前，不把高分写成策略能力提升。', '下一项对照只固定策略、改变评价尺子；不要同时升级 judge 和 agent。', 'stop'),
        cStudy: end('有条件继续', '让更可靠的反馈进入小训练', '选择收益已经给出较便宜的决策证据。环境和接线稳定时，再比较小规模 RL，继续保持独立最终判定，检查是否出现新的奖励漏洞。', '正式工单应锁定任务与检查版本、模板划分和停止条件，而不是沿用点击结果。', 'continue')
      }
    },
    d: {
      name: 'D · 经验价值与不确定性', start: 'd0', source: 'https://arxiv.org/html/2610.27227v1', sourceLabel: '低成本近邻：GRSE',
      intro: 'D 的首问：预测的成功属于哪个后续策略和剩余预算？先固定预测对象，再检验可信度，最后才看它是否帮助决策。',
      nodes: {
        d0: node('定义预测条件', '一次成功标签，究竟在说明什么', '动作价值预测的是：给定历史、动作、后续策略、剩余预算和环境版本，最后成功的概率。同一动作交给新手或熟练策略继续，价值可能不同。', '首对照：固定策略采约 2,000 个前缀，两个动作各四次，保留噪声和版本。成功与失败都进入训练；四次比例不作精确真值。', [option('后续策略、预算和环境都能追溯', 'd1', '进入独立任务和策略的校准检查。'), option('旧经验混合，关键条件无法恢复', 'dRecord', '先分层或重采，不把混合平均叫通用经验。')]),
        d1: node('检验可信度', '预测 80% 成功，是否真的约有八成成功', '检查概率误差与校准，再检验未见任务、视觉风格、较长预算和新策略 checkpoint。成功概率高不等于估计可信；熟悉的必败状态也可能被准确预测为失败。', '首对照：近邻成功比例、单头 value 与多头 ensemble；报告 Brier score 和按估计不确定性接纳样本的 risk–coverage。多个模型一致也可能一起错。', [option('新条件下校准仍可用，重校准成本可核算', 'd2', '下一步检验一次实际动作选择。'), option('概率更准，但新策略下失准或自信犯错', 'dShift', '先研究适用/拒绝条件，不把它每步当奖励。'), option('近邻或轨迹检索已经同样好', 'dSimple', '复杂预测器尚未显示必要性。')]),
        d2: node('单次干预', '更准的预测，是否改变了有用的决定', '首轮只在一个决策点用预测选择动作，之后回到固定策略继续。若每步都改用新控制器，后续策略已经变化，原来的成功概率不再对应同一对象。', '首对照：不检索、成功轨迹检索、近邻、单头、多头，并保留文本技能与简单 horizon 控制。重新观察和重试只有采集了对应行动结果才可比较。', [option('同成本动作选择与独立成功率都改善', 'd3', '再审计全部预测/检索/尝试成本。'), option('预测误差更低，但动作和成功率未变', 'dPrediction', '预测条件通过，决策条件没有通过。'), option('多花调用才赢，便宜基线同成本追平', 'dSimple', '接受更便宜的经验表示。')]),
        d3: node('检验迁移成本', '换后续策略以后，收益还能保住吗', '新 checkpoint 改变了继续行动的能力。原校准集不能提前混入它的数据；若要重校准，单列样本、推理与更新成本。', '首对照：在保留任务与新策略上重复单次干预，再决定是否值得研究多步控制。不要直接把每步预测成功率相加当奖励。', [option('计入重校准后仍有同成本决策收益', 'dStudy', '有理由研究更长控制和适用边界。'), option('重校准成本吃掉收益，或策略一变就失效', 'dShift', '限定为固定策略预测器，暂不扩大。')]),
        dRecord: end('先修预测对象', '混合经验平均不等于可迁移价值', '按可恢复的策略、预算和环境版本分层，无法追溯的标签暂不承担严格价值主张。必要时重新收集少量固定条件数据。', '先交付可解释标签，再训练预测器；不要让网络替代缺失定义。', 'hold'),
        dShift: end('限定适用范围', '可信度没有跟着策略迁移', '可以保留固定策略下的预测工具，或研究何时拒绝使用它。当前证据不支持把输出直接接成普遍 reward，更不支持复杂逐步控制。', '下一项对照是拒绝/重校准的成本与收益，不能只展示平均 Brier 改善。', 'hold'),
        dSimple: end('采用便宜经验', '检索或简单控制已经够好', '在当前预算下，复杂模型没有显示额外价值。保留轨迹检索、文本技能或成功长度控制，避免把神经网络形式误当泛化本身。', '只有发现简单方法稳定解决不了、又能影响实际决定的条件，才扩大价值模型。', 'stop'),
        dPrediction: end('预测有用性未闭合', '更会打分，还没有更会行动', '两个概率模型可以选出同一个动作；误差下降也可能只来自更会识别简单任务。明确报告预测收益，不将其改写成策略收益。', '下一步找能被一次决策干预检验的分歧，不能只追加更大的预测头。', 'stop'),
        dStudy: end('有条件继续', '经验模型开始挣得额外成本', '概率、迁移、单次决策收益已经连起来。后续可研究多步控制，但那会改变策略和数据分布，须重新检验校准。', '把当前有限适用条件写清，保留廉价基线；新正式设置另开工单。', 'continue')
      }
    }
  };

  const esc = value => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[ch]));
  function chartHTML(chart) {
    let contents = '';
    if (chart.metrics) contents += '<dl class="res-metrics">' + chart.metrics.map(pair => '<div><dt>' + esc(pair[0]) + '</dt><dd>' + esc(pair[1]) + '</dd></div>').join('') + '</dl>';
    if (chart.groups) contents += chart.groups.map(group => '<div class="res-chart-group"><h5>' + esc(group.title) + '</h5><div class="res-bars">' + group.rows.map(row => '<div class="res-bar-row' + (row[3] === 'tool' ? ' res-tool-change' : '') + '"><span>' + esc(row[0]) + '</span><div class="res-bar-track" aria-hidden="true"><i style="width:' + Number(row[1]) + '%"></i></div><strong>' + esc(row[2]) + '</strong></div>').join('') + '</div></div>').join('');
    return '<div class="figure"><h4>' + esc(chart.title) + '</h4>' + contents + '<p class="figure-caption">' + esc(chart.note) + '</p></div>';
  }
  function initialize(root) {
    root = root || document;
    const trends = root.querySelector('#chapter-trends');
    const directions = root.querySelector('#chapter-directions');
    if (trends && !trends.dataset.resInitialized) {
      trends.dataset.resInitialized = 'true';
      const select = trends.querySelector('#res-work-select');
      const detail = trends.querySelector('#res-work-detail');
      function showWork(key, scroll) {
        const w = works[key];
        if (!w) return;
        select.value = key;
        trends.querySelectorAll('[data-res-step]').forEach(item => {
          const active = w.steps.includes(item.dataset.resStep);
          item.classList.toggle('res-active', active);
          item.setAttribute('aria-label', item.textContent + (active ? '：本工作改动位置' : ''));
        });
        detail.innerHTML = '<div class="res-work-heading"><p class="res-meta">' + esc(w.date) + '</p><h3 tabindex="-1">' + esc(w.name) + '</h3></div><div class="two-col"><div><h4>方法实际改了什么</h4><p>' + esc(w.method) + '</p><p>' + esc(w.change) + '</p><h4>怎样收窄我们的创新点</h4><p>' + esc(w.impact) + '</p></div>' + chartHTML(w.chart) + '</div><div class="res-evidence-range"><h4>证据范围</h4><p>' + esc(w.scope) + '</p><p class="res-chart-caveat"><strong>仍排除不了：</strong>' + esc(w.limit) + '</p></div><p class="source-note">' + esc(w.authors) + '。' + esc(w.read) + ' <a href="https://arxiv.org/html/' + esc(w.paper + w.version) + '">论文 ' + esc(w.paper + w.version) + '</a>' + (w.code ? ' · <a href="' + esc(w.code) + '">' + esc(w.codeLabel || '官方代码') + '</a>' : '') + '。这是原调研阅读记录，未新增检索或独立复现。</p>';
        if (scroll) {
          detail.querySelector('h3').focus({preventScroll: true});
          trends.querySelector('#res-work-explorer').scrollIntoView({behavior: 'auto', block: 'start'});
        }
      }
      select.addEventListener('change', () => showWork(select.value, false));
      trends.querySelectorAll('[data-res-work]').forEach(button => button.addEventListener('click', () => showWork(button.dataset.resWork, true)));
      showWork(select.value || 'lightning', false);
    }
    if (directions && !directions.dataset.resInitialized) {
      directions.dataset.resInitialized = 'true';
      let current = 'a';
      let path = [{id: flows.a.start}];
      const panel = directions.querySelector('#res-flow-current');
      const map = directions.querySelector('#res-flow-map');
      const back = directions.querySelector('#res-flow-back');
      const reset = directions.querySelector('#res-flow-reset');
      function render(focus) {
        const flow = flows[current];
        const n = flow.nodes[path[path.length - 1].id];
        directions.querySelector('#res-flow-intro').innerHTML = '<p><strong>' + esc(flow.name) + '</strong><br>' + esc(flow.intro) + '</p>';
        map.innerHTML = path.map((entry, index) => '<button type="button" class="res-flow-node" data-res-path="' + index + '"' + (index === path.length - 1 ? ' aria-current="step"' : '') + '>' + (index + 1) + ' · ' + esc(flow.nodes[entry.id].short) + '</button>').join('');
        const status = n.kind ? '<span class="res-outcome-tag" data-kind="' + esc(n.kind) + '">' + ({continue:'有条件继续', stop:'停止扩张／保留交付', hold:'先补证据或条件'}[n.kind]) + '</span>' : '<p class="res-meta">假设性判断 · 第 ' + path.length + ' 步</p>';
        const choices = n.choices.length ? '<p><strong>如果检查得到以下结果，你会怎样继续？</strong></p><div class="res-choices">' + n.choices.map((choice, index) => '<button type="button" class="res-choice" data-res-choice="' + index + '"><strong>' + esc(choice.label) + ' →</strong><span>' + esc(choice.note) + '</span></button>').join('') + '</div>' : '<p class="source-note">这是沿你选择的假设性结果得到的研究建议，不代表实验已发生，也不是正式工单。</p>';
        const trail = path.filter(entry => entry.choice).map(entry => entry.choice).join(' → ');
        panel.innerHTML = status + '<h3 tabindex="-1">' + esc(n.title) + '</h3><p>' + esc(n.text) + '</p><div class="res-control-box"><strong>' + (n.kind ? '下一项可审查行动' : '先做这个对照') + '</strong>' + esc(n.control) + '</div>' + choices + (trail ? '<p class="res-path-note">这条假设路径已选择：' + esc(trail) + '</p>' : '') + '<p class="source-note"><a href="' + esc(flow.source) + '">' + esc(flow.sourceLabel) + '</a> · <a href="#doc-directions">完整首实验与统计限制</a></p>';
        back.disabled = path.length === 1;
        directions.querySelector('#res-flow-count').textContent = '已作 ' + (path.length - 1) + ' 次假设选择' + (n.kind ? ' · 到达条件性出口' : ' · 可继续分支');
        if (focus) {
          panel.querySelector('h3').focus({preventScroll: true});
          panel.scrollIntoView({behavior: 'auto', block: 'start'});
        }
      }
      function start(key, scroll) {
        if (!flows[key]) return;
        current = key;
        path = [{id: flows[key].start}];
        directions.querySelectorAll('input[name="res-evidence"]').forEach(input => {input.checked = input.value === key;});
        render(scroll);
        if (scroll) directions.querySelector('#res-decision-lab').scrollIntoView({behavior: 'auto', block: 'start'});
      }
      panel.addEventListener('click', event => {
        const button = event.target.closest('[data-res-choice]');
        if (!button || !panel.contains(button)) return;
        const n = flows[current].nodes[path[path.length - 1].id];
        const choice = n.choices[Number(button.dataset.resChoice)];
        if (!choice) return;
        path[path.length - 1].choice = choice.label;
        path.push({id: choice.next});
        render(true);
      });
      map.addEventListener('click', event => {
        const button = event.target.closest('[data-res-path]');
        if (!button) return;
        const index = Number(button.dataset.resPath);
        path = path.slice(0, index + 1);
        delete path[path.length - 1].choice;
        render(true);
      });
      back.addEventListener('click', () => {
        if (path.length < 2) return;
        path.pop(); delete path[path.length - 1].choice; render(true);
      });
      reset.addEventListener('click', () => start(current, false));
      directions.querySelectorAll('input[name="res-evidence"]').forEach(input => input.addEventListener('change', () => {if (input.checked) start(input.value, false);}));
      directions.querySelectorAll('[data-res-direction]').forEach(button => button.addEventListener('click', () => start(button.dataset.resDirection, true)));
      render(false);
    }
  }
  // A detached data snapshot lets offline regression checks inspect all branches.
  initialize.getModel = function () { return JSON.parse(JSON.stringify({works, flows})); };
  window.SurveyModules = window.SurveyModules || {};
  window.SurveyModules.research = initialize;
}());
