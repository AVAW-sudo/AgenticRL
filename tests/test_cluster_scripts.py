"""集群脚本（report / local_launch / preflight）在本机 bash 上的测试：用假 cluster.env 和假的平台变量跑真的脚本。"""

import os
import shutil
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
SCRIPTS = ROOT / "scripts" / "cluster"
EXAMPLE = ROOT / "configs" / "cluster" / "cluster.env.example"
REAL_WS = "/home/work/aigc_video_research_sg/wangjing"


@pytest.fixture()
def ws(tmp_path):
    """假的个人目录 + 指向它的 cluster.env（从 example 复制，只换路径，并改一项看 diff 表）。"""
    ws = tmp_path / "ws"
    (ws / "CODE").mkdir(parents=True)
    (ws / "RESULT").mkdir()
    env_file = tmp_path / "cluster.env"
    text = EXAMPLE.read_text().replace(REAL_WS, str(ws))
    text = text.replace('AR_MIN_FREE_GIB="${AR_MIN_FREE_GIB:-50}"', 'AR_MIN_FREE_GIB="${AR_MIN_FREE_GIB:-1}"')
    env_file.write_text(text)
    return ws, env_file


def _env(env_file=None, **extra):
    env = {"PATH": os.environ["PATH"], "HOME": os.environ.get("HOME", "/tmp"), "TMPDIR": os.environ.get("TMPDIR", "/tmp")}
    if env_file is not None:
        env["AR_CLUSTER_ENV"] = str(env_file)
    env.update({k: str(v) for k, v in extra.items()})
    return env


def _run(script, *args, env, cwd=ROOT, check=False):
    proc = subprocess.run(["bash", str(script), *map(str, args)], env=env, cwd=cwd, capture_output=True, text=True, timeout=120)
    if check and proc.returncode != 0:
        raise AssertionError(f"{script} failed ({proc.returncode}):\n{proc.stdout}\n{proc.stderr}")
    return proc


def _git(cwd, *args):
    return subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t", *args], cwd=cwd, capture_output=True,
                          text=True, check=True).stdout


# ---------------------------------------------------------------- report


def _template_headings():
    return [l for l in (ROOT / "handoff" / "TEMPLATE.md").read_text().splitlines() if l.startswith("## ")]


def test_report_new_collects_tails_and_redacts(ws, tmp_path):
    root, env_file = ws
    runs = tmp_path / "collect"
    (runs / "node0").mkdir(parents=True)
    (runs / "node1").mkdir()
    lines = [f"row-{i:04d}" for i in range(300)]
    lines[-5] = "export WANDB_API_KEY=abcd1234secret and hf_abcdefghijklmnopqrstu"
    lines[-4] = "clone https://someone:pa55w0rd@github.com/x/y.git"
    lines[-3] = "KeyError: 'reward'"
    (runs / "node0" / "train.log").write_text("\n".join(lines) + "\n")
    (runs / "node0" / "exit_code").write_text("0\n")
    (runs / "node1" / "train.log").write_text("still running\n")

    out = _run(SCRIPTS / "report.sh", "new", "M1.0-99", "--status", "failed", "--collect", runs, env=_env(env_file), check=True)
    report = Path(out.stdout.strip().splitlines()[-1])
    text = report.read_text()
    assert report.parent == root / "RESULT" / "agenticrl" / "handoff" and report.name.endswith("_M1.0-99.md")
    assert [l for l in text.splitlines() if l.startswith("## ")] == _template_headings()
    assert "|status|failed|" in text and "|子模块|" in text
    assert "row-0099" not in text and "row-0100" in text and "row-0299" in text  # 300 行里只留最后 200 行
    assert "abcd1234secret" not in text and "pa55w0rd" not in text and "hf_abcdefghijklmnopqrstu" not in text
    assert "KeyError: 'reward'" in text  # 不能误伤报错信息
    assert "exit_code: 0" in text and "没有 exit_code 文件" in text
    assert "|AR_MIN_FREE_GIB|1|50|" in text

    again = _run(SCRIPTS / "report.sh", "new", "M1.0-99", "--status", "ok", env=_env(env_file), check=True)
    assert again.stdout.strip().endswith("_M1.0-99-2.md")
    assert _run(SCRIPTS / "report.sh", "new", "M1.0-99", "--status", "maybe", env=_env(env_file)).returncode != 0


def test_report_push_appends_to_handoff_branch_without_touching_worktree(tmp_path):
    origin = tmp_path / "origin.git"
    _git(tmp_path, "init", "-q", "--bare", str(origin))
    clone = tmp_path / "clone"
    shutil.copytree(SCRIPTS, clone / "scripts" / "cluster")
    (clone / "configs" / "cluster").mkdir(parents=True)
    shutil.copy(EXAMPLE, clone / "configs" / "cluster" / "cluster.env.example")
    (clone / "notes.txt").write_text("v1\n")
    _git(clone, "init", "-q", "-b", "main")
    _git(clone, "add", "-A")
    _git(clone, "commit", "-q", "-m", "init")
    _git(clone, "remote", "add", "origin", str(origin))
    _git(clone, "push", "-q", "origin", "main")
    (clone / "notes.txt").write_text("v2 (uncommitted)\n")  # 模拟集群上正在用的工作区：有改动、有暂存
    (clone / "staged.txt").write_text("staged\n")
    _git(clone, "add", "staged.txt")
    before = (_git(clone, "rev-parse", "HEAD"), _git(clone, "status", "--porcelain"), _git(clone, "branch", "--show-current"))

    r1 = tmp_path / "20261101_M1.0-01.md"
    r1.write_text("# M1.0-01 报告\n")
    attach = tmp_path / "STATS.md"
    attach.write_text("stats\n")
    (tmp_path / "v1").mkdir()
    (tmp_path / "v1" / "STATS.md").write_text("other\n")  # 同名附件：加上目录名，不能互相覆盖
    env = _env(None, AR_WORKSPACE=tmp_path / "ws", AR_HANDOFF_BRANCH="zenlayer-handoff")
    _run(clone / "scripts" / "cluster" / "report.sh", "push", r1, "--attach", attach, "--attach", tmp_path / "v1" / "STATS.md",
         env=env, cwd=clone, check=True)
    r2 = tmp_path / "20261102_M1.1-01.md"
    r2.write_text("# M1.1-01 报告\n")
    _run(clone / "scripts" / "cluster" / "report.sh", "push", r2, env=env, cwd=clone, check=True)

    after = (_git(clone, "rev-parse", "HEAD"), _git(clone, "status", "--porcelain"), _git(clone, "branch", "--show-current"))
    assert after == before
    files = _git(origin, "ls-tree", "-r", "--name-only", "zenlayer-handoff").split()
    assert files == ["handoff/20261101_M1.0-01.md", "handoff/20261101_M1.0-01/STATS.md", "handoff/20261101_M1.0-01/v1_STATS.md",
                     "handoff/20261102_M1.1-01.md"]
    assert "main" in _git(origin, "branch", "--list")  # main 没被动过


# ---------------------------------------------------------------- local_launch


@pytest.fixture()
def idle_gpu_path(tmp_path):
    fake = tmp_path / "idle-gpu-bin"
    fake.mkdir()
    (fake / "nvidia-smi").write_text("#!/usr/bin/env bash\necho 0\n")
    (fake / "nvidia-smi").chmod(0o755)
    return f"{fake}:{os.environ['PATH']}"


def test_local_launch_gives_each_gpu_its_own_instance_variables(ws, tmp_path, idle_gpu_path):
    _, env_file = ws
    cmd = f'echo "$RANK $WORLD_SIZE $MASTER_ADDR $CUDA_VISIBLE_DEVICES $AR_LOCAL_TMP $MASTER_PORT" > "{tmp_path}/out_$RANK"'
    env = _env(env_file, PATH=idle_gpu_path, GPUS="3,5", LAUNCH_LOG=tmp_path / "logs")
    _run(SCRIPTS / "local_launch.sh", "bash", "-c", cmd, env=env, check=True)
    r0, r1 = ((tmp_path / f"out_{k}").read_text().split() for k in (0, 1))
    assert r0[:4] == ["0", "2", "127.0.0.1", "3"] and r1[:4] == ["1", "2", "127.0.0.1", "5"]
    assert r0[4] != r1[4] and r0[4].endswith("rank0")  # 同一台机器上 /tmp 是共用的，各实例分开
    assert r0[5] == r1[5]  # 同一个 rendezvous 端口
    assert [(tmp_path / "logs" / f"rank{k}.exit").read_text().strip() for k in (0, 1)] == ["0", "0"]


def test_local_launch_fails_if_any_instance_fails(ws, tmp_path, idle_gpu_path):
    _, env_file = ws
    env = _env(env_file, PATH=idle_gpu_path, GPUS="0,1", LAUNCH_LOG=tmp_path / "logs")
    p = _run(SCRIPTS / "local_launch.sh", "bash", "-c", '[ "$RANK" = 0 ] || exit 3', env=env)
    assert p.returncode != 0 and "rank 1" in p.stderr
    assert (tmp_path / "logs" / "rank1.exit").read_text().strip() == "3"


def test_local_launch_refuses_gpus_someone_else_is_using(ws, tmp_path):
    _, env_file = ws
    fake = tmp_path / "bin"
    fake.mkdir()
    (fake / "nvidia-smi").write_text('#!/usr/bin/env bash\nfor a in "$@"; do last="$a"; done\n[ "$last" = 1 ] && echo 30000 || echo 5\n')
    (fake / "nvidia-smi").chmod(0o755)
    env = _env(env_file, PATH=f"{fake}:{os.environ['PATH']}", GPUS="0,1", LAUNCH_LOG=tmp_path / "logs")
    p = _run(SCRIPTS / "local_launch.sh", "true", env=env)
    assert p.returncode != 0 and "1(30000 MiB)" in p.stderr and not (tmp_path / "logs" / "rank0.exit").exists()
    env["LAUNCH_ALLOW_BUSY"] = "1"
    assert _run(SCRIPTS / "local_launch.sh", "true", env=env).returncode == 0
    assert _run(SCRIPTS / "local_launch.sh", "true", env=_env(env_file)).returncode != 0  # 没给 GPUS


# ---------------------------------------------------------------- preflight


def test_preflight_checks_required_commit_and_disk(ws, tmp_path):
    root, env_file = ws
    repo = tmp_path / "repo"
    shutil.copytree(SCRIPTS, repo / "scripts" / "cluster")
    (repo / "configs" / "cluster").mkdir(parents=True)
    shutil.copy(EXAMPLE, repo / "configs" / "cluster" / "cluster.env.example")
    _git(repo, "init", "-q", "-b", "main")
    _git(repo, "add", "-A")
    _git(repo, "commit", "-q", "-m", "init")
    head = _git(repo, "rev-parse", "--short", "HEAD").strip()
    script = repo / "scripts" / "cluster" / "preflight.sh"

    ok = _run(script, env=_env(env_file, REQUIRE_COMMIT=head, PATH="/usr/bin:/bin"), cwd=repo, check=True)
    assert f"包含 REQUIRE_COMMIT={head}" in ok.stdout and "0 FAIL" in ok.stdout
    bad = _run(script, env=_env(env_file, REQUIRE_COMMIT="0123456789abcdef0123456789abcdef01234567"), cwd=repo)
    assert bad.returncode != 0 and "不包含 REQUIRE_COMMIT" in bad.stdout
    full = _run(script, env=_env(env_file, AR_MIN_FREE_GIB=10**9), cwd=repo)
    assert full.returncode != 0 and "AR_MIN_FREE_GIB" in full.stdout
    (repo / "scripts" / "cluster" / "report.sh").write_text("# changed\n")
    dirty = _run(script, env=_env(env_file, PREFLIGHT_CLEAN=1), cwd=repo)
    assert dirty.returncode != 0 and "未提交" in dirty.stdout
