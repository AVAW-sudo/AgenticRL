# AIS 开发与 Training Experiment 使用约定

本文记录当前项目的开发 pipeline，供后续开发和协作使用。平台资源信息来自当前使用约定；实际分配资源以每次 Experiment 配置和运行日志为准。

## 1. 开发与运行流程

1. 在 Notebook 中开发代码、准备环境和数据，进行必要的小规模调试。
2. 集群资源为 108 张 B300；这表示集群总资源，不表示单个任务可以使用全部 GPU。多卡数据并行训练采用 PyTorch DDP。
3. 正式训练和推理通过 Training Experiment 提交。
4. 每个训练或推理任务都要提供对应的 `.sh` 启动脚本和一条可直接填写到 Experiment 的入口命令。
5. 提交时记录代码版本、环境、数据版本、资源配置、参数和输出目录；结束后检查日志、指标与产物。

多卡推理应根据任务选择数据分片或模型并行方案，不强制套用训练用的 DDP。

## 2. 文件系统、目录边界与隐私

- AIS File System 挂载位置：`~/aigc_video_research_sg`，当前对应 `/home/work/aigc_video_research_sg`。
- 个人开发路径：`/home/work/aigc_video_research_sg/wangjing`。
- 日常搜索、读取、修改、清理和产物写入均应限定在个人开发路径内。
- 不扫描或读取其他人的项目、数据和凭据；不修改、移动、删除其他人的文件。跨目录使用共享资源时，应先获得资源所有者授权。
- 不在代码、文档、日志或启动命令中写入 token、密码、访问密钥等秘密；使用平台提供的凭据注入机制。避免打印完整环境变量。
- 清理缓存或实验结果时，明确指定自己的目标目录，避免对共享根目录执行递归操作。

| 目录 | 用途 |
| --- | --- |
| `CODE/` | Python 程序、训练/推理脚本与使用文档 |
| `ENV/` | Miniconda、环境描述和依赖清单 |
| `DATA/` | 数据集与数据缓存 |
| `MODEL/` | 模型文件与模型缓存 |
| `RESULT/` | 每次实验的日志、指标、checkpoint 和推理结果 |

Notebook 与 Experiment 应使用一致的项目挂载路径。Conda 环境包含绝对路径，挂载位置变化时应在目标路径重新创建环境，不能假定直接搬动目录后仍可运行。

## 3. 环境管理

当前 Miniconda 路径：`/home/work/aigc_video_research_sg/wangjing/ENV/miniconda3`。

当前项目环境名为 `test-gpu`，使用 Python 3.11；直接依赖记录在 `ENV/requirements-gpu.txt`，包括 PyTorch 2.13.0+cu132、torchvision 0.28.0+cu132、NumPy 2.4.6 和 datasets 5.1.0。环境基础配置位于 `ENV/environment.yml`，使用 conda-forge。

Notebook 终端手动激活：

```bash
source /home/work/aigc_video_research_sg/wangjing/ENV/miniconda3/etc/profile.d/conda.sh && conda activate test-gpu
```

在项目根目录重建环境（仅用于环境不存在时）：

```bash
ENV/miniconda3/bin/conda env create -f ENV/environment.yml
ENV/miniconda3/bin/conda run -n test-gpu python -m pip install -r ENV/requirements-gpu.txt
```

`requirements-gpu.txt` 固定了直接依赖版本，尚未锁定全部传递依赖。需要严格复现实验时，还应保存完整包版本清单。新的项目依赖安装到独立环境中，避免向 `base` 混装训练依赖；正在运行的 Experiment 使用的环境和代码应保持稳定。

## 4. Training Experiment 入口约定

统一调用结构：

```text
CONDA_ENV_NAME=<环境名> bash <项目路径>/CODE/run_env.sh bash <项目路径>/CODE/<repo_name>/<训练或推理脚本>.sh
```

当前 DDP 训练的一行入口命令：

```bash
CONDA_ENV_NAME=test-gpu bash /home/work/aigc_video_research_sg/wangjing/CODE/run_env.sh bash /home/work/aigc_video_research_sg/wangjing/CODE/run_test_gpu_ddp.sh
```

`run_env.sh` 会激活环境、设置缓存路径、打印 Python/PyTorch/GPU 信息并执行后续命令，不依赖交互终端的 `conda init`。入口中的 `bash` 可避免依赖脚本执行权限。

每个新任务交付时应包含：

- Python 训练或推理程序。
- 对应的 `run_train_<任务名>.sh` 或 `run_infer_<任务名>.sh`，集中声明实际运行参数。
- 可直接复制到 Training Experiment 的一行入口命令。
- 所需环境、数据/模型路径、实例数、每实例 GPU 数和预期输出位置。

例如，新增 `CODE/<repo_name>/run_infer_example.sh` 后，其入口形式为以下命令；这是模板，该脚本目前尚不存在：

```bash
CONDA_ENV_NAME=test-gpu bash /home/work/aigc_video_research_sg/wangjing/CODE/run_env.sh bash /home/work/aigc_video_research_sg/wangjing/CODE/<repo_name>/run_infer_example.sh
```

脚本应使用 `set -euo pipefail`，从脚本位置推导项目根目录，避免依赖 Experiment 的工作目录。需要可配置参数时显式支持参数透传或环境变量，不能假设现有脚本已支持。

## 5. 当前 DDP 脚本的资源约束

`run_test_gpu_ddp.sh` 使用 `torchrun --nproc-per-node=1`，当前按每实例一个训练进程设计，建议每实例分配一张 GPU。它不会自动使用实例内的全部 GPU。

| 启动脚本读取的变量 | 当前脚本中的含义 |
| --- | --- |
| `RANK` | 实例编号，从 0 开始，传给 `--node-rank` |
| `WORLD_SIZE` | 实例总数，传给 `--nnodes` |
| `MASTER_ADDR` | 主实例可被所有训练实例访问的地址 |
| `MASTER_PORT` | 各实例一致、可通信的 rendezvous 端口 |
| `CUDA_VISIBLE_DEVICES` | 平台分配给当前实例的可见 GPU |

提交前应确认平台实际注入的变量名称及含义符合上述约定。不同实例使用不同的 `RANK`，并共享相同的 `WORLD_SIZE`、`MASTER_ADDR` 和 `MASTER_PORT`；多实例场景不能把 `MASTER_ADDR` 设置为各自的 localhost。

注意：训练 Python 进程中，`torchrun` 设置的 `WORLD_SIZE` 表示总进程数，`RANK` 表示全局进程编号，`LOCAL_RANK` 表示实例内进程编号。当前每实例只有一个进程，所以实例数与总进程数相等。

若改为每实例多 GPU，需要同步修改进程数和节点编号的传入方式，并确认平台变量语义；不能仅修改 `--nproc-per-node` 而继续假定所有变量含义不变。

当前每进程 batch size 为 128，未使用梯度累积时，有效全局 batch size 为 `128 × 总进程数`。调整 GPU 数量后，需要重新评估学习率和 batch size。

## 6. 数据和模型缓存

当前 `run_env.sh` 设置：

| 变量 | 项目内路径 |
| --- | --- |
| `HF_HOME` | `MODEL/hf_cache` |
| `HF_DATASETS_CACHE` | `DATA/hf_datasets_cache` |
| `TORCH_HOME` | `MODEL/torch_cache` |

当前 DDP 入口使用 `--offline`，应在 Notebook 阶段预先下载 CIFAR-10，并确保每个 Experiment 实例能读取缓存：

```bash
/home/work/aigc_video_research_sg/wangjing/ENV/miniconda3/envs/test-gpu/bin/python -c 'from datasets import load_dataset; print(load_dataset("uoft-cs/cifar10", cache_dir="/home/work/aigc_video_research_sg/wangjing/DATA/hf_datasets_cache"))'
```

避免让多个训练实例同时下载或修改同一份缓存。新增模型时，也应提前准备权重并记录模型来源和版本。私有数据与模型需遵循其访问权限，不将内容或凭据输出到公开日志。

## 7. 实验输出与可复现性

当前 DDP 样例输出目录固定为 `RESULT/cifar10_resnet18_hf_ddp/`，产物包括 `metrics.jsonl`、`last.pt` 和 `best.pt`。重复运行会向指标文件追加内容，并覆盖同名 checkpoint。

正式实验应为每次运行指定独立目录，例如 `RESULT/<任务名>/<实验ID>/`。同一次 DDP 运行的所有实例应使用相同实验 ID；不要让各实例独立生成时间戳导致目录不一致。当前脚本尚未实现实验 ID 参数，需在对应任务脚本中显式设置 `--output_dir`。

建议随实验保存代码版本或代码快照、入口命令、训练参数、依赖版本、数据/模型版本、随机种子、实例/GPU 数以及关键运行日志。共享指标通常由 rank 0 写入。普通 DDP 的完整 checkpoint 可由 rank 0 保存；FSDP / distributed checkpoint 的保存过程可能包含 collective，必须由所需进程组的所有 rank 按相同顺序参与，不能统一包在 `if rank == 0` 中。推理分片输出应带进程编号，避免并发覆盖。

训练程序支持 `--resume`，但当前 DDP shell 未暴露该参数。需要断点续训时，应在任务脚本中显式传入 checkpoint 路径，同时确认模型、优化器和训练参数兼容。

## 8. 提交前检查与排查顺序

1. 确认所有实例的挂载路径一致，环境、代码、数据和模型均可访问。
2. 确认入口指向本人的项目目录，环境名与任务匹配。
3. 确认资源配置与 DDP 启动方式一致，平台已提供所需分布式变量。
4. 确认离线缓存已准备好，实验输出目录独立且可写。
5. 启动后先查看环境日志中的 Python 路径、PyTorch/CUDA 版本、GPU 可见数量及 rank 信息，再查看首个训练 step。
6. 若卡在分布式初始化，优先核对所有实例是否已启动、rank 是否唯一、主实例地址和端口是否可达；若卡在加载数据，检查缓存和共享存储访问。

Notebook 中的验证只代表当前 Notebook 环境。Experiment 的镜像、驱动、挂载和资源分配仍需以实际任务日志确认。

## 9. 各仓库的 AIS 适配约定

每个仓库都在 `CODE/<repo_name>/` 内维护自己的环境准备、训练和推理入口脚本，并提供 `<repo_name>_AIS_Usage.md`。通用环境激活入口 `CODE/run_env.sh` 由各仓库复用；Conda 环境和依赖清单统一放在个人项目 `ENV/` 下。

每份仓库文档应包含：

- 上游来源与版本、本地适配改动和复现目标。
- 独立环境名、依赖安装方式、模型及数据准备命令。
- 实例数、每实例 GPU 数、实际并行方案及平台变量映射。
- 可直接复制的训练与推理 Experiment 入口命令。
- 日志、checkpoint、推理产物路径及续训方式（如支持）。
- 已完成的验证、尚未验证的环节及当前阻塞。

新增或移动入口时，同步更新仓库文档中的命令；不在文档中保存凭据。

当前仓库：

| 仓库 | AIS 使用说明 |
| --- | --- |
| TVRL | [TVRL_AIS_Usage.md](TVRL/TVRL_AIS_Usage.md) |

## 10. 多卡任务排障与验收经验

以下经验来自 TVRL 的 AIS 适配与 Experiment 日志，具体改动及验证状态见仓库文档。

### Smoke 必须覆盖任务退出

- 最小 smoke 应覆盖 rollout/前向、reward（如有）、反向与参数更新、checkpoint 保存、日志服务收尾，以及所有实例正常退出。
- 出现 `step 1/1`、视频产物或 `Checkpoint saved`，只证明对应阶段已执行；部分 worker 显示 Success，不能代替 master 和整个 Experiment 的成功状态。
- 按“1 step 完整生命周期 → 3–5 step 稳定性 → 正式训练”推进。记录哪些结论来自日志、哪些来自代码审阅、哪些尚待运行验证。

### 分布式保存与 NCCL 超时

- 检查周期保存和最终保存是否重复写同一个 step；在所有 rank 上维护一致的保存完成状态，避免重复覆盖。
- rank 0 专属操作与 collective 操作应明确区分。所有 rank 必须以相同顺序进入所需 collective；尤其检查训练结束、异常处理和 checkpoint 分支。
- NCCL 超时排查应从最早的异常或进程分歧开始，结合各 rank 日志定位。若主进程还在保存、其他进程已退出，优先修复调用不一致；单纯增加 timeout 无法解决此类问题。
- 保存失败或保存后又开始覆盖的 checkpoint，未经加载验证不能保证可用于续训。重新验证使用新 RUN_NAME，避免自动恢复到存疑目录。

### W&B 与环境配置

- W&B 登录成功仅说明凭据可用于认证，仍需确认目标 entity/project 及其访问权限；entity 应使用真实用户名或团队标识，不凭显示名称推断。
- 在线服务初始化失败应与 GPU 计算失败区分。可先在 Notebook 做轻量的认证/权限排查；需要隔离网络问题时显式使用离线记录，并记录后续补传方式。
- 平台显式注入的环境变量可能覆盖脚本默认值。修正 entity、project 等配置时，同时检查 Experiment 中是否保留旧值。
- 安装可选加速依赖前查看依赖解析结果，避免无意升级已跑通的 Torch/CUDA 栈；安装后同步直接依赖与完整锁定文件。环境变更放在运行间隙，并用新进程验证。
- 安装成功不等于加速内核生效；涉及 reward 梯度的任务还需确认反向传播兼容性，再比较耗时和显存。

### 视频模型预处理

- 预抽帧视频需保留实际 FPS、原始帧数与抽样帧索引。处理器默认 FPS 可能让时间戳与原视频不一致，影响时序相关评分。
- 将性能回退提示、预处理行为变化提醒与实际异常分别处理；不能仅为消除警告而改变输入语义。
- reward 预处理或依赖行为发生变化时，使用新的实验名并记录改动，避免把不同设置的曲线混作同一次实验。
