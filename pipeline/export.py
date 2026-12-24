"""【export.py】流水线最后一步：渲染 → 混流 → 自动生成 manifest.json。
用法：
  python pipeline/export.py --project projects/daily-recap/episodes/20261211_breadth
  python pipeline/export.py --project ... --mux-only      # 帧已渲好，只补混流
  python pipeline/export.py --project ... --manifest-only # 只重算 manifest
成片与 manifest 同目录、同名：out/<slug>.mp4 + out/<video_id>.manifest.json
"""
import argparse
import os
import subprocess
import sys

SKILL = r"C:/Users/HUAWEI/.workbuddy/plugins/marketplaces/experts/plugins/html-explainer-director/skills/html-explainer"
RENDER = os.path.join(SKILL, "scripts", "render_video.mjs")
HERE = os.path.dirname(os.path.abspath(__file__))


def run(cmd):
    print("$", " ".join(cmd), flush=True)
    return subprocess.call(cmd)


def frames_complete(proj):
    pj_path = os.path.join(proj, "project.json")
    import json
    pj = json.load(open(pj_path, encoding="utf-8"))
    lay_path = os.path.join(proj, "layout.json")
    if not os.path.exists(lay_path):
        return False
    lay = json.load(open(lay_path, encoding="utf-8"))
    total = int((lay.get("_total") or {}).get("total_frames") or 0)
    fdir = os.path.join(proj, "render", "frames")
    have = len([f for f in os.listdir(fdir) if f.endswith(".png")]) if os.path.isdir(fdir) else 0
    print(f"帧检查：{have}/{total}")
    return total > 0 and have >= total


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", required=True)
    ap.add_argument("--profile", default="balanced")
    ap.add_argument("--workers", default="6")
    ap.add_argument("--mux-only", action="store_true")
    ap.add_argument("--manifest-only", action="store_true")
    ap.add_argument("--no-fallback", action="store_true", help="渲染失败不自动补混流")
    a = ap.parse_args()
    proj = os.path.abspath(a.project)

    if not a.manifest_only:
        cmd = ["node", RENDER, proj, "--profile", a.profile, "--png-fast", "--workers", a.workers]
        if a.mux_only:
            cmd.append("--mux-only")
        rc = run(cmd)
        if rc != 0:
            # 已知失败模式：截图与快门积分已完成，仅收尾清理被安全策略拦 → 直接补混流
            if not a.no_fallback and not a.mux_only and frames_complete(proj):
                print("[fallback] 渲染收尾失败但帧已齐，改用 --mux-only 补混流", flush=True)
                rc = run(["node", RENDER, proj, "--profile", a.profile, "--png-fast", "--mux-only"])
            if rc != 0:
                raise SystemExit(f"渲染/混流失败 rc={rc}，manifest 未生成")

    sys.path.insert(0, HERE)
    from manifest_build import build
    out, m = build(proj, os.path.dirname(HERE))
    print(f"manifest -> {out}")
    print(f"  video_id={m['video_id']}  template={m['template_version']}  "
          f"style={m['visual']['style_version']}  dur={m['duration_sec']}s  "
          f"sentences={len(m['script']['sentences'])}  scenes={len(m['visual']['scenes'])}")


if __name__ == "__main__":
    main()
