#!/usr/bin/env bash
# 生成报告并推到 handoff 分支（AIS 是 cluster-handoff，Zenlayer 是 zenlayer-handoff，由 cluster.env 的 AR_HANDOFF_BRANCH 决定）。
#
# 1. 生成：bash scripts/cluster/report.sh new <工单编号> --status ok|failed|blocked [--collect <目录>]...
#    写到 $AR_HANDOFF_ROOT/<日期>_<工单编号>.md，并打印路径。自动填好：代码版本、机器和 GPU、
#    cluster.env 里和默认值不同的项、--collect 目录下各实例的 exit_code 和日志最后 $REPORT_TAIL 行（默认 200）。
#    所有自动内容都会脱敏。生成后打开文件，补全标着“需要填写”的几节。
# 2. 推送：bash scripts/cluster/report.sh push <报告文件> [--attach <小文件>]...
#    报告放到分支里的 handoff/<文件名>，附件放到 handoff/<报告名>/ 下（每个附件不超过 5 MB；重名的附件前面加上它的目录名）。
#    用 git 底层命令直接生成提交再推送：不切分支、不动当前工作区和暂存区，正在跑的任务不受影响。
set -euo pipefail
. "$(dirname "${BASH_SOURCE[0]}")/_common.sh"

usage() { sed -n '2,12p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'; exit 2; }
[ $# -ge 1 ] || usage
cmd="$1"
shift

# ---------------------------------------------------------------- new

env_file_values() {  # 在干净的环境里 source 一个 env 文件，按文件里的顺序打印 KEY=value
    env -i PATH="$PATH" HOME="${HOME:-/}" bash -c '
        set -a; . "$1" >/dev/null 2>&1; set +a
        for k in $(grep -oE "^[A-Za-z_][A-Za-z0-9_]*=" "$1" | tr -d =); do printf "%s=%s\n" "$k" "${!k}"; done' _ "$1"
}

cluster_env_diff() {
    local example="$AR_REPO/configs/cluster/cluster.env.example" line k v d found=0
    if [ "$AR_CLUSTER_ENV_USED" = "$example" ]; then
        echo "没有 cluster.env，用的是 cluster.env.example 的默认值。"
        return
    fi
    local defaults
    defaults="$(env_file_values "$example")"
    echo "|变量|cluster.env 里的值|默认值|"
    echo "|---|---|---|"
    while IFS= read -r line; do
        k="${line%%=*}"
        v="${line#*=}"
        d="$(printf '%s\n' "$defaults" | grep -E "^$k=" | head -1 | sed 's/^[^=]*=//' || true)"
        if [ "$v" != "$d" ]; then
            if ar_is_secret_name "$k"; then v="<set>"; fi
            printf '|%s|%s|%s|\n' "$k" "${v:-（空）}" "${d:-（空）}"
            found=1
        fi
    done <<EOF
$(env_file_values "$AR_CLUSTER_ENV_USED")
EOF
    [ "$found" = 1 ] || echo "|（无）|||"
    echo
    echo "启动命令里给的同名变量会覆盖这些值，以各实例日志开头打印的参数为准。"
}

collect_dir() {  # 一个目录：有 node*/ 就逐个实例列，没有就当成一个实例
    local dir="$1" nodes n f
    if [ ! -d "$dir" ]; then
        printf '### %s\n\n目录不存在。\n\n' "$dir"
        return
    fi
    nodes="$(ls -d "$dir"/node* 2>/dev/null || true)"
    [ -n "$nodes" ] || nodes="$dir"
    for n in $nodes; do
        printf '### %s\n\n' "$n"
        if [ -f "$n/exit_code" ]; then
            printf 'exit_code: %s\n\n' "$(cat "$n/exit_code")"
        else
            printf 'exit_code: （没有 exit_code 文件：进程可能还在跑，或者被直接杀掉了）\n\n'
        fi
        printf '文件：%s\n\n' "$(ls -1 "$n" | tr '\n' ' ')"
        for f in "$n"/*.log; do
            [ -f "$f" ] || continue
            local total
            total="$(wc -l <"$f" | tr -d ' ')"
            if [ "$total" -le "$REPORT_TAIL" ]; then
                printf '%s（全部 %s 行）：\n\n```text\n' "$(basename "$f")" "$total"
            else
                printf '%s（共 %s 行，这里是最后 %s 行）：\n\n```text\n' "$(basename "$f")" "$total" "$REPORT_TAIL"
            fi
            tail -n "$REPORT_TAIL" "$f" | ar_redact
            printf '```\n\n'
        done
    done
}

do_new() {
    local task="" status="" collects=() out base
    while [ $# -gt 0 ]; do
        case "$1" in
            --status) status="$2"; shift 2 ;;
            --collect) collects+=("$2"); shift 2 ;;
            -*) ar_die "unknown option $1" ;;
            *) task="$1"; shift ;;
        esac
    done
    [ -n "$task" ] || ar_die "要给工单编号：report.sh new <工单编号> --status ..."
    case "$status" in ok | failed | blocked) ;; *) ar_die "--status 必须是 ok、failed 或 blocked" ;; esac
    REPORT_TAIL="${REPORT_TAIL:-200}"

    mkdir -p "$AR_HANDOFF_ROOT"
    base="$(date +%Y%m%d)_$task"
    out="$AR_HANDOFF_ROOT/$base.md"
    local i=2
    while [ -e "$out" ]; do out="$AR_HANDOFF_ROOT/${base}-$i.md"; i=$((i + 1)); done

    local git_desc subs dirty
    git_desc="$(git -C "$AR_REPO" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?') @ $(git -C "$AR_REPO" rev-parse --short HEAD 2>/dev/null || echo '?')"
    dirty="$(git -C "$AR_REPO" status --porcelain --untracked-files=no 2>/dev/null | wc -l | tr -d ' ')"
    [ "$dirty" = "0" ] || git_desc="$git_desc（有 $dirty 个文件未提交，diff 见附件）"
    subs="$(git -C "$AR_REPO" submodule status 2>/dev/null | awk '{printf "%s%s @ %s", sep, $2, substr($1, 1, 8); sep="；"}')"

    {
        printf '# %s 报告\n\n' "$task"
        printf '|项|内容|\n|---|---|\n'
        printf '|status|%s|\n' "$status"
        printf '|工单|%s|\n' "$(ls "$AR_REPO"/ops/tasks/"$task"*.md 2>/dev/null | head -1 | sed "s#^$AR_REPO/##" || echo "$task")"
        printf '|时间|%s|\n' "$(date '+%F %T %z')"
        printf '|主机|%s|\n' "$(hostname)"
        printf '|代码|%s|\n' "$git_desc"
        printf '|子模块|%s|\n' "${subs:-无}"
        printf '|cluster.env|%s|\n\n' "$AR_CLUSTER_ENV_USED"
        cat <<'EOF'
## 结论（需要填写）

一两句话：做成了什么、卡在哪里。

## 执行的命令（需要填写）

完整命令原样贴出，包括命令前面的环境变量（不要贴密钥）。

## Experiment 配置（需要填写；没有提交 Experiment 就写“无”）

实例数、每实例 GPU 数、环境名、入口命令、Experiment 名称或编号。

## 自己处理的问题（需要填写；没有就写“无”）

每条一行：现象、原因、怎么处理的（改了代码就写 commit）、会不会影响结果。

## 需要本地决定的事（需要填写；没有就写“无”）

EOF
        printf '## cluster.env 和默认值不同的项（自动）\n\n'
        cluster_env_diff | ar_redact
        printf '\n## 机器和 GPU（自动）\n\n```text\n'
        uname -a
        if command -v nvidia-smi >/dev/null 2>&1; then
            nvidia-smi --query-gpu=index,name,memory.total,memory.used,driver_version --format=csv 2>&1 || true
        else
            echo "(nvidia-smi 不可用)"
        fi
        printf '```\n\n## 收集的日志（自动）\n\n'
        if [ ${#collects[@]} -eq 0 ]; then
            printf '没有用 --collect 指定目录。\n'
        else
            for d in "${collects[@]}"; do collect_dir "$d"; done
        fi
    } >"$out"
    echo "$out"
}

# ---------------------------------------------------------------- push

do_push() {
    local file="" attaches=() remote branch
    while [ $# -gt 0 ]; do
        case "$1" in
            --attach) attaches+=("$2"); shift 2 ;;
            -*) ar_die "unknown option $1" ;;
            *) file="$1"; shift ;;
        esac
    done
    [ -f "$file" ] || ar_die "报告文件不存在：$file"
    local a
    for a in ${attaches[@]+"${attaches[@]}"}; do
        [ -f "$a" ] || ar_die "附件不存在：$a"
        [ "$(wc -c <"$a" | tr -d ' ')" -le $((5 * 1024 * 1024)) ] || ar_die "附件超过 5 MB，不要放进 git：$a"
    done
    remote="$AR_GIT_REMOTE"
    branch="$AR_HANDOFF_BRANCH"
    local name stem
    name="$(basename "$file")"
    stem="${name%.md}"

    local attempt parent idx tree commit
    for attempt in 1 2 3; do
        parent=""
        if git -C "$AR_REPO" fetch -q "$remote" "+refs/heads/$branch:refs/remotes/$remote/$branch" 2>/dev/null; then
            parent="$(git -C "$AR_REPO" rev-parse -q --verify "refs/remotes/$remote/$branch" || true)"
        fi
        idx="$(mktemp "${TMPDIR:-/tmp}/ar-handoff-index.XXXXXX")"
        rm -f "$idx"  # 让 git 自己建一个新的 index 文件
        if [ -n "$parent" ]; then
            GIT_INDEX_FILE="$idx" git -C "$AR_REPO" read-tree "$parent"
        else
            GIT_INDEX_FILE="$idx" git -C "$AR_REPO" read-tree --empty
        fi
        GIT_INDEX_FILE="$idx" git -C "$AR_REPO" update-index --add --cacheinfo 100644 \
            "$(git -C "$AR_REPO" hash-object -w "$file")" "handoff/$name"
        local used="" aname
        for a in ${attaches[@]+"${attaches[@]}"}; do
            aname="$(basename "$a")"
            case " $used " in *" $aname "*) aname="$(basename "$(dirname "$a")")_$aname" ;; esac  # 重名时加上目录名
            used="$used $aname"
            GIT_INDEX_FILE="$idx" git -C "$AR_REPO" update-index --add --cacheinfo 100644 \
                "$(git -C "$AR_REPO" hash-object -w "$a")" "handoff/$stem/$aname"
        done
        tree="$(GIT_INDEX_FILE="$idx" git -C "$AR_REPO" write-tree)"
        rm -f "$idx"
        commit="$(git -C "$AR_REPO" -c user.name="${GIT_AUTHOR_NAME:-cluster-codex}" \
            -c user.email="${GIT_AUTHOR_EMAIL:-cluster-codex@localhost}" \
            commit-tree "$tree" ${parent:+-p "$parent"} -m "handoff: $stem")"
        if git -C "$AR_REPO" push -q "$remote" "$commit:refs/heads/$branch"; then
            echo "pushed $remote/$branch: handoff/$name (${commit:0:7})"
            return 0
        fi
        ar_warn "推送失败（第 $attempt 次），可能有别的报告刚推上去，重新取一次再试"
        sleep 2
    done
    ar_die "推送 $remote/$branch 失败三次，把报告文件路径和上面的报错告诉用户"
}

ar_load_env --optional
case "$cmd" in
    new) do_new "$@" ;;
    push) do_push "$@" ;;
    *) usage ;;
esac
