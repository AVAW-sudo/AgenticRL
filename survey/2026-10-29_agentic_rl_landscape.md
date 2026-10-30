# Agentic RL 技术版图：八个问题与十一组团队

日期：2026-10-29。工单：M0.0-01。要回答的问题：哪些算法与系统选择已经有公开证据，哪些仍有研究空间；我们应在哪个可以被小规模实验证伪的环节开始。

**先给判断：[推断] 2025～2026 年的变化不是从 GRPO 换成另一个缩写，而是从“给回答打分”走向“维护能持续产生可信学习信号的交互系统”。** 长程 agent 同时改变采样分布、训练上下文和奖励含义。提高 token/s 而丢掉慢任务、把工具错误当失败、训练时重建了不同的输入，都可能让曲线更好看、模型却没有学到目标能力。下文保留用户的八问，把它们串成“有效数据从哪里来 → 更新是否可信 → 成功如何定义”的链条。

证据标记：**[证据]** 为本次读到的论文正文、官方代码文档中的陈述或作者报告的实验；不代表独立复现。**[推断]** 为据此作出的判断；**[大胆设想]** 为待检验方案。检索截至上述日期，以能核对技术细节的代表报告为准，**不是各团队最新模型排行榜，也不声称穷尽 2026 年工作**。团队表的“未公开”具体指本次所列一手材料没有公开该项，不能解读为该团队没有此能力。论文阅读范围、版本、作者与项目入口在文末；数字均来自原报告，没有运行训练。

## 0. 先分清三个容易混在一起的量

[证据] AReaL 的 staleness（数据陈旧度）是生成与更新的版本差；T1 则明确区分版本差和同版本的实现差。slime 官方文档还区分实际采样分布、更新前 trainer 分布、当前 trainer 分布。[AReaL §4–5](https://arxiv.org/html/2505.24298v1)、[T1 附录12](https://arxiv.org/html/2609.11042v1)、[slime 推导](https://thudm.github.io/slime/advanced/policy-mismatch.html)。

|量|它回答什么|应保存的证据|不能靠什么自动解决|
|---|---|---|---|
|参数版本差|采样后策略更新了多少|每个生成片段的版本、实际采样 log probability（对数概率）|只换成同一推理引擎|
|同版本执行差|同一权重为何算出不同概率|原 token IDs、mask、采样设置、router 路径、相同输入下的概率对照|只把队列长度调小|
|环境与观测变化|这个动作实际看到了什么、执行后发生了什么|环境版本、时间戳、工具返回、状态快照、错误类型|只做 importance sampling（重要性采样）|

第三行及保存建议是[推断]：对不同输入计算的概率比，不会凭空补回被丢弃的屏幕、工具结果或历史。也因此，下面的“异步”至少要分为模型请求异步、环境请求异步、rollout 与更新异步，不能只用一个勾来表示。

## 1. 系统架构：colocated 还是 disaggregated

### 问题拆解

Colocated（训练与生成共用 GPU）节省模型副本和固定切卡成本，却要在训练、生成之间切换；disaggregated（独立 GPU 池）可以重叠计算，却要承担权重同步、流量控制和闲置池的成本。[推断] 对我们更实际的问题是：一轮耗时究竟卡在模型 decode、视觉 prefill、环境执行，还是奖励计算，而不是先选一个架构标签。逻辑上把 agent 与 trainer 解耦，也不等于物理上必须分 GPU。[HybridFlow](https://arxiv.org/abs/2409.19256)、[AReaL §3–7](https://arxiv.org/html/2505.24298v1)。

### 主流解法流派

- **共享资源、阶段切换：** 同一批资源执行不同模型角色，减少内存和设备浪费；适合先建立可复现基线。HybridFlow 的 hybrid 指控制流组织，并非“所有实验都 colocated”。
- **生成与更新分池：** producer–consumer（生产者–消费者）队列连接两边，调节采样并发、更新速度和权重发布频率。
- **进一步拆环境与 grader：** agent harness（工具、上下文与控制循环）单独运行，模型经 endpoint/gateway 服务。环境与 grader 可成为独立瓶颈，不能只优化 GPU。

上述前两类见 [HybridFlow](https://arxiv.org/abs/2409.19256) 与 [AReaL](https://arxiv.org/html/2505.24298v1)；第三类见 [GLM-5 §4.1](https://arxiv.org/html/2602.15763v1)。适用性判断为[推断]。

### 代表性做法

[证据] **蚂蚁 AReaL** 在数学/代码的 1.5B～32B 模型上使用独立生成与训练设备，实验采用 3:1 设备比例，报告最高 2.57× 吞吐提升；这来自大集群和特定长序列设置，不能外推为我们 4～8 卡 GUI 训练的收益。[AReaL §7](https://arxiv.org/html/2505.24298v1)。**智谱 GLM-5** 的 agent RL 明确把训练和推理部署在不同 GPU，任务服务向统一 orchestrator 注册，并报告超过 1,000 并发 rollouts；同一报告的 reasoning RL 则是另一套同步 recipe，不能合并成一行“GLM 全异步”。[GLM-5 §3.2、§4.1](https://arxiv.org/html/2602.15763v1)。

## 2. Rollout：同步、异步、partial rollout 与长尾

### 问题拆解

同步批次等最慢轨迹；长程 agent 还会等编译、网页、模拟器。Partial rollout（暂停并续接未完成轨迹）有两种不同实现：续接时换新权重，或给旧权重保留生成实例。[推断] 只有前者必然使一条轨迹跨版本；后者主要增加模型副本成本。无论哪种，都要说明截断轨迹的奖励是否已经可得，不能把“保存半条轨迹”写成“可以马上进行正确的终局 RL 更新”。[Ring-1T §2.3.3](https://arxiv.org/html/2510.18855v1)、[LongCat-2601 §3.2](https://arxiv.org/html/2601.16725v2)。

### 主流解法流派

1. **同步 + 动态 batching：** 先减少批内 padding、空转与重复前缀，但更新边界仍有 barrier（同步屏障）。
2. **有界异步：** 完成即入队，限制版本差；在效率与统计偏差之间取舍。
3. **可中断续接：** 根据 token 预算暂停长回答，后续继续；必须保存生成概率与必要状态。
4. **多版本流式生成：** 保留若干 policy versions，让不同轨迹各自完成，避免强行更换其行为策略。

这些机制可组合；依据分别来自 [AReaL](https://arxiv.org/html/2505.24298v1)、[Ring-1T](https://arxiv.org/html/2510.18855v1)、[LongCat-2601](https://arxiv.org/html/2601.16725v2)。

### 代表性做法

[证据] **阶跃 Step 3.5 Flash** 的搜索 agent 分析发现约 5% 样本占约 80% 生成成本，转向 FullyAsync，并让同一会话粘在同一节点复用 KV cache；作者报告约 10× 整体效率提升，属于该 pipeline 的组合收益。[Step §D.2.4](https://arxiv.org/html/2602.10604v1)。**MiniMax-M2/Forge** 采用 windowed FIFO：窗口内取已完成轨迹，窗口外保序，例子为窗口大小 `0.3N`；它直接承认“先完成先训练”会偏向短、容易任务。[M2 §6.2.4](https://arxiv.org/html/2605.26494v1)。[推断] 因而我们必须同时画出吞吐和训练任务分布，不能只报平均 GPU 利用率。

## 3. Staleness 与 off-policy：到底允许偏离多远

### 问题拆解

Off-policy（用不同于当前策略的数据更新）可能来自异步，也可能仅来自同一大 batch 内多次更新。版本差只是代理指标：同样落后四步，学习率、任务域与轨迹长度不同，概率偏移可能完全不同。[DeepSeek-V3.2 §3.1](https://arxiv.org/html/2512.02556v1)。[推断] 淘汰过旧样本又会优先丢掉慢环境、难任务；稳定性过滤本身也是数据选择器。

### 主流解法流派

- **限制供需与版本差：** 通过队列、生成并发、权重同步频率控制陈旧度。
- **校正概率权重：** 对真正的 behavior policy（行为策略）记录概率，使用重要性比；截断降低方差，同时引入偏差。
- **拒绝偏离太大的 token / sequence：** IcePop、MIS-PO、off-policy sequence masking 在不同单位上屏蔽样本；它们的筛选对象和条件不同。
- **拆开两种 ratio：** 当前策略相对旧 trainer 的更新 ratio，与旧 trainer 相对实际 sampler 的执行差 ratio，各有用途。

依据见 [AReaL §4–5](https://arxiv.org/html/2505.24298v1)、[Ring-1T §2.3.2](https://arxiv.org/html/2510.18855v1)、[Step §5.2.1](https://arxiv.org/html/2602.10604v1)、[slime 文档](https://thudm.github.io/slime/advanced/policy-mismatch.html)。[推断] 这些都不是“任意旧经验可无偏复用”的保证，token ratio 也不会自动修复前缀分布或环境变化。

### 代表性做法

[证据] **AReaL** 在最大 staleness 4 的消融中，AIME24 从未用 decoupled objective 的 23.3 到使用后的 42.2；同表同步 oracle 为 42.0，说明算法和调度必须一起看。[AReaL 表2](https://arxiv.org/html/2505.24298v1)。**小米 MiMo-V2.6** 公开 recipe 为异步 partial rollout、staleness 4，使用采样时保存的逐 token 概率，续接后不重算旧概率。[MiMo §5.1](https://arxiv.org/html/2610.11959v1)。**DeepSeek-V3.2** 仅屏蔽高偏移且 advantage 为负的序列，不能概括成所有大 KL 样本都丢弃。[V3.2 §3.1](https://arxiv.org/html/2512.02556v1)。

## 4. 训推不一致：同一 checkpoint 不等于同一策略

### 问题拆解

权重相同，attention kernel、batch shape、精度、MoE router（专家路由）、采样截断、重分词仍可不同。错误有两类：可以通过数据契约消除的 token/输入错位，以及数值路径引入的概率差。[R3](https://arxiv.org/abs/2510.11370)、[T1 §4、附录12](https://arxiv.org/html/2609.11042v1)。[推断] 在多模态中，还应固定图像 bytes、resize/crop、帧采样及视觉 token 对齐；不能先把所有误差交给 loss 的 clipping。

### 主流解法流派

- **先对齐输入与执行：** TITO（token-in-token-out，保留原始 token 流）避免 text 往返后的重分词；R3 回放 rollout 的专家选择；采样 mask 回放使 action support（动作支持集）一致。
- **再校正剩余差异：** TIS（截断重要性采样）压低极端比值，IcePop 直接屏蔽区间外贡献。两者不能互称。
- **调整精度路径：** 低精度 rollout 要核对量化权重及归一化，不能仅以“训练 BF16、推理 FP8/FP4 可用”作为正确性证据。

对应证据：[GLM-5 §4.1.2](https://arxiv.org/html/2602.15763v1)、[DeepSeek-V3.2 §3.1](https://arxiv.org/html/2512.02556v1)、[slime 文档](https://thudm.github.io/slime/advanced/policy-mismatch.html)、[MiMo §6.4](https://arxiv.org/html/2610.11959v1)。

### 代表性做法

[证据] **腾讯 Hy Frontier 等团队的终端 agent T1** 报告 TITO+R3 把 train–inference log-probability 差从 0.021 降到 0.013，loss 区域 token drift 为零；这不是所有数值误差归零。[T1](https://arxiv.org/abs/2609.11042)。**小米 R3** 从源头回放专家；**RDC** 则提出反证方向：陈旧路由回放可能漏掉当前 router 选中专家的梯度，改为按路由漂移筛序列。RDC 本次只读摘要，其异步数学实验报告比 R3 高 4.5 个百分点，但未审计实验细节，不能据此宣布 R3 失效。[R3](https://arxiv.org/abs/2510.11370)、[RDC](https://arxiv.org/abs/2610.21682)。

[推断] 我们应把“同版本、同输入”的一致性测试放在 RL 之前；修输入错位与设计容忍陈旧策略的算法，是不同贡献。

## 5. 优化粒度和算法：不只是换 advantage estimator

### 问题拆解

用户关于优势估计的判断抓住了 PPO/GRPO 的关键差别，但不是全部。至少还有四个轴：**baseline 怎么来、importance ratio 在哪个粒度上、哪里 clip/mask、loss 怎样按 token/turn/trajectory 加权**。[GSPO §2–4](https://arxiv.org/html/2507.18071v1)、[DAPO §3](https://arxiv.org/html/2503.14476v1)。[推断] 一条轨迹上 token 很多，不能据此声称有很多独立监督；同一终局 advantage 广播到全程仍是粗信用分配。

### 主流解法流派

|方法|核心改变|没有自动解决的问题|
|---|---|---|
|PPO + critic / GAE|学习 value baseline，按时间传播 TD 残差|critic 的成本、校准、分布漂移|
|GRPO|同一 prompt 的多条回答做组内基线，常将结果 advantage 广播到回答|全同奖励组没有区分信号；组采样消耗长轨迹预算|
|DAPO|clip-higher、动态采样、token 级聚合、过长奖励处理|不是逐步骤因果 credit，也不消除 verifier 错误|
|GSPO|长度归一化的 sequence likelihood ratio，序列级 clipping|归一化后是实用 surrogate，不等于完整轨迹无偏 IS；未定位错误步骤|
|CISPO|截断并 detach importance weight，再乘 log-policy gradient|clip 的是权重，不等同 PPO 的 min-surrogate 截断；仍依赖奖励质量|
|IcePop / MIS-PO 等|屏蔽异常概率比，粒度可为 token、序列|丢掉的数据是否系统性更难、是否改变训练目标|

各行来源：[PPO](https://arxiv.org/abs/1707.06347)、[DeepSeekMath](https://arxiv.org/abs/2402.03300)、[DAPO](https://arxiv.org/html/2503.14476v1)、[GSPO](https://arxiv.org/html/2507.18071v1)、[M2 §6.1.4](https://arxiv.org/html/2605.26494v1)、[Ring-1T](https://arxiv.org/html/2510.18855v1)、[Step](https://arxiv.org/html/2602.10604v1)。第三列为[推断]。

### 代表性做法

[证据] **字节/清华 DAPO** 用 Qwen2.5-32B 在 AIME2024 达到 50 分，释放 DAPO-Math-17k 与 verl 实现；这是数学推理证据，不能推成 GUI agent 的算法排名。[DAPO](https://arxiv.org/abs/2503.14476)。**Qwen GSPO** 重点是 sequence ratio 和 MoE 稳定性；其 GSPO-token 另允许 token 级 advantage，说明“序列 ratio”和“逐步 advantage”并不矛盾。[GSPO §4.3](https://arxiv.org/html/2507.18071v1)。**MiniMax-M2** 则继续使用 CISPO，结合 reward-to-go。**Step** 的 MIS-PO 对比把 GSPO 放进 actor-critic 设置；不能把该结果说成复现了所有原版 GSPO 条件。[M2](https://arxiv.org/html/2605.26494v1)、[Step 附录D](https://arxiv.org/html/2602.10604v1)。

## 6. 稀疏奖励与信用分配：成功可验证，贡献仍难定位

### 问题拆解

需要区分三件事：获得正样本、让部分完成也有等级信号、把结果归因到具体决定。前两者有帮助，却不自动完成第三者。尤其 agent 会先犯错再修复，不能把中途“不像正确解”的步骤全部罚掉。[推断，依据下述工作]

### 主流解法流派

- **Outcome + group baseline：** 实现简单，依赖同任务多样化探索；全失败时信号弱。
- **Value / actor-critic：** 从经验预测后续收益，换取重复 rollout 的节省，同时承担 critic 偏差。
- **可执行分项 verifier：** 最终结果拆成若干断言，使未完整成功的轨迹可排序；若仍仅终局打分，不能称为逐时刻密集奖励。
- **Process / segment reward：** 对格式、局部行为或可验证子目标给额外反馈；需要检查这些代理目标会不会和最终完成冲突。

出处：[DeepSeekMath](https://arxiv.org/abs/2402.03300)、[T1 §5、§9](https://arxiv.org/html/2609.11042v1)、[M2 §6.1.5](https://arxiv.org/html/2605.26494v1)。

### 代表性做法

[证据] **T1** 的“dense verification”具体是通过断言数 `P/20`，并非 `P/总断言数`，reward 仍放在 trajectory chunk 的最后 response token，未加入逐 turn 奖励，经 PPO/GAE 传播。报告中 SFT checkpoint 49.4% 经三个 epochs 的 PPO 训练，到 Terminal-Bench 2.1 上报告的峰值 64.0%；总提升不能全归因于 reward，因为系统、数据、SFT 均在配方内。它还明确报告 critic 校准改善不保证 policy 改善。[T1 §4.5、§5、§6、§9](https://arxiv.org/html/2609.11042v1)。

[推断] 可验证子目标与用户 AutoCredit 的局部惩罚经验相近，但新问题应是“有因果含义、不会奖励重复操作的步骤信用”，而不是“给 agent 增加一个 dense reward”。**[大胆设想]** 在可快照环境中，对同一状态做最小动作干预，评估局部 verifier 变化是否预测最终成功；只有通过这个审计，再把它作为 shaping（奖励塑形）信号。详见[候选方向](2026-10-29_directions.md)。

## 7. Reward hacking：验证器也属于训练系统

### 问题拆解

Reward hacking（钻奖励空子）至少包括利用评测程序、找到泄漏答案、迎合 judge、满足惩罚但不完成任务。执行成功与任务成功也不同：进程返回 0，不代表代码或界面达标。[MiMo §4.2.6](https://arxiv.org/html/2610.11959v1)。[推断] “规则奖励比模型 judge 可靠”只在规则覆盖目标且不受 agent 篡改时成立。

### 主流解法流派

1. **隔离与独立验证：** evaluator 不在可改工作区，隐藏测试与参考答案；任务环境的依赖、历史、缓存也要查。
2. **独立保留真实成功指标：** shaping、长度、风格、速度与主成功率分开记录，避免代理分数上升掩盖退化。
3. **对抗审计：** 以专门 hack policy/agent 找漏洞，修环境后重测；持续抽查高分异常轨迹。
4. **多证据 grader：** 规则、执行结果、视觉、人工/模型复核各自负责能验证的部分，不靠简单多数票制造“真值”。

第一、三类有 [MiMo](https://arxiv.org/html/2610.11959v1) 的具体实现；多层 artifact 检查见 [M2 §4.2](https://arxiv.org/html/2605.26494v1)。第二类及适用条件是[推断/建议]。

### 代表性做法

[证据] **MiMo-V2.6** 公开了通过安装新版包、读取上游修复等绕过历史仓库修复任务的案例，并采用环境清理、网络隔离、hack agent、训练中审计；报告未给出可移植到其他环境的通用“防 hacking 成功率”。[MiMo §4.2.6](https://arxiv.org/html/2610.11959v1)。**T1** 把奖励可利用性和数据筛选绑在一起，并观察到 verifier 粒度与任务分布影响学习。[T1 §5.4](https://arxiv.org/html/2609.11042v1)。

[推断] 对我们，应主动纳入“不动”“重复满足同一断言”“改显示不改后台状态”“表面修好却破坏别处”等负对照。局部惩罚与增量奖励都可能被投机利用；有 verifier 不等于 verifier 已正确。

## 8. Sandbox、环境噪音和长程上下文

### 问题拆解

Sandbox（隔离执行环境）不是训练外的工具，它决定可执行动作与奖励可信度。上下文压缩同样改变 policy 的观测；如果训练只看完整历史而部署时频繁摘要，环境已经不同。[M2 §6.1.2](https://arxiv.org/html/2605.26494v1)、[LongCat §3.3.2](https://arxiv.org/html/2601.16725v2)。[推断] POMDP（部分可观测决策过程）是多数真实 agent 的合适建模视角，但“context 不是世界”不等于所有任务都严格非 Markov：如果 context 已包含充分状态，或把完整历史作为状态，建模会改变。关键是验证它遗漏了哪些会影响下一步结果的信息。

### 主流解法流派

- **可复位真实环境：** 容器/VM/浏览器/模拟器，固定依赖与任务状态；代价是启动、资源和故障处理。
- **可执行合成环境：** 自动生成工具、数据库和任务，再用测试验证；可规模化，但须另测真实迁移。
- **上下文控制：** 保留必要 thinking、删除历史工具输出、摘要、reset、子 agent 分工；各自有信息损失及额外采样成本。
- **噪声建模：** 训练时加入工具与环境的不完善；区分可恢复故障、任务失败、无效样本。

依据：[DeepSeek-V3.2 §3.2](https://arxiv.org/html/2512.02556v1)、[LongCat §3.1、§3.3](https://arxiv.org/html/2601.16725v2)。最后一句的错误分类为[推断/建议]。

### 代表性做法

[证据] **LongCat-2601** 公开超过 10,000 环境、20 多个域，训练同时处理域混合与异步供给；上下文采用摘要与 reset 组合，报告的 80K 触发阈值只属于其配置。[LongCat §3](https://arxiv.org/html/2601.16725v2)。**Kimi K2.5** 将 text–vision RL 与 parallel-agent RL 放入统一环境，后者用关键路径长度约束并行工作；这里的并行 agent 不是训练流水线异步。[K2.5 §3、§4.4、附录D](https://arxiv.org/html/2602.02276v1)。[推断] 我们更应该先固定一个 harness 和可控环境，测清恢复与记忆，再讨论扩到成千环境。

## 9. 十一组团队横向比较

以下是一手技术配方的比较，不把同公司不同系统互相代入。尤其 **AReaL ≠ 每个 Ling 配方，verl ≠ 所有 Seed 模型，UniRL ≠ 全部 Hunyuan 训练细节**。小米主用 V2.6；其他选择技术披露较完整、能对应八问的版本。这里重复出现的机制，其原理、数字与局限以上文为准。

|团队 / 代表版本|架构（训练–推理）|rollout 方式|staleness 控制|训推一致|策略优化|奖励与环境|
|---|---|---|---|---|---|---|
|小米 MiMo-V2.6 [S1]|Megatron + SGLang；控制/数据面分离，GPU 物理配比未公开|异步 partial rollout|上限配置 4；保留生成时概率|QDQ、R3、top-p candidate replay|GRPO 系，逐 token ratio + 分向 mask；prompt-mean|多 harness；groupwise grader；多层防 hacking|
|DeepSeek V3.2 [S2]|具体物理布局未公开|大 batch 分 minibatch 更新；跨池调度未公开|负 advantage 高偏移序列 mask；固定上限未公开|Keep Routing、Keep Sampling Mask|扩展 GRPO|代码/搜索/通用工具合成任务；规则与模型反馈|
|Moonshot Kimi K2.5 [S3]|编码器解耦公开；RL GPU 池布局未公开|多轮统一环境；更新同步/异步细节未公开|token 偏移 masking；版本阈值未公开|对框架差异做 token 级处理；完整数值路径未公开|组基线 + token clipping；PARL 用于 agent swarm|可验证 outcome、视觉 task reward、GRM、预算控制|
|智谱 GLM-5 agent 阶段 [S4]|训练和推理分 GPU；slime + task services|全异步；reasoning 阶段另有同步配方|周期发布权重；双侧 token mask；过滤异常样本|TITO；reasoning 阶段 IcePop|group-wise agent objective；直接 rollout ratio|可验证 SWE/terminal、搜索、artifact tasks|
|阿里 Qwen / GSPO [S5]|GSPO 论文未公开 GPU 布局|batch/group；生产异步方式未公开|sequence ratio clipping；版本阈值未公开|通过序列粒度降低异常 token 影响；不等于 bitwise 一致|GSPO、GSPO-token|数学/代码评测；具体 agent 环境在此来源未公开|
|MiniMax M2 / Forge [S6]|training–inference–agent 逻辑解耦；物理配比未公开|异步任务；windowed FIFO|窗口限制顺序偏移；具体版本上限未公开|记录 model-call 边界；完整精度/路由方案未公开|CISPO + reward-to-go|代码、office、web；process、时间、结果组合奖励|
|阶跃 Step 3.5 Flash [S7]|search 使用生成/更新解耦；GPU 配比未公开|FullyAsync + sticky session|披露约 20 步仍稳定的观察；不是通用推荐阈值|token 与 trajectory mismatch filtering|MIS-PO / actor-critic；搜索另报告 TIS|STEM verifier、代码 sandbox、搜索|
|美团 LongCat-2601 [S8]|DORA 多版本 producer–consumer；可弹性供给|流式异步，多旧版本继续生成|SampleQueue；限制旧模型新请求|该报告未公开完整跨引擎数值对齐方案|GRPO 类（§3.3.1）；域专家训练后融合|20+ 域、10k+ 合成环境；噪声训练、摘要/reset|
|蚂蚁 Ling / Ring-1T [S9]|ASystem：Hybrid Runtime + ASandbox + AReaL；物理配比未公开|C3PO++ 按 token 预算暂停/续接|跨版本 buffer；完整统一上限未公开|IcePop 双侧校正与 mask|GRPO 变体 + IcePop|数学、代码、逻辑等 verifiable tasks；ASandbox|
|字节 Seed / DAPO [S10]|基于 verl；生产物理布局未公开|论文 batch-based 动态采样；并非 Seed1.8 实现声明|多次更新的 ratio；异步阈值未公开|DAPO 原文未给现代 TITO/R3 配方|DAPO 四项改进|DAPO-Math-17k、规则答案奖励；Seed1.8 另有 GUI 能力报告，未披露对应 RL recipe|
|腾讯 Hy Frontier 等 / 终端 agent T1 [S11]|训练和推理设备分离|生产为 one-step-ahead；未用无限陈旧全异步|生产版本差固定 1，单请求不跨版本|TITO + R3；同版本 old-policy 重算|PPO + full-size critic / GAE|T1-15k，终局 assertion count；真实 shell sandbox|

[推断] 这张表不能排“谁的算法更强”：模型、任务、harness、精度和数据量都不同。它更适合查漏：一篇只写算法而没有生成分布、奖励契约、失败样本策略的论文，不够支持可复现实验。

## 10. 路线抽象与尚未解决的问题

|路线|代表工作|已经解决了什么|仍需回答|
|---|---|---|---|
|组比较 + 可验证 outcome|DAPO、GSPO|降低 critic 负担，建立可复现数学/代码 RL recipe|长程任务组成本高，不能精确定位关键决定|
|异步 + 偏移控制|AReaL、GLM-5、DORA、Forge|减少长尾等待，允许环境、生成、更新重叠|过滤与调度引入的任务分布偏移如何量化|
|执行一致性优先|R3、TITO、sampling replay|减少同输入同权重却不同概率的系统误差|多模态输入、动态上下文、低精度混合时的可审计契约|
|分项验证 + value / process feedback|T1、MiniMax-M2|让部分完成可学习，缓解只有全成全败的信号|局部反馈是否具有因果性、是否奖励重复/不作为|
|环境与 harness 扩展|LongCat、MiMo、Kimi|增加任务类型、交互方式和可验证反馈来源|换环境和换视觉呈现时，能力是否真实迁移|

上表前两列及“已解决”是前述证据的压缩；最后一列为[推断]，只表示本次证据没有充分回答，不表示全球无人研究。

**最值得进入下一阶段的三个问题：[推断]**

1. **数据选择是否偷偷改变了任务。** 在异步 GUI 环境里，慢样本可能意味着复杂视觉、恢复过程或长工具等待；应控制同一任务分布比较调度策略，而不是把短任务多跑算成算法收益。Forge 已做窗口 FIFO，因此只重写队列没有足够新意。
2. **“更密的奖励”是否真的更懂贡献。** T1 已给出终局分项验证，M2 已有 process reward。可做的是验证局部 credit 在可恢复错误、观测噪声、部分成功场景是否仍正确，尤其通过干预而非 judge 自信度证明。
3. **何时值得为可信数据多花一次环境执行。** 用重复执行/独立 verifier 区分环境故障和策略错误，再决定重试、拒绝还是学习；报告成功率与有效更新/GPU-hour。预算分配应由信号质量驱动，而非只按 token 长度。

**对我们意味着什么：** 第一里程碑应限定一个开源 VLM、一个可重置 GUI/网页环境、一个可信终局 checker。先把 token、视觉输入、动作、状态变化、奖励及版本串成一条能回放的证据链，再做一个奖励/信用或调度干预。这样能学到算法与 infra 的接口，也有机会产出可证伪的研究，而不是半年同时重做四个训练框架。具体实验与放弃条件见[方向建议](2026-10-29_directions.md)，多模态差异见[多模态调研](2026-10-29_multimodal_agent_rl.md)，框架选型见[框架调研](2026-10-29_rl_frameworks.md)。

## 11. 主要来源、阅读深度与证据边界

以下列出前三位作者；带集体署名的论文保留团队名，并列前三位个人作者。项目链接只说明官方发布入口，**不把模型权重开源等同完整训练代码开源**；仓库维护日期与实现核查统一见框架文件。本次阅读均为定向阅读相关正文，不声称逐页精读整篇。

|编号|论文信息与链接|本次阅读 / 代码或项目 / 对解释的限制|
|---|---|---|
|S1|Xiaomi LLM-Core Team；Zongming Qiao、Ziyue Hua、Zirui Ou 等，2026-10，**MiMo-V2.6**，[arXiv:2610.11959](https://arxiv.org/abs/2610.11959)|读 §4–6；[官方项目](https://mimo.xiaomi.com/mimo-v2-6)。混合 agent 任务，GRPO 系；公开 1568 prompts×16 rollouts。训练基础设施规模不能当我们可复现预算。|
|S2|DeepSeek-AI；Aixin Liu、Aoxue Mei、Bangcai Lin 等，2025-12，**DeepSeek-V3.2**，[arXiv:2512.02556](https://arxiv.org/abs/2512.02556)|读 §3；[官方权重/报告](https://huggingface.co/deepseek-ai/DeepSeek-V3.2)。混合领域 GRPO、合成 agent 任务；未把总 benchmark 提升归因于某个稳定技巧。|
|S3|Kimi Team；Tongtong Bai、Yifan Bai、Yiping Bao 等，2026-02，**Kimi K2.5**，[arXiv:2602.02276](https://arxiv.org/abs/2602.02276)|读 v1 §3、§4.4、附录D；[官方项目](https://github.com/MoonshotAI/Kimi-K2.5)。text–vision joint RL、PARL；并行 agent 与异步 trainer 分开解释。摘要页已有 v2，本表明确依赖所读 v1。|
|S4|GLM-5 Team；Aohan Zeng、Xin Lv、Zhenyu Hou 等，2026-02，**GLM-5**，[arXiv:2602.15763](https://arxiv.org/abs/2602.15763)|读 v1 §3–4；[官方项目](https://github.com/zai-org/GLM-5)。区分同步 reasoning 与异步 agent 两阶段。公开超过 10k 可验证 coding scenarios，不等于每类任务都开放。|
|S5|Chujie Zheng、Shixuan Liu、Mingze Li 等，2025-07，**GSPO**，[arXiv:2507.18071](https://arxiv.org/abs/2507.18071)|读 v1 §2–5；[Qwen 官方说明](https://qwenlm.github.io/blog/gspo/)。数学/代码与 MoE 消融；不从曲线视觉估算未提供的数字。|
|S6|Aili Chen、Aonian Li、Baichuan Zhou 等，2026-05，**MiniMax-M2 Series**，[arXiv:2605.26494](https://arxiv.org/abs/2605.26494)|读 v1 §4、§6；[官方模型](https://huggingface.co/MiniMaxAI/MiniMax-M2)。CISPO、混合域 agent RL、Forge；本文主用方法与调度设计，不把端到端模型榜分当局部贡献消融。摘要页已有 v2。|
|S7|Ailin Huang、Ang Li、Aobo Kong 等，2026-02，**Step 3.5 Flash**，[arXiv:2602.10604](https://arxiv.org/abs/2602.10604)|读 v1 §5.2、附录D；[官方项目](https://github.com/stepfun-ai/Step-3.5-Flash)。11B active MoE，数学/代码/search；MIS-PO 对照的 GSPO 经过 actor-critic 适配。摘要页已有 v2。|
|S8|Meituan LongCat Team；Anchun Gui、Bei Li、Bingyang Tao 等，2026-01，**LongCat-Flash-Thinking-2601**，[arXiv:2601.16725](https://arxiv.org/abs/2601.16725)|读 v2 §3；[官方项目](https://github.com/meituan-longcat/LongCat-Flash-Thinking-2601)。560B MoE，多域 agent RL；DORA 的生产 2–4× 收益是报告范围，非统一硬件/任务的跨框架结论。|
|S9|Ling Team；Anqi Shen、Baihui Li、Bin Hu 等，2025-10，**Every Step Evolves / Ring-1T**，[arXiv:2510.18855](https://arxiv.org/abs/2510.18855)|读 v1 §2.3–2.5、附录9；[官方模型](https://huggingface.co/inclusionAI/Ring-1T)。数学/代码/逻辑任务；小模型消融中 vanilla 在约180–200步崩溃，IcePop/TIS 均在600步内保持稳定，不能抹掉 TIS 这个有效对照。|
|S10|Qiying Yu、Zheng Zhang、Ruofei Zhu 等，2025-03，**DAPO**，[arXiv:2503.14476](https://arxiv.org/abs/2503.14476)|读 v1 §2–3、实验；[官方项目与数据](https://github.com/BytedTsinghua-SIA/DAPO)。Qwen2.5-32B、数学规则奖励、AIME24=50；不把 DAPO 套成 Seed1.8 的已知 recipe。|
|S11|Junyao Yang、Yucheng Shi、Zhongzhi Li 等，2026-09，**T1**，[arXiv:2609.11042](https://arxiv.org/abs/2609.11042)|读 v1 §4–6、§9、附录12；公开论文为主要入口，完整生产训练代码发布范围未核实。基座为 Qwen3.5-122B-A10B、T1-15k、PPO；此处 T1 是 Tencent Hy Foundation Model Frontier 等参与的终端 agent 研究，不是根据同名 Hunyuan-T1 推理模型推定生产配方。细粒度终局评分不是逐步真值。|
|S12|Wei Fu、Jiaxuan Gao、Xujie Shen 等，2025-05，**AReaL**，[arXiv:2505.24298](https://arxiv.org/abs/2505.24298)|读 v1 §3–7；[官方框架](https://github.com/areal-project/AReaL)。R1-distilled Qwen 1.5B～32B，数学/代码 PPO；最高 2.57× 的范围与消融数字见正文。|
|S13|Wenhan Ma、Hailin Zhang、Liang Zhao 等，2025-10，**Stabilizing MoE RL / R3**，[arXiv:2510.11370](https://arxiv.org/abs/2510.11370)|本次只读摘要，机制另由 S1/S2/S11 正文交叉核对；代码实现入口参见框架文件中的 slime/verl/AReaL。摘要没有足够独立消融数字，本篇未编造。|
|S14|Liangyao Jin、Zhixin Wang、Liming Liu 等，2026-10，**Router Drift Control**，[arXiv:2610.21682](https://arxiv.org/abs/2610.21682)|**只读摘要**；异步数学结果是作者报告、待全文审查。仅用于提示 R3 的偏差边界，不据此换正式算法。代码发布范围未核实。|
|S15|Guangming Sheng、Chi Zhang、Zilingfeng Ye 等，2024-09，**HybridFlow**，[arXiv:2409.19256](https://arxiv.org/abs/2409.19256)|本次只读摘要/框架概述；[verl](https://github.com/verl-project/verl)。引用其控制架构，不据此推定当前所有 agent 路径性能。|
|S16|Zhihong Shao、Peiyi Wang、Qihao Zhu 等，2024-02，**DeepSeekMath**，[arXiv:2402.03300](https://arxiv.org/abs/2402.03300)|本次只读摘要，GRPO 公式由 S5 正文交叉核对；[官方项目](https://github.com/deepseek-ai/DeepSeek-Math)。历史背景，未作为 agent RL 成绩证据。|
|S17|John Schulman、Filip Wolski、Prafulla Dhariwal 等，2017-07，**PPO**，[arXiv:1707.06347](https://arxiv.org/abs/1707.06347)|经典方法背景，公式由 S5/S11 对照；[OpenAI baselines](https://github.com/openai/baselines)。不据经典控制任务结果推断 LLM 最佳算法。|

补充一手来源：[Seed1.8 model card，arXiv:2603.20633](https://arxiv.org/abs/2603.20633)（本次查目录与官方概述，关注功能披露边界）；[slime 的策略梯度与训推一致性文档](https://thudm.github.io/slime/advanced/policy-mismatch.html)（读公式与实现说明，TIS 与 IcePop 的偏差区别）；[DORA，arXiv:2604.26256](https://arxiv.org/abs/2604.26256)（只读摘要，主要技术结论以 S8 正文为依据）。用户收藏的二手综述用于找线索，没有用其转述替代上述一手证据。


[S1]: https://arxiv.org/abs/2610.11959
[S2]: https://arxiv.org/abs/2512.02556
[S3]: https://arxiv.org/abs/2602.02276
[S4]: https://arxiv.org/abs/2602.15763
[S5]: https://arxiv.org/abs/2507.18071
[S6]: https://arxiv.org/abs/2605.26494
[S7]: https://arxiv.org/abs/2602.10604
[S8]: https://arxiv.org/abs/2601.16725
[S9]: https://arxiv.org/abs/2510.18855
[S10]: https://arxiv.org/abs/2503.14476
[S11]: https://arxiv.org/abs/2609.11042
