# -*- coding: utf-8 -*-
"""跨期连续性台账服务（P0-3）：读最近 7 期去重集、待回执承诺、写稿审批后原子提交。

用法：
  python projects/daily-recap/kit/ledger.py pending 20261222
  python projects/daily-recap/kit/ledger.py recent 20261222

时序（冻结）：
  T0 读取 pending_receipts(date) + recent(date, N=7)
  T3 人工审批后 commit(record, fulfilledIds)：旧承诺置 fulfilled，新期追加；
     先写 ledger.tmp.json → os.replace 原子替换 → 留 ledger.bak.json；未审批不提交，重跑幂等。
"""
import json
import os
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "pipeline"))
from config import paths


def now_iso():
    """统一 ISO 8601 +08:00。"""
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")


class LedgerService:
    """台账读写服务：load / save / pending_receipts / recent / commit。"""

    def __init__(self, path=None):
        self.path = Path(path) if path else paths.LEDGER
        self.tmp = Path(str(self.path).replace(".json", ".tmp.json"))
        self.bak = Path(str(self.path).replace(".json", ".bak.json"))

    def load(self):
        """读台账；文件损坏时抛错而非静默吞掉（防止连续性丢失）。"""
        with open(self.path, encoding="utf-8") as f:
            data = json.load(f)
        if not isinstance(data, dict) or "episodes" not in data:
            raise ValueError("台账结构异常：缺 episodes")
        data.setdefault("config", {})
        data["config"].setdefault("dedupWindow", 7)
        data["config"].setdefault("dedupSimilarityLimit", 0.45)
        return data

    def save(self, ledger):
        """原子写：tmp → os.replace（不直接覆盖正式文件）。"""
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with open(self.tmp, "w", encoding="utf-8", newline="\n") as f:
            json.dump(ledger, f, ensure_ascii=False, indent=2)
        os.replace(self.tmp, self.path)
        return self.path

    def pending_receipts(self, date):
        """status=open 且 dueDate<=date 的 promises + hooks，至少 1 条须被本期回执。"""
        ledger = self.load()
        out = []
        for ep in ledger.get("episodes", []):
            for kind in ("promises", "hooks"):
                for item in ep.get(kind, []):
                    if item.get("status") == "open" and str(item.get("dueDate") or "99999999") <= str(date):
                        out.append(dict(item, type="promise" if kind == "promises" else "hook",
                                        sourceDate=ep.get("date")))
        return out

    def recent(self, date, n=None):
        """最近 N 期（严格早于 date）approved 记录的观点/钩子/梗/原话/数据引用。"""
        ledger = self.load()
        n = int(n if n is not None else ledger["config"].get("dedupWindow", 7))
        eps = [ep for ep in ledger.get("episodes", [])
               if ep.get("status") == "approved" and str(ep.get("date")) < str(date)]
        eps = sorted(eps, key=lambda e: str(e.get("date")))[-n:]
        return {
            "N": n,
            "日期": [ep.get("date") for ep in eps],
            "观点": [v.get("text", "") for ep in eps for v in ep.get("viewpoints", [])],
            "钩子": [h.get("text", "") for ep in eps for h in ep.get("hooks", [])],
            "梗": [m for ep in eps for m in ep.get("memes", [])],
            "原话": [q.get("text", "") for ep in eps for q in ep.get("quotes", [])],
            "数据": [d for ep in eps for d in ep.get("dataRefs", [])],
            "ids": [i for ep in eps for i in
                    [v.get("id") for v in ep.get("viewpoints", [])]
                    + [h.get("id") for h in ep.get("hooks", [])]
                    + [p.get("id") for p in ep.get("promises", [])]],
        }

    def commit(self, record, fulfilled_ids=None, outcomes=None):
        """审批后原子提交：旧承诺核销 + 本期追加；同日重复提交幂等（先剔除旧同日记录）。"""
        ledger = self.load()
        raw_date = record.get("date")
        if not raw_date:
            raise ValueError("只接受 status=approved 且带 date 的记录")
        date = str(raw_date)
        if record.get("status") != "approved":
            raise ValueError("只接受 status=approved 且带 date 的记录")

        # 备份当前正式文件（原子替换前）
        if self.path.exists():
            self.bak.write_bytes(self.path.read_bytes())

        fulfilled_ids = set(fulfilled_ids or [])
        outcomes = outcomes or {}
        for ep in ledger.get("episodes", []):
            for kind in ("promises", "hooks"):
                for item in ep.get(kind, []):
                    if item.get("id") in fulfilled_ids and item.get("status") == "open":
                        item["status"] = "fulfilled"
                        item["fulfilledBy"] = date
                        item["outcome"] = outcomes.get(item["id"],
                                                       "fulfilled" if kind == "promises" else "acknowledged")

        # 幂等：同日同状态旧记录先剔除，再追加本期
        ledger["episodes"] = [ep for ep in ledger.get("episodes", [])
                              if not (str(ep.get("date")) == date and ep.get("status") == "approved")]
        record = dict(record)
        record.setdefault("committedAt", now_iso())
        ledger["episodes"].append(record)
        ledger["episodes"].sort(key=lambda e: str(e.get("date")))
        self.save(ledger)
        return ledger


# 模块级便捷函数（供其它脚本直接调用，与类方法同源）
def load(path=None):
    return LedgerService(path).load()


def save(ledger, path=None):
    return LedgerService(path).save(ledger)


def pending_receipts(date, path=None):
    return LedgerService(path).pending_receipts(date)


def recent(date, n=None, path=None):
    return LedgerService(path).recent(date, n)


def commit(record, fulfilled_ids=None, outcomes=None, path=None):
    return LedgerService(path).commit(record, fulfilled_ids, outcomes)


def main():
    if len(sys.argv) < 3:
        print("用法：ledger.py pending|recent <date>")
        return 2
    cmd, date = sys.argv[1], sys.argv[2]
    svc = LedgerService()
    if cmd == "pending":
        out = svc.pending_receipts(date)
    elif cmd == "recent":
        out = svc.recent(date)
    else:
        print("未知命令", cmd)
        return 2
    print(json.dumps(out, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
