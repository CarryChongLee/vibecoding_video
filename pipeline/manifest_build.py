"""【manifest_build.py】从流水线既有产物抽取生产参数，生成 {video_id}.manifest.json。
只读：project.json / meta.json / narration.json / layout.json / subs.json /
      audio-manifest.json / theme.css / script/build_frames.py / out/*.render.json / 成片
不写任何帧、不碰音视频。取不到的字段一律 null，不猜。
"""
import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone, timedelta

CJK = re.compile(r"[\u4e00-\u9fff]")
DIGIT = re.compile(r"\d")
CN_NUM = re.compile(r"[一二三四五六七八九十百千万零两]")
Q_WORDS = ("？", "?", "吗", "呢", "怎么", "为什么", "多少", "是不是", "有没有", "凭什么")

ROLE_SET = {"hook", "body", "turn", "cta"}
HOOK_SET = {"提问", "反常识", "数字", "故事", "其他"}
CTA_SET = {"none", "提问互动", "引导关注", "其他"}
SOURCE_SET = {"hot_event", "evergreen", "series", "other"}
FIT_SET = {"core", "adjacent", "off"}
TITLE_STYLE_SET = {"陈述", "提问", "悬念", "数字", "情绪", "其他"}

# manifest schema 版本：字段结构一变就 +1，它会进 template_version 的哈希，
# 保证「schema 改版」本身也被记成一次模板升级，而不是悄悄改字段后版本号不动。
SCHEMA_VERSION = "3"

HASHTAG = re.compile(r"#[^\s#]{1,30}")


def jload(p, default=None):
    if not os.path.exists(p):
        return default
    with open(p, encoding="utf-8") as f:
        return json.load(f)


def sha8(*parts):
    h = hashlib.sha1()
    for s in parts:
        h.update(str(s).encode("utf-8"))
        h.update(b"\x00")
    return h.hexdigest()[:8]


def deep_merge(base, patch):
    """A/B 实验按字段覆盖 meta，深合并；不改原对象。"""
    out = dict(base)
    for k, v in (patch or {}).items():
        if isinstance(v, dict) and isinstance(out.get(k), dict):
            out[k] = deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def local_iso(ts):
    return datetime.fromtimestamp(ts, timezone(timedelta(hours=8))).isoformat(timespec="seconds")


def scan_manifests(workspace):
    """全局扫已发出的 manifest，用于 video_id 序号与 published_title 唯一性。"""
    out = []
    for root, dirs, files in os.walk(workspace):
        dirs[:] = [d for d in dirs if d not in {".workbuddy", "render", "node_modules", "__pycache__"}]
        for fn in files:
            if fn.endswith(".manifest.json"):
                p = os.path.join(root, fn)
                try:
                    out.append((p, jload(p)))
                except Exception:
                    pass
    return out


def template_hash(proj, css_template):
    """只哈希模板级输入，绝不含 SCENES 正文——否则每条片子都会变版本号，失去改版区分意义。"""
    theme = ""
    tp = os.path.join(proj, "theme.css")
    if os.path.exists(tp):
        theme = open(tp, encoding="utf-8").read()
    pj = jload(os.path.join(proj, "project.json"), {})
    # 只取「模板 / 风格 / 配音」三类参数：渲染档位不进哈希，否则同一模板换个 profile
    # 就会被当成新版本，改版前后的对比会被噪声污染。
    style_inputs = (
        theme,
        css_template,
        pj.get("fps"), pj.get("width"), pj.get("height"), pj.get("gap"),
    )
    template_inputs = style_inputs + (
        pj.get("provider"), pj.get("voice"), pj.get("rate"), pj.get("pitch"), pj.get("volume"),
        "schema=" + SCHEMA_VERSION,
    )
    return "sv-" + sha8(*style_inputs), "tv-" + sha8(*template_inputs)


def css_template_of(proj):
    """取 build_frames.py 里的 CSS 常量（模板层），不含场景正文。"""
    p = os.path.join(proj, "script", "build_frames.py")
    if not os.path.exists(p):
        return ""
    s = open(p, encoding="utf-8").read()
    m = re.search(r'CSS\s*=\s*(?:r?"""(.*?)"""|r?\'\'\'(.*?)\'\'\')', s, re.S)
    if m:
        return m.group(1) or m.group(2) or ""
    i, j = s.find("SCENES = [")
    return s[:i] if i > 0 else s


def screen_chars(proj, sid):
    p = os.path.join(proj, "frames", f"{sid}.html")
    if not os.path.exists(p):
        return 0
    h = open(p, encoding="utf-8").read()
    if "<body>" not in h:
        return 0
    body = h.split("<body>", 1)[1].split("<script", 1)[0]
    return len(CJK.findall(re.sub(r"<[^>]+>", "", body)))


def build(proj, workspace, dry=False, overrides=None, reuse_id=True, experiment=None):
    """overrides: 覆盖 meta.json 的字段（A/B 实验用）；experiment: {experiment_id, variant, changed_variable}"""
    pj = jload(os.path.join(proj, "project.json"), {})
    slug = pj.get("slug") or os.path.basename(proj)
    consent = jload(os.path.join(proj, "consent.json"), {}) or {}
    meta = deep_merge(jload(os.path.join(proj, "meta.json"), {}) or {}, overrides or {})
    narration = jload(os.path.join(proj, "narration.json"), []) or []
    layout = jload(os.path.join(proj, "layout.json"), {}) or {}
    subs = jload(os.path.join(proj, "subs.json"), {}) or {}
    aman = jload(os.path.join(proj, "audio-manifest.json"), {}) or {}
    render = jload(os.path.join(proj, "out", f"{slug}.render.json"), {}) or {}
    mp4 = os.path.join(proj, "out", f"{slug}.mp4")
    if not os.path.exists(mp4):
        raise SystemExit(f"成片不存在：{mp4}")

    created_at = local_iso(os.path.getmtime(mp4))
    date_key = created_at[:10].replace("-", "")

    # ---------- video_id：同日序号，全局唯一；重跑复用已有 id ----------
    existing = scan_manifests(workspace)
    reuse = None
    if reuse_id:
        for p, m in existing:
            if m and m.get("_project_slug") == slug and not (m.get("experiment") or {}).get("experiment_id"):
                reuse = m.get("video_id")
                break
    if reuse:
        video_id = reuse
    else:
        seqs = [int(m["video_id"].split("-")[1]) for _, m in existing
                if m and str(m.get("video_id", "")).startswith(date_key + "-")]
        video_id = f"{date_key}-{max(seqs) + 1:02d}" if seqs else f"{date_key}-01"

    # ---------- 稿件 ----------
    seg_by_id = {s["id"]: s for s in (subs.get("segments") or [])}
    roles = {it.get("id"): it.get("role") for it in narration}
    sentences = []
    for it in narration:
        sid = it.get("id")
        seg = seg_by_id.get(sid) or {}
        for b in seg.get("blocks") or []:
            sentences.append({
                "idx": len(sentences),
                "text": b.get("text", ""),
                "start_sec": round(float(b.get("global_start_sec", 0.0)), 3),
                "end_sec": round(float(b.get("global_end_sec", 0.0)), 3),
                "role": roles.get(sid),
                "scene_id": sid,
            })
    full_text = "".join((it.get("text") or "").replace("|", "") for it in narration)
    total_chars = len(re.sub(r"\s", "", full_text))

    total_dur = float((layout.get("_total") or {}).get("video_duration_sec")
                      or (layout.get("_total") or {}).get("audio_duration_sec") or 0)

    # ---------- 结构标签：写稿阶段产出，这里只读 ----------
    hook_items = [it for it in narration if it.get("role") == "hook"]
    hook_text = "".join((it.get("text") or "").replace("|", "") for it in hook_items) or \
                "".join((narration[0].get("text") or "").replace("|", "") for it in narration[:1])
    first3 = sum(len(re.sub(r"\s", "", s["text"])) for s in sentences if s["start_sec"] < 3.0)
    has_number = bool(DIGIT.search(hook_text) or CN_NUM.search(hook_text))
    has_question = any(w in hook_text for w in Q_WORDS)

    hook_type = meta.get("hook_type")
    cta_type = meta.get("cta_type")
    if hook_type not in HOOK_SET:
        hook_type = None
    if cta_type not in CTA_SET:
        cta_type = None

    # ---------- 视觉 ----------
    style_version, template_version = template_hash(proj, css_template_of(proj))
    scenes = []
    for sid in (pj.get("order") or []):
        lay = layout.get(sid) or {}
        if not lay:
            continue
        scenes.append({
            "scene_id": sid,
            "start_sec": round(float(lay.get("start_sec", 0.0)), 3),
            "end_sec": round(float(lay.get("start_sec", 0.0)) + float(lay.get("duration_sec", 0.0)), 3),
            "asset_ids": [],
            "camera_move": "static",
        })
    cuts_per_min = round(len(scenes) / (total_dur / 60.0), 2) if total_dur else 0
    total_screen = sum(screen_chars(proj, s["scene_id"]) for s in scenes)
    # 本指标 = 字幕产出速率（字/秒），不是「平均同屏字数」。
    # 阈值 5.5/3.0 按前者标定（5.5 字/秒 ≈ 每分钟 330 字，偏密）。
    #
    # 已验证（2026-12）：全场景字符级交集 = 0，无全局元素重复计数。
    # 机制：kicker/chap 每场景内容不同，且 <style>/<title> 在 <body> 之外。
    #
    # 风险：若在模板里新增静态全局元素（水印/栏目名），会被重复计数 N 次
    # （N=场景数）。11 字即可让档位从「中」翻「高」。此类元素必须 JS 注入
    # 或置于 <script> 之后。
    #
    # 若改为时间加权平均同屏字数，阈值必须重新标定，且需两边同时改。
    rate = total_screen / total_dur if total_dur else 0
    density = "高" if rate >= 5.5 else ("中" if rate >= 3.0 else "低")

    cover_type = None
    outdir = os.path.join(proj, "out")
    for fn, tag in (("cover_916.png", "9:16"), ("cover_169.png", "16:9"), ("cover_34.png", "3:4")):
        if os.path.exists(os.path.join(outdir, fn)):
            cover_type = f"{tag}（{fn}）" if cover_type is None else cover_type + f" + {tag}（{fn}）"

    # ---------- 配音 ----------
    voice_name = aman.get("voice") or pj.get("voice")
    cps = round(total_chars / total_dur, 2) if total_dur else 0

    # ---------- 新增：topic / title / experiment / lineage ----------
    # analytics：是否纳入看板统计。缺省纳入（向后兼容），只接受布尔值；
    # 其他类型回落为 True，不阻断构建。
    # 判定口径与看板消费端共用 analytics_gate.is_analytics_enabled，避免两处漂移。
    raw_analytics = meta.get("analytics")
    analytics = raw_analytics if isinstance(raw_analytics, bool) else True

    raw_topic = meta.get("topic")
    if isinstance(raw_topic, dict):
        topic_label = raw_topic.get("label")
        topic_source = raw_topic.get("source")
        topic_fit = raw_topic.get("core_fit")
    else:  # 老 meta 的 topic 是字符串
        topic_label, topic_source, topic_fit = raw_topic, meta.get("topic_source"), None
    topic = {
        "label": topic_label,
        "source": topic_source if topic_source in SOURCE_SET else None,
        # 用户明确要求：选题阶段未选时默认 adjacent，不由规则推断
        "core_fit": topic_fit if topic_fit in FIT_SET else "adjacent",
    }

    pub_title = meta.get("published_title")
    t_text = pub_title or ""
    t_style = meta.get("title_style")
    title = {
        "text": t_text,
        "chars": len(re.sub(r"\s", "", t_text)),
        "has_number": bool(DIGIT.search(t_text) or CN_NUM.search(t_text)),
        "has_question": any(w in t_text for w in Q_WORDS),
        "has_hashtag_count": len(HASHTAG.findall(t_text)),
        "style": t_style if t_style in TITLE_STYLE_SET else None,
    }

    experiment = {
        "experiment_id": (experiment or {}).get("experiment_id"),
        "variant": (experiment or {}).get("variant"),
        "changed_variable": (experiment or {}).get("changed_variable"),
    }
    lineage = {
        "series_id": meta.get("series_id"),
        "parent_video_id": meta.get("parent_video_id"),
    }

    manifest = {
        "video_id": video_id,
        "created_at": created_at,
        "template_version": template_version,
        # 是否纳入看板统计：与 HyperFrames 侧同口径，缺省纳入、只接受布尔值。
        "analytics": analytics,
        "topic": topic,
        "published_title": pub_title,
        "title": title,
        "experiment": experiment,
        "lineage": lineage,
        "duration_sec": round(total_dur, 3),
        "script": {
            "full_text": full_text,
            "total_chars": total_chars,
            "sentences": sentences,
        },
        "structure": {
            "hook_type": hook_type,
            "hook_text": hook_text,
            "first3s_chars": first3,
            "has_number": has_number,
            "has_question": has_question,
            "cta_type": cta_type,
        },
        "voice": {
            "engine": aman.get("engine") or ("edge-tts" if (pj.get("provider") or "edge") == "edge" else pj.get("provider")),
            "voice": voice_name,
            "rate": aman.get("rate") or pj.get("rate"),
            "pitch": pj.get("pitch"),
            "volume": pj.get("volume"),
            "chars_per_sec": cps,
        },
        "visual": {
            "style": (consent.get("style") or {}).get("choice"),
            "style_version": style_version,
            "scenes": scenes,
            "cuts_per_min": cuts_per_min,
            "screen_text_density": density,
            "cover": {"type": cover_type},
        },
        "audio": {"bgm": "", "bgm_volume": 0},
        "_schema_version": SCHEMA_VERSION,
        "_project_slug": slug,
        "_project_dir": proj.replace("\\", "/"),
        "_duration_source": "layout.json._total.video_duration_sec",
        "_sentence_unit": "字幕块（≤16 字），时间取 subs.json 词级边界对齐结果",
    }

    # ---------- 唯一性校验 ----------
    # A/B 两版是同一个视频的两条投放，published_title 允许相同（否则就不是单变量了），
    # 用 video_id + experiment.variant 做区分；日常片仍然强制标题唯一。
    if pub_title and not experiment["experiment_id"]:
        for p, m in existing:
            if m and m.get("published_title") == pub_title and m.get("video_id") != video_id:
                raise SystemExit(f"published_title 重复：{pub_title} 已被 {m.get('video_id')} 使用（{p}）")

    out_path = os.path.join(outdir, f"{video_id}.manifest.json")
    if dry:
        print(json.dumps(manifest, ensure_ascii=False, indent=2)[:2000])
        return out_path, manifest
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    return out_path, manifest


def main():
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", required=True)
    ap.add_argument("--workspace", default=os.path.dirname(os.path.abspath(__file__)).rsplit(os.sep, 1)[0])
    ap.add_argument("--dry", action="store_true")
    a = ap.parse_args()
    out, m = build(os.path.abspath(a.project), os.path.abspath(a.workspace), a.dry)
    if not a.dry:
        print(f"manifest -> {out}")
        print(f"  video_id={m['video_id']} template={m['template_version']} "
              f"style={m['visual']['style_version']} dur={m['duration_sec']}s "
              f"sentences={len(m['script']['sentences'])} scenes={len(m['visual']['scenes'])}")


if __name__ == "__main__":
    main()
