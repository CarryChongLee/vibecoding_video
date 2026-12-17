"""全项目路径配置。所有脚本从这里取目录，不写死绝对路径。

根目录用 Path(__file__) 推算：本文件在 <ROOT>/pipeline/config/paths.py，
所以 parents[2] = <ROOT>。搬家时只改本文件的目录映射，不动业务逻辑。
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# ── 当前目录位置（搬家后只改这里）─────────────────────────────────────
PIPELINE = ROOT / "pipeline"
DATA = ROOT / "data"
OUTPUT = ROOT / "output"
BROLL = ROOT / "shots"          # 将来 → ROOT / "assets" / "broll"
REFS = ROOT / "analysis"        # 将来 → ROOT / "references"
ENGINES = ROOT                  # 将来 → ROOT / "engines"（hf_* 目前还在根）
DOCS = ROOT                     # 将来 → ROOT / "docs"（.miora 目前还在根）
EPISODES = ROOT                 # 将来 → ROOT / "episodes"
ARCHIVE = ROOT                  # 将来 → ROOT / "archive"

# ── 状态文件 ──────────────────────────────────────────────────────────
LATEST = ROOT / "latest.json"
CLOSE_JSON = DATA / "close_{date}.json"
SENTIMENT_JSON = DATA / "sentiment_{date}.json"
BRIEF_JSON = DATA / "brief_{date}.json"
BROLL_JSON = DATA / "broll_{date}.json"
VOICE_PROMPT = OUTPUT / "voice_prompt_{date}.md"

# ── 期目录映射：episode_dir(date, slug) ────────────────────────────────
# 暂时返回现有位置；搬家后改成 EPISODES / f"{date}_{slug}"。
_EPISODE_MAP = {
    ("20261209", "breadth"): "breadth_1209",
    ("20261210", "breadth"): "breadth_1210",
    ("20261211", "breadth"): "breadth_1211",
    ("20261213", "fomo_anxiety"): "fomo_anxiety_1213",
    ("20261214", "up_not_breakeven"): "up_not_breakeven_1214",
    ("20261215", "recap"): "recap_1215",
    ("20261216", "recap"): "recap_1216",
    ("20261217", "recap"): "recap_1217",
    ("20261216", "sample"): "sample_1216",
}


def episode_dir(date, slug="recap"):
    """返回某期工程目录。搬家后只改这里。"""
    date = str(date)
    if (date, slug) in _EPISODE_MAP:
        return ROOT / _EPISODE_MAP[(date, slug)]
    return EPISODES / f"{date}_{slug}"


def fmt(day):
    """YYYYMMDD → 紧凑日期（用于旧工程名 1217）。"""
    return str(day)[-4:]


def all_dirs():
    """--check 用：需要存在的目录。"""
    return [PIPELINE, DATA, OUTPUT, BROLL, REFS]


def required_files(date):
    """--check 用：某期至少需要的文件。"""
    return [CLOSE_JSON.with_name(CLOSE_JSON.name.format(date=date)),
            SENTIMENT_JSON.with_name(SENTIMENT_JSON.name.format(date=date))]


def ensure_sys_path():
    """把 pipeline 目录加入 sys.path，供 shot_*.py / broll_interfaces 等互导。"""
    import sys
    p = str(PIPELINE)
    if p not in sys.path:
        sys.path.insert(0, p)


def selftest():
    """中文路径读写自测（--check 调用）。"""
    t = DATA / ".paths_selftest.tmp"
    try:
        t.write_text("路径自测", encoding="utf-8")
        ok = t.read_text(encoding="utf-8") == "路径自测"
        t.unlink(missing_ok=True)
        return ok
    except Exception:
        try:
            t.unlink(missing_ok=True)
        except Exception:
            pass
        return False
