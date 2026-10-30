# <工单编号> 报告

> 平时用 `bash scripts/cluster/report.sh new <工单编号> --status ... --collect ...` 生成报告：标“自动”的几节会自动填好并脱敏。
> 只有 report.sh 本身跑不起来时（比如仓库坏了），才照这个模板手写，文件名 `handoff/<YYYYMMDD>_<工单编号>.md`。
> 不要写进任何 token、密码、API key，也不要贴完整的环境变量。

|项|内容|
|---|---|
|status|ok / failed / blocked（ok：达到工单的成功标准；failed：出错且自己修不了，写清试过什么；blocked：需要本地做研究上的决定才能往下做）|
|工单|ops/tasks/<工单编号>_<名字>.md|
|时间|YYYY-MM-DD HH:MM:SS +0800|
|主机|hostname|
|代码|分支 @ 短哈希（有未提交的改动时写明，并把 git diff 作为附件）|
|子模块|各子模块的路径和短哈希（没有就是“无”）|
|cluster.env|路径|

## 结论（需要填写）

一两句话：做成了什么、卡在哪里。

## 执行的命令（需要填写）

完整命令原样贴出，包括命令前面的环境变量（不要贴密钥）。

## Experiment 配置（需要填写；没有提交 Experiment 就写“无”）

实例数、每实例 GPU 数、环境名、入口命令、Experiment 名称或编号。

## 自己处理的问题（需要填写；没有就写“无”）

每条一行：现象、原因、怎么处理的（改了代码就写 commit）、会不会影响结果。

## 需要本地决定的事（需要填写；没有就写“无”）

## cluster.env 和默认值不同的项（自动）

|变量|cluster.env 里的值|默认值|
|---|---|---|

## 机器和 GPU（自动）

`uname -a` 和 `nvidia-smi --query-gpu=index,name,memory.total,memory.used,driver_version --format=csv` 的输出。

## 收集的日志（自动）

每个实例一节：exit_code、目录里的文件、每个日志的最后 200 行（脱敏后）和日志路径。
