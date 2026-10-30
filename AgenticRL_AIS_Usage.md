# AgenticRL 在 AIS 上的用法

> 由 AIS Codex 维护：环境、入口命令、产物路径变了就改这里。平台本身的约定（Notebook、Training Experiment、目录边界、DDP）见 `docs/AIS_Usage.md`。
> 现在还没有正式任务，下面是骨架；bring-up 做完以后把“待填”的几节填实，把验证状态改成实际结果。

`W=/home/work/aigc_video_research_sg/wangjing`（和 AutoCredit 共用的个人目录）。

## 1. 目录

|用途|路径|
|---|---|
|代码|`$W/CODE/AgenticRL`；正式实验从固定 commit 的 `$W/CODE/AgenticRL-r-<commit>` 跑|
|环境|conda 环境 `agenticrl`（`$W/ENV/miniconda3`），用 `$W/CODE/run_env.sh` 激活|
|数据|`$W/DATA/agenticrl`|
|模型|`$W/MODEL`（和 AutoCredit 共用，已经下载过的直接用）|
|结果|`$W/RESULT/agenticrl/runs/<EXP>/<RUN_NAME>`|
|报告|`$W/RESULT/agenticrl/handoff`，推到 `cluster-handoff`|
|密钥|`$W/SECRETS/`（目录 700、文件 600）|

## 2. 环境（待填）

Python 3.11（和本地一致）。装了什么、torch / CUDA 版本、哪些包要从特定源装。

## 3. 集群设置

```bash
cd $W/CODE/AgenticRL
cp configs/cluster/cluster.env.example configs/cluster/cluster.env   # 逐项核对
bash scripts/cluster/preflight.sh
```

## 4. 实例和变量映射

Training Experiment 注入 `RANK`、`WORLD_SIZE`、`MASTER_ADDR`、`MASTER_PORT`，脚本通过 `cluster.env` 的 `AR_ENV_*` 映射成 `AR_NODE_RANK` 等；Notebook 里按单实例处理。每实例几张卡、怎么并行，等有了训练框架再写。

## 5. 入口命令（待填）

每个入口一行：做什么、命令、关键环境变量、产物在哪。

## 6. 验证状态

|项|状态|证据|
|---|---|---|
|`make test`|未验证||
|`preflight.sh`|未验证||
|`report.sh push` 到 `cluster-handoff`|未验证||
