# -*- coding: utf-8 -*-
"""QA 临时物：由 props.json 复制一份 theme=ink_gold 的 props（只写 out/qa/，不动原件）。"""
import json
import os

EP = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
with open(os.path.join(EP, "props.json"), "r", encoding="utf-8") as f:
    p = json.load(f)
p["theme"] = "ink_gold"
dst = os.path.join(EP, "out", "qa", "props-ink_gold.json")
with open(dst, "w", encoding="utf-8", newline="\n") as f:
    json.dump(p, f, ensure_ascii=False, indent=2)
    f.write("\n")
print("wrote", dst, "theme=", p["theme"])
