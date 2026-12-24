"""全项目路径配置。所有脚本从这里取目录，不写死绝对路径。

根目录用 Path(__file__) 推算：本文件在 <ROOT>/pipeline/config/paths.py，
所以 parents[2] = <ROOT>。搬家时只改本文件，不动业务逻辑。

结构（2026-12-22 Remotion 重构后）：
  pipeline/                  总控与阶段脚本（含对齐/Props/编排/QC/调度）
  engines/remotion/          共用 Remotion 工程（每日复盘新线 + 一城一产）
  engines/hyperframes/       HyperFrames 旧线骨架（历史期只读，保留不删）
  shared/vi/                 VI 令牌唯一来源
  projects/<项目>/episodes/  期目录：历史期 + 新期都在这里
  projects/daily-recap/kit/  项目级共用：台账、规则、发布脚本
  apps/douyin_dashboard/     抖音数据看板（独立工具）
"""
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

# ── 目录映射 ──────────────────────────────────────────────────────────
PIPELINE = ROOT / "pipeline"
PROJECTS = ROOT / "projects"
APPS = ROOT / "apps"
SHARED = ROOT / "shared"
BROLL = ROOT / "projects" / "daily-recap" / "assets" / "broll"   # 旧线 B-roll 落点（保留兼容）
REFS = ROOT / "references"
ENGINES = ROOT / "engines"
REMOTION = ENGINES / "remotion"
HYPERFRAMES = ENGINES / "hyperframes"
DOCS = ROOT / "docs"
ARCHIVE = ROOT / "archive"
OUTPUT = ROOT / "output"

DAILY_RECAP = PROJECTS / "daily-recap"
COLUMN_MAP = PROJECTS / "china-industry-map"
EPISODES = DAILY_RECAP / "episodes"                    # 每日复盘全部期（历史 + 新）
NEW_EPISODES = EPISODES                                # 当前唯一期目录
COLUMN_BROLL = BROLL                                   # 别名，兼容读取

# ── 项目级 kit（跨期共用，不放期私有素材） ────────────────────────────
KIT = DAILY_RECAP / "kit"
LEDGER = KIT / "ledger.json"
LEDGER_BAK = KIT / "ledger.bak.json"
LEDGER_TMP = KIT / "ledger.tmp.json"
SCRIPT_RULES = KIT / "script_rules.json"

# ── 状态文件 ──────────────────────────────────────────────────────────
VOICE_PROMPT = OUTPUT / "voice_prompt_{date}.md"   # 权威口播稿（唯一路径）
VOICE_WAV = DAILY_RECAP / "voice_{date}.wav"            # 旧线兼容


# ── 期目录：episode_dir(date, slug) ────────────────────────────────────
def episode_dir(date, slug="recap"):
    """新期工程目录：projects/daily-recap/episodes/<date>_<slug>。"""
    return NEW_EPISODES / f"{date}_{slug}"


def legacy_episode_dir(date, slug="recap"):
    """历史期目录：projects/daily-recap/episodes/<date>_<slug>（只读，不写）。"""
    return EPISODES / f"{date}_{slug}"


def episode_roots():
    """每日复盘期目录；历史期与新期现统一放在项目内。"""
    return [EPISODES]


def episode_assets(date, slug="recap"):
    """期私有素材目录（稿 / wav / srt / 截图）。"""
    return episode_dir(date, slug) / "assets"


def episode_screenshots(date, slug="recap"):
    """期私有数据截图目录。"""
    return episode_assets(date, slug) / "screenshots"


def episode_out(date, slug="recap"):
    """期私有交付物目录。"""
    return episode_dir(date, slug) / "out"


def episode_data(date, slug="recap"):
    """某期的数据目录。"""
    return episode_dir(date, slug) / "data"


def episode_props(date, slug="recap"):
    """喂给 engines/remotion 的入参。"""
    return episode_dir(date, slug) / "props.json"


def episode_state(date, slug="recap"):
    """编排器状态与重试记录。"""
    return episode_dir(date, slug) / "state.json"


def episode_voice_wav(date, slug="recap"):
    """人工导入的口播 wav（唯一约定名）。"""
    return episode_assets(date, slug) / "voice.wav"


def episode_voice_srt(date, slug="recap"):
    """人工导入的口播 SRT（唯一约定名）。"""
    return episode_assets(date, slug) / "voice.srt"


def episode_script(date, slug="recap"):
    """唯一源头口播稿（期私有）。"""
    return episode_assets(date, slug) / f"script_{date}.md"


def episode_voice_prompt(date, slug="recap"):
    """权威口播稿（与 VOICE_PROMPT 同路径）。"""
    return OUTPUT / f"voice_prompt_{date}.md"


def episode_align(date, slug="recap"):
    """音频-SRT-句帧对齐契约（唯一帧号真源）。"""
    return episode_data(date, slug) / "align.json"


def episode_subs(date, slug="recap"):
    """旧线兼容字幕（含 fromFrame/toFrame）。"""
    return episode_data(date, slug) / "subs.json"


def episode_anchors(date, slug="recap"):
    """场景 / 装帧关键帧锚点。"""
    return episode_data(date, slug) / "anchors.json"


def data_file(date, kind, slug="recap"):
    """某期的数据文件。

    kind ∈ close/sentiment/brief/broll → <kind>_<date>.json（带日期后缀）
    kind ∈ align/subs/anchors          → <kind>.json（契约真源，不带日期后缀）
    """
    if kind in ("align", "subs", "anchors"):
        return episode_data(date, slug) / f"{kind}.json"
    return episode_data(date, slug) / f"{kind}_{date}.json"


def fmt(day):
    """YYYYMMDD → 紧凑日期（用于旧工程名 1217）。"""
    return str(day)[-4:]


def all_dirs():
    """--check 用：需要存在的目录。"""
    return [PIPELINE, PROJECTS, APPS, SHARED, ENGINES, REMOTION,
            HYPERFRAMES, NEW_EPISODES, BROLL, KIT, REFS, DOCS, ARCHIVE]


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
    t = ROOT / ".paths_selftest.tmp"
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
