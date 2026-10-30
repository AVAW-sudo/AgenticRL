#!/usr/bin/env bash
# 在一台多卡机器上模拟多个“单卡实例”：每张卡起一个进程，各自设好平台变量（RANK、WORLD_SIZE、MASTER_ADDR、MASTER_PORT，
# 变量名按 cluster.env 的 AR_ENV_*）、CUDA_VISIBLE_DEVICES 和各自的 AR_LOCAL_TMP，然后跑同一条命令。AIS 上这些由平台注入；
# Zenlayer 的 pod 一台 8 张卡，用它就能原样复用为 AIS 写的入口脚本，每张卡上的布局（训练进程和本机服务在同一张卡上）
# 和 AIS 一样。
#
#   GPUS=0,1,2,3,4 [LAUNCH_LOG=<目录>] bash scripts/cluster/local_launch.sh <命令> [参数]...
#
# 每个进程的输出写到 $LAUNCH_LOG/rank<k>.log，退出码写到 rank<k>.exit（默认目录 $AR_LOCAL_TMP/launch/<时间>）。
# 等全部结束；有一个失败，退出码就不是 0。收到 Ctrl-C 或 TERM 时一起停掉。
# 启动前用 nvidia-smi 看这些卡是不是空的：已用显存超过 LAUNCH_BUSY_MIB（默认 2048）就拒绝，避免占到别人的卡；
# 确认是自己的残留进程后可以用 LAUNCH_ALLOW_BUSY=1 跳过。没有 nvidia-smi 时（本机测试）不检查。
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/_common.sh"
ar_load_env --optional

[ $# -ge 1 ] || ar_die "用法：GPUS=0,1,2,3,4 bash scripts/cluster/local_launch.sh <命令> [参数]..."
[ -n "${GPUS:-}" ] || ar_die "没有给 GPUS：写成逗号分隔的卡号，例如 GPUS=0,1,2,3,4"
IFS=, read -r -a gpus <<<"$GPUS"
n=${#gpus[@]}
LAUNCH_LOG="${LAUNCH_LOG:-$AR_LOCAL_TMP/launch/$(date +%Y%m%d-%H%M%S)}"
mkdir -p "$LAUNCH_LOG"

if [ "${LAUNCH_ALLOW_BUSY:-0}" != 1 ] && command -v nvidia-smi >/dev/null 2>&1; then
    busy=""
    for g in "${gpus[@]}"; do
        used="$(nvidia-smi --query-gpu=memory.used --format=csv,noheader,nounits -i "$g" | tr -d ' ')"
        [ "${used:-0}" -le "${LAUNCH_BUSY_MIB:-2048}" ] || busy="$busy $g(${used} MiB)"
    done
    [ -z "$busy" ] || ar_die "这些卡已经有人在用：$busy。换一组 GPUS；确认是自己的残留进程后再用 LAUNCH_ALLOW_BUSY=1"
fi

LAUNCH_MASTER_PORT="${LAUNCH_MASTER_PORT:-29500}"
ar_pick_port LAUNCH_MASTER_PORT
v_rank="${AR_ENV_NODE_RANK:-RANK}"
v_size="${AR_ENV_NNODES:-WORLD_SIZE}"
v_addr="${AR_ENV_MASTER_ADDR:-MASTER_ADDR}"
v_port="${AR_ENV_MASTER_PORT:-MASTER_PORT}"

pids=()
k=0
for g in "${gpus[@]}"; do
    (
        export CUDA_VISIBLE_DEVICES="$g" AR_LOCAL_TMP="$AR_LOCAL_TMP/rank$k"
        export "$v_rank=$k" "$v_size=$n" "$v_addr=127.0.0.1" "$v_port=$LAUNCH_MASTER_PORT"
        exec "$@"
    ) >"$LAUNCH_LOG/rank$k.log" 2>&1 &
    pids+=("$!")
    k=$((k + 1))
done
ar_log "started $n process(es) on GPUs $GPUS (master port $LAUNCH_MASTER_PORT); logs in $LAUNCH_LOG"

stop_all() {
    local p
    for p in "${pids[@]}"; do kill "$p" 2>/dev/null || true; done
}
trap 'stop_all; exit 130' INT TERM

fail=0
k=0
for p in "${pids[@]}"; do
    if wait "$p"; then rc=0; else rc=$?; fi
    echo "$rc" >"$LAUNCH_LOG/rank$k.exit"
    if [ "$rc" != 0 ]; then
        ar_warn "rank $k（GPU ${gpus[$k]}）退出码 $rc，日志 $LAUNCH_LOG/rank$k.log"
        fail=1
    fi
    k=$((k + 1))
done
[ "$fail" = 0 ] || exit 1
ar_log "all $n process(es) exited 0"
