# 工作流

这份文档说明 Great RL（原名 AgenticRL）的研究是怎么推进的。做法来自 AutoCredit：那边磨合出来的分工、交接方式和踩过的坑都写在这里。它是起点，不是规定：平台、人手或研究阶段变了，就改这份文档。

## 1. 谁做什么

|角色|在哪里|负责|产出放在哪|
|---|---|---|---|
|用户|飞书、聊天|定方向和关键决定；手写想法和问题（rethinking）；在 AIS 上提交 Experiment|飞书的 rethinking 页、聊天|
|本地 Claude Code|Mac 上的这个仓库|研究设计、写代码和测试、写工单、读回报、整理结论、维护飞书|`main`、`ops/tasks/`、飞书各页|
|Fable|读 `fable-handoff` 分支|关键节点的独立审查：找反例和证据缺口，提出路线；可以直接改代码、写工单草稿|`main` 的 `docs/review/`|
|AIS Codex|AIS 集群|AIS 上的全部工程和诊断实验；参与研究讨论|`cluster-handoff`，修代码直接进 `main`（`[cluster]`）|
|Zenlayer Codex|Zenlayer pod 的 tmux 里|Zenlayer 上的全部工程和诊断实验；参与研究讨论|`zenlayer-handoff`，修代码直接进 `main`（`[zenlayer]`）|

研究和工程的分界只看一条：**会不会改变正式实验的研究设置，或者改变已有结果的含义。** 会的由本地整合、用户确认；不会的由 Codex 自己做完再报告。诊断实验不受这条限制，也不设卡时预算。

## 2. 分支

|分支|谁写|放什么|
|---|---|---|
|`main`|本地、两个 Codex、Fable|代码、配置、工单、文档、审查报告|
|`cluster-handoff`|AIS Codex（只用 `report.sh push`）|`handoff/` 下的报告和附件，`handoff/CURRENT_STATUS.md`|
|`zenlayer-handoff`|Zenlayer Codex（只用 `report.sh push`）|同上|
|`fable-handoff`|本地|`main` 加上给 Fable 的交接文档、用户原话、图和数据（`docs/fable/`）|

handoff 分支只追加，不合进 `main`。`report.sh push` 用 git 底层命令直接生成提交，不切分支、不动工作区，所以正在跑的任务不受影响。

## 3. 一个集群任务怎么走

1. **本地写工单。** `ops/tasks/<编号>_<名字>.md`：目的（结果用来做什么决定）、研究设置（不能改的部分）、需要的 commit、平台和资源、建议的命令、成功标准、回传什么。commit、push。关键实验先在飞书 Experiment 页开一节，写清为什么做、为什么现在做、结果怎么读。
2. **给用户一段 prompt。** 可以直接粘贴给对应平台的 Codex，写目标和成功标准，不写“原样执行”。
3. **Codex 执行。** `git pull`，从固定 commit 建 worktree，`preflight.sh` 体检，跑任务；工程问题自己修，修代码直接进 `main`；发现和假设不一致的现象，自己做诊断实验查清楚。
4. **Codex 回报。** `report.sh new` 生成报告（代码版本、机器、cluster.env 差异、各实例日志尾部都自动填好并脱敏），补全结论、命令、自己处理的问题、需要本地决定的事；`report.sh push` 推到 handoff 分支；维护 `CURRENT_STATUS.md`，置顶只放需要用户处理的事。
5. **本地读回报。** 用户说“看看”时，读两边的 `CURRENT_STATUS.md` 和最新报告，打开附件（胶片图、曲线）看，检查 Codex 在 `main` 上的提交有没有动到研究逻辑。回复用户：一句结论，按平台分开写，列出要用户决定的事和建议，给下一段 prompt。
6. **写进飞书。** 有研究结果时更新 Experiment、OnePage、首页周报（skill `lark-agenticrl`）。

## 4. Fable 一轮怎么走

什么时候找 Fable：定方向、定主实验、结果和预期不一致、或者用户觉得路线走偏了。

1. 从最新的 `main` 更新 `fable-handoff`（`git checkout fable-handoff && git merge main`）。
2. 写 `docs/fable/HANDOFF_<n>.md`（模板 `docs/fable/TEMPLATE.md`）：为什么有这一轮、上一轮之后发生了什么（带数字和报告路径）、现在的问题清单、可以用的资源。用户的原话原样放进 `docs/fable/ROUND<n>_USER.md`。
3. 给用户一段发给 Fable 的 prompt（也记到飞书的 Fable-HandOff 页）：切到 `fable-handoff` 并 pull，读哪两份文件；怎么研究、要不要联网、要不要直接改代码或写工单都由它决定；回答放 `docs/review/`，用平实直白的中文。
4. 回答回来以后，本地逐条读：采纳的写进工单和飞书；不同意的写清理由，告诉用户。审查者的观点写在飞书的 rethinking 页并注明来源，不直接写成项目定位。

## 5. 飞书

研究记录以飞书为准。页面和 AutoCredit 一一对应：首页（项目描述、OnePage 介绍、TimeLine、周报）、OnePage（proposal）、Survey OnePage（相关工作）、Experiment OnePage（实验记录）、Coding OnePage、Writing OnePage、Fable-HandOff，以及顶层的“AgenticRL: tmp”（用户手写的 rethinking）。页面地图、写法和改页面的流程在 skill `lark-agenticrl`。

写法上用户最看重两点：**语言平实直白，叙述有因果**。每段先一句加粗的结论，再一条一件事；好的结果绿色加粗，问题红色加粗；能用表格或流程图说清的不用大段文字；每个概念第一次出现都讲清楚。只写研究需要的信息，不写 debug 过程。

## 6. 从 AutoCredit 带过来的经验

1. **给强模型的交接，写背景和优先级，不写禁止清单。** 早期规则太严（“代码报错就停下等本地修”），一点小问题都要来回传；放权以后 Codex 自己修、自己诊断，效率高很多。
2. **诊断不设卡时预算。** 一写数字，Codex 就会去算卡时、快到线就回来问。真正要约束的只有两条：不抢正式任务的卡，不超平台的卡数。
3. **先核对再下结论。** 说“模型不行”之前，先用官方样例对照，确认问题不在我们的代码和输入上。
4. **正式实验从固定 commit 的 worktree 跑，同一个对比的所有组放在同一个平台。** 这样往 `main` push 不影响正在跑的任务，组间差别也不会混进平台差异。
5. **提交前估算磁盘。** 15 个实例各复制一份缓存，把 4 T 共享盘写满过一次；`preflight.sh` 现在会检查剩余空间。
6. **报告只写结论、异常和关键数字。** 过程（debug、端口、重跑）写成“自己处理的问题”一行一条；飞书上不写过程。
7. **关键实验先开节再跑。** 用户会问“为什么加这个实验”，答案应该已经在 Experiment 页上。

## 7. 平台有变化时

- **加一个平台：** `AGENTS.md` 的平台表加一列；`configs/cluster/` 下加一个覆盖文件（照 `zenlayer.env.example`）；建一个新的 handoff 分支（第一次 `report.sh push` 会自动建）；写一份 `AgenticRL_<平台>_Usage.md`；给那边的 Codex 一段“读 AGENTS.md、搭环境、跑通 `make test` 和 `preflight.sh`、回报”的 bring-up prompt。
- **卡数变了：** 改平台表和 `docs/<平台>_USAGE.md` 里的限额，工单里按新的数写。
- **去掉一个平台：** 平台表删一列，handoff 分支留着当历史。
