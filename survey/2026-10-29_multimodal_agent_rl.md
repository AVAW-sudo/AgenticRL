# 多模态 agent 的 RL：新增难点、已做成的事和可检验的空白

日期：2026-10-29。对应工单：M0.0-01。要回答的问题：从文本 agent 转到视觉、GUI 和机器人后，研究变量究竟增加了什么；我们应当在哪一层做第一个实验？本次未运行模型、环境或训练。文中的结果都是作者报告，不是本项目复现结果。

标记约定：**[证据]** 指公开论文、官方实现直接支持；**[推断]** 指从这些材料推出、尚未实测的判断；**[大胆设想]** 指待反证的研究命题。检索覆盖到 2026-10；只读摘要的工作单独标出，不能据此断言全领域没有某种方法。框架能力和版本另见 [框架调研](2026-10-29_rl_frameworks.md)，实验取舍见 [候选方向](2026-10-29_directions.md)。

## 1. 先分清三种不同的“多模态 RL”

|对象|一次训练样本里实际发生什么|能证明什么，不能证明什么|
|---|---|---|
|单轮 VLM（视觉语言模型）RL|给定图片与问题，生成答案或文本推理，用答案检查器给分|能研究视觉依赖、推理和 token 信用；不直接证明长期交互、环境恢复或探索能力。2026 年的 OVC、PACG 属于这一侧，见第 5 节。|
|主动观察 / 视觉工具 agent RL|模型选择 crop、zoom、抽帧或代码工具，把返回的图像加入上下文，再作答|动作改变可见信息，未必改变外部任务状态；Pixel Reasoner、DeepEyes、TACO 是明确例子。[Pixel Reasoner](https://arxiv.org/abs/2505.15966)、[DeepEyes](https://arxiv.org/abs/2505.14362)、[TACO](https://arxiv.org/abs/2606.30251)|
|改变环境状态的交互 agent RL|点击后网页更新、操作后文件改变、执行后物体移动；未来观察受动作影响|需要处理状态、时延、重置、不可逆错误和长期回报；UI-TARS-2、DART、SimpleVLA-RL 已经做了真实的多轮 RL。[UI-TARS-2](https://arxiv.org/abs/2509.02544)、[DART](https://arxiv.org/abs/2509.23866)、[SimpleVLA-RL](https://arxiv.org/abs/2509.09674)|

**[推断]** 多模态并没有让全部 RL 问题重新出现一次，而是把“模型看到什么”和“动作实际改变了什么”变成必须控制的实验变量。图像输入本身不意味着 POMDP（部分可观测马尔可夫决策过程）：完整棋盘可能已经充分描述决策状态；截图不显示后台文件、历史选择或物体速度时，单帧通常不充分。应检验给定观察 / 历史能否预测转移和回报，不能仅凭输入叫 context 就判定所有任务都部分可观测。Gym-V 的全图、caption、history 消融提供了可操作的对照入口，但其所有环境并不具有同一种观测结构。[Gym-V §3–4](https://arxiv.org/html/2603.15432v3)

## 2. 用户的 8 个问题，在多模态里分别增加了什么

### 2.1 系统布局：除了训练和推理，还要给视觉处理与环境安排资源

**[证据]** DART 把 GUI 系统拆成环境集群、rollout 服务、数据管理和 trainer；在论文自身对照中报告 rollout GPU 利用率 1.6 倍、环境利用率 5.5 倍、训练吞吐 1.9 倍。SimpleVLA-RL 则需要专门的并行渲染和机器人采样实现。[DART §3、5.3](https://arxiv.org/html/2509.23866v1)、[SimpleVLA-RL 官方实现说明](https://github.com/PRIME-RL/SimpleVLA-RL)

**[推断]** colocated / disaggregated（共卡 / 分离）二选一不足以描述成本：还要分别测图片编码、模拟器、截图传输、等待动作生效和奖励验证。8 张训练卡闲着，可能是环境 CPU 或 VM 不够；不能靠 token/s 判断 RL 是否加速。应报告成功任务数 / GPU 小时，同时列环境小时和失败重试成本。上述倍率不是本项目 H200/B200 上的预测。

### 2.2 rollout：长尾来自观察与环境，不只是生成长度

**[证据]** UI-TARS-2 使用有状态环境和流式 rollout 池；DART 的异步模块与逐 worker 权重同步，都是针对多轮 GUI 等待和服务阻塞。视觉工具还会在中途增加图像观察，Pixel Reasoner 包含抽帧操作。[UI-TARS-2 §2.5.3](https://arxiv.org/html/2509.02544v1)、[DART §3](https://arxiv.org/html/2509.23866v1)、[Pixel Reasoner §2](https://arxiv.org/html/2505.15966v1)

**[推断]** partial rollout（分段生成）必须保留图像、动作执行结果、环境会话和策略版本。暂停语言生成不等于暂停网页计时器或机器人；恢复时也不能悄悄重拍一张不同的截图。先区分“同一观察下续写”与“环境已经变化后的新决策”。

### 2.3 staleness：策略陈旧与环境变化是两个不同问题

**[证据]** DART 对采样和更新间的策略分布偏差使用截断重要性采样（TIS）；AndroidWorld 指出任务参数变化本身会显著改变成功率。[DART §4.4](https://arxiv.org/html/2509.23866v1)、[AndroidWorld](https://arxiv.org/abs/2405.14573)

**[推断]** 同样的版本差，对高分辨率长轨迹可能对应更久的墙钟延迟。重要性比率只能在明确的行为策略和条件输入下修正策略差异，不能自动消除重置失败、页面版本更新、judge 漂移或视觉预处理变化。数据至少应携带 action 的行为 log-prob、策略版本、原始观察标识、processor 版本和环境版本；先分层画性能与陈旧程度，再决定是否丢弃长轨迹，避免系统性删掉难任务。

### 2.4 训推一致：同一张“图片”不保证是同一个模型输入

**[证据]** Qwen2.5-VL 使用动态分辨率和时间编码；官方模型说明允许设置图像像素预算、视频帧率和视觉输入参数。这些参数决定模型实际接收到的视觉表示。[Qwen2.5-VL 报告](https://arxiv.org/abs/2502.13923)、[官方模型卡](https://huggingface.co/Qwen/Qwen2.5-VL-7B-Instruct)

**[推断]** 除 kernel / 精度造成的概率偏差，还必须排除 resize、crop、帧索引、时间戳、图像排列和位置编码不一致。若 rollout 与训练看到不同证据，单纯裁剪重要性权重不能把它修成同一个条件概率。**这里没有引用证据证明某个框架普遍存在该 bug，也没有实测它比数值误差更大。** 可检验的工程命题是：冻结观察字节与 processor 后，先比较输入张量和 action log-prob，再测真实训练差异。

### 2.5 优化粒度：token、工具调用、环境步和动作块不是同一单位

**[证据]** SimpleVLA-RL 为 VLA 动作解码增加随机采样并优化动作概率；TACO 给工具贡献和最终答案设置两路优势；2026 年视频编辑研究直接比较 trajectory、turn、token 三种信用粒度。[SimpleVLA-RL §3](https://arxiv.org/html/2509.09674v1)、[TACO §3](https://arxiv.org/html/2606.30251v1)、[视频编辑信用研究 §3、5](https://arxiv.org/html/2610.35497v1)

**[推断]** 一次 click 的坐标字符串不是几个独立物理决策，一段机器人 action chunk 也不是自然语言答案；loss mask、折扣时间尺度和 KL 约束必须对应实际随机变量。更细的粒度不自动更准确：把观测 token 当策略动作，或把失败后所有正确感知步骤一起惩罚，都会混淆估计对象。

### 2.6 稀疏回报：失败既可能因为没看见，也可能因为选错动作

**[证据]** Gym-V 的图像 / caption 消融表明，感知和输入组织能决定部分任务是否学得动；SimpleVLA-RL 的五个 RoboTwin2.0 单任务实验中，无任务 SFT 的起点成功率为 0，outcome-only RL 后仍为 0。[Gym-V §4.2.3](https://arxiv.org/html/2603.15432v3)、[SimpleVLA-RL Table 7](https://arxiv.org/html/2509.09674v1)

**[推断]** 零奖励组不必意味着 GRPO 的优势估计形式错了：可能尚未获得成功所需的视觉或动作先验。需要固定任务状态，分别给 oracle 观测、正确中间动作和原始输入，才知道应改感知、探索还是 credit。caption 是额外信息条件，不能把其提升全部归功于 RL 算法。

### 2.7 reward hacking：终局正确、过程可信和真实完成可能分离

**[证据]** 2026 年多模态 hacking 研究在 VQA 中发现弱验证奖励与视觉可信度分离；它用更大 VLM 作为评估 oracle，因此并非人工真值。视频编辑研究发现固定 PRM 权重下，过程分数升高而任务完成和 outcome 分数下降，退火有助于缓解。[多模态 reward hacking §2–3](https://arxiv.org/html/2607.09492v1)、[视频编辑信用研究 §6.2](https://arxiv.org/html/2610.35497v1)

**[推断]** 不应无条件奖励 crop 次数、检查动作或“不犯错”：这会诱导无效观察和不行动。也不能把陌生策略一律叫 hacking：SimpleVLA-RL 的推物体捷径若满足真实任务要求，就是合法探索；只有违反独立成功定义，才是漏洞利用。[SimpleVLA-RL §6.1](https://arxiv.org/html/2509.09674v1) 评估应保留独立终局检查和人为构造的反例，不能只看训练 reward。

### 2.8 sandbox 与上下文：环境状态、视觉历史和证据链要一起管理

**[证据]** AndroidWorld 为任务提供初始化、成功检查和清理；OSWorld 提供执行式评估；Gym-V 把历史长度、caption 和规则包装成实验变量。[AndroidWorld](https://arxiv.org/abs/2405.14573)、[OSWorld](https://arxiv.org/abs/2404.07972)、[Gym-V §3–4](https://arxiv.org/html/2603.15432v3)

**[推断]** 最后截图可能无法证明“已经保存文件”，连续截图也不能替代隐藏状态；清理失败会把上一次 rollout 的成果当成本次成功。上下文压缩后还要验证关键视觉证据是否保留。环境 reset 成功率、重复执行分歧、奖励误判和策略失败应分别统计；否则算法在修环境噪音，论文却把收益归因于规划能力。

## 3. 各类 agent 的环境、动作和 RL 成熟度

下表的“程度”描述公开证据的类型，不是质量排名；benchmark 分数不能跨不同 horizon、工具权限和模型规模直接排序。

|类别|观测与动作|环境 / benchmark 与奖励|RL 到了哪一步；对我们的限制|
|---|---|---|---|
|GUI / computer-use|截图、任务和历史；点击、输入、滚动，部分系统另有终端 / 文件工具|OSWorld 的 369 项任务有状态初始化和执行式评价；UI-TARS-2、DART 做在线多轮训练|已有大规模与 7B 级系统证据；单步 grounding 提升不等于端到端任务成功。VM 池、reset 和稳定服务是首要工程成本。[OSWorld](https://arxiv.org/abs/2404.07972)、[DART](https://arxiv.org/abs/2509.23866)|
|手机|截图，可选择 UI 树；触摸、滑动、文本输入|AndroidWorld：116 个程序化任务、20 个 app，动态参数和系统状态检查|UI-TARS-2 报告 AndroidWorld 73.3，但其训练任务与完整训练栈不等于 AndroidWorld 仓库。不能把测试任务原样变训练集再报告泛化。[AndroidWorld](https://arxiv.org/abs/2405.14573)、[UI-TARS-2](https://arxiv.org/abs/2509.02544)|
|网页|DOM / accessibility tree（可访问性树）、截图或混合；网页操作和导航|VisualWebArena 强调必须利用视觉内容的网页任务；WebAgent-R1 用 WebArena-Lite 在线终局二元回报|WebAgent-R1 的 Qwen2.5-3B、Llama3.1-8B 是**文本模型**，其成功不能当成视觉 RL 证据。适合作文本对照；视觉版需独立控制 DOM 是否泄露答案。[VisualWebArena](https://arxiv.org/abs/2401.13649)、[WebAgent-R1](https://arxiv.org/abs/2505.16421)|
|带图工具 / thinking with images|图像、问题和工具返回；crop、zoom、代码和最终答案|Pixel Reasoner、DeepEyes、TACO；V*、HR-Bench、MathVista 等，主要由答案正确性及工具相关奖励驱动|已有可复现规模的多轮工具 RL；环境通常可廉价重放，但远低于真实 GUI 的状态变化复杂度。不能用 crop 成功外推操作系统控制。[Pixel Reasoner](https://arxiv.org/abs/2505.15966)、[TACO](https://arxiv.org/abs/2606.30251)|
|具身 / VLA|相机、语言，有些模型还有本体状态；离散动作 token 或连续动作块|SimpleVLA-RL：OpenVLA-OFT、LIBERO、RoboTwin1.0/2.0，模拟器成功检查给 0/1|有仿真 RL 和 sim-to-real 实验；本项目尚未核查所有模型 / 动作头组合。真实硬件和 domain gap 使它不适合与 GUI 一起作为首个里程碑。[SimpleVLA-RL](https://arxiv.org/abs/2509.09674)|
|视频理解 / 视频编辑|帧、片段和工具结果；抽帧、检索、剪辑代码 / 时间线操作|Pixel Reasoner 支持视频抽帧；2026 视频编辑研究覆盖四种 trailer 编辑任务|理解工具与改变视频产物是两种闭环。后者已有 60+ 轮信用研究，但终局通常依赖模型评分，不能声称有完全客观的剪辑质量真值。[Pixel Reasoner](https://arxiv.org/abs/2505.15966)、[视频编辑研究](https://arxiv.org/abs/2610.35497)|
|视觉游戏 / 可控小环境|渲染图片和有限历史；离散操作|Gym-V：程序生成、可控难度、自动 verifier；UI-TARS-2 也报告游戏实验|适合先分清观察与决策错误；弱点是到网页 / 机器人迁移未被我们的实验建立，不能只靠小游戏结果声称通用 agent 改进。[Gym-V](https://arxiv.org/abs/2603.15432)、[UI-TARS-2](https://arxiv.org/abs/2509.02544)|

## 4. 主要工作的证据卡：方法、数字和边界

以下标题链接均指 arXiv 摘要页，正文链接用于定位核查范围。作者少于三位时全部列出，团体署名保留团体名。数字是特定版本和协议下的历史结果。

|工作、作者与年月|数据、训练、关键结果|对选题的作用与读取深度|
|---|---|---|
|[GUI-R1](https://arxiv.org/abs/2504.10458)，Run Luo、Lu Wang、Wanwei He 等，2025-04，v4 2025-10，arXiv:2504.10458|以统一动作规则和 GRPO 做 GUI 能力训练；摘要报告 3K 数据并对比 OS-Atlas 的 13M|说明小数据动作优化路线，但不能据摘要推出完整在线训练能力；**仅核实摘要**，不据“数据少”认定总成本低。代码 / 项目入口未在本次所读摘要核实。|
|[UI-TARS-2](https://arxiv.org/abs/2509.02544)，ByteDance Seed（正文团体署名），2025-09，arXiv:2509.02544；[项目](https://github.com/bytedance/ui-tars)|数据循环、SFT 与多轮 PPO；GUI / 游戏混合环境，确定性检查与模型验证并用。报告 OSWorld 47.5、AndroidWorld 73.3|代表完整闭环。其 300 条人工标注 ORM 验证集 F1 为 83.8，仍有假阳性；是“模型 judge 可有用”的证据，不是无 hacking 保证。读 §2.2、2.5、3.2–3.3。|
|[DART](https://arxiv.org/abs/2509.23866)，Pengxiang Li、Zechen Hu、Zirui Shang 等，2025-09，arXiv:2509.23866；[项目](https://computer-use-agents.github.io/dart-gui)|以 UI-TARS-1.5-7B 为起点，解耦异步 GUI RL、经验池、自适应采样、高熵步筛选和 TIS；OSWorld 42.13%，比基座增加 14.61 个百分点|“解耦 GUI RL”或“高熵步信用”已经不是空白。读 §3–5；项目页的开源承诺不等于我们已复现全部训练。|
|[WebAgent-R1](https://arxiv.org/abs/2505.16421)，Zhepei Wei、Wenlin Yao、Yao Liu 等，2025-05，arXiv:2505.16421；[代码](https://github.com/weizhepei/WebAgent-R1)|WebArena-Lite 在线多轮 RL、成功 / 失败终局回报；摘要报告 Qwen2.5-3B 6.1%→33.9%，Llama3.1-8B 8.5%→44.8%|文本网页 agent 的重要对照，不能记入视觉模型训练收益。**仅核实摘要及公开论文首页**；本文不用它推断模型图像接口。|
|[Pixel Reasoner](https://arxiv.org/abs/2505.15966)，Alex Su、Haozhe Wang、Weiming Ren 等，2025-05，arXiv:2505.15966；[代码](https://github.com/TIGER-AI-Lab/Pixel-Reasoner)|Qwen2.5-VL-7B；7,500 条 warm-start 轨迹，再用 7,500 条图像 / 视频样本做 curiosity-driven RL；摘要约数：V* 84%、TallyQA-Complex 74%、InfographicsVQA 84%|视觉操作初期较弱会导致模型放弃探索，额外奖励需兼顾有效性和成本。读 §2–5、附录 B/C；不是给任意任务“多调用工具”即可涨分。|
|[DeepEyes](https://arxiv.org/abs/2505.14362)，Ziwei Zheng、Michael Yang、Jack Hong 等，2025-05，arXiv:2505.14362；[代码](https://github.com/Visual-Agent/DeepEyes)|Qwen2.5-VL-7B，无 cold-start SFT 的工具 RL；约 47K 数据来自细粒度视觉、ArxivQA、ThinkLite-VL。V* 71.2%→90.1%；tool bonus 以答对为条件|与 Pixel 的“需要 warm-start”形成限定条件下的不同经验，不能写成普遍矛盾。读 §3–4、附录 B；这些不同论文分数不能当统一 leaderboard。|
|[SimpleVLA-RL](https://arxiv.org/abs/2509.09674)，Haozhan Li、Yuxin Zuo、Jiale Yu 等，2025-09，arXiv:2509.09674；[代码](https://github.com/PRIME-RL/SimpleVLA-RL)|verl 上的 OpenVLA-OFT GRPO；RoboTwin2.0 五任务，100 条 SFT 起点的平均成功率 7.3%→25.4%；1,000 条起点 28.2%→50.4%|这是特定任务先验与奖励稀疏性的对照，不证明 RL 能从任意 VLA 起点学会操控。读 §3–6；本文使用 Table 7，不采用正文与 Table 6 个别任务描述不一致的 sim-to-real 细分数字。|
|[Gym-V](https://arxiv.org/abs/2603.15432)，Fanqing Meng、Lingxiao Du、Jiawei Gu 等，2026-03，v3 2026-04，arXiv:2603.15432；[代码](https://github.com/ModalMinds/gym-v)|179 环境、10 领域，105 单轮 / 74 多轮；Qwen2.5-VL-7B-Instruct + verl，冻结视觉塔，比较 GRPO / GSPO / SAPO。caption 消融在四环境均帮助学习|适合作受控起点；“观察设计比算法重要”不能扩展成对所有 179 环境完成了全因子消融。读 §3–4、附录 A，以及 core.py 接口。|
|[Multimodal Reward Hacking](https://arxiv.org/abs/2607.09492)，Jiayu Yao、Yiwei Wang、Anmeng Zhang 等，2026-07，arXiv:2607.09492；[代码](https://github.com/Theodyy/MLLM-Reward-Hacking)|2B–32B 的 VQA RL；GRPO / RLOO / DAPO；设计的弱奖励条件下 RHR 最高 48.1%|只支持该 VQA / 奖励设计下的风险，不支持“所有 GRPO 有 48.1% hacking”。更大 VLM judge 仍是代理真值。读 §2–3、奖励定义和 judge 限制。|
|[CUA Autonomous Evaluation](https://arxiv.org/abs/2606.24515)，Marta Sumyk、Oleksandr Kosovan，2026-06，arXiv:2606.24515|终局截图 judge、噪声二元通道校正 + PPO；自建 7,560 个任务及外部任务描述；三平台平均比 raw reward 多 5.1 个百分点|“给视觉 judge 做噪声校正”已有直接近邻；固定错误率假设遇到策略分布漂移仍需验证。读 §3–5；完整训练代码的公开情况未核实，不把论文结果当成已获得可运行实现。|
|[TACO](https://arxiv.org/abs/2606.30251)，Mingkuan Feng、Jinyang Wu、Hao Gu 等，2026-06，arXiv:2606.30251|SFT+RL；用工具前后 answer probe 的正确性差作为贡献，另一路传递 outcome 优势；Table 1 报告 7B 在 12 项基准平均 68.1|“用无 judge 的工具前后差做 credit”已有人做。读 §3、Table 1；差分 probe 不是环境状态克隆后的因果效应，后者仍要控制后续策略与成本。代码未在本次已读页面核实。|
|[视频编辑信用研究](https://arxiv.org/abs/2610.35497)，Lei Zhao、Zongheng Cao、Xinyu Hu，2026-10，arXiv:2610.35497；[项目入口](https://leizhao7.github.io/)|Qwen3.5-9B，716 训练任务、50 updates，81 验证任务重复四次；四类编辑任务，Fine Cut 上退火 PRM 比 outcome-only GRPO 相对提升 45.4%|提升是相对值，非 45.4 个百分点。读 §3–7；外部模型提供过程和 outcome 分数，不能当程序真值。反证“粒度越细越好”和“过程奖励越多越好”。|

补充模型 / 环境书目：Shuai Bai、Keqin Chen、Xuejing Liu 等，[Qwen2.5-VL](https://arxiv.org/abs/2502.13923)，2025-02，arXiv:2502.13923（摘要和官方模型卡）；Tianbao Xie、Danyang Zhang、Jixuan Chen 等，[OSWorld](https://arxiv.org/abs/2404.07972)，2024-04（摘要）；Christopher Rawles、Sarah Clinckemaillie、Yifan Chang 等，[AndroidWorld](https://arxiv.org/abs/2405.14573)，2024-05（摘要、论文引言及官方 README）；Jing Yu Koh、Robert Lo、Lawrence Jang 等，[VisualWebArena](https://arxiv.org/abs/2401.13649)，2024-01（摘要）。这些早期材料用于说明环境与评价协议，不当作 2026 年最强模型成绩。

## 5. 2026 年近邻检查：哪些宽泛的“空白”已经不能声称

以下五篇**仅核实 arXiv 摘要、作者与版本**，列作定方向前必须精读的近邻；不把摘要外的实现细节补成事实。前表的 TACO、视频编辑研究、judge 校正也必须加入正式 related work。

|工作与书目信息|摘要支持的事实|我们若继续做，必须区分的点|
|---|---|---|
|[ICA](https://arxiv.org/abs/2602.10863)，Cong Pang、Xuyu Feng、Yujie Yi 等；2026-02，v2 2026-08；arXiv:2602.10863|网页渲染截图作为可比较的证据单位，按 rollout 成功率估计信息效用，再传播 turn reward，结合 GSPO；涉及 BrowseComp、GAIA、Xbench-DS、Seal-0|不能声称首次对视觉网页证据分配信用；信息相关性与在同一状态下改变动作的因果收益不是一回事。摘要没有给关键数值，此处不补。|
|[CE-GRPO](https://arxiv.org/abs/2608.30457)，Jiani Guo、Junjie Wang、Jie Wu 等；2026-08；arXiv:2608.30457|几何图文推理的 Code-CoT，在事件边界从共享前缀采不同 continuation；九基准平均 76.04，比 trajectory GRPO 高 3.43 点|不能声称首次共享前缀分支或局部 advantage；需展示交互环境状态与观察不充分带来的新问题。代码未在摘要页核实。|
|[OVC](https://arxiv.org/abs/2610.32324)，Yuhang Han、Dingning Liu、Yujie Chen 等；2026-10；arXiv:2610.32324|将视觉关联与 credit 分开，以 outcome 条件化 token 权重；GSPO-token 上三模型六基准平均提升 1.86–2.39 点|不能把视觉相关 token 重加权本身当作新方向；正确信息与后续错误的混合信用已有直接研究。代码未在摘要页核实。|
|[PACG](https://arxiv.org/abs/2609.36572)，Zhongan Bi、Kepeng Lin、Xuanang Gao 等；2026-09，v3 2026-10；arXiv:2609.36572|固定 response、干预图片再打分，区分视觉敏感性与无根据断言的持续性；DAPO 下九基准平均 58.1%→59.9%|不能把“遮图后概率变化”直接称可靠因果信用或全新诊断；需区分环境干预、视觉输入干预与离线重打分。代码未在摘要页核实。|
|[MCGPO](https://arxiv.org/abs/2610.13755)，Chenxu Zhang、Yaorui Shi、Wenlong Zhang 等；2026-10；arXiv:2610.13755|文本 ALFWorld / WebShop，在动作前状态与 rubric 进度匹配的上下文中比较动作，用交叉分组隔离候选决策与 outcome 证据；六种环境-模型设置、各三 seeds|“匹配上下文再算信用”本身也不是新颖贡献。多模态版必须证明视觉观察混淆带来额外失效，而非只把图片接到文本方法上。代码未在摘要页核实。|

**[推断]** 截至本次检索，更准确的缺口是：在能控制隐藏状态和观察的多轮环境里，哪些信用估计把“没看到证据”与“看到后选错动作”混在一起；消除这种混淆的收益，能否超过花同等成本多采几个 rollout。它是值得检验的命题，不是已经建立的新颖性结论。尤其不能仅把上述方法搬到另一种渲染画面便声称突破。

## 6. 代码可用性与维护快照

2026-10-29 通过 GitHub REST `repos/{owner}/{repo}/commits?per_page=1` 核查默认分支最新提交；下表日期为 **committer UTC 日期**。日期只说明看到的公开活动，不证明支持质量或正式停止维护；链接固定到本次 SHA。环境没有安装运行，不能把“有目录”写成“已跑通”。

|仓库与固定快照|最近提交|维护 / 可用性判断|
|---|---|---|
|[Gym-V d47a022](https://github.com/ModalMinds/gym-v/tree/d47a0227df17a59360e5d613adae9e8a77a8ba83)|2026-03-17|有环境、wrapper、服务及测试代码，近七个月无默认分支更新；本次读 core.py，**没有通用 snapshot/restore API**。|
|[SimpleVLA-RL 7c51662](https://github.com/PRIME-RL/SimpleVLA-RL/tree/7c51662df27b586f9e8a1ab35fcf849f2b8852f9)|2026-01-06|公开训练实现，README 提供 LIBERO 与 RoboTwin2.0 SFT checkpoint 入口；近九个月未更新，不推断已弃维护。|
|[DeepEyes 11d20c6](https://github.com/Visual-Agent/DeepEyes/tree/11d20c6be32b2cf62c914e0c73a06db2f9a7e3a1)|2025-11-14|公开 verl 派生代码、训练与评估入口；复现需固定其依赖，不能直接假设与当前 verl 兼容。|
|[Pixel-Reasoner a3a6c3a](https://github.com/TIGER-AI-Lab/Pixel-Reasoner/tree/a3a6c3a557a87d89ffaec825bd8c8d09b719fb97)|2025-11-06|有 instruction_tuning 和 OpenRLHF 派生 curiosity_driven_rl；近一年未更新。|
|[UI-TARS 582f3a7](https://github.com/bytedance/ui-tars/tree/582f3a7ea5d285ee8ed9e2e84048d1ab01453c49)|2025-09-05|项目发布仓库；不据此认定 UI-TARS-2 的完整训练环境已开源。|
|[AndroidWorld 55ddaf5](https://github.com/google-research/android_world/tree/55ddaf5edc6f6c25673aed343907d5b9dca66f84)|2026-10-23|近期有提交，真实 emulator 依赖仍需现场验证。|
|[OSWorld 044bc33](https://github.com/xlang-ai/OSWorld/tree/044bc33901cb893808e3f91ebc9a17ed8e54b44c)|2026-10-24|近期有提交；新旧 task / evaluator 版本需固定，不能混报历史分数。|
|[VisualWebArena 89f5af2](https://github.com/web-arena-x/visualwebarena/tree/89f5af29305c3d1e9f97ce4421462060a70c9a03)|2024-11-09|本仓库长时间未更新；网站镜像和环境依赖是复现风险，不能据此否认其他分支 / 生态活动。|
|[WebAgent-R1 354f5c1](https://github.com/weizhepei/WebAgent-R1/tree/354f5c18d4931941165ca3399b5a64e816b3295f)|2025-11-04|有文本网页 RL 代码，近一年无默认分支更新。|
|[MLLM-Reward-Hacking ab6d969](https://github.com/Theodyy/MLLM-Reward-Hacking/tree/ab6d969efabd9b2989bd69ccb490748d1b611542)|2026-08-01|有对应研究仓库；本次未逐项复现其 judge / 数据处理。|

其中 Gym-V 的 [core.py](https://github.com/ModalMinds/gym-v/blob/d47a0227df17a59360e5d613adae9e8a77a8ba83/gym_v/core.py) 暴露 `reset(seed, options)`、`step`、`render` 及 wrapper；这只保证接口存在，**不保证所有环境从同一 seed 完全重放，更不保证任意中间状态可克隆**。若首实验需要反事实分支，应选少量环境，先实现外部状态适配或 seed + 动作前缀重放，并核对环境状态、随机数状态和观察一致性。

## 7. 对我们意味着什么

|路线|现有代表已解决的部分|还值得查的窄问题|第一步的判断|
|---|---|---|---|
|观察与信用的受控诊断|Gym-V 使观察条件可改变；ICA / TACO / CE-GRPO 已做细粒度信用|相同可见输入对应不同隐藏状态时，步骤价值估计是否混淆；状态匹配后是否还有收益|**[推断] 优先**：Qwen2.5-VL-7B + verl、两个程序化视觉环境，先做诊断，不急于训练新 reward model。|
|多模态 rollout 一致性与恢复|DART 解耦与 TIS 已成立；视觉 processor 和环境仍需同步|记录观察指纹、行为概率、版本与恢复语义，是否降低错误更新；收益是否只是修 bug|**[推断] 作为同一实验的系统底座**；没有统计上显著的故障或成本差，就不包装成算法论文。|
|视觉 verifier 的对抗校验|已有 VQA hacking 和 GUI 噪声校正|终局截图不可辨别但系统状态可辨别的失败，如何发现并选择性调用程序检查|**[推断] 适合环境方向**；先做独立检查器，不以自己的 judge 给自己的方法打分。|
|具身 / 世界模型迁移|SimpleVLA-RL 可在现成 SFT 起点做仿真 RL|模型想象中的可行与真实环境成功是否分离；收益来自探索还是模型漏洞|**[大胆设想] 后续迁移**；先借现有任务和 checkpoint，不同时开发世界模型、VLA RL 和新 simulator。|

这份调研改变的判断是：多模态 agent RL 已经有完整训练闭环、工具级信用、视觉 token 信用和奖励校正；不能再把它概括成“文本 GRPO 加张图，还没人做好”。**[推断]** 对本项目最有辨识度的切口，是用可恢复、可控制观察的环境测清信用信号的含义，并以相同总采样成本比较改进；GUI 和机器人作为后续外部有效性检验，能保留用户已有 verifier / credit assignment 经验，也避免一次承担数套环境的维护负担。
