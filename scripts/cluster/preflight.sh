#!/usr/bin/env bash
# 提交正式任务前的体检：代码版本、cluster.env、共享盘剩余空间、GPU。只读，不改任何东西。
#
#   [REQUIRE_COMMIT=<commit>] [PREFLIGHT_CLEAN=1] bash scripts/cluster/preflight.sh
#
# REQUIRE_COMMIT：当前代码必须包含这个 commit（工单里写的）。PREFLIGHT_CLEAN=1：有未提交的改动就算 FAIL（正式实验用）。
# 共享盘剩余空间低于 AR_MIN_FREE_GIB 记 FAIL：AutoCredit 曾经因为 15 个实例各复制一份缓存把 4 T 的共享盘写满，三组训练一起停掉。
# 结果按 PASS / WARN / FAIL 逐项打印，有 FAIL 时退出码是 1。项目自己的检查（数据、权重、服务）加在最后一节。
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/_common.sh"
ar_load_env --optional

fails=0
warns=0
pass() { printf 'PASS  %s\n' "$*"; }
warn() { printf 'WARN  %s\n' "$*"; warns=$((warns + 1)); }
fail() { printf 'FAIL  %s\n' "$*"; fails=$((fails + 1)); }

# ---------------------------------------------------------------- 代码
head="$(git -C "$AR_REPO" rev-parse --short HEAD 2>/dev/null || echo '?')"
if [ -n "${REQUIRE_COMMIT:-}" ]; then
    if git -C "$AR_REPO" merge-base --is-ancestor "$REQUIRE_COMMIT" HEAD 2>/dev/null; then
        pass "代码 $head 包含 REQUIRE_COMMIT=$REQUIRE_COMMIT"
    else
        fail "代码 $head 不包含 REQUIRE_COMMIT=$REQUIRE_COMMIT：先 git pull，或者换到包含它的 worktree"
    fi
else
    pass "代码 $head（没有给 REQUIRE_COMMIT，不检查版本）"
fi
dirty="$(git -C "$AR_REPO" status --porcelain --untracked-files=no 2>/dev/null | wc -l | tr -d ' ')"
if [ "$dirty" != 0 ]; then
    if [ "${PREFLIGHT_CLEAN:-0}" = 1 ]; then fail "有 $dirty 个文件未提交；正式实验只从干净的固定 commit 跑"; else warn "有 $dirty 个文件未提交"; fi
fi

# ---------------------------------------------------------------- 设置
case "$AR_CLUSTER_ENV_USED" in
    *.example) warn "没有 configs/cluster/cluster.env，用的是 example 的默认值" ;;
    *) pass "cluster.env：$AR_CLUSTER_ENV_USED" ;;
esac
ar_print_vars AR_WORKSPACE AR_RUNS_ROOT AR_HANDOFF_BRANCH AR_LOCAL_TMP

# ---------------------------------------------------------------- 共享盘
if [ -d "$AR_WORKSPACE" ]; then
    free_kib="$(df -Pk "$AR_WORKSPACE" | awk 'NR == 2 {print $4}')"
    free_gib=$((free_kib / 1024 / 1024))
    if [ "$free_gib" -lt "${AR_MIN_FREE_GIB:-50}" ]; then
        fail "$AR_WORKSPACE 所在的盘只剩 ${free_gib} GiB（低于 AR_MIN_FREE_GIB=${AR_MIN_FREE_GIB:-50}）：先估算这次要写多少，清理以后再提交"
    else
        pass "$AR_WORKSPACE 所在的盘剩 ${free_gib} GiB"
    fi
else
    warn "$AR_WORKSPACE 不存在（本机测试时正常）"
fi

# ---------------------------------------------------------------- GPU
if command -v nvidia-smi >/dev/null 2>&1; then
    if gpus="$(nvidia-smi --query-gpu=index,name,memory.used --format=csv,noheader 2>&1)"; then
        pass "GPU：$(printf '%s' "$gpus" | tr '\n' ';')"
    else
        warn "nvidia-smi 出错：$gpus"
    fi
else
    warn "没有 nvidia-smi（CPU 节点或本机测试）"
fi

# ---------------------------------------------------------------- 项目自己的检查（数据、权重、服务），有了再加

printf '\n%s FAIL，%s WARN\n' "$fails" "$warns"
[ "$fails" = 0 ]
