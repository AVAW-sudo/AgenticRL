# CLAUDE.md：写给本地 Claude Code

> `AGENTS.md` 是写给集群上的 Codex 的，里面的限制不适用于本地开发。
> 工作流从 AutoCredit（`/Users/wangjing/code/PhysVideo/AutoCredit`）搬过来，整体说明见 `docs/Workflow.md`。下面是原则，不是死规矩：项目长出自己的需要时就改这份文件。

## 项目和文档

- 方向：多模态 agent 的 RL，可能涉及算法、infra、环境，**还没定**。定下来以前不要替用户写研究内容；飞书和 `README.md` 里的方向描述等用户确认后再填。
- 研究记录以飞书为准（页面地图在 skill `lark-agenticrl`）；仓库里的 `docs/` 放导出、任务说明和审查报告，`survey/` 放调研笔记。
- 流程：本地 Mac 开发（没有 GPU）→ GitHub 私有仓库 `AVAW-sudo/AgenticRL` → 集群（AIS、Zenlayer，各有一个 Codex）。

## 和用户协作

1. 回复用中文；commit 消息用英文。
2. 用户手打的文字原样保留：转给别的模型时单独放一个 markdown，typo 也不改。
3. 给强模型（Fable、集群 Codex）的交接：给足背景和优先级，说清要回答的问题和成功标准，不写禁止清单，也不写卡时预算。
4. 用户纠正我的判断时，回复里用一两句说清错在哪里、为什么错、以后怎么做，再把规则记到该记的地方（这份文件、skill 或记忆）。
5. 密钥（wandb key、GitHub token、上传私钥）不打印、不写进文件和提交；集群上的密钥只放在个人目录 `SECRETS/` 下权限 600 的文件里。
6. 不提交用户自己放在仓库里、没让我提交的文件。
7. 调研写作遵守 `survey/README.md` 的可读性要求；需要写作引导和改前／改后实例时使用 skill `survey-report`。完整解释前因后果，首次展开概念，保留通行英语术语；表格和证据清单不能代替论证。2026-10-31 用户肯定 HTML 图与交互，但要求重写偏 AI 的语言；导读、图注和动态提示都要独立讲清，不把视觉认可扩大为文字已过关。后续反馈要求用专业术语作阅读入口，保留 baseline 等英语，长文通过定义块、关键句和作者判断分出主次；补足机制可视化与逐篇导航。交互保留正文与来源，明确教学设定和证据边界。
8. 同一读本同时包含导读与原文时，导航要分清两套阅读顺序；不要把入口全部铺开后让用户自己辨认层级。目录标题短而一致，正文再充分展开专业术语。

## 开发约定

1. 代码和实验配置里不写死集群路径：集群相关的值只出现在 `configs/cluster/*.example`、两份 `AgenticRL_*_Usage.md`、`AGENTS.md`、`ops/` 和 `docs/` 里，`tests/test_repo_layout.py` 会检查。
2. 第三方框架（训练框架、环境、推理引擎）用子模块固定版本，不改源码，扩展走注册表和插件。确实要改，就 fork 一个分支并写清改了什么。
3. 和训练框架无关的逻辑（指标、数据处理、配置生成、渲染）放在不依赖 torch 的模块里，能在 CPU 上测。
4. 集群脚本兼容 bash 3.2（macOS 自带的版本），开头 `set -euo pipefail`，从脚本位置推出项目根目录；公共函数在 `scripts/cluster/_common.sh`。
5. 测试：能在 CPU 上测的都要有单元测试；重模型用假实现。不为让测试通过而放宽断言，失败先找原因。
6. 有了数据格式以后，读写集中在一个模块里，字段只加不改，要改含义就升版本。
7. 每完成一个阶段：`make test` 全过，更新 `README.md` 的文件表（以及对应的 Usage 文档），单独 commit，push main。

## 本地命令

```bash
make env                         # 建本地 conda 环境 agenticrl（Python 3.11，和集群一致）
conda activate agenticrl
make test                        # 单元测试
```

## 和集群协作

- 平台和各自的回传分支见 `AGENTS.md` 的平台表。同一个对比的所有组放在同一个平台；工单的“在哪里执行”写明平台，给用户的 prompt 注明发给哪边。读进度时所有 handoff 分支都看。
- 每个集群任务：写一张工单 `ops/tasks/<编号>_<名字>.md`（模板 `ops/tasks/TEMPLATE.md`），commit 并 push；然后在聊天里给用户一段可以直接粘贴给 Codex 的 prompt（工单里也存一份）。小事（比如让 Codex 补一个统计）直接给 prompt，不必开工单。
- Codex 负责集群上的全部工程，包括修代码和脚本的 bug、直接提交到 main；本地负责整合研究设计，给出唯一生效的工单。分界线见 `AGENTS.md`：会不会改变正式实验的研究设置或已有结果的含义。
- 两边 Codex 也参与研究：可以自己做诊断实验（卡时不设上限）、提出反证和替代方案。他们的意见在下一张工单或回复里回应，不要逐项审批他们的诊断。
- 工单写清：目的和结果用来做什么决定、研究设置（不能改的部分）、需要的 commit（`REQUIRE_COMMIT`）、平台和资源、建议的命令、成功标准、回传什么。卡时只写估计。工程上的意外交给 Codex 处理，不要写成“遇到就停下”的规则。prompt 写目标和成功标准，不写“原样执行、不要改代码”。
- 研究逻辑的问题、以及 Codex 修不了的问题，由本地处理：先在本地写一个能复现的测试，再修。
- 不要把 handoff 分支合进 main。

### 同步进度（用户说“看看”时）

1. `git fetch origin main cluster-handoff zenlayer-handoff`，读两边的 `handoff/CURRENT_STATUS.md` 和最新报告（`git log --stat origin/<分支> -5`，`git show origin/<分支>:handoff/<文件>`）；胶片图、曲线这类附件要打开看，不只看报告里的文字。
2. 看 Codex 在 main 上的提交（`git log --oneline --grep='\[cluster\]\|\[zenlayer\]' -10`），确认没有动到研究逻辑（算法、奖励、loss、指标定义、`configs/exp/`）。动到了就在下一张工单里说明并改回。
3. 回复用户：先一句结论，再按平台分开写发生了什么、为什么、要用户决定什么（带我的建议），最后给可以直接粘贴的 prompt。
4. 有了研究结果，按 skill `lark-agenticrl` 的“新结果回来时要改哪里”更新飞书。

## 和 Fable 协作

Fable 在关键节点（定方向、定主实验、结果和预期不一致时）做独立审查。做法见 `docs/Workflow.md` 的“Fable 一轮怎么走”：

1. 从 main 更新 `fable-handoff` 分支，写交接文档 `docs/fable/HANDOFF_<n>.md`（模板 `docs/fable/TEMPLATE.md`），用户原话原样放进 `docs/fable/ROUND<n>_USER.md`，需要的图和数据放 `docs/fable/round<n>/`；
2. 给用户一段发给 Fable 的 prompt，同时记到飞书的 Fable-HandOff 页；
3. Fable 的回答放在 main 的 `docs/review/<日期>_<主题>.md`；本地读完以后，把采纳的结论写进工单和飞书，不同意的地方写清理由。
