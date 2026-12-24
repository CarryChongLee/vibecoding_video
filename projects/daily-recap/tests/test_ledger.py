# -*- coding: utf-8 -*-
"""ledger.py 契约测试：pending/recent、原子写（.bak）、commit 幂等。"""
import json

import pytest

import ledger as ledger_mod


@pytest.fixture
def ledger_path(tmp_path):
    p = tmp_path / "kit" / "ledger.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    seed = {
        "schema": "daily-recap.ledger/1",
        "projectId": "daily-recap",
        "config": {"dedupWindow": 7, "theme": "amber", "dedupSimilarityLimit": 0.45},
        "episodes": [{
            "date": "20261218",
            "status": "approved",
            "thesis": "旧论点",
            "viewpoints": [{"id": "vp-1", "text": "旧观点"}],
            "promises": [{"id": "pr-20261218-01", "text": "看3632", "dueDate": "20261222",
                          "status": "open", "fulfilledBy": None}],
            "hooks": [{"id": "hk-20261218-01", "text": "下回量回来", "dueDate": "20261222",
                       "status": "open", "fulfilledBy": None}],
            "memes": ["戒掉随手单"],
            "quotes": [], "dataRefs": [],
        }],
    }
    p.write_text(json.dumps(seed, ensure_ascii=False, indent=2), encoding="utf-8")
    return p


def _record(date="20261222"):
    return {
        "date": date, "status": "approved", "thesis": "新论点",
        "viewpoints": [{"id": "vp-2", "text": "新观点"}],
        "promises": [], "hooks": [], "memes": [], "quotes": [], "dataRefs": [],
    }


def test_pending_receipts_returns_due_open_items(ledger_path):
    svc = ledger_mod.LedgerService(ledger_path)
    pend = svc.pending_receipts("20261222")
    assert {x["id"] for x in pend} == {"pr-20261218-01", "hk-20261218-01"}
    assert svc.pending_receipts("20261221") == [], "未到 dueDate 不应进入回执窗口"


def test_recent_only_prior_approved_within_window(ledger_path):
    svc = ledger_mod.LedgerService(ledger_path)
    recent = svc.recent("20261222")
    assert recent["N"] == 7
    assert recent["日期"] == ["20261218"]
    assert "旧观点" in recent["观点"]
    assert recent["梗"] == ["戒掉随手单"]


def test_commit_atomic_backup_and_fulfill(ledger_path):
    svc = ledger_mod.LedgerService(ledger_path)
    before = ledger_path.read_bytes()

    svc.commit(_record(), fulfilled_ids=["pr-20261218-01"])

    # .bak 必须是提交前的正式文件字节
    assert (tmp_bak := ledger_path.parent / "ledger.bak.json").exists()
    assert tmp_bak.read_bytes() == before
    assert not (ledger_path.parent / "ledger.tmp.json").exists(), "tmp 应被 os.replace 消费掉"

    data = json.loads(ledger_path.read_text(encoding="utf-8"))
    old = next(e for e in data["episodes"] if e["date"] == "20261218")
    pr = old["promises"][0]
    assert pr["status"] == "fulfilled"
    assert pr["fulfilledBy"] == "20261222"
    assert pr["outcome"] == "fulfilled"
    assert old["hooks"][0]["status"] == "open", "未列入 fulfilled_ids 的钩子不应被核销"
    assert any(e["date"] == "20261222" and e["status"] == "approved" for e in data["episodes"])

    # 已核销的承诺不再进入待回执
    assert {x["id"] for x in svc.pending_receipts("20261223")} == {"hk-20261218-01"}


def test_commit_is_idempotent(ledger_path):
    svc = ledger_mod.LedgerService(ledger_path)
    svc.commit(_record(), fulfilled_ids=["pr-20261218-01"])
    first = json.loads(ledger_path.read_text(encoding="utf-8"))

    svc.commit(_record(), fulfilled_ids=["pr-20261218-01"])
    second = json.loads(ledger_path.read_text(encoding="utf-8"))

    assert len(first["episodes"]) == len(second["episodes"]) == 2, "重复 approve 不得追加重复期记录"
    old1 = next(e for e in first["episodes"] if e["date"] == "20261218")
    old2 = next(e for e in second["episodes"] if e["date"] == "20261218")
    assert old1["promises"][0]["status"] == old2["promises"][0]["status"] == "fulfilled"
    assert old1["promises"][0]["fulfilledBy"] == old2["promises"][0]["fulfilledBy"] == "20261222"


def test_commit_rejects_draft(ledger_path):
    svc = ledger_mod.LedgerService(ledger_path)
    with pytest.raises(ValueError):
        svc.commit({"date": "20261222", "status": "draft"})


def test_commit_rejects_missing_date(ledger_path):
    """commit 契约：只接受 status=approved 且带 date 的记录。"""
    svc = ledger_mod.LedgerService(ledger_path)
    with pytest.raises(ValueError, match="带 date"):
        svc.commit({"status": "approved"})
