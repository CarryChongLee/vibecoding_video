"""【make_labels_review.py】生成「口播稿标注」清单页 + 待填 CSV。
硬约束：页面上只出现口播稿全文与标签取值定义，绝不出现播放量/粉丝/完播率等任何数据。
原因：先看到数据再打标签，人会不自觉地往「好结果」的解释上靠，标签就废了。

只处理判断类标签待人工复核的 manifest：labels_source 为 "none"（从没写过）或
"write"（机器已写入、待人工复核）。两者都进队列，"none" 优先。

用法：
  python scripts/make_labels_review.py
产出：
  labels_review.html          标注页（只读口播稿 + 定义）
  data/labels_todo.csv        待填模板（填完由 backfill_manifest 或人工回写 meta.json）
"""
import csv
import glob
import html
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 待标注队列的筛选口径（labels_source 词表 / analytics 过滤）已收敛到
# pipeline.build_labels()，本脚本只消费 latest.json 的 labels 节点，不再自行扫描。

DEFS = [
    ("hook_type", "钩子类型", "提问 / 反常识 / 数字 / 故事 / 其他",
     "只判开头 3 秒（第一句）用的是哪种抓人方式。判断依据是「这句话靠什么留住人」，不是内容主题。"),
    ("cta_type", "CTA 类型", "none / 提问互动 / 引导关注 / 其他",
     "只判结尾有没有明确的行动号召，以及是哪一种。没有就是 none。"),
    ("topic_label", "选题", "自由文本，例如「A股宽度 · 收盘复盘」",
     "这条片子讲的是哪一类固定栏目。同一栏目用同一个字符串，方便以后按栏目分组。"),
    ("title_style", "标题风格", "陈述 / 提问 / 悬念 / 数字 / 情绪 / 其他",
     "只看抖音实际发布标题（不看口播稿）。一句话判断标题靠什么吸引点击。"),
]


def load_manifests():
    """读取待标注队列。

    队列口径唯一来源是 pipeline.build_labels() 写进 latest.json 的 labels 节点，
    本脚本不再自行扫 manifest（避免两处筛选逻辑漂移）。
    先跑：python pipeline.py --emit-both
    """
    p = os.path.join(ROOT, "latest.json")
    if not os.path.exists(p):
        raise SystemExit(f"找不到 {p}，请先运行 python pipeline.py --emit-both")
    latest = json.load(open(p, encoding="utf-8"))
    out = []
    for it in (latest.get("labels") or []):
        out.append({
            "video_id": it.get("video_id"),
            "published_at": it.get("published_at"),
            "duration_sec": it.get("duration_sec"),
            "published_title": it.get("published_title"),
            "script": {"full_text": it.get("full_text") or ""},
            "structure": {"hook_text": it.get("hook_text") or ""},
            "title": {},
            "_need": it.get("need") or [],
            "_need_sources": it.get("need_sources") or [],
            "_need_priority": it.get("priority", 0),
        })
    return out


def main():
    ms = load_manifests()
    if not ms:
        print("[ok] 没有需要标注的 manifest")
        return 0

    # ---- CSV 模板 ----
    csv_path = os.path.join(ROOT, "data", "labels_todo.csv")
    os.makedirs(os.path.dirname(csv_path), exist_ok=True)
    cols = ["video_id", "发布时间", "hook_type", "cta_type", "topic_label", "title_style", "备注"]
    with open(csv_path, "w", encoding="utf-8-sig", newline="") as f:
        w = csv.DictWriter(f, fieldnames=cols)
        w.writeheader()
        for m in ms:
            w.writerow({"video_id": m.get("video_id"),
                        "发布时间": (m.get("published_at") or "")[:16],
                        "hook_type": "", "cta_type": "", "topic_label": "",
                        "title_style": "", "备注": ""})

    # ---- HTML ----
    def block(m):
        st = m.get("structure") or {}
        ti = m.get("title") or {}
        text = (m.get("script") or {}).get("full_text") or ""
        hook = st.get("hook_text") or ""
        need = set(m["_need"])
        badge = (' <span class="badge">机器写入 · 待复核</span>'
                 if "write" in (m.get("_need_sources") or []) else "")
        rows = []
        for key, name, vals, desc in DEFS:
            k = {"topic_label": "topic"}.get(key, key)
            mark = "" if k in need else ' <span class="done">已标注</span>'
            rows.append(
                f'<tr><td class="k">{name}{mark}</td><td><code>{html.escape(vals)}</code></td>'
                f'<td class="d">{html.escape(desc)}</td></tr>')
        return f"""
<section>
  <div class="hd">
    <span class="vid">{html.escape(m.get('video_id') or '')}</span>{badge}
    <span class="meta">{html.escape((m.get('published_at') or m.get('created_at') or '')[:16])}
      · 时长 {m.get('duration_sec')}s</span>
  </div>
  <div class="lab">抖音实际标题（判断 title_style 只看这个）</div>
  <div class="title">{html.escape(m.get('published_title') or '—')}</div>
  <div class="lab">开头 3 秒（判断 hook_type 只看这个）</div>
  <div class="hook">{html.escape(hook or '—')}</div>
  <div class="lab">口播稿全文</div>
  <div class="script">{html.escape(text)}</div>
  <details><summary>标签取值定义</summary>
    <table class="defs"><tbody>{''.join(rows)}</tbody></table>
  </details>
</section>"""

    doc = f"""<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>口播稿标注清单</title>
<style>
  :root{{--bg:#f7f7f8;--card:#fff;--line:#e6e6e9;--tx:#1b1b1f;--tx2:#5a5a66;--tx3:#8e8e99}}
  @media(prefers-color-scheme:dark){{:root{{--bg:#141417;--card:#1c1c21;--line:#2c2c33;--tx:#ececf0;--tx2:#a8a8b4;--tx3:#7a7a88}}}}
  *{{box-sizing:border-box}}
  body{{margin:0;background:var(--bg);color:var(--tx);
    font:15px/1.75 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}}
  .wrap{{max-width:860px;margin:0 auto;padding:20px 16px 80px}}
  h1{{font-size:19px;margin:0 0 6px}}
  .warn{{background:#fdf6e3;border:1px solid #e8d7a6;color:#8a6a10;border-radius:10px;
    padding:12px 14px;font-size:13.5px;margin:14px 0 22px;line-height:1.7}}
  @media(prefers-color-scheme:dark){{.warn{{background:#2a2416;border-color:#4a3d1c;color:#d9a640}}}}
  section{{background:var(--card);border:1px solid var(--line);border-radius:12px;
    padding:16px 18px;margin:0 0 16px}}
  .hd{{display:flex;gap:12px;align-items:baseline;flex-wrap:wrap;margin-bottom:12px}}
  .vid{{font-weight:650;font-size:15px}}
  .meta{{font-size:12.5px;color:var(--tx3)}}
  .lab{{font-size:12px;color:var(--tx3);margin:12px 0 4px}}
  .title{{font-weight:600}}
  .hook{{background:var(--bg);border-left:3px solid #c8433c;padding:8px 12px;border-radius:0 6px 6px 0}}
  .script{{background:var(--bg);padding:12px 14px;border-radius:8px;font-size:14px;
    line-height:1.9;white-space:pre-wrap}}
  details{{margin-top:14px}}
  summary{{cursor:pointer;font-size:13px;color:var(--tx2)}}
  table{{border-collapse:collapse;width:100%;font-size:12.5px;margin-top:8px}}
  td{{padding:7px 8px;border-bottom:1px solid var(--line);vertical-align:top}}
  td.k{{white-space:nowrap;font-weight:600;width:96px}}
  td.d{{color:var(--tx2)}}
  code{{background:var(--bg);padding:1px 6px;border-radius:4px;font-size:12px;white-space:pre-wrap}}
  .done{{color:#2f8f6f;font-weight:400;font-size:11.5px}}
  .badge{{display:inline-block;padding:1px 7px;border-radius:999px;font-size:11px;
    background:#eef4ff;color:#2a5bd7;border:1px solid #cddcff}}
  @media(prefers-color-scheme:dark){{.badge{{background:#1b2440;color:#9ab4ff;border-color:#2f3f6b}}}}
</style></head><body><div class="wrap">
<h1>口播稿标注清单</h1>
<div style="font-size:12.5px;color:var(--tx3)">共 {len(ms)} 条待标注 · 生成于 {__import__('datetime').datetime.now().strftime('%Y-%m-%d %H:%M')}</div>
<div class="warn">
  <b>本页刻意不显示任何播放量、粉丝数、完播率。</b>
  先看到数据再打标签，人会不自觉地往「好结果」的解释上靠，标签就失去意义了。<br>
  填好后把结果写进 <code>data/labels_todo.csv</code>（或直接回填对应 manifest 的
  <code>structure.hook_type</code> / <code>structure.cta_type</code> / <code>topic.label</code> /
  <code>title.style</code>），并把 <code>labels_source</code> 从 <code>none</code> 或 <code>write</code> 改成 <code>hindsight</code>。
</div>
{''.join(block(m) for m in ms)}
</div></body></html>
"""
    out = os.path.join(ROOT, "labels_review.html")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        f.write(doc)
    print(f"[ok] {len(ms)} 条待标注 -> {out}")
    print(f"     待填模板 -> {csv_path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
