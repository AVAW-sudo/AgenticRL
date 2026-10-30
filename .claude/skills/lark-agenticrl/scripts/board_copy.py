"""Copy a Feishu whiteboard into another (blank) whiteboard, optionally changing texts.

    python board_copy.py --src <token> --dst <token> [--edits edits.json] [--widen all|<id,id,...>] [--preview out.jpg]

- Insert the destination first: docs +update ... --content '<whiteboard type="blank"></whiteboard>' (new_blocks has the token).
- edits.json maps node id -> new text (ids from the raw export; text nodes are type text_shape).
- Image nodes that hold inline SVG are turned back into svg nodes; without this the upload fails validation.
- Re-imported text renders slightly wider, so text that used to fit can wrap. --widen all widens every text_shape by 15%;
  --widen id1,id2 widens only those by 20% (safer: wide boxes can make the preview fail to render).
- Always look at the preview afterwards. A ~43 KB preview is a loading placeholder: re-run the upload, then export again.
"""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

CLI = "/opt/homebrew/bin/lark-cli"


def cli(*args):
    r = subprocess.run([CLI, *args], capture_output=True, text=True)
    return r.stdout


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--src", required=True)
    ap.add_argument("--dst", required=True)
    ap.add_argument("--edits")
    ap.add_argument("--widen", default="")
    ap.add_argument("--preview")
    a = ap.parse_args()
    tmp = Path(tempfile.mkdtemp())
    cli("whiteboard", "+export", "--as", "user", "--whiteboard-token", a.src, "--output-type", "raw",
        "--output", str(tmp / "src.json"), "--overwrite")
    board = json.load(open(tmp / "src.json"))
    edits = json.load(open(a.edits)) if a.edits else {}
    widen_all = a.widen == "all"
    widen_ids = set(a.widen.split(",")) if a.widen and not widen_all else set()
    hit = 0
    for n in board["nodes"]:
        if n["type"] == "image" and str(n.get("image", {}).get("token", "")).startswith("<svg"):
            n["type"] = "svg"
            n["svg"] = {"svg_code": n.pop("image")["token"]}
        if n["id"] in edits:
            n["text"]["text"] = edits[n["id"]]
            hit += 1
        if n["type"] == "text_shape" and (widen_all or n["id"] in widen_ids):
            w = n["width"]
            nw = max(w * 1.15, w + 10) if widen_all else w * 1.2 + 10
            align = n["text"].get("horizontal_align", "left")
            if align == "center":
                n["x"] -= (nw - w) / 2
            elif align == "right":
                n["x"] -= nw - w
            n["width"] = nw
    if hit != len(edits):
        raise SystemExit(f"only {hit} of {len(edits)} edited ids found in the source board")
    json.dump(board, open(tmp / "dst.json", "w"), ensure_ascii=False)
    out = json.loads(cli("whiteboard", "+update", "--as", "user", "--whiteboard-token", a.dst, "--input_format", "raw",
                         "--source", f"@{tmp / 'dst.json'}", "--overwrite"))
    print("upload ok" if out.get("ok") else f"upload failed: {(out.get('error') or {}).get('message')}")
    if a.preview:
        cli("whiteboard", "+export", "--as", "user", "--whiteboard-token", a.dst, "--output-type", "preview",
            "--output", a.preview, "--overwrite")
        print("preview", a.preview, Path(a.preview).stat().st_size, "bytes")


if __name__ == "__main__":
    main()
