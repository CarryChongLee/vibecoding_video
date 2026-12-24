# -*- coding: utf-8 -*-
"""QA 负向测试（第三轮回归版：aligned 正式对齐口径，保留 D1/D2 补强的全部拦截用例）：
把 long-upper-shadow 期复制到 out/qa/neg/<case>/，逐项注入违规，验证 kit/check_episode.py 能拦下
（非 0 退出 + 对应 C-id 为 fail）；并做 strict 正向基线复跑（不带 --allow-placeholder，与交付
data/compliance.json 整体一致）与 aligned 证据链正向/负向对照（期望 exit 0 / C13 fail）。

原件只读：绝不改动 episodes/long-upper-shadow/ 下任何文件；跑完清理 out/qa/neg/ 临时副本。
运行：python projects/pear-ta-notes/kit/tests/qa_negative.py
退出码 0 = 所有用例符合预期。
"""
from __future__ import annotations

import copy
import json
import os
import shutil
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
EP = os.path.join(ROOT, "projects", "pear-ta-notes", "episodes", "long-upper-shadow")
CHECK = os.path.join(ROOT, "projects", "pear-ta-notes", "kit", "check_episode.py")
WORK = os.path.join(EP, "out", "qa", "neg")

ORIG_PROPS = None
ORIG_BARS = None
SHIPPED_COMPLIANCE = None
CURRENT_PROPS = None


def load_original():
    global ORIG_PROPS, ORIG_BARS, SHIPPED_COMPLIANCE
    with open(os.path.join(EP, "props.json"), "r", encoding="utf-8") as f:
        ORIG_PROPS = json.load(f)
    with open(os.path.join(EP, "data", "bars.json"), "r", encoding="utf-8") as f:
        ORIG_BARS = json.load(f)
    with open(os.path.join(EP, "data", "compliance.json"), "r", encoding="utf-8") as f:
        SHIPPED_COMPLIANCE = json.load(f)


# ---------------- SRT / voice.wav 造件（aligned 证据用例） ----------------
def srt_ms(ms: int) -> str:
    h, rem = divmod(int(ms), 3600000)
    m, rem = divmod(rem, 60000)
    s, milli = divmod(rem, 1000)
    return "%02d:%02d:%02d,%03d" % (h, m, s, milli)


def build_srt(props, shift=None, drop_last=False):
    caps = props["captions"]
    if drop_last:
        caps = caps[:-1]
    blocks = []
    for i, c in enumerate(caps):
        s, e = c["startMs"], c["endMs"]
        if shift and i in shift:
            s += shift[i][0]
            e += shift[i][1]
        blocks.append("%d\n%s --> %s\n%s\n" % (i + 1, srt_ms(s), srt_ms(e), c["text"]))
    return "\n".join(blocks)


def w_srt(props):
    def f(d):
        with open(os.path.join(d, "data", "subtitles.srt"), "w", encoding="utf-8", newline="\n") as fh:
            fh.write(build_srt(props))
    return f


def w_wav():
    def f(d):
        os.makedirs(os.path.join(d, "assets"), exist_ok=True)
        with open(os.path.join(d, "assets", "voice.wav"), "wb") as fh:
            fh.write(b"RIFF" + b"\x00" * 60 + b"WAVEfmt ")
    return f


def w_srt_by_current(shift=None, drop_last=False):
    def f(d):
        with open(os.path.join(d, "data", "subtitles.srt"), "w", encoding="utf-8", newline="\n") as fh:
            fh.write(build_srt(CURRENT_PROPS, shift=shift, drop_last=drop_last))
    return f


def w_remove(*rel_paths):
    """删除复制件中的证据文件（原件绝不受影响）。"""
    def f(d):
        for rel in rel_paths:
            p = os.path.join(d, *rel.split("/"))
            if os.path.isfile(p):
                os.remove(p)
    return f


NO_SRT = w_remove("data/subtitles.srt")
NO_WAV = w_remove("assets/voice.wav")
NO_EVIDENCE = w_remove("data/subtitles.srt", "assets/voice.wav")


def run_case(case_id: str, mutate, extra_args, expect_fail_ids, expect_rc_nonzero=True, setup=None):
    """复制期 -> 注入 -> (可选 setup 造 SRT/voice.wav) -> 跑 check_episode.py -> 解析 compliance.json。"""
    global CURRENT_PROPS
    case_dir = os.path.join(WORK, case_id)
    if os.path.isdir(case_dir):
        shutil.rmtree(case_dir)
    os.makedirs(os.path.join(case_dir, "data"), exist_ok=True)
    os.makedirs(os.path.join(case_dir, "assets"), exist_ok=True)
    props = copy.deepcopy(ORIG_PROPS)
    bars = copy.deepcopy(ORIG_BARS)
    if mutate:
        mutate(props, bars)
    CURRENT_PROPS = props
    with open(os.path.join(case_dir, "props.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(props, f, ensure_ascii=False, indent=2)
    with open(os.path.join(case_dir, "data", "bars.json"), "w", encoding="utf-8", newline="\n") as f:
        json.dump(bars, f, ensure_ascii=False, indent=2)
    # 正式对齐口径：复制件默认带真实 SRT + voice.wav（只在显式 setup 中删除/替换）
    for rel in ("data/subtitles.srt", "assets/voice.wav"):
        src = os.path.join(EP, *rel.split("/"))
        if os.path.isfile(src):
            shutil.copyfile(src, os.path.join(case_dir, *rel.split("/")))
    if setup:
        for fn in setup:
            fn(case_dir)
    cmd = [sys.executable, CHECK, case_dir] + list(extra_args)
    env = dict(os.environ)
    env["PYTHONIOENCODING"] = "utf-8"
    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, encoding="utf-8", errors="replace", env=env)
    compliance = None
    cpath = os.path.join(case_dir, "data", "compliance.json")
    if os.path.isfile(cpath):
        with open(cpath, "r", encoding="utf-8") as f:
            compliance = json.load(f)
    checks = (compliance or {}).get("checks", [])
    failed_ids = [c["id"] for c in checks if c["status"] == "fail"]
    rc_ok = (proc.returncode != 0) if expect_rc_nonzero else (proc.returncode == 0)
    ids_ok = all(cid in failed_ids for cid in expect_fail_ids) and (bool(expect_rc_nonzero) or not failed_ids)
    return {
        "case": case_id, "rc": proc.returncode, "ok": rc_ok and ids_ok,
        "failed_ids": failed_ids, "checks": checks, "compliance": compliance,
        "expect_fail_ids": expect_fail_ids, "stderr": (proc.stderr or "")[-400:], "stdout": proc.stdout,
    }


# ---------------- 注入器（原 24 例） ----------------
def m_buy_point_caption(p, b):
    p["captions"][0]["text"] = "今天讲长上影线。买点"


def m_buy_point_points(p, b):
    p["scenes"][3]["points"][0] = "这里就是买点"


def m_disclaimer_persistent(p, b):
    p["disclaimer"]["persistent"] = p["disclaimer"]["persistent"][:-1]


def m_disclaimer_finale(p, b):
    p["disclaimer"]["finaleCard"] = p["disclaimer"]["finaleCard"].replace("不构成任何投资建议", "不构成投资建议")


def m_scene_gap(p, b):
    p["scenes"][2]["fromFrame"] = 720


def m_scene_overlap(p, b):
    p["scenes"][2]["fromFrame"] = 700


def m_next_title(p, b):
    p["nextEpisode"]["title"] = "吞没形态：阳包阴"


def m_fetched_too_close(p, b):
    b["fetchedAt"] = "2026-12-04"


def m_marker_date_bad(p, b):
    p["scenes"][2]["replay"]["markers"][0]["date"] = "2026-10-24"


def m_caption_too_long(p, b):
    p["captions"][2]["text"] = "长上影线，就是一根K线的样子啊啊啊"  # 17 字（>16）


def m_align_claim(p, b):
    p["alignStatus"] = "aligned"


def m_align_placeholder(p, b):
    p["alignStatus"] = "placeholder"


def m_align_claim_text(p, b):
    p["alignStatus"] = "aligned"
    p["captions"][0]["text"] = "今天讲长上影线已对齐"


def m_schematic_note(p, b):
    p["scenes"][1]["schematic"]["note"] = "示意"


def m_mark_label_buy(p, b):
    p["scenes"][1]["schematic"]["marks"][0]["label"] = "买点"


def m_replay_marker_label_sell(p, b):
    p["scenes"][2]["replay"]["markers"][0]["label"] = "卖点"


def m_episode_title_buy(p, b):
    p["episodeTitle"] = "买点来了"


def m_theme_aurora(p, b):
    p["theme"] = "aurora"


def m_abs_path(p, b):
    p["audioSrc"] = "C:\\temp\\voice.wav"


def m_finale_claim(p, b):
    p["isFinale"] = True
    p["nextEpisode"] = None
    p["captions"][16]["text"] = "下期讲吞没形态"


def m_caption_overlap(p, b):
    p["captions"][3]["fromFrame"] = 200


def m_static_window_small(p, b):
    p["captions"][-1]["toFrame"] = 1790


def m_bar_ohlc_bad(p, b):
    b["bars"][10]["h"] = 1.0


def m_bar_order_bad(p, b):
    b["bars"][5], b["bars"][6] = b["bars"][6], b["bars"][5]


def m_bars_count_bad(p, b):
    b["count"] = 59


def m_replay_name(p, b):
    p["scenes"][2]["replay"]["name"] = "贵州茅台"


def m_step_gap(p, b):
    p["scenes"][1]["schematic"]["steps"][1]["fromFrame"] = 400


def m_screen_text_buy(p, b):
    p["nextEpisode"]["screenText"] = "下期 · 买点：吞没形态"


def m_duration_bad(p, b):
    p["durationInFrames"] = 1799


# ---------------- 第二轮新增（D1 扫描面 + D2 证据链） ----------------
def m_align_with_audio(p, b):
    p["alignStatus"] = "aligned"
    p["audioSrc"] = "pear-ta-notes/long-upper-shadow/assets/voice.wav"


def m_align_empty_audio(p, b):
    p["alignStatus"] = "aligned"
    p["audioSrc"] = ""


def m_align_abs_audio(p, b):
    p["alignStatus"] = "aligned"
    p["audioSrc"] = "C:\\voice.wav"


def m_align_wrong_wav_path(p, b):
    p["alignStatus"] = "aligned"
    p["audioSrc"] = "other-project/other-episode/assets/voice.wav"


def m_step_label_buy(p, b):
    p["scenes"][1]["schematic"]["steps"][0]["label"] = "买点"


def m_datasource_label_bad(p, b):
    p["disclaimer"]["dataSourceLabel"] = "数据来源：公开行情数据（前复权）推荐"


def m_brand_buy(p, b):
    p["brand"] = "买点笔记"


def m_next_title_buy(p, b):
    p["nextEpisode"]["title"] = "买点来了"


def m_replay_name_buy(p, b):
    p["scenes"][2]["replay"]["name"] = "买点股份"


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    load_original()
    if os.path.isdir(WORK):
        shutil.rmtree(WORK)
    os.makedirs(WORK, exist_ok=True)
    print("work=%s" % WORK)

    results = []

    # ================= 正向基线（aligned 正式口径：不带 --allow-placeholder） =================
    base = run_case("P01-baseline-strict", None, [], [], expect_rc_nonzero=False)
    base_fail = [c["id"] for c in base["checks"] if c["status"] == "fail"]
    base_warn = [(c["id"], c["status"]) for c in base["checks"] if c["status"] == "warn"]
    identical = base["compliance"] == SHIPPED_COMPLIANCE
    ae = (base["compliance"] or {}).get("alignEvidence") or {}
    note = str((base["compliance"] or {}).get("note", ""))
    ok_base = (base["rc"] == 0 and not base_fail and not base_warn and len(base["checks"]) == 20 and identical
               and ae.get("alignStatus") == "aligned" and (ae.get("srt") or {}).get("exists") is True
               and (ae.get("srt") or {}).get("sentences") == 18 and (ae.get("voice") or {}).get("exists") is True
               and (ae.get("voice") or {}).get("audioSrc") == "pear-ta-notes/long-upper-shadow/assets/voice.wav"
               and ae.get("captions") == 18 and not ae.get("problems")
               and "证据实测通过" in note and "非 SRT 句帧号" not in note
               and (base["compliance"] or {}).get("allowPlaceholder") is False
               and (base["compliance"] or {}).get("failCount") == 0
               and (base["compliance"] or {}).get("warnCount") == 0)
    results.append(("P01", "strict 基线（不带 --allow-placeholder）：exit 0 / fail=0 / warn=0 / 全量 compliance 与交付一致 / alignEvidence 如实记录 aligned",
                    ok_base, "rc=%d fail=%s warn=%s identical=%s scannedTextCount=%s alignEvidence.srt=%s voice=%s" % (
                        base["rc"], base_fail, base_warn, identical, (base["compliance"] or {}).get("scannedTextCount"),
                        ae.get("srt"), ae.get("voice"))))

    noallow = run_case("P02-placeholder-no-allow", m_align_placeholder, [], ["C13"], expect_rc_nonzero=True)
    results.append(("P02", "alignStatus=placeholder 且不带 --allow-placeholder：C13 fail / 非 0 退出（正式交付不得带开关）",
                    noallow["ok"], "rc=%d failed=%s" % (noallow["rc"], noallow["failed_ids"])))

    # ================= 原 24 例负向（N01–N24）+ 原观察项转正（N25–N28） =================
    cases = [
        ("N01", "字幕塞入 A 类避雷词「买点」", m_buy_point_caption, ["C11"]),
        ("N02", "要点（points[]）塞入「买点」", m_buy_point_points, ["C11"]),
        ("N03", "常驻免责删掉一个字（。」", m_disclaimer_persistent, ["C18"]),
        ("N04", "片尾放大免责改字（不构成任何投资建议→不构成投资建议）", m_disclaimer_finale, ["C18"]),
        ("N05", "场景切点断开（scenes[2].fromFrame 713→720）", m_scene_gap, ["C03"]),
        ("N06", "场景切点重叠（scenes[2].fromFrame 713→700）", m_scene_overlap, ["C03"]),
        ("N07", "nextEpisode.title 与排期表 EP02 不逐字一致", m_next_title, ["C14"]),
        ("N08", "bars 终点纪律：fetchedAt 改近（距 endDate 21 个工作日）", m_fetched_too_close, ["C09"]),
        ("N09", "replay.markers[0].date 不在 bars[].d 中", m_marker_date_bad, ["C10"]),
        ("N10", "某句字幕 17 字（>16）", m_caption_too_long, ["C06"]),
        ("N11", "示意段 note 非逐字「示意 · 非统计口径」", m_schematic_note, ["C05"]),
        ("N12", "theme 改成骨架主题 aurora", m_theme_aurora, ["C01"]),
        ("N13", "props 出现绝对路径（audioSrc）", m_abs_path, ["C20"]),
        ("N14", "isFinale=true 且出现「下期讲」/nextEpisode=null 不一致", m_finale_claim, ["C14", "C15"]),
        ("N15", "字幕重叠（captions[3].fromFrame 240→200）", m_caption_overlap, ["C06"]),
        ("N16", "片尾静帧窗口 <30 帧（末句 toFrame→1790）", m_static_window_small, ["C07"]),
        ("N17", "bars OHLC 非法（h=1.0）", m_bar_ohlc_bad, ["C08"]),
        ("N18", "bars 日期非递增（交换两根）", m_bar_order_bad, ["C08"]),
        ("N19", "bars count 与根数不符（count=59）", m_bars_count_bad, ["C08"]),
        ("N20", "replay.name 与 bars.name 不一致", m_replay_name, ["C10"]),
        ("N21", "示意段 steps 断开（steps[1].fromFrame 348→400）", m_step_gap, ["C05"]),
        ("N22", "nextEpisode.screenText 塞入「买点」", m_screen_text_buy, ["C11"]),
        ("N23", "durationInFrames 改成 1799", m_duration_bad, ["C01"]),
        ("N24", "alignStatus=aligned 且文本出现「已对齐」但无 SRT/配音", m_align_claim_text, ["C13"], [NO_EVIDENCE]),
        ("N25", "[原 O01] alignStatus=aligned 但无 data/subtitles.srt（D2 证据校验）", m_align_claim, ["C13"], [NO_SRT]),
        ("N26", "[原 O02] 示意段 marks[0].label 塞「买点」（D1 扫描面）", m_mark_label_buy, ["C11"]),
        ("N27", "[原 O03] replay.markers[0].label 塞「卖点」（D1 扫描面）", m_replay_marker_label_sell, ["C11"]),
        ("N28", "[原 O04] episodeTitle 改成「买点来了」（D1 扫描面）", m_episode_title_buy, ["C11"]),
    ]
    for item in cases:
        cid, title, fn, expect_ids = item[:4]
        setup = item[4] if len(item) > 4 else None
        r = run_case(cid, fn, ["--allow-placeholder"], expect_ids, setup=setup)
        results.append((cid, title, r["ok"], "rc=%d failed=%s（期望 %s）" % (r["rc"], r["failed_ids"], expect_ids)))
        if not r["ok"]:
            print("  stdout tail: %s" % (r["stdout"] or "")[-300:].replace("\n", " | "))

    # ================= 第二轮新增：D2 aligned 证据链（R01–R07） =================
    r01 = run_case("R01-aligned-ok", m_align_with_audio, [], [], expect_rc_nonzero=False,
                   setup=[w_srt(ORIG_PROPS), w_wav()])
    c13 = next((c for c in r01["checks"] if c["id"] == "C13"), {})
    ok01 = r01["rc"] == 0 and not r01["failed_ids"] and c13.get("status") == "pass"
    results.append(("R01", "aligned 正向对照：自造正确 SRT + voice.wav + audioSrc → exit 0 / C13 pass",
                    ok01, "rc=%d failed=%s C13=%s/%s alignEvidence.problems=%s" % (
                        r01["rc"], r01["failed_ids"], c13.get("status"), str(c13.get("detail"))[:70],
                        ((r01["compliance"] or {}).get("alignEvidence") or {}).get("problems"))))

    evidence_cases = [
        ("R02", "aligned + 正确 SRT，但缺 assets/voice.wav", m_align_with_audio, ["C13"], [w_srt(ORIG_PROPS), NO_WAV]),
        ("R03", "aligned + voice.wav，但 SRT 第 2 句结束时间偏 +200ms（帧号差 6 帧 >1）",
         m_align_with_audio, ["C13"], [w_srt_by_current({1: (0, 200)}), w_wav()]),
        ("R04", "aligned + voice.wav + SRT，但 audioSrc 为空", m_align_empty_audio, ["C13"],
         [w_srt(ORIG_PROPS), w_wav()]),
        ("R05", "aligned + SRT（17 句≠18）+ voice.wav", m_align_with_audio, ["C13"],
         [w_srt_by_current(drop_last=True), w_wav()]),
        ("R06", "aligned + SRT + voice.wav，但 audioSrc 为绝对路径", m_align_abs_audio, ["C13", "C20"],
         [w_srt(ORIG_PROPS), w_wav()]),
        ("R07", "aligned + SRT + voice.wav，但 audioSrc 指向别期路径", m_align_wrong_wav_path, ["C13"],
         [w_srt(ORIG_PROPS), w_wav()]),
    ]
    for cid, title, fn, expect_ids, setup in evidence_cases:
        r = run_case(cid, fn, [], expect_ids, setup=setup)
        results.append((cid, title, r["ok"], "rc=%d failed=%s（期望 %s）" % (r["rc"], r["failed_ids"], expect_ids)))

    # ================= 第二轮新增：D1 扫描面补测（R08–R12） =================
    scope_cases = [
        ("R08", "replay.name = 「买点股份」", m_replay_name_buy, ["C11"]),
        ("R09", "schematic.steps[0].label = 「买点」", m_step_label_buy, ["C11"]),
        ("R10", "disclaimer.dataSourceLabel 追加「推荐」", m_datasource_label_bad, ["C11", "C18"]),
        ("R11", "brand = 「买点笔记」", m_brand_buy, ["C01", "C11"]),
        ("R12", "nextEpisode.title = 「买点来了」", m_next_title_buy, ["C11", "C14"]),
    ]
    for cid, title, fn, expect_ids in scope_cases:
        r = run_case(cid, fn, ["--allow-placeholder"], expect_ids)
        results.append((cid, title, r["ok"], "rc=%d failed=%s（期望 %s）" % (r["rc"], r["failed_ids"], expect_ids)))

    # ================= 打印 =================
    n_pass = 0
    for cid, title, passed, detail in results:
        print("[%s] %s %s — %s" % ("PASS" if passed else "FAIL", cid, title, detail))
        n_pass += 1 if passed else 0
    fails = [r for r in results if not r[2]]
    orig_ids = {"P01", "P02"} | {"N%02d" % i for i in range(1, 25)}
    orig = [r for r in results if r[0] in orig_ids]
    extra = [r for r in results if r[0] not in orig_ids]
    orig_ok = sum(1 for r in orig if r[2])
    extra_ok = sum(1 for r in extra if r[2])
    print("\n---- qa_negative(round3/aligned): 原 26 例 %d/%d 符合；新增回归 %d/%d 符合；合计 %d/%d 符合" % (
        orig_ok, len(orig), extra_ok, len(extra), n_pass, len(results)))

    # 清理临时副本（不在 projects/ 留副本）
    if os.path.isdir(WORK):
        shutil.rmtree(WORK)
    print("cleaned work=%s exists=%s" % (WORK, os.path.exists(WORK)))
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
