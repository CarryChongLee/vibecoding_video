# -*- coding: utf-8 -*-
"""15:30 全链路编排器（P0-5/P0-7/P0-9/P1-1）：按 stage 调起脚本、写 state.json、人工闸与重试。

用法：
  python pipeline/run_episode.py --date 20261222 --stage all
  python pipeline/run_episode.py --date auto --stage all          # auto = 今日
  python pipeline/run_episode.py --date 20261222 --stage sample   # 仅出 10 秒样片
  python pipeline/run_episode.py --date 20261222 --stage full     # 需 sample_confirm.json approved:true
  python pipeline/run_episode.py --date 20261222 --retry          # 从 state.json 首个未完成段续跑

人工闸（不自动化，符合「人校验稿 / 人导入 wav+srt / 人确认样片」）：
  script 草稿 → 人改稿并 generate_script.py --approve → 才进 align
  align 失败 → status=placeholder，报错退出，state 标 fail，禁止写「已对齐」
  sample 出片 → 人写 out/sample_confirm.json {"approved": true} → 才进 full
"""
import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths
sys.path.insert(0, str(paths.KIT))
from generate_script import parse_frontmatter

NODE = Path(r"C:/Users/HUAWEI/.workbuddy/binaries/node/versions/24.14.0/node.exe")
CLI = paths.REMOTION / "node_modules" / "@remotion" / "cli" / "remotion-cli.js"
# material：定稿(approve) 之后、broll/打板 之前，由稿拆出素材需求单（稿是唯一源头）。
ALL_STAGES = ["pull", "sentiment", "brief", "script", "approve", "material", "broll",
              "align", "props", "sample", "full", "pack", "qc"]


def now_iso():
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")


def remotion(args, timeout=1800):
    """统一 Remotion 调用：本地 node.exe + CLI JS（环境无 npx 时仍可用）。"""
    env = os.environ.copy()
    env["PATH"] = str(NODE.parent) + os.pathsep + env.get("PATH", "")
    cmd = [str(NODE), str(CLI)] + [str(a) for a in args]
    p = subprocess.run(cmd, cwd=str(paths.REMOTION), env=env, capture_output=True,
                       text=True, encoding="utf-8", errors="replace", timeout=timeout)
    return p


def run_py(script, args, timeout=900):
    p = subprocess.run([sys.executable, str(script)] + [str(a) for a in args],
                       cwd=str(paths.ROOT), capture_output=True, text=True,
                       encoding="utf-8", errors="replace", timeout=timeout)
    return p


class Orchestrator:
    """按 stage 编排一期，状态落 state.json。"""

    def __init__(self, date):
        self.date = str(date)
        self.ep = paths.episode_dir(self.date)
        self.state_path = paths.episode_state(self.date)
        self.state = self._load_state()

    def _load_state(self):
        if self.state_path.exists():
            try:
                return json.loads(self.state_path.read_text(encoding="utf-8"))
            except Exception:
                pass
        return {"date": self.date, "stages": {}, "updatedAt": now_iso()}

    def write_state(self):
        self.state["updatedAt"] = now_iso()
        self.state_path.parent.mkdir(parents=True, exist_ok=True)
        json.dump(self.state, open(self.state_path, "w", encoding="utf-8"),
                  ensure_ascii=False, indent=1)

    def mark(self, stage, status, detail=""):
        self.state["stages"][stage] = {"status": status, "at": now_iso(), "detail": str(detail)[:600]}
        self.state["stage"] = stage
        self.write_state()

    def ensure_dirs(self):
        for d in (self.ep / "data", paths.episode_assets(self.date),
                  paths.episode_screenshots(self.date), paths.episode_out(self.date)):
            d.mkdir(parents=True, exist_ok=True)

    def py_result(self, stage, script, args):
        p = run_py(script, args)
        tail = (p.stdout or p.stderr or "").strip().splitlines()[-6:]
        if p.returncode != 0:
            self.mark(stage, "fail", " | ".join(tail))
            return False
        self.mark(stage, "ok", " | ".join(tail))
        return True

    def script_is_approved(self):
        p = paths.episode_script(self.date)
        if not p.exists():
            return False
        meta, _ = parse_frontmatter(p.read_text(encoding="utf-8"))
        return meta.get("status") == "approved"

    def voice_ready(self):
        return (paths.episode_voice_wav(self.date).exists() and
                paths.episode_voice_srt(self.date).exists())

    def gate_sample_confirm(self):
        """样片确认闸：必须显式 approved:true 才铺整片。"""
        p = paths.episode_out(self.date) / "sample_confirm.json"
        if not p.exists():
            return False
        try:
            return json.loads(p.read_text(encoding="utf-8")).get("approved") is True
        except Exception:
            return False

    def run_stage(self, stage):
        self.ensure_dirs()
        if stage == "pull":
            return self.py_result(stage, paths.PIPELINE / "pull_close.py", [self.date])
        if stage == "sentiment":
            return self.py_result(stage, paths.PIPELINE / "pull_sentiment.py", [self.date])
        if stage == "brief":
            return self.py_result(stage, paths.KIT / "build_brief.py", [self.date])
        if stage == "script":
            return self.py_result(stage, paths.KIT / "generate_script.py", [self.date])
        if stage == "approve":
            if not self.script_is_approved():
                self.mark(stage, "waiting", "稿未审批：人工改稿后跑 generate_script.py --approve")
                return None
            self.mark(stage, "ok", "稿已 approved")
            return True
        if stage == "material":
            # 只产需求、不下载不渲染；产物 <期>/data/material_needs.json
            return self.py_result(stage, paths.PIPELINE / "extract_material_needs.py", [
                str(paths.episode_dir(self.date))])
        if stage == "broll":
            return self.py_result(stage, paths.PIPELINE / "capture_screenshots.py", [
                "--date", self.date, "--out", paths.episode_screenshots(self.date),
                "--flat", "--broll-date", self.date])
        if stage == "align":
            if not self.voice_ready():
                self.mark(stage, "waiting", "缺 assets/voice.wav 或 voice.srt（人工导入，不固化 TTS）")
                return None
            return self.py_result(stage, paths.PIPELINE / "align_srt.py", [self.ep])
        if stage == "props":
            return self.py_result(stage, paths.PIPELINE / "build_props.py", [self.ep])
        if stage == "sample":
            return self.render_sample()
        if stage == "full":
            if not self.gate_sample_confirm():
                self.mark(stage, "waiting", "样片未确认：需 out/sample_confirm.json {\"approved\": true}")
                return None
            return self.render_full()
        if stage == "pack":
            return self.py_result(stage, paths.KIT / "publish_pack.py", [self.date])
        if stage == "qc":
            return self.py_result(stage, paths.PIPELINE / "qc_episode.py", [self.ep])
        raise ValueError("未知 stage：%s" % stage)

    def render_sample(self):
        props = paths.episode_props(self.date)
        if not props.exists():
            self.mark("sample", "fail", "缺 props.json，先跑 align + props")
            return False
        out = paths.episode_out(self.date) / "sample_10s.mp4"
        out.parent.mkdir(parents=True, exist_ok=True)
        p = remotion(["render", "src/index.ts", "Episode", out,
                      "--frames=0-299", "--props=%s" % props])
        tail = (p.stdout or p.stderr or "").strip().splitlines()[-6:]
        if p.returncode != 0 or not out.exists():
            self.mark("sample", "fail", " | ".join(tail))
            return False
        self.mark("sample", "ok", str(out))
        return True

    def render_full(self):
        props = paths.episode_props(self.date)
        out_dir = paths.episode_out(self.date)
        video = out_dir / "video.mp4"
        cover = out_dir / "cover.png"
        p = remotion(["render", "src/index.ts", "Episode", video, "--props=%s" % props])
        if p.returncode != 0 or not video.exists():
            self.mark("full", "fail", (p.stderr or p.stdout or "")[-600:])
            return False
        p2 = remotion(["still", "src/index.ts", "RecapCover", cover,
                       "--scale=2", "--frame=0", "--props=%s" % props])
        if p2.returncode != 0 or not cover.exists():
            self.mark("full", "fail", (p2.stderr or p2.stdout or "")[-600:])
            return False
        self.mark("full", "ok", "%s + %s" % (video, cover))
        return True


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", default=datetime.now().strftime("%Y%m%d"),
                    help="YYYYMMDD 或 auto（今日）")
    ap.add_argument("--stage", default="all", choices=ALL_STAGES + ["all"])
    ap.add_argument("--retry", action="store_true", help="从 state.json 首个未完成段续跑")
    a = ap.parse_args()
    date = datetime.now().strftime("%Y%m%d") if a.date == "auto" else a.date
    orc = Orchestrator(date)
    orc.ensure_dirs()

    if a.retry:
        first = next((s for s in ALL_STAGES
                      if orc.state["stages"].get(s, {}).get("status") != "ok"), ALL_STAGES[0])
        stages = ALL_STAGES[ALL_STAGES.index(first):]
        print("retry from", first)
    elif a.stage == "all":
        stages = ALL_STAGES
    else:
        stages = [a.stage]

    for stage in stages:
        print("\n=== stage %s ===" % stage)
        try:
            ok = orc.run_stage(stage)
        except Exception as e:
            orc.mark(stage, "fail", "%s: %s" % (type(e).__name__, e))
            ok = False
        if ok is False:
            print(json.dumps({"date": date, "failed_stage": stage,
                              "detail": orc.state["stages"][stage]["detail"]},
                             ensure_ascii=False, indent=1))
            return 2
        if ok is None:
            print(json.dumps({"date": date, "waiting_stage": stage,
                              "hint": "人工处理后用 --retry 或显式 --stage 续跑"},
                             ensure_ascii=False, indent=1))
            return 0

    print(json.dumps({"date": date, "status": "done", "state": str(orc.state_path),
                      "stages": {k: v["status"] for k, v in orc.state["stages"].items()}},
                     ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
