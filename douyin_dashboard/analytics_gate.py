"""【analytics_gate.py】manifest 是否纳入看板统计的唯一判定入口。

字段定义：
  manifest 顶层 "analytics"（布尔）。语义 = 该作品是否纳入统计分析。
  - 缺省 / 字段不存在 → 视为 True（纳入）。老 manifest、云端收编的 manifest 都没有这个字段，
    必须继续参与统计，不能因为"没有 meta.json"被误杀。
  - 明确为 False → 不纳入。用于示例项目（demo）、压测项目（tts-stress）这类
    不是真实作品、不该污染基线与归因的条目。
  - 其他类型（字符串 "false"、数字 0 等）→ 视为 True（纳入）。判定侧只认"明确是布尔 False"，
    非布尔一律不排除，避免脏数据被静默吞掉。

为什么单独成文件：过滤必须发生在进入任何统计、分组、基线、标注表之前，
一旦有人在多个统计函数里各写一遍，迟早会漏一处。这里是唯一定义，
其它模块一律 import 它，不要再手写 m.get("analytics", True) is False。
"""
import json
import os

# 顶层键名，与 manifest 产出侧（HyperFrames templates/manifest.js、
# 今日头条 pipeline/manifest_build.py、pipeline/adopt_cloud_manifest.py）一致。
ANALYTICS_KEY = "analytics"


def is_analytics_enabled(manifest):
    """manifest 是否纳入统计。返回 True 表示纳入。

    只排除「明确是布尔 False」的情况；字段缺失、None、非布尔类型都视为纳入。
    """
    if not isinstance(manifest, dict):
        return True
    return manifest.get(ANALYTICS_KEY, True) is not False


def load_analytics(path):
    """读 manifest 文件并返回 (manifest_or_None, 是否纳入统计)。

    读不出来（文件坏了/不是 JSON）时返回 (None, True) —— 交给调用方按原逻辑处理，
    过滤层不吞文件级错误。
    """
    try:
        with open(path, encoding="utf-8") as f:
            m = json.load(f)
    except Exception:
        return None, True
    return m, is_analytics_enabled(m)


def filter_enabled(manifests):
    """从 manifest 列表里筛出纳入统计的那些。"""
    return [m for m in (manifests or []) if is_analytics_enabled(m)]
