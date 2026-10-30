# RL 框架：先选可解释的实验闭环，再选扩展能力

日期：2026-10-29（America/Los_Angeles）。工单：M0.0-01。本文只做公开资料和源码阅读，没有安装训练环境、跑模型或测吞吐。

## 要回答的问题与结论

第一项研究该落在哪个框架，才能同时看清 reward、credit assignment（信用分配）、rollout（采样交互轨迹）和系统误差？以及，“支持多模态”“支持异步”到底承诺到哪一层？

**[推断] 首选 verl 的小模型 VLM + AgentLoop 同步基线；问题确实需要异步后，再使用同一版本的 V1 async 路径。** 若首实验明确是有状态游戏，ROLL 已有 Qwen2.5-VL-3B + Sokoban 示例，更适合迅速建立环境对照。若问题明确落在 diffusion / 视频生成 RL，才优先转向 verl-omni 或 UniRL。以下给出证据与适用边界；这不是对框架性能的实测排名。

全文 **[证据]** 指官方文档、固定提交源码或论文陈述；**[推断]** 是据此作出的选择；**[大胆设想]** 是需要实验验证的研究主张。官方 recipe 可运行是作者声明，不等于本项目已复现。“未公开”在表中指本次已检索公开来源未提供充分信息，不断言能力不存在。

## 1. 先分开四个经常混淆的层次

- **请求异步**：同一批里多个 agent 在等工具时，推理服务器继续服务别的请求。整批完成后仍可同步训练。verl 的 AgentLoop 文档明确区分协程并发与完整 batch 的训练边界。[AgentLoop 设计](https://verl.readthedocs.io/en/latest/advance/agent_loop.html)
- **训练异步**：采样与更新并行，必须管理行为策略与更新策略的版本差。AReaL 把此项与 `max_head_offpolicyness`、decoupled PPO（分离行为策略修正和策略更新约束）联系起来。[AReaL async][A1]
- **partial rollout（保留未完成采样并续跑）**：一次轨迹可能跨权重版本；旧 prefix 的 loss 置零不等于把后续条件分布变回 on-policy。保存文本也不自动保存外部工具的副作用。[slime 调度][S1]
- **多模态输入、生成、环境闭环**：单轮看图答题、生成图片/视频、截图→点击→新截图，是三种不同负载。不能从某个模型类可加载，直接推断其动态多轮图像、失败重试、奖励和异步训练都已打通。[verl 数据接口][V2]、[verl-omni 范围][O0]、[UniRL 环境接口][U2]

**[推断]** 第一轮选型应核查“模型 × 后端 × 精度 × 布局 × 环境 × 算法 × 恢复语义”这个具体组合，而不是把 README 的若干勾号相乘。

## 2. 版本和维护状态：默认分支 HEAD 实查

**[证据]** 本次直接请求 GitHub API 的 `/repos/<owner>/<repo>` 取得默认分支，再请求 `/commits/<default_branch>`，记录 **committer date** 与 SHA；不用仓库 `pushed_at`、搜索引擎抓取日期或 release 日期替代最新提交。下表均为 `main`，API 均返回 `archived=false`。UTC 的 10 月 30 日凌晨仍对应用户时区 10 月 29 日，故保留两种日期。日期代表提交对象时间，不是对维护质量、测试通过或未来活跃度的保证。

|框架与官方仓库|最近提交：用户时区 PDT|原始 UTC 时间|固定提交|维护判断|
|---|---|---|---|---|
|[slime](https://github.com/THUDM/slime)|2026-10-26 20:45|2026-10-27T03:45:38Z|[540ea919](https://github.com/THUDM/slime/commit/540ea919e45b8b929198abce008a103be9cfc779)|未归档；近 30 天内有默认分支提交|
|[verl](https://github.com/verl-project/verl)|2026-10-29 20:10|2026-10-30T03:10:11Z|[321e4e45](https://github.com/verl-project/verl/commit/321e4e450fcfc47a3491c946cd01dacd9ea7281a)|未归档；近 30 天内有默认分支提交|
|[verl-omni](https://github.com/verl-project/verl-omni)|2026-10-29 23:08|2026-10-30T06:08:00Z|[d89d8ec2](https://github.com/verl-project/verl-omni/commit/d89d8ec2fc3a73e277c3f95b4c91fa6f67781502)|未归档；近 30 天内有默认分支提交|
|[UniRL](https://github.com/Tencent-Hunyuan/UniRL)|2026-10-28 23:15|2026-10-29T06:15:03Z|[5d1da78d](https://github.com/Tencent-Hunyuan/UniRL/commit/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8)|未归档；近 30 天内有默认分支提交|
|[AReaL](https://github.com/areal-project/AReaL)|2026-10-29 20:32|2026-10-30T03:32:48Z|[d25f2929](https://github.com/areal-project/AReaL/commit/d25f2929b2a1e962e9d366717fbf872ab46a4997)|未归档；近 30 天内有默认分支提交|
|[ROLL](https://github.com/alibaba/ROLL)|2026-10-18 18:38|2026-10-19T01:38:35Z|[d3506ea9](https://github.com/alibaba/ROLL/commit/d3506ea9e280ae720fb74df9f82db6efac1c72d5)|未归档；近 30 天内有默认分支提交|
|[SkyRL](https://github.com/NovaSky-AI/SkyRL)|2026-10-29 21:14|2026-10-30T04:14:21Z|[3d69770c](https://github.com/NovaSky-AI/SkyRL/commit/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c)|未归档；近 30 天内有默认分支提交|
|[rLLM](https://github.com/rllm-org/rllm)|2026-10-08 18:22|2026-10-09T01:22:20Z|[4e828c81](https://github.com/rllm-org/rllm/commit/4e828c81680e5a85b638ceedeaf09d1e90109ca8)|未归档；近 30 天内有默认分支提交|

**[证据]** 仓库原有组织名可能变化：当前 verl 的官方位置是 `verl-project/verl`，AReaL 是 `areal-project/AReaL`，SkyRL 是 `NovaSky-AI/SkyRL`。本文所有源码判断固定到上表 SHA，而不是随 `main` 漂移。[仓库 API](https://api.github.com/repos/verl-project/verl)、[AReaL API](https://api.github.com/repos/areal-project/AReaL)、[SkyRL API](https://api.github.com/repos/NovaSky-AI/SkyRL)

## 3. 用户六个角度：模型、布局、精度、训推一致、引擎、启动

为避免九列挤在一张表，六个角度拆成两张表，环境与异步另列。每行中的能力只覆盖所引文档/recipe；“支持”均为 **[证据]**，并非我们验收结论。BF16 是 bfloat16，FP8 是 8 位浮点；FSDP 是全分片数据并行；MoE 是混合专家模型。

|框架|模型与训练后端|训推布局|精度：已核实的具体路径|
|---|---|---|---|
|slime|Qwen、GLM、DeepSeek 等；核心连接 Megatron 与 SGLang。[S0]|同卡分时或分卡；同步、partial、fully async 分别配置。[S1]|文档将 BF16 train + FP8 rollout 列为稳定路径；FP8 train + FP8 rollout 仍标 experimental，不能泛化给所有 VLM。[S3]|
|verl|FSDP/FSDP2、Megatron；Qwen2.5-VL/3-VL 有专用 recipe。[V0][V3]|V1 `sync`、`colocate_async`、`separate_async`；后者可选把 trainer 卡空闲时借给 rollout。[V1]|BF16 train + FP8 rollout、Megatron FP8 E2E 均有文档；默认不量化 vision tower、router、embedding 等，低精度支持不是整模型统一 FP8。[V5]|
|verl-omni|diffusion、理解生成统一模型、omni；FSDP2/VeOmni。[O0]|diffusion V1 支持 sync/separate_async，暂不支持 colocate_async；omni AR 有 separate_async。[O1][O2]|模型/recipe 单独配置；本次不把 AR 的 FP8 矩阵迁移到 diffusion。现有 SD3.5/Qwen-Image LoRA recipe 适合较小试验。[O1]|
|UniRL|AR、diffusion、统一生成；FSDP 与模型 bundle/stage 组合；部分 VeOmni EP 模型仅 bundle。[U0][U7]|train-side、colocated、separate 均有运行时接口；`train_agentic` 目前强制 colocated barrier。[U1][U3]|Qwen2.5-VL 示例 `model_precision=bf16`、FSDP mixed precision；默认冻结 vision tower；全模型 FP8 统一保证未公开。[U4]|
|AReaL|Megatron、FSDP2、Archon；Qwen2.5-VL/3-VL/3.5 在前两者支持，Archon 矩阵不可照搬。[A0]|核心路径训推分离并重叠；offpolicyness=0 可作同步对照。[A1]|BF16 GSM8K recipe 与 Megatron FP8 recipe 分列；这不是“所有模型所有后端都 FP8”。[A4][A5]|
|ROLL|Megatron、FSDP2；LLM、Qwen-VL；agent pipeline 区分 trajectory-wise 与 step-wise。[R0]|角色 `device_mapping` 分配卡；异步 guide 要求分开训练和推理。[R1]|agent 示例 BF16；有单独 FP8 rollout 文档，受引擎/模型约束。[R2][R4]|
|SkyRL|当前统一 `skyrl`，保留 train、agent、gym 层；Megatron VLM 示例训练 Qwen3.5-9B。[K0][K2]|colocated/disaggregated；有 one-step-off 和 fully async。[K1][K3]|Hopper blockwise FP8、Blackwell MXFP8 recipe；这些 Qwen3.5 FP8 示例明确 **text-only**，不得宣称已验证同配置视觉训练。[K3]|
|rLLM|agent/harness 层，可选 verl、Tinker、Fireworks 后端；自身不是又一个独立分布式矩阵乘训练引擎。[L0]|由所选后端管理；experimental fully async 另有独立路径。[L1]|由后端/recipe 决定；Geo3K 提供 LoRA 配置，统一低精度兼容矩阵未公开。[L2]|

|框架|训推一致性与 off-policy 处理|推理引擎|启动入口与真实成本|
|---|---|---|---|
|slime|TIS/MIS、直接用 rollout logprob、三策略 decoupled 形式与 mismatch 指标；MoE 另有 router replay。token IS 只是条件分布上的代理修正。[S2]|主线 SGLang；vLLM 分支生态 `vime` 不等于主线任意切换。[S0]|官方 Docker/conda stack，配 Ray/Megatron 参数后启动；模型转换、权重同步都是需掌握的路径。[S4]|
|verl|rollout correction、bypass/decoupled 路径；必须保存行为 logprob，不能用当前重算值冒充行为分母。[V4]|vLLM/SGLang/HF 路径，依模型与模式选择。[V0]|`python -m verl.trainer.main_ppo` + Hydra；V1 模式在同入口选择。[V1]|
|verl-omni|diffusion rollout correction 明确处理采样与训练数值差、过滤与重加权；采样 SDE/噪声/时间步也进入契约。[O3]|vLLM-Omni 及各模型对应生成路径。[O0]|diffusion 新默认 `python -m verl_omni.trainer.main_diffusion_v1`；omni 配其专用 recipe。[O1][O2]|
|UniRL|train-side 可共享模型定义；独立引擎仍需另查输入、权重与 logprob 一致性。模型 stage 有 replay 接口。[U1][U7]|train-side / SGLang / vLLM / vLLM-Omni 等，按 model support matrix 取交集。[U7]|`python -m unirl.train_ar` / `train_diffusion` / `train_agentic` / `train_async_ar` 等分域入口；不能互换为一个万能训练器。[U0]|
|AReaL|按版本限制陈旧性，decoupled objective 要求重算 logprob；workflow 元数据包括每 token `versions`。[A1][A3]|SGLang / vLLM，支持项不同。[A0]|官方 example + local/slurm/ray 调度；新 agent 用 `async def run` 与 proxy 接口。[A2]|
|ROLL|`train_infer_corrections.py` 实现 IS weights 与 filters，计算 token/sequence 等粒度；缺字段时不能凭空修正。[R3]|vLLM / SGLang，后端各有配置。[R0]|`examples/.../run_agentic_pipeline_*.sh` 加 YAML；训练/采样/环境配置需要一起固定。[R4]|
|SkyRL|容量式 staleness 控制、采样 logprob、暂停/续采；文档仍将正确算法 offset 验证列在 future work，不能把调度可运行当作学习等价性证明。[K1]|已核实 vLLM VLM recipe；不同引擎的暂停与续跑语义要单独验收。[K2]|当前 `skyrl`/Tinker API 与 examples/train 入口；不能沿用旧博客路径不核对。[K0][K1]|
|rLLM|gateway 捕获 token IDs/logprobs，再交给 transform 与后端训练；应核查自己 harness 的 mask 与 reward 映射。[L0]|随 verl 等后端；experimental async 使用 SGLang。[L1]|`rllm train` 或 `AgentTrainer`；“同一 agent 做训练和评测”降低接线量，但不免除底层环境依赖。[L0][L2]|

## 4. 多模态、环境接口、异步 / partial 的实质比较

|框架|多模态到了哪里|agent / 环境接口|训练异步 / partial rollout 与边界|
|---|---|---|---|
|slime|单轮和多轮 Geo3K VLM 示例；后者是答案反馈循环，不是通用 GUI suite。[S5]|custom generate function + Sample；示例 env 有 reset/step/format_observation。[S5][S6]|两项都有；partial 保留 prefix，完成组才进入训练；外部环境恢复由 hook 自己实现。[S1]|
|verl|AgentLoopOutput 有多模态数据、response mask 与 logprob；worker 重建视觉 processor 输入。[V2]|`AgentLoopBase.run` / ToolAgentLoop；工具动作和环境副作用由应用负责。[V2]|V1 async 都用 partial client；请求中断保留 token/logprob，新版本重新 prefill prefix；需记录一条轨迹内多版本。[V1]|
|verl-omni|图像/视频生成和 omni 理解；模型/算法分开支持。[O0]|生成轨迹、reward scorer、trainer；并未因此提供可直接使用的截图→点击 GUI 环境。[O1][O2]|diffusion/omni 的 separate_async 已公开；其 partial 是各自采样过程的中断续跑，不等于外部桌面状态快照。[O1][O2]|
|UniRL|文本、VLM、diffusion、统一模型；模型表还明确 SFT-only / trainside-only / bundle-only 等状态。[U7]|`ToolAgentHarness` + Environment.reset/step/close，Sample/Part 链承载 generated/observation。[U2]|AR/diffusion 有 async 入口；**当前 public AgenticTrainer 不跨 optimizer step 恢复 suspended 轨迹**。manager 有 turn-boundary quiesce，失败清理丢弃未完成工作。[U2][U3]|
|AReaL|Qwen-VL 型号/后端矩阵明确；不是纯文本框架。[A0]|新 agent workflow 的 `run` 返回 reward 或 completion→reward 映射，proxy 捕获调用；旧 RolloutWorkflow 为 legacy。[A2][A3]|原生 fully async + partial；版本约束与 loss 要配套，算法兼容性不是普遍保证。[A1]|
|ROLL|现成 Qwen2.5-VL-3B 图像 Sokoban agent，另有视觉 QA/video recipe。[R4][R0]|environment manager + agentic pipeline，轨迹/步骤两种训练路径。[R0]|async_generation_ratio 控制超前生成；本次未找到足以确认“所有环境可在 token 中途跨版本续跑”的统一契约，partial 该范围记未公开。[R1]|
|SkyRL|Qwen3.5-9B Geometry3K 图像 RL recipe；agent 论文有 computer-use 案例。[K2][P3]|Gymnasium 风格环境 + 独立 agent layer，统一训练服务接口。[K0][K4]|fully async 文档明确 in-flight 权重更新 + multi-turn partial；容量界不严格限制每条极长轨迹的版本差。[K1]|
|rLLM|Geo3K 单轮 VLM cookbook 已公开；社区项目不自动等于主库全部模式通过。[L2]|harness→Episode→Trajectory→Step；gateway 捕获调用，evaluator 产奖励。[L0]|experimental fully async 有，但 README 仍 `Running: TBD`，且要求给固定旧 verl 提 patch；不能说默认安装直接兼容当前 verl。[L1]|

## 5. 每个框架如何取舍

### slime：理解“采样—训练”主干的好入口

**[证据]** 主要抽象是训练、rollout、data buffer；多轮 VLM 示例通过 custom generate 构造 mask/logprob，并复用数学评分。[S0][S5]

**[推断]** 适合学习 Megatron/SGLang 的直接接线、MoE 权重同步、长尾调度和行为策略修正。不适合在第一个里程碑同时要求“框架替我解决 GUI 状态恢复 + 小模型最低接入成本 + diffusion”。我们要补的是可重放的环境契约、截图/processor 版本记录和 verifier，而不是又造一个 sampler。

### verl：算法与数据契约的默认实验台

**[证据]** AgentLoop 输出把 observation token 与 actor token 分开；V1 在同入口提供同步与两种异步布局。[V2][V1]

**[推断]** 适合 3B–8B VLM 的 reward / credit 实验以及从同步到异步的受控消融。风险是旧 recipe、experimental 路径和 V1 并存，博客写法不等于固定 SHA 的推荐路径。我们要补的是图像工具、环境状态与 action segment 的数据记录；不要把它们硬塞进训练 backend。

### verl-omni：生成式 RL 的专门问题值得用专门栈

**[证据]** V1 diffusion 默认使用 TransferQueue/ReplayBuffer；SD3.5 Medium OCR 的同步示例为 actor/rollout 共两张卡、另配一张 reward 卡，分离异步另需 rollout 卡。[O1]

**[推断]** 很适合承接用户已有视频 reward/credit 经验，也能学模型分片、生成服务与多 reward 调度。若第一题是浏览器点击，则它引入的 diffusion 管线并不会减少环境工作量。需补的多模态 agent 能力是交互环境和跨动作反馈，而不是“能生成视频”本身。

### UniRL：统一契约有学习价值，边界必须读代码

**[证据]** 当前 `AgenticTrainer` 要求 TensorWeightSync，收齐 group 后训练；末端 reward 给整条成功轨迹一个组内优势，各 assistant turn 共享。其默认 Qwen2.5-VL Geo3K 示例写明 4 nodes × 8 GPUs，超过本项目任何单平台上限，不能照抄当首实验。[U3][U4]

**[推断]** 适合研究模型阶段、统一 sample 表示、AR/diffusion 复用和 reward service。对 GUI 多轮、细粒度 credit、跨更新续跑，需要先补具体接口。我们若研究奖励层，可用小模型新 recipe；不应因为岗位提到 UniRL，就先迁移所有环境和算法。

### AReaL：把异步作为算法变量

**[证据]** 核心配置同时暴露 offpolicyness、partial、decoupled loss；数据中可保留 token 的策略版本。[A1][A3]

**[推断]** 如果首题是“视觉长尾与陈旧性怎样影响学习”，它是很好的独立对照。单人项目不适合为了获得一个更好看的吞吐数字同时维护 AReaL 与 verl 的所有训练功能；先固定一条轨迹协议，在需要反证时迁移最小实验。

### ROLL：环境与 step-wise 算法现成，适合快速建立交互基线

**[证据]** Qwen2.5-VL-3B Sokoban 示例已有图像输入和 GRPO，agentic 栈列出 StarPO/GiGPO 两种粒度；源码还有训推校正工具。[R4][R0][R3]

**[推断]** 它可能比从零写 GUI 环境更快测“局部 reward 是否帮助长期成功”。不适合把受控小型游戏上的提高直接宣传为真实手机/桌面 agent 能力。需补任务迁移、视觉干扰和真实成功验证；现成 shaping 也要成为受控变量。

### SkyRL：知识工作 harness 与调度的参考实现

**[证据]** 当前库整合训练服务、agent 和 gym；fully async 文档给出暂停/恢复与数据 UID checkpoint 规则，并承认容量约束不是逐轨迹严格 staleness 上限。[K0][K1]

**[推断]** 适合研究长程工具 agent 的流水线、数据恢复和训练服务 API。397B 知识工作指南说明了端到端工程，但不是本项目应复制的模型规模；应读它如何降低正式运行前的风险。若做视觉首实验，使用明确 VLM recipe，不能用 text-only FP8 recipe 的吞吐来估算。[Mercor / SkyRL 指南](https://www.mercor.space/blog/training-frontier-knowledge-work-agents-a-397b-rl-training-guide-with-skyrl/)、[K2][K3]

### rLLM：harness 适配层，适合快接应用，不替代后端正确性

**[证据]** cookbook 用同一 OpenAI client agent 做训练/评测，gateway 记录 token 与 logprob；Geo3K 为单轮图像任务。[L2]

**[推断]** 适合已存在 agent 程序或多 benchmark 的快速接线。我们若研究底层视觉输入差异，需要穿透 gateway/transform/backend 三层排查，未必更省事。experimental async 的旧 verl patch 与项目“不改第三方源码”约定有冲突，因此不能不经新工单就把它当正式依赖；可以先做只读比较，或选上游已支持的路径。[L1]

## 6. 源码阅读留下的五个具体检查点

下面是 **[证据]**，不是运行中已复现的 bug。

1. **verl：图像与 mask 要一起核对。** `AgentLoopOutput` 保留 `response_mask`、`response_logprobs`、`multi_modal_data`；worker `_compute_multi_modal_inputs` 重建 processor 输入。视觉数据确实经过第二条处理路径，因而要保存原始媒体引用/哈希、processor 配置与训练侧结果。最后这一记录建议是 **[推断]**。[V2]
2. **UniRL：完整组与失败过滤是算法语义。** `_collect_groups` 同步权重、收齐 batch；`_score_trajectories` 排除 failed；overflow 可得分而单独 mask 梯度。这些选择影响组内基线，不只是容错。做环境噪声实验时必须固定规则。[U3]
3. **SkyRL：模型名字不保证真的看图。** 当前 Geometry3K VLM recipe 明确 `LANGUAGE_MODEL_ONLY=false`，注释说 true 会构造 text-only GPTModel 并忽略图像；FP8 Qwen3.5 示例恰好为 text-only。读支持清单而不读 recipe 可能测错对象。[K2][K3]
4. **slime：partial 的前缀与副作用是两件事。** 文档明确跨版本续写、prefix loss mask 与环境 abort hook 的责任。将 token 保存成功误写成外部环境可恢复，会把动作重复执行或错位回报带进训练。[S1]
5. **rLLM：可见目录不等于现成正式路径。** experimental async 说明要求旧 verl commit `adff7956...` 和 `verl_dp_actor.patch`，运行章节仍未补全。这里只确认存在实现，不能标“即装即用”。[L1]

**[证据]** UniRL 的 [RFC #431](https://github.com/Tencent-Hunyuan/UniRL/issues/431) 与 [RFC #537](https://github.com/Tencent-Hunyuan/UniRL/issues/537) 已讨论 train–inference parity（训推数值一致）、输入布局 fingerprint、混合分辨率和长尾调度。它们是社区提案/讨论，不能当作已合入、已复现或所有模型已解决的证据。

**[大胆设想]** 可研究的增量应是：在动态视觉交互中，区分“同输入算子差异”“视觉 observation 改变”“行为策略陈旧”三种误差，并证明某种记录/校正/调度策略改善最终成功率与成本；单独实现 fingerprint 或画 parity dashboard 的新颖性不足。实验拆分见 [候选方向](2026-10-29_directions.md)。

## 7. 与框架有关的主要论文：数字的口径和阅读深度

|工作|作者、时间、arXiv、代码|问题、方法、数据/训练与关键数字|本次阅读与限度|
|---|---|---|---|
|HybridFlow|Guangming Sheng、Chi Zhang、Zilingfeng Ye 等；2024-09，v2 2024-10；[2409.19256](https://arxiv.org/abs/2409.19256)，[verl][V0]|混合单/多控制器与 3D resharding 组织 RLHF 数据流；摘要报告多种 RLHF 算法对既有系统吞吐提高 1.53–20.57 倍。摘要未列完整数据/模型/GPU矩阵，本文不补猜。|论文仅摘要；结合当前文档/源码读实现。数字是当时实验，不代表 2026 多模态 agent 的倍数。|
|AReaL|Wei Fu、Jiaxuan Gao、Xujie Shen 等；2025-05，v5 2026-03；[2505.24298](https://arxiv.org/abs/2505.24298)，[代码][A0]|数学/代码 reasoning RL；全异步、控制 staleness、修改 PPO；同 GPU 数相对同步系统最高 2.77 倍训练加速，最终性能匹配或提高。|论文仅摘要；已读 async/workflow 文档与配置。数据集逐项构成未在本节核实，不能迁移成 GUI 加速保证。|
|SkyRL-Agent|Shiyi Cao、Dacheng Li、Fangzhou Zhao 等；2025-11；[2511.16108](https://arxiv.org/abs/2511.16108)，[代码][K0]|SWE RL，Qwen3-32B 从 SWE-Bench Verified 24.4% 到 39.4% Pass@1；异步 dispatcher 对 naive async batching 1.55 倍加速，另有 AST 搜索工具 recipe。|论文仅摘要；已读当前 async/VLM 源码。性能提高是 dispatcher+工具+训练整体，不可全归因于调度，也不是对其他框架的公平横评。|

这些早期论文解释设计动机；当前行为以固定 commit 的公开代码为准。AReaL 此处引用 v5 摘要的 2.77 倍；技术版图按 v1 正文分析，引用当时的 2.57 倍，两者是不同版本的报告数字，不应合并成一次实验。slime、verl-omni、UniRL、ROLL、rLLM 在本文主要作为代码系统阅读，没有为满足表格而编造统一的“框架论文”、训练数据或性能数字。

## 8. 对我们意味着什么

**[推断]** 先选一个真实可验证的视觉交互任务，把轨迹、行为 logprob、action mask、终态 verifier、环境错误和视觉预处理固定下来，比先在八个框架间跑总吞吐排名更有研究价值。框架应服务可反驳的假设；初始比较只需要同一个框架里的同步基线与一个受控变化。

|研究问题|优先入口|为何不是先改大框架|必须交出的最小证据|
|---|---|---|---|
|reward / 局部 credit / verifier|verl AgentLoop；受控视觉游戏可选 ROLL|模型后端足够用，问题在奖励语义与环境对照|同数据同交互预算，真实成功率与 reward 的一致/背离|
|视觉训推差异与异步 staleness|verl V1；必要时 AReaL/slime 独立复核|已有异步与 correction，不把已有功能再命名|固定输入重放、逐版本 logprob、失效分层、time-to-target-success|
|diffusion / 视频生成 RL|verl-omni 或 UniRL 的具体小模型 recipe|用户有领域经验，但仍先验证 reward 与采样契约|按生成成本和真实质量计量，不能只报 reward 增长|

**[推断]** 第一个正式工单应固定：框架 SHA、模型 revision、图像 processor、推理/训练依赖、环境 snapshot、奖励版本、错误处理与资源布局。先用同步 BF16 建可解释基线；是否换 FP8、异步、长上下文，按瓶颈和学习曲线分别决策。H200/B200 的精度 recipe 有不同硬件约束，不能将跨平台运行当作同一对照。[slime 精度][S3]、[verl FP8][V5]、[SkyRL FP8][K3]

## 来源索引（均于本次调研读取）

下列固定链接对应第 2 节快照。源码条目做了接口/关键函数阅读，未执行其测试；文档条目阅读了本文引用的章节。全文只有第 7 节三篇论文标为“仅摘要”。

- S0：[slime / README.md](https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/README.md)
- S1：[slime / docs/en/advanced/rollout-scheduling.md](https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/docs/en/advanced/rollout-scheduling.md)
- S2：[slime / docs/en/advanced/policy-mismatch.md](https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/docs/en/advanced/policy-mismatch.md)
- S3：[slime / docs/en/advanced/low-precision.md](https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/docs/en/advanced/low-precision.md)
- S4：[slime / docs/en/get_started/quick_start.md](https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/docs/en/get_started/quick_start.md)
- S5：[slime / examples/geo3k_vlm_multi_turn/README.md](https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/examples/geo3k_vlm_multi_turn/README.md)
- S6：[slime / examples/geo3k_vlm_multi_turn/base_env.py](https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/examples/geo3k_vlm_multi_turn/base_env.py)
- V0：[verl / README.md](https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/README.md)
- V1：[verl / docs/advance/v1_async_trainer.md](https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/docs/advance/v1_async_trainer.md)
- V2：[verl / verl/experimental/agent_loop/agent_loop.py](https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/verl/experimental/agent_loop/agent_loop.py)
- V3：[verl / examples/grpo_trainer/run_qwen2_5_vl_7b_fsdp.sh](https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/examples/grpo_trainer/run_qwen2_5_vl_7b_fsdp.sh)
- V4：[verl / docs/algo/rollout_corr.md](https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/docs/algo/rollout_corr.md)
- V5：[verl / docs/low_precision/fp8.md](https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/docs/low_precision/fp8.md)
- O0：[verl-omni / README.md](https://github.com/verl-project/verl-omni/blob/d89d8ec2fc3a73e277c3f95b4c91fa6f67781502/README.md)
- O1：[verl-omni / docs/start/diffusion_v1.md](https://github.com/verl-project/verl-omni/blob/d89d8ec2fc3a73e277c3f95b4c91fa6f67781502/docs/start/diffusion_v1.md)
- O2：[verl-omni / docs/algo/separate_async_omni.md](https://github.com/verl-project/verl-omni/blob/d89d8ec2fc3a73e277c3f95b4c91fa6f67781502/docs/algo/separate_async_omni.md)
- O3：[verl-omni / docs/algo/rollout_correction.md](https://github.com/verl-project/verl-omni/blob/d89d8ec2fc3a73e277c3f95b4c91fa6f67781502/docs/algo/rollout_correction.md)
- U0：[UniRL / README.md](https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/README.md)
- U1：[UniRL / unirl/README.md](https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/unirl/README.md)
- U2：[UniRL / unirl/rollout/env/README.md](https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/unirl/rollout/env/README.md)
- U3：[UniRL / unirl/trainer/agentic.py](https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/unirl/trainer/agentic.py)
- U4：[UniRL / examples/ar/qwen_vl_grpo_geo3k_mc_4x8.yaml](https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/examples/ar/qwen_vl_grpo_geo3k_mc_4x8.yaml)
- U7：[UniRL / unirl/models/README.md](https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/unirl/models/README.md)
- A0：[AReaL / README.md](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/README.md)
- A1：[AReaL / docs/en/algorithms/async.md](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/docs/en/algorithms/async.md)
- A2：[AReaL / docs/en/customization/agent.md](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/docs/en/customization/agent.md)
- A3：[AReaL / docs/en/reference/rollout_workflow.md](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/docs/en/reference/rollout_workflow.md)
- A4：[AReaL / examples/math/gsm8k_grpo.yaml](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/examples/math/gsm8k_grpo.yaml)
- A5：[AReaL / examples/math/gsm8k_grpo_megatron_fp8.yaml](https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/examples/math/gsm8k_grpo_megatron_fp8.yaml)
- R0：[ROLL / README.md](https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/README.md)
- R1：[ROLL / docs_roll/docs/User Guides/Advanced Features/async_training.md](https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/docs_roll/docs/User%20Guides/Advanced%20Features/async_training.md)
- R2：[ROLL / docs_roll/docs/User Guides/Configuration/fp8_rollout.md](https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/docs_roll/docs/User%20Guides/Configuration/fp8_rollout.md)
- R3：[ROLL / roll/utils/train_infer_corrections.py](https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/roll/utils/train_infer_corrections.py)
- R4：[ROLL / examples/qwen2.5-vl-3B-agentic/agentic_val_sokoban.yaml](https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/examples/qwen2.5-vl-3B-agentic/agentic_val_sokoban.yaml)
- K0：[SkyRL / README.md](https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/README.md)
- K1：[SkyRL / docs/content/docs/tutorials/fully_async.mdx](https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/docs/content/docs/tutorials/fully_async.mdx)
- K2：[SkyRL / examples/train/megatron/run_megatron_qwen3.5_vl_geometry3k.sh](https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/examples/train/megatron/run_megatron_qwen3.5_vl_geometry3k.sh)
- K3：[SkyRL / examples/train/fp8/README.md](https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/examples/train/fp8/README.md)
- K4：[SkyRL / skyrl-gym/skyrl_gym/envs/base_text_env.py](https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/skyrl-gym/skyrl_gym/envs/base_text_env.py)
- L0：[rLLM / README.md](https://github.com/rllm-org/rllm/blob/4e828c81680e5a85b638ceedeaf09d1e90109ca8/README.md)
- L1：[rLLM / rllm/experimental/fully_async/README.md](https://github.com/rllm-org/rllm/blob/4e828c81680e5a85b638ceedeaf09d1e90109ca8/rllm/experimental/fully_async/README.md)
- L2：[rLLM / cookbooks/geo3k/README.md](https://github.com/rllm-org/rllm/blob/4e828c81680e5a85b638ceedeaf09d1e90109ca8/cookbooks/geo3k/README.md)
- P3：[SkyRL-Agent 摘要](https://arxiv.org/abs/2511.16108)

[S0]: https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/README.md
[S1]: https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/docs/en/advanced/rollout-scheduling.md
[S2]: https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/docs/en/advanced/policy-mismatch.md
[S3]: https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/docs/en/advanced/low-precision.md
[S4]: https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/docs/en/get_started/quick_start.md
[S5]: https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/examples/geo3k_vlm_multi_turn/README.md
[S6]: https://github.com/THUDM/slime/blob/540ea919e45b8b929198abce008a103be9cfc779/examples/geo3k_vlm_multi_turn/base_env.py
[V0]: https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/README.md
[V1]: https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/docs/advance/v1_async_trainer.md
[V2]: https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/verl/experimental/agent_loop/agent_loop.py
[V3]: https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/examples/grpo_trainer/run_qwen2_5_vl_7b_fsdp.sh
[V4]: https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/docs/algo/rollout_corr.md
[V5]: https://github.com/verl-project/verl/blob/321e4e450fcfc47a3491c946cd01dacd9ea7281a/docs/low_precision/fp8.md
[O0]: https://github.com/verl-project/verl-omni/blob/d89d8ec2fc3a73e277c3f95b4c91fa6f67781502/README.md
[O1]: https://github.com/verl-project/verl-omni/blob/d89d8ec2fc3a73e277c3f95b4c91fa6f67781502/docs/start/diffusion_v1.md
[O2]: https://github.com/verl-project/verl-omni/blob/d89d8ec2fc3a73e277c3f95b4c91fa6f67781502/docs/algo/separate_async_omni.md
[O3]: https://github.com/verl-project/verl-omni/blob/d89d8ec2fc3a73e277c3f95b4c91fa6f67781502/docs/algo/rollout_correction.md
[U0]: https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/README.md
[U1]: https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/unirl/README.md
[U2]: https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/unirl/rollout/env/README.md
[U3]: https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/unirl/trainer/agentic.py
[U4]: https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/examples/ar/qwen_vl_grpo_geo3k_mc_4x8.yaml
[U7]: https://github.com/Tencent-Hunyuan/UniRL/blob/5d1da78d4d87593b41a4235a65e9ad9dc3f9b6f8/unirl/models/README.md
[A0]: https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/README.md
[A1]: https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/docs/en/algorithms/async.md
[A2]: https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/docs/en/customization/agent.md
[A3]: https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/docs/en/reference/rollout_workflow.md
[A4]: https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/examples/math/gsm8k_grpo.yaml
[A5]: https://github.com/areal-project/AReaL/blob/d25f2929b2a1e962e9d366717fbf872ab46a4997/examples/math/gsm8k_grpo_megatron_fp8.yaml
[R0]: https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/README.md
[R1]: https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/docs_roll/docs/User%20Guides/Advanced%20Features/async_training.md
[R2]: https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/docs_roll/docs/User%20Guides/Configuration/fp8_rollout.md
[R3]: https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/roll/utils/train_infer_corrections.py
[R4]: https://github.com/alibaba/ROLL/blob/d3506ea9e280ae720fb74df9f82db6efac1c72d5/examples/qwen2.5-vl-3B-agentic/agentic_val_sokoban.yaml
[K0]: https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/README.md
[K1]: https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/docs/content/docs/tutorials/fully_async.mdx
[K2]: https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/examples/train/megatron/run_megatron_qwen3.5_vl_geometry3k.sh
[K3]: https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/examples/train/fp8/README.md
[K4]: https://github.com/NovaSky-AI/SkyRL/blob/3d69770ce22ca2dc395bb5908b68b0954a1c0f4c/skyrl-gym/skyrl_gym/envs/base_text_env.py
[L0]: https://github.com/rllm-org/rllm/blob/4e828c81680e5a85b638ceedeaf09d1e90109ca8/README.md
[L1]: https://github.com/rllm-org/rllm/blob/4e828c81680e5a85b638ceedeaf09d1e90109ca8/rllm/experimental/fully_async/README.md
[L2]: https://github.com/rllm-org/rllm/blob/4e828c81680e5a85b638ceedeaf09d1e90109ca8/cookbooks/geo3k/README.md
[P3]: https://arxiv.org/abs/2511.16108
