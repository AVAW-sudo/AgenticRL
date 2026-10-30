# AgenticRL 在 Zenlayer 上的用法

> 由 Zenlayer Codex 维护：环境、入口命令、产物路径变了就改这里。登录、上传、tmux、Codex 的日常操作见 `docs/Zenlayer_USAGE.md`（那份是从 AutoCredit 带过来的，里面 AutoCredit 的例子是已经验证过的做法，换成 AgenticRL 的名字照用）。
> 现在还没有正式任务，下面是骨架；bring-up 做完以后填实。

`W=/aigc/aigc_research/wangjing`（和 AutoCredit 共用的个人目录，在共享存储上；pod 重启以后只有 `/aigc` 里的东西还在）。

## 1. 平台和约定

1. 和同事共用的 H200，我们用两个 pod（master-0、worker-0），AutoCredit 和 AgenticRL 加起来不超过分给我们的卡数；具体用几张按工单。起任务前看 `nvidia-smi`，不动别人的进程。
2. 一个训练任务只在一个 pod 里（pod 之间不能直接通信）；从 master 管 worker-0 的办法见 AutoCredit 的 `AutoCredit_Zenlayer_Usage.md` 第 3.1 节。
3. 后台任务放在 tmux 里，会话名用 `RUN_NAME`；用单独的 socket（例如 `tmux -L agenticrl`），不和 AutoCredit 的会话混在一起。

## 2. 目录

|用途|路径|
|---|---|
|代码|`$W/CODE/AgenticRL`；正式实验从 `$W/CODE/AgenticRL-r-<commit>` 跑|
|环境|conda 环境 `agenticrl`（`$W/ENV/miniconda3`），用 `$W/CODE/run_env.sh` 激活|
|数据 / 模型 / 结果|`$W/DATA/agenticrl`、`$W/MODEL`（共用）、`$W/RESULT/agenticrl`|
|临时文件|`$W/TEMP/agenticrl`|
|密钥|`$W/SECRETS/`（目录 700、文件 600）|

## 3. 集群设置

```bash
cd $W/CODE/AgenticRL
cat configs/cluster/zenlayer.env.example configs/cluster/cluster.env.example > configs/cluster/cluster.env
bash scripts/cluster/preflight.sh
```

## 4. 在一个 pod 上跑多卡

```bash
GPUS=0,1,2,3 LAUNCH_LOG=$W/RESULT/agenticrl/launch/<RUN_NAME> bash scripts/cluster/local_launch.sh <命令> [参数]...
```

每张卡起一个进程，各自带 `RANK`、`WORLD_SIZE`、`CUDA_VISIBLE_DEVICES` 和单独的临时目录，和 AIS 的单卡实例一样，所以为 AIS 写的入口脚本可以原样用。

## 5. 入口命令（待填）

## 6. 验证状态

|项|状态|证据|
|---|---|---|
|`make test`|未验证||
|`preflight.sh`|未验证||
|`report.sh push` 到 `zenlayer-handoff`|未验证||
