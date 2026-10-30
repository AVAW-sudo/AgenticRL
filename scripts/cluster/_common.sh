# scripts/cluster/*.sh 共用的函数。用 source 引入，不单独执行。
# 兼容 bash 3.2（macOS 自带），这样本地测试能直接跑这些脚本。

AR_REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export AR_REPO
# 子进程里的 Python 用这份代码（包括独立的 worktree 目录），不用 pip 安装时登记的那份
export PYTHONPATH="$AR_REPO${PYTHONPATH:+:$PYTHONPATH}"

ar_log() { printf '[%s] %s\n' "$(date '+%F %T')" "$*"; }
# 实例日志开始之前的警告先存起来，ar_node_log 开始写日志时补进去，免得只出现在终端里
AR_EARLY_WARNINGS=""
ar_warn() {
    local msg
    msg="$(printf '[%s] WARNING: %s' "$(date '+%F %T')" "$*")"
    printf '%s\n' "$msg" >&2
    if [ -z "${AR_NODE_LOG:-}" ]; then AR_EARLY_WARNINGS="$AR_EARLY_WARNINGS$msg"$'\n'; fi
}
ar_die() { printf '[%s] ERROR: %s\n' "$(date '+%F %T')" "$*" >&2; exit 1; }

# 端口：同一台宿主机上的多个 Experiment 实例共用网络，cluster.env 里的默认端口可能已经被别的任务占着。
# ar_pick_port VAR [避开的端口…]：从 VAR 的值往上找第一个能在 127.0.0.1 绑定的端口，写回 VAR 并 export。
ar_pick_port() {
    local var="$1" want port
    shift
    want="${!var}"
    port="$("$(command -v python || command -v python3)" -c '
import socket, sys
want, avoid = int(sys.argv[1]), {int(x) for x in sys.argv[2:]}
for p in range(want, want + 200):
    if p in avoid:
        continue
    s = socket.socket()
    try:
        s.bind(("127.0.0.1", p))
    except OSError:
        continue
    finally:
        s.close()
    print(p)
    break
else:
    sys.exit(1)
' "$want" "$@")" || ar_die "$var：从 $want 往上 200 个端口都被占用"
    [ "$port" = "$want" ] || ar_warn "$var=$want 被本机别的进程占用，改用 $port"
    eval "$var=\$port"
    export "${var?}"
}

# ---------------------------------------------------------------- 配置

# source cluster.env。AR_CLUSTER_ENV 可以指向别的文件（测试用）。
# 参数 --optional：cluster.env 不存在时退回 cluster.env.example（勘察时还没有 cluster.env）。
ar_load_env() {
    local f="${AR_CLUSTER_ENV:-$AR_REPO/configs/cluster/cluster.env}"
    if [ ! -f "$f" ]; then
        if [ "${1:-}" = "--optional" ]; then
            f="$AR_REPO/configs/cluster/cluster.env.example"
            ar_warn "没有 cluster.env，先用 cluster.env.example 的默认值"
        else
            ar_die "找不到 $f。先执行：cp configs/cluster/cluster.env.example configs/cluster/cluster.env，再逐项核对"
        fi
    fi
    AR_CLUSTER_ENV_USED="$f"
    # shellcheck disable=SC1090
    set -a
    . "$f"
    set +a
    ar_map_dist
    ar_export_nccl
}

# 平台变量名 -> AR_NODE_RANK / AR_NNODES / AR_MASTER_ADDR / AR_MASTER_PORT。变量不存在时按单实例处理。
ar_map_dist() {
    local v
    v="${AR_ENV_NODE_RANK:-RANK}"
    AR_NODE_RANK="${!v:-0}"
    v="${AR_ENV_NNODES:-WORLD_SIZE}"
    AR_NNODES="${!v:-1}"
    v="${AR_ENV_MASTER_ADDR:-MASTER_ADDR}"
    AR_MASTER_ADDR="${!v:-127.0.0.1}"
    v="${AR_ENV_MASTER_PORT:-MASTER_PORT}"
    AR_MASTER_PORT="${!v:-29500}"
    export AR_NODE_RANK AR_NNODES AR_MASTER_ADDR AR_MASTER_PORT
}

# 只导出非空的 NCCL 设置；空值表示交给 NCCL 自己探测。
ar_export_nccl() {
    local name
    for name in NCCL_SOCKET_IFNAME NCCL_IB_DISABLE NCCL_IB_HCA NCCL_DEBUG; do
        if [ -n "${!name:-}" ]; then
            export "$name"
        else
            unset "$name"
        fi
    done
}

# ---------------------------------------------------------------- 脱敏

# 名字里带这些词的变量，打印时只显示“已设置”
AR_SECRET_WORDS="TOKEN KEY SECRET PASSWORD PASSWD CREDENTIAL CREDENTIALS COOKIE"

ar_is_secret_name() {
    local upper w
    upper="$(printf '%s' "$1" | tr '[:lower:]' '[:upper:]')"
    for w in $AR_SECRET_WORDS; do
        case "$upper" in *"$w"*) return 0 ;; esac
    done
    return 1
}

# 把一个单词变成大小写都匹配的正则：key -> [kK][eE][yY]（BSD sed 不支持 I 标志）
_ar_ci() {
    local s="$1" out="" c lo up i
    for ((i = 0; i < ${#s}; i++)); do
        c="${s:i:1}"
        lo="$(printf '%s' "$c" | tr '[:upper:]' '[:lower:]')"
        up="$(printf '%s' "$c" | tr '[:lower:]' '[:upper:]')"
        out="$out[$lo$up]"
    done
    printf '%s' "$out"
}

_ar_build_redact_args() {
    local words="" w
    for w in $AR_SECRET_WORDS; do
        words="${words:+$words|}$(_ar_ci "$w")"
    done
    AR_REDACT_ARGS=(
        # NAME=value / NAME: value，NAME 以敏感词结尾（不会误伤 KeyError: ...）
        -e "s/([A-Za-z0-9_.-]*($words))([[:space:]]*[=:][[:space:]]*)[^[:space:],;\"']+/\\1\\3<redacted>/g"
        # https://user:pass@host
        -e "s#://[^/@[:space:]]+@#://<redacted>@#g"
        # 常见 token 前缀
        -e "s/(hf_|ghp_|gho_|github_pat_|sk-)[A-Za-z0-9_-]{12,}/\\1<redacted>/g"
    )
}

# 从 stdin 读、脱敏后写到 stdout
ar_redact() {
    [ -n "${AR_REDACT_ARGS+x}" ] || _ar_build_redact_args
    sed -E "${AR_REDACT_ARGS[@]}"
}

# 打印 NAME=value；敏感变量只显示是否已设置
ar_print_vars() {
    local name
    for name in "$@"; do
        if [ -z "${!name+x}" ]; then
            printf '  %s=<unset>\n' "$name"
        elif ar_is_secret_name "$name"; then
            printf '  %s=<set>\n' "$name"
        else
            printf '  %s=%s\n' "$name" "${!name}"
        fi
    done
}

# ---------------------------------------------------------------- 各实例日志

# 把本脚本之后的 stdout/stderr 同时写进 <dir>/node<rank>/<name>.log，退出时写 exit_code。
ar_node_log() {
    local dir="$1" name="$2"
    AR_NODE_DIR="$dir/node$AR_NODE_RANK"
    mkdir -p "$AR_NODE_DIR"
    rm -f "$AR_NODE_DIR/exit_code"  # 上一次（比如同名 dry-run）留下的退出标记，不能当成这次的结果
    AR_NODE_LOG="$AR_NODE_DIR/$name.log"
    exec > >(tee -a "$AR_NODE_LOG") 2>&1
    trap 'ar_on_exit $?' EXIT
    ar_log "node log: $AR_NODE_LOG"
    if [ -n "$AR_EARLY_WARNINGS" ]; then
        printf '%s' "$AR_EARLY_WARNINGS"
    fi
}

ar_on_exit() {
    local code="$1"
    if [ -n "${AR_NODE_DIR:-}" ]; then
        printf '%s\n' "$code" >"$AR_NODE_DIR/exit_code"
    fi
    ar_log "exit code $code"
}
