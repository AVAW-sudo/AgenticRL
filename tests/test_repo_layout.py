"""仓库结构的守门测试：集群设置只在 cluster.env 里，两份 agent 说明互不约束，脚本风格一致，工单格式统一。"""

import re
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
ENV_EXAMPLE = ROOT / "configs" / "cluster" / "cluster.env.example"
ASSIGN = re.compile(r"^([A-Za-z_][A-Za-z0-9_]*)=")

# 这些目录里不能出现集群路径：集群相关的值只能来自 cluster.env
CODE_DIRS = ["agenticrl", "configs/exp", "configs/data", "scripts", "servers"]
CLUSTER_PATTERNS = ["/home/work", "aigc_video_research", "/mnt/shared", "/aigc/"]  # AIS 和 Zenlayer 的个人目录


def _env_keys():
    return [m.group(1) for line in ENV_EXAMPLE.read_text().splitlines() if (m := ASSIGN.match(line))]


def test_every_cluster_env_variable_has_a_comment():
    lines = ENV_EXAMPLE.read_text().splitlines()
    for i, line in enumerate(lines):
        if ASSIGN.match(line):
            prev = next((lines[j] for j in range(i - 1, -1, -1) if lines[j].strip()), "")
            assert prev.startswith("#"), f"{line.split('=')[0]} 上一行要有注释"


def test_cluster_env_example_is_sourceable_and_overridable():
    keys = _env_keys()
    assert {"AR_WORKSPACE", "AR_RUNS_ROOT", "AR_LOCAL_TMP", "AR_HANDOFF_BRANCH", "AR_ENV_NODE_RANK"} <= set(keys)
    script = f'set -u; . "{ENV_EXAMPLE}"; ' + "; ".join(f'echo "{k}=${{{k}}}"' for k in keys)
    out = subprocess.run(["env", "-i", "PATH=/usr/bin:/bin", "AR_WORKSPACE=/ws", "bash", "-c", script],
                         capture_output=True, text=True, check=True).stdout
    values = dict(line.split("=", 1) for line in out.splitlines())
    assert values["AR_RUNS_ROOT"] == "/ws/RESULT/agenticrl/runs"  # 命令里给的值优先，下游路径跟着变
    assert values["AR_ENV_NODE_RANK"] == "RANK" and values["NCCL_SOCKET_IFNAME"] == ""


def test_zenlayer_overlay_only_overrides_known_keys_and_takes_effect():
    """Zenlayer 的设置是 cluster.env.example 之上的覆盖：只能写已有的项，每项有注释；拼在 example 前面以后生效。"""
    overlay = ROOT / "configs" / "cluster" / "zenlayer.env.example"
    lines = overlay.read_text().splitlines()
    keys = [m.group(1) for line in lines if (m := ASSIGN.match(line))]
    assert keys and set(keys) <= set(_env_keys()), set(keys) - set(_env_keys())
    for i, line in enumerate(lines):
        if ASSIGN.match(line):
            assert lines[i - 1].startswith("#"), f"{line.split('=')[0]} 上一行要有注释"
    script = f'set -u; . "{overlay}"; . "{ENV_EXAMPLE}"; echo "$AR_WORKSPACE|$AR_DATA_ROOT|$AR_HANDOFF_BRANCH"'
    out = subprocess.run(["env", "-i", "PATH=/usr/bin:/bin", "bash", "-c", script], capture_output=True, text=True, check=True).stdout
    ws, data, branch = out.strip().split("|")
    assert ws.startswith("/aigc/") and data == ws + "/DATA/agenticrl" and branch == "zenlayer-handoff"


def test_cluster_env_is_gitignored_and_examples_hold_no_secrets():
    assert "configs/cluster/cluster.env" in (ROOT / ".gitignore").read_text().splitlines()
    for f in (ROOT / "configs" / "cluster").glob("*.example"):
        for secret_word in ("API_KEY=", "TOKEN=", "PASSWORD="):
            assert secret_word not in f.read_text(), f.name


def test_agent_docs_declare_they_do_not_bind_each_other():
    agents = (ROOT / "AGENTS.md").read_text()
    claude = (ROOT / "CLAUDE.md").read_text()
    assert "本文件只约束集群上的 agent" in agents.split("\n## ")[0] and "CLAUDE.md" in agents.split("\n## ")[0]
    assert "不适用于本地开发" in claude.split("\n## ")[0] and "AGENTS.md" in claude.split("\n## ")[0]


@pytest.mark.parametrize("d", CODE_DIRS)
def test_no_cluster_paths_in_code(d):
    base = ROOT / d
    if not base.exists():
        pytest.skip(f"{d} 还不存在")
    for path in base.rglob("*"):
        if path.is_file() and path.suffix in {".py", ".sh", ".yaml", ".yml", ".json", ".txt"}:
            text = path.read_text(errors="ignore")
            for pat in CLUSTER_PATTERNS:
                assert pat not in text, f"{path.relative_to(ROOT)} 里写死了集群路径 {pat}：改成从 cluster.env 读"


def test_cluster_scripts_style():
    scripts = sorted((ROOT / "scripts" / "cluster").glob("*.sh"))
    assert scripts
    for s in scripts:
        subprocess.run(["bash", "-n", str(s)], check=True)  # 语法检查（用本机 bash，Mac 上是 3.2）
        if s.name.startswith("_"):
            continue
        head = s.read_text().splitlines()[:30]
        assert head[0] == "#!/usr/bin/env bash", s.name
        assert any(l.startswith("set -euo pipefail") for l in head), s.name
        assert any("_common.sh" in l for l in head), f"{s.name} 要 source _common.sh"


def test_task_files_have_codex_prompt_and_required_sections():
    tasks = list((ROOT / "ops" / "tasks").glob("*.md"))
    assert any(p.name == "TEMPLATE.md" for p in tasks)
    for p in tasks:
        text = p.read_text()
        for heading in ("## 给 Codex 的 prompt", "## 研究设置", "## 成功标准", "## 回传"):
            assert heading in text, f"{p.name} 缺少 {heading}"
        if p.name != "TEMPLATE.md":
            assert re.match(r"M\d+\.\d+-\d{2}_[a-z0-9_]+\.md$", p.name), p.name
            assert f"ops/tasks/{p.name}" in text, f"{p.name} 的 prompt 里要写出工单路径"


def test_source_files_are_not_gitignored():
    files = [str(p.relative_to(ROOT)) for d in ("agenticrl", "configs", "scripts", "tests", "ops", "docs", "survey", ".claude")
             for p in (ROOT / d).rglob("*") if p.is_file() and "__pycache__" not in p.parts and p.name != "cluster.env"]
    out = subprocess.run(["git", "check-ignore", "--no-index", *files], cwd=ROOT, capture_output=True, text=True).stdout
    assert out.strip() == "", f"这些文件被 .gitignore 忽略了：{out}"
