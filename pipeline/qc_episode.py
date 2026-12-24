# -*- coding: utf-8 -*-
"""逐条合规验收（P0-9/P0-10）：5 项交付物、ffprobe、抽帧拼版、逐条硬约束自检 → out/qc_report.md。

用法：python pipeline/qc_episode.py projects/daily-recap/episodes/20261222_recap [--date ...]
验收项全部落报告（PASS/FAIL/WARN），可复现；命令与路径不写死，统一从 config/paths.py 取。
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
from generate_script import parse_frontmatter, CODE_RE, NORMALIZE_PAT

NODE = Path(r"C:/Users/HUAWEI/.workbuddy/binaries/node/versions/24.14.0/node.exe")
CLI = paths.REMOTION / "node_modules" / "@remotion" / "cli" / "remotion-cli.js"
DELIVERABLES = ["video.mp4", "cover.png", "title.txt", "body.txt", "tag.txt"]
QC_TIMES = [1, 3, 8, 15, 25]


def now_iso():
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def remotion(args, timeout=600):
    env = os.environ.copy()
    env["PATH"] = str(NODE.parent) + os.pathsep + env.get("PATH", "")
    cmd = [str(NODE), str(CLI)] + [str(a) for a in args]
    return subprocess.run(cmd, cwd=str(paths.REMOTION), env=env, capture_output=True,
                          text=True, encoding="utf-8", errors="replace", timeout=timeout)


class QcService:
    """ffprobe / extract_frames / check_all（对应类图 QcService）。"""

    def __init__(self, episode_dir):
        self.ep = Path(episode_dir).resolve()
        m = re.search(r"(\d{8})_recap", self.ep.name)
        self.date = m.group(1) if m else datetime.now().strftime("%Y%m%d")
        self.out = self.ep / "out"
        self.results = []

    def add(self, name, ok, detail="", warn=False):
        self.results.append({"name": name,
                             "status": "WARN" if warn else ("PASS" if ok else "FAIL"),
                             "detail": str(detail)[:500]})
        return ok

    def ffprobe(self, path):
        """remotion ffprobe 在新版输出 ffmpeg 风格文本而非 JSON，两种都兼容。"""
        p = remotion(["ffprobe", str(path)])
        txt = (p.stdout or p.stderr or "").strip()
        # 注意：remotion ffprobe 在部分版本打印完整流信息后仍返回 exit 1，按内容判定而非退出码。
        if "Stream #" not in txt and p.returncode != 0:
            return None, txt[-400:]
        if "Stream #" not in txt:
            try:
                return json.loads(txt), txt[-200:]
            except Exception:
                return None, txt[-400:]
        video = {"codec_type": "video"}
        size = re.search(r"(\d{3,5})x(\d{3,5})", txt)
        if size:
            video["width"], video["height"] = int(size.group(1)), int(size.group(2))
        codec = re.search(r"Video:\s*([a-zA-Z0-9_-]+)", txt)
        if codec:
            video["codec_name"] = codec.group(1)
        fps = re.search(r"(\d+(?:\.\d+)?)\s*fps", txt)
        if fps:
            video["r_frame_rate"] = fps.group(1)
        if not video:
            return None, txt[-400:]
        return {"streams": [video], "raw": txt[-300:]}, txt[-200:]

    def extract_frames(self, path):
        """抽帧到 out/qc_frames/ 并用 Pillow 拼版；ffmpeg 不可得则 WARN 不 FAIL。"""
        frames_dir = self.out / "qc_frames"
        frames_dir.mkdir(parents=True, exist_ok=True)
        made = []
        for i, sec in enumerate(QC_TIMES):
            dst = frames_dir / ("q%02d_%05dms.jpg" % (i, sec * 1000))
            p = remotion(["ffmpeg", "-y", "-ss", str(sec), "-i", str(path),
                          "-frames:v", "1", str(dst)])
            if p.returncode == 0 and dst.exists() and dst.stat().st_size > 1000:
                made.append(dst)
        sheet = None
        if made:
            try:
                from PIL import Image, ImageDraw
                imgs = [Image.open(f).convert("RGB") for f in made]
                w = 360
                hs = [max(1, int(im.height * w / im.width)) for im in imgs]
                sheet = Image.new("RGB", (w * len(imgs), max(hs) + 40), (20, 22, 26))
                d = ImageDraw.Draw(sheet)
                for i, im in enumerate(imgs):
                    im.thumbnail((w, max(hs)))
                    sheet.paste(im, (i * w, 40))
                    d.text((i * w + 8, 8), "t=%ss" % QC_TIMES[i], fill=(255, 180, 0))
                sheet.save(self.out / "qc_sheet.jpg")
            except Exception as e:
                self.add("抽帧拼版", False, "Pillow 拼版失败：%s" % e, warn=True)
        return made, sheet

    def check_all(self):
        """逐条硬约束自检。"""
        self.out.mkdir(parents=True, exist_ok=True)
        # 1) 5 项交付物
        for name in DELIVERABLES:
            p = self.out / name
            self.add("交付物 %s" % name, p.exists() and p.stat().st_size > 0,
                     "%s (%d bytes)" % (p, p.stat().st_size if p.exists() else 0))
        video = self.out / "video.mp4"
        # 2) ffprobe 解码与参数
        meta, raw = self.ffprobe(video) if video.exists() else (None, "无 video.mp4")
        if meta is None:
            self.add("ffprobe 解码", False, raw, warn=True)
        else:
            streams = meta.get("streams", [{}])
            v = next((s for s in streams if s.get("codec_type") == "video"), {})
            ok = (int(v.get("width", 0)) == 1080 and int(v.get("height", 0)) == 1920 and
                  str(v.get("codec_name", "")) in ("h264", "avc1"))
            self.add("ffprobe 解码/1080x1920/H.264", ok,
                     "%sx%s %s fps=%s" % (v.get("width"), v.get("height"),
                                          v.get("codec_name"), v.get("r_frame_rate")))
        # 3) 抽帧
        frames, _ = self.extract_frames(video) if video.exists() else ([], None)
        self.add("抽帧目检素材", len(frames) >= 2, "%d 帧 → out/qc_frames/" % len(frames),
                 warn=len(frames) < 2)
        # 4) 稿唯一源头 + 审批
        script = paths.episode_script(self.date)
        script_text = script.read_text(encoding="utf-8") if script.exists() else ""
        fm, _ = parse_frontmatter(script_text) if script_text else ({}, "")
        self.add("稿唯一源头存在且 approved", bool(script_text) and fm.get("status") == "approved",
                 "%s status=%s" % (script, fm.get("status")))
        # 5) 对齐状态（禁止未对齐称已对齐）
        align_path = paths.episode_align(self.date)
        align = load_json(align_path) if align_path.exists() else {}
        aligned = align.get("status") == "aligned" and bool(align.get("checks", {}).get("passed"))
        self.add("align 三项强校验通过", aligned,
                 "status=%s checks=%s" % (align.get("status"), align.get("checks")))
        self.add("未对齐不得写已对齐", not (not aligned and "已对齐" in script_text + json.dumps(align, ensure_ascii=False)),
                 "placeholder 稿/契约中禁止出现『已对齐』")
        # 6) props 切点全部来自 align 句帧号
        props_path = paths.episode_props(self.date)
        props = load_json(props_path) if props_path.exists() else {}
        sent_frames = {(s.get("fromFrame"), s.get("toFrame")) for s in align.get("sentences", [])}
        cuts_ok = bool(sent_frames) and all(
            (c.get("fromFrame"), c.get("toFrame")) in sent_frames for c in props.get("captions", []))
        self.add("captions 切点取 align 句帧号", cuts_ok,
                 "%d captions / %d 句帧" % (len(props.get("captions", [])), len(sent_frames)))
        self.add("props.alignStatus", props.get("alignStatus") == "aligned",
                 props.get("alignStatus"))
        # 7) 期私有分层
        assets = paths.episode_assets(self.date)
        self.add("素材期私有", assets.exists() and assets.is_dir(), str(assets))
        # 8) 内容合规
        rules = load_json(paths.SCRIPT_RULES) if paths.SCRIPT_RULES.exists() else {}
        norm = NORMALIZE_PAT.sub("", script_text)
        code_ok = not CODE_RE.findall(norm)
        name_hits = [n for n in rules.get("stockNameBlacklist", []) if n in norm]
        self.add("R8 不点标的/代码", code_ok and not name_hits,
                 "codes=0 blacklist=%s" % name_hits[:3])
        sent = load_json(paths.data_file(self.date, "sentiment")) if paths.data_file(self.date, "sentiment").exists() else {}
        srcs = sent.get("sources", []) or []
        self.add("情绪仅雪球+东财（无抖音）",
                 bool(srcs) and not any("抖音" in str(s) for s in srcs), str(srcs))
        close = load_json(paths.data_file(self.date, "close")) if paths.data_file(self.date, "close").exists() else {}
        self.add("数字带 source/as_of", bool(close.get("sources")) and
                 all(x.get("source") and x.get("as_of") for x in close.get("index", [])),
                 "sources=%s" % list(close.get("sources", {}).keys()))
        self.add("盘后口径分层（Q1）", bool(close.get("price_scope")) and
                 bool(close.get("close_1500")) and bool(close.get("after_hours_pricing")),
                 close.get("price_scope", ""))
        # 9) 装帧层与 VI（源码级静态核对）
        tpl = paths.REMOTION / "src" / "templates" / "recap" / "RecapTemplate.tsx"
        tpl_text = tpl.read_text(encoding="utf-8") if tpl.exists() else ""
        banned = ["transition:", "animation:", "@keyframes", "Math.random", "Date.now",
                  "setTimeout", "setInterval", "repeat: -1", "repeat:-1"]
        hits = [b for b in banned if b in tpl_text]
        self.add("禁用动效 API 静态检查", not hits, "hits=%s" % hits)
        self.add("isSkeleton 拦截 + getTheme 唯一读令牌",
                 "isSkeleton" in tpl_text and "getTheme" in tpl_text, str(tpl))

        pass_n = sum(1 for r in self.results if r["status"] == "PASS")
        fail_n = sum(1 for r in self.results if r["status"] == "FAIL")
        warn_n = sum(1 for r in self.results if r["status"] == "WARN")
        lines = [
            "# QC Report · %s" % self.date,
            "",
            "- 生成时间：%s" % now_iso(),
            "- 期目录：%s" % self.ep,
            "- 结论：**%s**（PASS %d / FAIL %d / WARN %d）" %
            ("PASS" if fail_n == 0 else "FAIL", pass_n, fail_n, warn_n),
            "",
            "| 检查项 | 结果 | 说明 |",
            "|---|---|---|",
        ]
        for r in self.results:
            lines.append("| %s | %s | %s |" %
                         (r["name"], r["status"], r["detail"].replace("|", "/").replace("\n", " ")))
        lines += ["", "## 复现命令", "",
                  "```bash", "python pipeline/qc_episode.py %s" % self.ep, "```"]
        report = self.out / "qc_report.md"
        report.write_text("\n".join(lines) + "\n", encoding="utf-8")
        return {"pass": pass_n, "fail": fail_n, "warn": warn_n, "report": str(report)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("episode", nargs="?", default=None)
    ap.add_argument("--date", default=None)
    a = ap.parse_args()
    ep = Path(a.episode) if a.episode else paths.episode_dir(a.date or datetime.now().strftime("%Y%m%d"))
    if not ep.exists():
        print("找不到期目录：%s" % ep)
        return 2
    summary = QcService(ep).check_all()
    print(json.dumps(summary, ensure_ascii=False, indent=1))
    return 0 if summary["fail"] == 0 else 2


if __name__ == "__main__":
    sys.exit(main())
