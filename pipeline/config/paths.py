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
BROLL = ROOT / "assets" / "broll"  # 批次2: shots 迁入
REFS = ROOT / "references"      # 批次1: analysis 迁入
ENGINES = ROOT / "engines"      # 批次1: hf_* 迁入
DOCS = ROOT / "docs"            # 批次1: .miora 迁入
EPISODES = ROOT / "episodes"    # 批次3: 日期工程迁入
ARCHIVE = ROOT / "archive"      # 批次5: frames/cloud_history/finance-video 迁入

# ── 状态文件 ──────────────────────────────────────────────────────────
LATEST = ROOT / "latest.json"
VOICE_PROMPT = OUTPUT / "voice_prompt_{date}.md"

# ── 期目录：episode_dir(date, slug) ────────────────────────────────────
# 批次3: 统一命名为 episodes/<date>_<slug>，slug 默认 recap。
def episode_dir(date, slug="recap"):
    """返回某期工程目录。日更系列 slug 固定 recap。"""
    return EPISODES / f"{date}_{slug}"


def episode_data(date, slug="recap"):
    """某期的数据目录（批次4: json 从根 data/ 迁入 episodes/<期>/data）。"""
    return episode_dir(date, slug) / "data"


def data_file(date, kind, slug="recap"):
    """某期的数据文件：kind ∈ close/sentiment/brief/broll/guba_ranked。"""
    return episode_data(date, slug) / f"{kind}_{date}.json"


def fmt(day):
    """YYYYMMDD → 紧凑日期（用于旧工程名 1217）。"""
    return str(day)[-4:]


def all_dirs():
    """--check 用：需要存在的目录。"""
    return [PIPELINE, OUTPUT, BROLL, REFS]


def required_files(date):
    """--check 用：某期至少需要的文件。"""
    return [data_file(date, "close"), data_file(date, "sentiment")]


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
