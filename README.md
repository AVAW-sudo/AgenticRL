# Great RL

多模态 agent 的 RL：算法、infra 和环境。项目名是 Great RL（原名 AgenticRL）；仓库目录、集群路径、文件名和飞书页面里的 AgenticRL 暂时保持原样。具体方向还在定，定下来以后更新这里和飞书的 AgenticRL OnePage。

这个仓库先把 AutoCredit 磨合出来的工作方式搬了过来，分工如下：

- 本地 Claude Code 负责研究设计和代码；
- Fable 在关键节点做独立审查；
- 两个集群各有一个 Codex，负责工程和诊断实验；
- 飞书记录研究本身。

整个流程见 [docs/Workflow.md](docs/Workflow.md)。两边 agent 各有一份说明：[CLAUDE.md](CLAUDE.md)（本地）、[AGENTS.md](AGENTS.md)（集群 Codex）。

## 本地（Mac，不需要 GPU）

```bash
git clone https://github.com/AVAW-sudo/AgenticRL.git && cd AgenticRL
make env && conda activate agenticrl
make test
```

## 集群

1. 本地写工单 `ops/tasks/<编号>_<名字>.md`，push 到 main，给出一段直接粘贴给 Codex 的 prompt。
2. Codex 在集群上 `git pull`，跑 `scripts/cluster/preflight.sh`，按工单执行。工程问题和诊断由它自己处理，修代码直接提交到 main。
3. Codex 用 `scripts/cluster/report.sh` 生成报告，推到对应平台的 handoff 分支。
4. 本地 `git fetch` 读报告，决定下一步。

平台用法：AIS 见 [AgenticRL_AIS_Usage.md](AgenticRL_AIS_Usage.md) 和 [docs/AIS_Usage.md](docs/AIS_Usage.md)，Zenlayer 见 [AgenticRL_Zenlayer_Usage.md](AgenticRL_Zenlayer_Usage.md) 和 [docs/Zenlayer_USAGE.md](docs/Zenlayer_USAGE.md)。

## 分支

|分支|谁写|放什么|
|---|---|---|
|`main`|本地、两个 Codex、Fable|代码、配置、工单、文档、审查报告|
|`cluster-handoff`|AIS Codex（`report.sh push`）|AIS 的报告和 `handoff/CURRENT_STATUS.md`|
|`zenlayer-handoff`|Zenlayer Codex（`report.sh push`）|Zenlayer 的报告和 `handoff/CURRENT_STATUS.md`|
|`fable-handoff`|本地|main 加上给 Fable 的交接文档（`docs/fable/`）|

## 文件

|路径|作用|
|---|---|
|`agenticrl/`|Python 包（研究代码，按需要加）|
|`configs/cluster/cluster.env.example`|所有集群设置的模板（`cluster.env` 不进 git）|
|`configs/cluster/zenlayer.env.example`|Zenlayer 上和 AIS 不同的几项（拼在 example 前面得到 `cluster.env`）|
|`scripts/cluster/report.sh`|生成报告（自动填代码版本、机器、cluster.env 差异、各实例日志尾部，全部脱敏）并推到 handoff 分支，不动工作区|
|`scripts/cluster/preflight.sh`|提交前体检：REQUIRE_COMMIT、未提交改动、共享盘剩余空间、GPU|
|`scripts/cluster/local_launch.sh`|一台多卡机器上每张卡起一个进程，模拟 AIS 的单卡实例（Zenlayer 用）|
|`scripts/cluster/_common.sh`|集群脚本的公共函数：读 cluster.env、平台变量映射、端口、脱敏、各实例日志|
|`handoff/TEMPLATE.md`|报告模板（report.sh 跑不起来时手写用）|
|`ops/tasks/`|集群工单（模板和进行中的工单；做完的删掉，历史在 git 里）|
|`docs/Workflow.md`|工作流：角色、分支、一个任务怎么走、Fable 一轮怎么走、从 AutoCredit 带过来的经验|
|`docs/fable/`|Fable 交接文档的模板（每一轮的交接文档放在 `fable-handoff` 分支上）|
|`docs/review/`|Fable 等审查模型的回答|
|`docs/AIS_Usage.md`、`docs/Zenlayer_USAGE.md`|两个平台的通用指南（从 AutoCredit 带过来）|
|`survey/`|调研笔记的工作稿（整理好的写进飞书 Survey OnePage）|
|[survey/README.md](survey/README.md)|中文调研索引：技术版图、多模态进展、训练框架、候选方向、开源项目代码、近期工作与趋势|
|[基础设施技术路线 · Markdown](survey/2026-11-12_Agentic_RL基础设施技术路线.md) / [HTML](survey/2026-11-12_Agentic_RL基础设施技术路线.html)|Ziyang Blog 综述阅读整理：系统与算法机制、路线对照、九个未决问题及一手来源核查|
|[survey/2026-11-05_环境设计与扩展.md](survey/2026-11-05_环境设计与扩展.md)|Agentic RL 环境专题：六条构造路线、公开结果与反例、环境扩展与研究选择|
|[survey/2026-11-05_环境基础设施.md](survey/2026-11-05_环境基础设施.md)|环境生命周期、恢复与评分、调度及六个开源项目的源码选型|
|[survey/2026-11-05_环境调研证据索引.md](survey/2026-11-05_环境调研证据索引.md)|专题文献与资源地图、阅读深度、固定代码版本及证据边界|
|[survey/TASTE.md](survey/TASTE.md)|调研后的研究取舍：真正值得探索的问题，以及我推荐的名片项目（判断稿）|
|[survey/2026-10-30_本质与演进.md](survey/2026-10-30_本质与演进.md)|将 harness、RL infra、记忆、规划与验证放回经典范式，判断现状与未来|
|[survey/AgenticRL_交互阅读.html](survey/AgenticRL_交互阅读.html)|离线交互读本：九章导读、十一篇原文；新增环境设计与基础设施、奖励组差异、状态恢复和任务供给交互|
|[survey/web/README.md](survey/web/README.md)、[scripts/survey/build.py](scripts/survey/build.py)|交互源文件、可重复构建与验收说明；不依赖训练环境。配色和字体统一在 `survey/web/tokens.css`|
|`survey/RL-Infra/`|RL Infra 精读五篇（LLM-RL 与训推一致、RL Infra 流水线、Agentic RL 差分、环境与沙箱、nano-videogym 设计），站点只包装不改写|
|[site/README.md](site/README.md)、[scripts/site/build.py](scripts/site/build.py)|阅读站：十一章课程（从 RL 到 agent RL 的九章原理，每章有动手实验；即梦、CUA 两个场景）、首页、路线图（8 阶段 48 个知识点）、图解（一条轨迹九步算到 GRPO 损失）、交互导读、RL Infra 精读（含基础设施路线配套阅读）、调研原文，统一导航、全站搜索和深浅色；`make site` 构建到 `site/dist/`（不进 git），以 claude.ai 链接发布；`--standalone` 另写出两个场景的独立页|
|`site/src/course.json`、`site/src/learn/`、`site/src/scenes/`|课程清单、各章正文与动手实验、两个场景的源文件；加一章的写法见 [site/README.md](site/README.md#课程)|
|`.gitattributes`|`survey/` 一律按 LF 检出、`assets/` 保持原字节，避免 Windows 检出让原文 sha256 和内嵌图片与仓库不一致|
|[.claude/skills/survey-report/SKILL.md](.claude/skills/survey-report/SKILL.md)|`/survey-report`：调研写作引导、返工反思与改前／改后实例；Codex 项目入口位于 `.agents/skills/survey-report`|
|`.claude/skills/lark-agenticrl/`|维护飞书页面的 skill：页面地图、写法、改页面的流程、lark-cli 用法|
|`tests/`|仓库结构守门测试；集群脚本在本机 bash 上的测试；交互读本和阅读站的构建检查|
