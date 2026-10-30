# Zenlayer Usage

> **AgenticRL 注：** 这份指南从 AutoCredit 原样带过来。登录、上传、tmux、Codex 的部分对两个项目都适用；里面 AutoCredit 的路径和工单（M2.0-00 等）是已经验证过的例子，AgenticRL 换成 `CODE/AgenticRL`、环境 `agenticrl` 照用。AgenticRL 自己的环境和入口见 [AgenticRL_Zenlayer_Usage.md](../AgenticRL_Zenlayer_Usage.md)。

Zenlayer H200 GPU 集群使用指南：登录、传文件、进入节点、跑任务。

> 来源：用户整理的 [Confluence 手册](https://confluence.shopee.io/pages/viewpage.action?pageId=3093093024)、Zhuang Li 的 SCP 上传指南和实际上手经验；补充 AutoCredit M2.0-00 在 2026-10-28～29 的验证记录。本次未登录核对 Confluence 原文，登录地址、白名单和权限联系人沿用用户提供的资料。
> 标注「待确认」的内容没有在本次 bringup 验证。平台接入政策以内部手册为准；AutoCredit 的执行约定见 [AGENTS.md](../AGENTS.md)，环境、入口和验收状态见 [AutoCredit_Zenlayer_Usage.md](../AutoCredit_Zenlayer_Usage.md)。

## 速查：日常连接和 Codex

```bash
# [Mac] 登录跳板机
smc toc 10.220.43.97

# [跳板机] 进入同一个 pod，才能接回原来的 tmux
kubectl exec -it -n training research-a-master-0 -- bash

# [pod] 查看 GPU；只在自己的目录操作
nvidia-smi
W=/aigc/aigc_research/wangjing
cd "$W/CODE/AutoCredit"

# 默认 tmux socket；2026-10-29 当前 Codex 会话名为 codex
tmux ls
tmux new -A -s codex
# 训练另开一个终端连接，再接入独立会话
# tmux new -A -s train

# 在 codex 会话里启动；on-request 由模型判断何时请求批准
codex --sandbox danger-full-access --ask-for-approval on-request

# 恢复 Codex 历史会话时，使用这一条替代上面的启动命令
# codex resume --last --sandbox danger-full-access --ask-for-approval on-request
```

- tmux 默认前缀为 `Ctrl+b`；配置成 `Ctrl+a` 后才使用 `Ctrl+a`。离开而保持运行：按前缀、松开、再按 `d`。
- `exit` / `Ctrl+d` 会结束当前 shell；最后一个 pane/window 结束时，该会话也会结束。
- Codex 与训练各用一个会话。同一会话新增窗口用「前缀，再按 `c`」，切换用「前缀，再按 `n`」。
- 登录凭据清理见第 5 节；不要直接删除共享账号下不属于自己会话的凭据。

## 1. 整体结构

```text
Mac ──smc──▶ 跳板机 10.220.43.97 ──kubectl──▶ Zenlayer K8s 集群
                                             ├─ research-a-master-0  (8×H200)
                                             ├─ research-a-worker-0  (8×H200)
                                             └─ research-a-worker-1  (8×H200)
                                                       │
                                              共享存储 /aigc

白名单内 Linux 机器 ──scp──▶ 38.100.152.163:36000 ──▶ 同一块 /aigc
```

- Zenlayer 是 Shopee 租用的海外 GPU 机房，接入 Shopee 的 Kubernetes 集群。
- Mac 经跳板机进入 pod；SCP 经专用上传服务器，是另一条通道。
- 用户资料中的当前布局是三个 8 卡 pod，共 24 张 H200；申请以 8 卡机器为单位。本次只验证 `research-a-master-0` 的单 pod 运行。
- **总容量不等于个人配额**：24 张卡与同事共用，AutoCredit 用两个 pod、同时最多 16 张（2026-10-29 起，原来是 12 张），具体工单可更低（M2.0-00 最多 4 张）。空闲卡也要遵守分配与工单上限。
- `/aigc` 在各 pod 共享；只在 `/aigc/aigc_research/wangjing/` 下搜索、读写，不列举其他人的目录或操作其进程。

## 2. 一次性准备

### 2.1 安装 smc（Mac）

```bash
curl -fsSL https://n.shp.ee/install-smc | sh
source ~/.zshrc
smc version
```

按用户安装经验，入口在 `~/.local/bin/smc`，安装程序会更新 `~/.zshrc`。当前终端若报 `command not found`，重新载入配置或开新终端；其他 shell 检查对应的启动文件。

### 2.2 申请权限

|需要什么|找谁 / 怎么做（来自用户资料）|
|---|---|
|跳板机登录|Tech Lead 将你加入 CMDB 服务 `shopee.mp_intelligence_and_data.aigc.cloud.zenlayer` 的 developer 角色|
|上传私钥 `uploader.private`|内部手册 Step 2 的下载链接；是否每人一把待确认|
|可选示例仓库 zenlayer-example|联系 weijian.xiong@shopee.com|

权限管理表和支持群链接见内部手册。若 GitLab 报 `Signing in using your Google account without a pre-existing GitLab account is not allowed`，请管理员检查该实例的账号关联与仓库授权；已有 pod 不一定需要重新获取示例仓库。

### 2.3 配置上传（白名单内 Linux 机器）

下列出口网段和服务器来自用户提供的上传指南，本次未重新验证：

|出口网段|标识|
|---|---|
|147.136.172.0/27|my-ytl|
|143.92.100.64/27|us|
|134.65.77.0/26|my-bdc|

|服务器|目标目录|用途|
|---|---|---|
|38.100.152.163:36000|`/aigc`|GPU 训练使用这台|
|38.100.152.162:36000|`/coins`|coins，非本项目存储|

```bash
# 在发起上传的 Linux 机器执行，不在 pod 执行
curl -s https://ip.sb
nc -vz -w 3 38.100.152.163 36000

mkdir -p ~/.ssh
chmod 700 ~/.ssh
cp uploader.private ~/.ssh/uploader.private
chmod 600 ~/.ssh/uploader.private
ssh-keygen -y -f ~/.ssh/uploader.private >/dev/null && echo KEY_OK
```

将以下条目加入该上传机器的 `~/.ssh/config`，已有同名条目时更新原条目：

```sshconfig
Host zl-aigc
    HostName 38.100.152.163
    User uploader
    Port 36000
    IdentityFile ~/.ssh/uploader.private
    StrictHostKeyChecking ask

Host zl-coins
    HostName 38.100.152.162
    User uploader
    Port 36000
    IdentityFile ~/.ssh/uploader.private
    StrictHostKeyChecking ask
```

```bash
chmod 600 ~/.ssh/config
```

首次连接核对管理员提供的主机指纹。草稿中的 `StrictHostKeyChecking no` 已改为保留首次确认。上传私钥留在上传机器，不复制进 `/aigc`，不提交仓库。

可选快捷函数（加入上传机器的 shell 配置）：

```bash
zl-aigc() { scp -r "$@" zl-aigc:/aigc/aigc_research/wangjing/DATA/inbox/; }
```

## 3. 日常使用

### 3.1 登录跳板机，进入 pod

```bash
# Mac
smc toc 10.220.43.97

# 跳板机：查看自己的三个 pod
kubectl get pods -n training research-a-master-0 research-a-worker-0 research-a-worker-1 -o wide
kubectl exec -it -n training research-a-master-0 -- bash
```

进入 worker 时替换 pod 名。提示符从跳板机的 `SRO@...` 变为 pod 中的 `work@research-a-master-0`。不要为了找 tmux 会话而切换到不同 pod。

### 3.2 建个人目录

```bash
# pod 内执行；其他使用者替换为自己的个人目录
W=/aigc/aigc_research/wangjing
mkdir -p "$W"/{CODE,ENV,DATA,MODEL,RESULT,SECRETS,TEMP}
chmod 700 "$W/SECRETS"
cd "$W"
```

用户经验：跳板机的 `SRO` 与 pod 的 `work` 权限不同，不能假定跳板机可以写 pod 创建的目录。目录和环境在 pod 内准备。密钥文件权限设为 600；同一 UID 的用户之间，目录名与 chmod 不是独立身份隔离。

### 3.3 上传和下载文件

```bash
# 白名单内 Linux 机器上传
scp -r ./my_dir zl-aigc:/aigc/aigc_research/wangjing/DATA/inbox/
# 不用 SSH config 时
scp -r -i ~/.ssh/uploader.private -P 36000 ./my_dir \
  uploader@38.100.152.163:/aigc/aigc_research/wangjing/DATA/inbox/

# 下载（示例结果目录需替换）
scp -r zl-aigc:/aigc/aigc_research/wangjing/RESULT/example ./
```

如果上传服务允许远程 shell，可用 `ssh zl-aigc 'ls -lh /aigc/aigc_research/wangjing/'` 查看个人目录；该能力及下载通道本次未验证，也可以在 pod 内查看。用户曾在 us 网段测得约 6 MB/s，仅作历史参考。大文件传输在发起端的 tmux 中执行。

M1.4-04 接收时已确认：个人目录根为 755，上传账号 `uploader` 无法写入。以后上传到 `DATA/inbox/`；2026-10-29 已在 pod 内建好该目录，组为 `users`、权限为 `2775`（setgid 让新文件继承组）。接收后校验、安装并归档到个人 `DATA/transfer/`，不要直接上传覆盖训练数据。此次临时放在 `/aigc/m1-to-zenlayer-20261029/` 的原包，待 Zenlayer 报告明确核对通过后，由上传端的 `uploader` 清理；pod 接收流程不删除原包。该目录权限已核对，下一次 SCP 写入尚未实测。

### 3.4 外网与 Hugging Face 模型

M2.0-00 已验证 GitHub、PyPI、Hugging Face 可达，wandb API 可认证读写项目。四个实际模型已下载完成：Wan2.2 TI2V 5B、VideoReward、Qwen2 VL 2B、SAM2.1。**大模型下载不再是待确认项**；不要把某个历史 CDN 域名解析失败等同于 Hugging Face 下载不可用。

当前环境提供 `hf download`（已核对本机帮助），缓存统一放在个人目录：

```bash
W=/aigc/aigc_research/wangjing
export HF_HOME="$W/MODEL/hf_cache"
# 示例；已有模型无需重复下载，正式任务按工单固定 revision
CONDA_ENV_NAME=autocredit bash "$W/CODE/run_env.sh" \
  hf download Wan-AI/Wan2.2-TI2V-5B-Diffusers \
  --revision b8fff7315c768468a5333511427288870b2e9635 \
  --local-dir "$W/MODEL/Wan2.2-TI2V-5B-Diffusers"
```

先查自己的 `MODEL/`。如需复用同事模型，由对方提供已授权路径；不运行遍历 `/aigc/aigc_research/*/MODEL` 的命令。`run_env.sh` 同时统一 HF、pip、torch、wandb 缓存。

## 4. 跑任务

### 4.1 GPU 使用约定

启动前执行 `nvidia-smi`，按工单选择空闲且已分配的卡，不终止其他人的进程。AutoCredit 同时最多 16 张（两个 pod）；一个训练任务只在一个 pod 里；工单上限更低时按工单执行。正常运行的正式实验不擅自停止。

M2.0-00 已验收为 **ok**。M1.4-04 数据接收和 CPU 验证已通过，但 M1.4-03 的 Zenlayer 预检已由本地取消（`7dce399`），M1-final-2 改由 AIS 的 M1.4-05 收口；不占卡，等待后续工单。实时状态以 [zenlayer-handoff / CURRENT_STATUS](https://github.com/AVAW-sudo/AutoCredit/blob/zenlayer-handoff/handoff/CURRENT_STATUS.md) 为准，不把历史空闲记录当作启动许可。

### 4.2 环境与精度

- 容器根文件系统/家目录不能当作持久存储；pod 重建后可能丢失。代码、数据、模型、环境、checkpoint 放个人 `/aigc` 目录。
- AutoCredit 已有 `ENV/miniconda3/envs/autocredit`，Python 3.11.18；用 `CODE/run_env.sh` 激活。新项目如需其他依赖，新建环境，不覆盖正在被任务使用的环境。
- M2.0-00 实测驱动 580.105.08，`nvidia-smi` 显示 CUDA 13.0；实际验证过的 torch 为 2.13.0+cu132、torchvision 0.28.0+cu132，torch 的 CUDA runtime 为 13.2。驱动显示值与 wheel runtime 版本不同，不能仅凭版本字符串判断能否运行；新环境仍要验证。
- TorchAudio 使用与 AIS 相同的 2.11.0+cpu，FFmpeg 8.1.2；详见项目环境复现记录，不直接按通用示例替换这些依赖。
- **Zenlayer 标准设置**：`run_env.sh` 在 conda 激活后、执行命令前清除 `TORCH_ALLOW_TF32_CUBLAS_OVERRIDE`（M2.0-00 r1 做法），由应用自身控制精度。

其他项目建独立环境的示例：

```bash
W=/aigc/aigc_research/wangjing
source "$W/ENV/miniconda3/etc/profile.d/conda.sh"
conda create --override-channels -c conda-forge -p "$W/ENV/myenv" python=3.11 -y
conda activate "$W/ENV/myenv"
```

### 4.3 tmux、断线与命名 socket

前台进程在终端断线后可能收到退出信号；长任务放在 tmux。tmux 能保留断线前的会话，不能抵御 pod 重建或节点故障，checkpoint 和日志仍需写到 `/aigc`。

```bash
tmux new -A -s train
# 离开：前缀，再按 d
# 回到同一 pod 后
tmux attach -t train
```

如果 `Ctrl+b` 被本地 VS Code 快捷键截获，可修改本地快捷键，或改用 `Ctrl+a`。为避免改变共享 `work` 账号下其他会话的键位，可以用个人配置和独立 socket：

```bash
W=/aigc/aigc_research/wangjing
mkdir -p "$W/ENV"
# 已有配置时编辑原文件，以下用于首次创建
cat > "$W/ENV/tmux.conf" <<'EOF'
set -g prefix C-a
unbind C-b
bind C-a send-prefix
EOF

# 新建个人 tmux server；以后 ls/attach 都带同一个 -L
tmux -L wangjing -f "$W/ENV/tmux.conf" new -A -s codex
# 修改配置后，在另一个终端执行以更新自己的 server
tmux -L wangjing source-file "$W/ENV/tmux.conf"
tmux -L wangjing ls
tmux -L wangjing attach -t codex
```

配置在 `/aigc` 保留，pod 重建后仍可用同一 `-f` 路径启动新的 server；原会话不会恢复。`Ctrl+a` 连按两次可把这个键传给里面的程序。当前已存在的默认 socket `codex` 会话仍用速查里的命令连接，这个示例不会把它搬到新 server。

M2.0-00 的任务曾用 `autocredit` socket；查它需 `tmux -L autocredit ls`，接入需 `tmux -L autocredit attach -t 会话名`。普通 `tmux ls` 看不到另一 socket 的会话。对应任务现已退出，查不到 server 是正常情况。

日志写入各自 run 目录。用管道收日志时设置 `set -o pipefail`，避免把 `tee` 成功误当成训练成功；项目 launcher 已记录各实例退出状态。监控只针对自己的任务。

### 4.4 AutoCredit：单 pod 模拟单卡实例（已验证）

pod 曾注入 `RANK=0`、`WORLD_SIZE=3` 及跨 pod master 地址。单 pod 任务使用 `scripts/cluster/local_launch.sh` 覆盖这些值，每张指定 GPU 一个实例，服务和训练共用该实例的 GPU；不要把继承的 WORLD_SIZE 当作本次进程数。

```bash
# 模板：先替换 COMMIT、run、exp，并按工单确认 GPUS
W=/aigc/aigc_research/wangjing
R="$W/CODE/AutoCredit-r-COMMIT"
GPUS=0,1 bash "$R/scripts/cluster/local_launch.sh" \
  env RUN_NAME="<run>" EXP="<exp>" WANDB_MODE=online CONDA_ENV_NAME=autocredit \
  bash "$W/CODE/run_env.sh" bash "$R/scripts/cluster/run_train.sh"
```

正式实验从固定 commit 的干净独立 worktree 启动。`AC_LOCAL_TMP` 按实例区分，`cluster.env` 要允许 launcher 覆盖它；日志路径与启动方式见项目用法。CPU 检查隐藏 GPU 并清除 pod 的分布式变量：

```bash
W=/aigc/aigc_research/wangjing
cd "$W/CODE/AutoCredit"
CUDA_VISIBLE_DEVICES='' CONDA_ENV_NAME=autocredit bash "$W/CODE/run_env.sh" \
  env -u RANK -u WORLD_SIZE -u LOCAL_RANK -u LOCAL_WORLD_SIZE -u MASTER_ADDR -u MASTER_PORT \
  python "$W/CODE/reap_children.py" make test
```

这里的 `reap_children.py` 是 M2.0-00 个人工具，用于回收本次命令的子进程，避免 pod 的 PID 1 留下孤儿服务；不要用全局 kill 命令清理同账号的其他任务。

### 4.5 跨 pod 任务与多机多卡（待确认）

**远程控制已验证**：master 可通过 `OMPI_MCA_plm_rsh_agent=/etc/mpi/kubexec.sh` 在 worker 执行命令，不需要 SSH/22。M1.4-03 各任务仍限于单 pod，后台 tmux 会话名用 RUN_NAME，日志写 `/aigc`；worker 缺少的 tmux 已放入共享的 `ENV/cluster-tools`。具体启动模板和按 pod/run 隔离的 socket、端口、临时目录见 [项目用法第 3.1 节](../AutoCredit_Zenlayer_Usage.md#31-从-master-管理-worker-0各任务仍在单-pod-内)。

以下跨 pod DDP 是另一件事，未验证，也不用于当前工单。用户资料推荐 master 发起 `mpirun`，内部再调用 `torchrun`，或直接启动每卡进程。曾观察到 worker DNS 可解析、TCP/22 拒绝连接、ping 不可用；这些现象不能证明整个网络不通。

完整 3×8 拓扑中的节点 rank 是 0～2，global rank 是 0～23，local rank 是 0～7；这只是拓扑说明，**不是给本项目的 24 卡启动建议**。先按已分配卡数验证单 pod，再按工单扩展；具体跨 pod 命令向平台/已跑通的同事核实。

|迁移检查项|说明|
|---|---|
|选卡|进程通过 LOCAL_RANK 选自己的可见设备，避免全部写死 cuda:0|
|主进程|全局一次的事判断 global rank；每节点一次的事区分 local rank|
|启动拓扑|核对 nproc_per_node、nnodes、node_rank、master_addr、master_port，不继承不相干任务的值|
|batch / 学习率|world_size 变化会改变有效 batch；AutoCredit 的调整由本地研究决定|
|I/O|多个进程共享存储，按实际吞吐核对 num_workers；缓存按实例隔离|
|显存|本 pod H200 的 nvidia-smi 总显存为 143771 MiB；不可沿用 B200 的显存余量假设|
|NCCL|网卡名、IB/HCA 与 AIS 可能不同，不直接照搬推荐值|

pod 的 command 据用户资料为 `sleep infinity`，任务手动启动，跑完不需要为了下一次任务重建 pod。

### 4.6 镜像

用户资料建议优先用 luwen 已验证、记录在 zenlayer-example YAML 中的镜像；其他镜像的签名要求联系 song yuping。当前本次 bringup 未复核镜像发布流程，使用前按内部手册确认。

## 5. 在 pod 里使用 Codex

### 5.1 沙箱和批准策略

用户曾遇到 `bwrap: Failed to make / slave: Permission denied`，属于沙箱创建受限，不能靠修改项目目录权限解决。该环境可使用：

```bash
cd /aigc/aigc_research/wangjing/CODE/AutoCredit
codex --sandbox danger-full-access --ask-for-approval on-request
```

`danger-full-access` 关闭 Codex 的文件系统沙箱；`on-request` 由模型决定何时请求批准，允许自动执行命令，**不保证每条命令先确认**。这是本机 `codex-cli 0.165.0` 的 `codex --help` 所示行为；参数也见 [OpenAI CLI 文档](https://learn.chatgpt.com/docs/developer-commands?surface=cli)。沙箱与批准策略是不同设置，个人目录边界仍按 AGENTS.md 执行。

```bash
codex --version
codex --help
# 恢复最近会话；也可以把 --last 换成已知会话 ID
codex resume --last --sandbox danger-full-access --ask-for-approval on-request
```

### 5.2 安装位置、凭据与退出

2026-10-29 实测命令入口为 `/home/work/.local/bin/codex`，解析到 `/home/work/.codex/packages/standalone/releases/0.165.0-x86_64-unknown-linux-musl/bin/codex`。当前安装不在个人 `/aigc` 目录；以前“已装在 /aigc”的说明不适用于这个入口。可用 `command -v codex` 检查，pod 重建后重新核对安装与登录，不假定它仍在。

凭据可能位于 `CODEX_HOME`（默认 `~/.codex`）下的 `auth.json`，也可能保存在系统凭据库；不能只检查一个固定文件判断是否退出。需清除**自己使用的**已保存登录时，退出相关会话后使用 `codex logout`。CLI 与扩展可能共享登录，先确认没有其他正在使用该登录的会话；本次文档整理不会执行退出操作。[OpenAI 认证说明](https://learn.chatgpt.com/docs/auth) 与 [logout 命令](https://learn.chatgpt.com/docs/developer-commands?surface=cli#codex-logout)。

- 不把 `auth.json`、上传私钥或 API key 放进仓库、报告或聊天，不为持久化整个工具目录而把认证缓存一起复制进共享 `/aigc`。
- 多人同为 `work` 时，家目录也不自动隔离。凭据存储和个人登录方式按公司的要求处理；不删除共享账号下来源不明的文件。
- 退出登录不会等同于清除会话历史；保留/清理历史另按需要处理，不执行整目录删除。
- 使用外部 AI 编程工具的公司政策仍待内部确认，本次能正常运行不代表已经取得政策批准。

## 6. 常见问题

|现象|检查与处理|
|---|---|
|smc: command not found|重新载入对应 shell 的 PATH 配置或新开终端|
|跳板机登录被拒|检查 CMDB developer 角色，联系 Tech Lead|
|创建个人目录 Permission denied|先确认是在 pod 的 work 身份下，不是在跳板机操作|
|SCP 超时|先查出口 IP、端口连通性与白名单；不是所有超时都能断言是白名单|
|私钥 Permissions too open|在上传机器设私钥权限 600|
|Permission denied (publickey)|检查私钥路径、目标账号和授权|
|.162 通、.163 不通|两个地址服务不同存储；分别检查，不把文件改传到无关目录|
|tmux 找不到会话|核对 pod、socket（默认 / wangjing / autocredit）、会话名；任务结束后会话可消失|
|Ctrl+b 无法传入 tmux|核对本地编辑器快捷键，或给自己的 server 配置 Ctrl+a|
|单 pod 任务等不到其他 rank|使用 local_launch.sh 覆盖 pod 注入的三节点变量|
|torch/PEFT 导入报 CUDA 库不匹配|按项目环境记录核对 torch、TorchAudio、TorchCodec 与 FFmpeg，先建新环境验证|
|同 seed 在两种 GPU 上画面不同|不能据 seed 推断跨硬件逐条一致；同一对比的组放同一平台|
|目录不能直接 rm|先确认是否自己的临时产物；RESULT/DATA 的删除按 AGENTS.md，不在共享路径用递归删除兜底|

## 7. 待确认与已验证事项

- [ ] uploader.private 获取方式、是否每人一把，以及当前上传白名单是否有变化。
- [ ] 组内最新排队/卡号分配；我们最多 16 张（两个 pod）是已确认上限，不等于随时有 16 张可用。
- [ ] 上传服务的远程 shell/下载能力（来自草稿，本次未复测）。
- [ ] 跨 pod 的标准启动脚本、MPI/SSH 机制及 NCCL 配置。
- [ ] pod 重建触发条件、家目录备份；`/aigc` 配额、备份与恢复策略。
- [ ] 公司对集群使用外部 AI 编程工具的政策要求。
- [x] 单 pod 的环境、四个真实模型下载、基模 16 条 probe 生成打分。
- [x] local_launch.sh 双实例 smoke；checkpoint、wandb 和退出状态核验。
- [x] r1 精度做法已成为标准 wrapper 设置；241 passed / 9 skipped（2026-10-29 CPU 测试）。
- [x] 本地接受 Zenlayer 为独立实验平台，M2.0-00 ok；不要求与 AIS 逐条一致。

完整证据见 [M2.0-00 验收报告](https://github.com/AVAW-sudo/AutoCredit/blob/zenlayer-handoff/handoff/20261029_M2.0-00-2.md) 和其中链接的原始对数、胶片图与诊断。
