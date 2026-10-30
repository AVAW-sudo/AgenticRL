# <编号> <一句话名字>

> 工单由本地写、进 main；集群上的 Codex 按 AGENTS.md 执行，结果用 `scripts/cluster/report.sh` 回传到 handoff 分支（AIS 是 `cluster-handoff`，Zenlayer 是 `zenlayer-handoff`）。
> 编号：`M<里程碑>.<阶段>-<两位序号>`，例如 `M1.1-02`。重做同一件事用新编号，不改旧工单；做完的工单删掉，历史在 git 里。
> 工单写清楚目的、研究设置和成功标准；工程上怎么做到交给 Codex。不要把工程细节写成“遇到就停下”的规则，也不写卡时上限。
> 下面的小节按需要删减，只有“给 Codex 的 prompt”“研究设置”“成功标准”“回传”是必须的。

|项|内容|
|---|---|
|编号|<编号>|
|目的|这次要验证或产出什么，结果用来做什么决定|
|需要的代码|main 上包含 `<commit>` 的版本（preflight 用 `REQUIRE_COMMIT` 检查）；Codex 修了 bug 以后用更新的 commit 也可以|
|在哪里执行|平台（AIS / Zenlayer）；AIS 写 Notebook 或 Training Experiment（实例数 × 每实例 GPU），Zenlayer 写用几张卡|
|卡时|预计多少（只是估计，不是上限）|
|会影响什么|会不会占 GPU、会不会写共享目录、会不会影响正在跑的任务（包括 AutoCredit 的）|

## 给 Codex 的 prompt

发给：AIS / Zenlayer

```text
请在 <个人目录>/CODE/AgenticRL 里 git pull，读 AGENTS.md，然后执行 ops/tasks/<编号>_<名字>.md。
目标是……（一两句：要产出什么、成功标准里最关键的一条）。
工程问题你自己判断和修；觉得研究设置有问题、或者看到和假设相反的现象，按 AGENTS.md 的“诊断实验和参与研究”自己查，结论写进报告。
做完用 scripts/cluster/report.sh 生成报告、推到 handoff 分支，告诉我报告路径、status 和一句话结论。
```

## 研究设置（不能改）

- 配置、数据、模型和 checkpoint、评测集（列出来）；
- 本次特有的：……

## 步骤（建议）

命令是建议，路径、worktree、实例重试这类工程细节可以按现场调整。

```bash
W=<个人目录>
cd $W/CODE/AgenticRL && git pull
SHA=$(git rev-parse --short HEAD)
DIR=$W/CODE/AgenticRL-r-$SHA
[ -d $DIR ] || git worktree add $DIR $SHA
cp $W/CODE/AgenticRL/configs/cluster/cluster.env $DIR/configs/cluster/cluster.env
cd $DIR && REQUIRE_COMMIT=<commit> PREFLIGHT_CLEAN=1 bash scripts/cluster/preflight.sh
```

## Experiment 提交信息（AIS 才有；没有就删掉这一节）

|项|值|
|---|---|
|实例数|…|
|每实例 GPU|…|
|环境|`CONDA_ENV_NAME=…`|
|入口命令|见下|

```bash
<一行入口命令>
```

## 成功标准

- …

## 回传

报告里要有的数字和附件：……（本地能直接读 wandb，曲线写 run 名或链接即可，不用当附件推）

```bash
bash scripts/cluster/report.sh new <编号> --status ok|failed|blocked --collect <目录>
# 打开生成的文件，补全标着“需要填写”的几节
bash scripts/cluster/report.sh push <生成的文件> [--attach <小文件>]
```

## 这次要先问的（没有就删掉这一节）

AGENTS.md“先问再做的”之外，这次特有的。
