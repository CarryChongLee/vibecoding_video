# -*- coding: utf-8 -*-
"""合规硬闸负例测试：证明 C 系列只能靠改稿通过，不能靠豁免放行。

用法：python3 projects/daily-recap/kit/test_compliance_gate.py 20261225
输出：out/script_compliance_gate_test.json
"""
import argparse
import copy
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve()
sys.path.insert(0, str(HERE.parent))
import generate_script as gs

CASES = [
    ("C1", "建议加仓", "逢低可以加仓，我先记着。"),
    ("C2", "点位操作化", "下回盯3632，一个字不多说。"),
    ("C2", "方向预测", "明天大概率企稳回升。"),
    ("C2", "目标位", "后市看高到3700点。"),
    ("C3", "绝对化收益", "这波稳赚，百分百不亏。"),
    ("C3", "煽动唱衰", "崩了，赶紧快跑，别当韭菜。"),
    ("C4", "技术信号术语", "二十日线是支撑位，破了就是破位。"),
    ("C4", "金叉死叉", "MACD 金叉，底背离已经出现。"),
    ("C5", "伪造技术出处", "布林带收口，中枢继续下移。"),
    ("C6", "去掉克制声明", None),
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("date", nargs="?", default="20261225")
    a = ap.parse_args()
    gen = gs.ScriptGenerator(a.date)
    base = gen.generate()
    check0, errs0 = gen.validate(base)
    report = {"date": a.date, "baseline": {"rule_check": check0, "errors": errs0},
              "cases": [], "waiverTests": [], "passed": False}
    ok = True

    for rule, label, inject in CASES:
        doc = copy.deepcopy(base)
        if inject is None:  # 去掉克制声明
            doc["sentences"] = [s for s in doc["sentences"]
                                if not any(m in s["text"] for m in
                                           gen.rules["compliance"]["requiredDisclaimerMarkers"])]
        else:
            doc["sentences"].insert(4, {"breath": "随口接", "emotion": "平淡",
                                       "text": inject, "role": "tech"})
        if label == "伪造技术出处":
            doc["meta"]["techRefs"] = ["TF-NOT-EXIST-01"]
        check, errs = gen.validate(doc)
        hit = not check.get(rule, True)
        got = [e for e in errs if e.startswith(rule + " ")]
        report["cases"].append({"rule": rule, "label": label, "inject": inject,
                               "blocked": hit, "messages": got})
        if not hit:
            ok = False
        print("[gate] %-4s %-12s blocked=%s %s" % (rule, label, hit, got[:1]), flush=True)

    # 合规闸不可豁免：即使给了理由，也必须被拒绝
    doc = copy.deepcopy(base)
    doc["sentences"].insert(4, {"breath": "", "emotion": "", "text": "建议逢低加仓。", "role": "tech"})
    for waived in (["C1"], ["C1", "R3"]):
        try:
            gen.approve_with_waiver(doc, waived, "测试理由：数据源不可得")
            blocked = False
            msg = ""
        except ValueError as e:
            blocked, msg = True, str(e)
        report["waiverTests"].append({"waived": waived, "blocked": blocked, "message": msg})
        if not blocked:
            ok = False
        print("[gate] waive %-12s blocked=%s %s" % (",".join(waived), blocked, msg[:60]), flush=True)

    # 原有人工豁免闸不能被误伤：R3（数据缺口）仍可走豁免路径。
    # 故意留一个未豁免的 H1 失败，确保 approve_with_waiver 必然抛错、绝不写文件或提交台账。
    doc = copy.deepcopy(base)
    doc["sentences"].append({"breath": "", "emotion": "",
                            "text": "建议逢低加仓。", "role": "tech"})
    try:
        gen.approve_with_waiver(doc, ["R3"], "sentiment 高赞原话不可得")
        r3_ok = False
        msg = "误触发审批（测试不应提交台账）"
    except ValueError as e:
        msg = str(e)
        r3_ok = ("合规规则不可豁免" not in msg and "未知规则" not in msg
                 and msg.startswith("仍有未豁免的失败规则"))
    report["waiverTests"].append({"waived": ["R3"], "notRejectedByComplianceGate": r3_ok,
                                  "message": msg[:120],
                                  "note": "仅验证未被 C 闸误伤；故意留 H1 失败以确保不实际审批"})
    if not r3_ok:
        ok = False

    report["passed"] = ok
    out = Path(str(gs.paths.data_file(a.date, "brief")).replace("brief_%s.json" % a.date, ""))
    p = HERE.parents[3] / "out" / "script_compliance_gate_test.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("[gate] passed=%s → %s" % (ok, p), flush=True)
    return 0 if ok else 2


if __name__ == "__main__":
    sys.exit(main())
