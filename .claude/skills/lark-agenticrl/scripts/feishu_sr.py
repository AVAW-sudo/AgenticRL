"""Apply several str_replace edits to one Feishu doc and report how many matches remain afterwards.

    python feishu_sr.py <doc url or token> pairs.json

pairs.json is a list of [old, new]. lark-cli's str_replace replaces every match and returns ok even when nothing
matched, so this script fetches the doc afterwards and prints, for each pair, how often old and new now occur.
"""
import json
import subprocess
import sys

CLI = "/opt/homebrew/bin/lark-cli"


def run(*args):
    r = subprocess.run([CLI, *args], capture_output=True, text=True)
    try:
        return json.loads(r.stdout)
    except json.JSONDecodeError:
        raise SystemExit(f"lark-cli failed: {r.stdout[:300]} {r.stderr[:300]}")


def main(doc, pairs_file):
    pairs = json.load(open(pairs_file))
    for old, new in pairs:
        d = run("docs", "+update", "--as", "user", "--doc", doc, "--command", "str_replace", "--pattern", old, "--content", new)
        if not d.get("ok"):
            print("FAILED", old[:40], (d.get("error") or {}).get("message"))
    text = run("docs", "+fetch", "--as", "user", "--doc", doc, "--doc-format", "markdown")["data"]["document"]["content"]
    for old, new in pairs:
        print(f"old left: {text.count(old)}  new now: {text.count(new) if new else '-'}  | {old[:40]}")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
