# -*- coding: utf-8 -*-
"""Windows 任务计划：15:30 无人值守拉起整条流水线（P1-1）。

用法：
  python pipeline/schedule_1530.py register    # 注册每日 15:30 任务（已存在则覆盖）
  python pipeline/schedule_1530.py query       # 查询任务与下次运行时间
  python pipeline/schedule_1530.py trigger     # 手动触发一次（打样期用）
  python pipeline/schedule_1530.py delete      # 删除任务

只做调度注册与手动触发，不做平台发布；失败由 run_episode.py 写 state.json 并可 --retry。
"""
import argparse
import json
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths

TASK_NAME = "DailyRecap1530"
SCHTASKS = "schtasks.exe"


def task_command():
    """TR：引号包住 python 与脚本路径，参数走 --date auto --stage all。"""
    py = sys.executable
    script = paths.PIPELINE / "run_episode.py"
    return '"%s" "%s" --date auto --stage all' % (py, script)


def run(args):
    p = subprocess.run([SCHTASKS] + [str(a) for a in args], capture_output=True,
                       text=True, encoding="utf-8", errors="replace", timeout=120)
    return p.returncode, (p.stdout or p.stderr or "").strip()


def register():
    rc, out = run(["/Create", "/TN", TASK_NAME, "/TR", task_command(),
                   "/SC", "DAILY", "/ST", "15:30", "/F"])
    return {"action": "register", "rc": rc, "output": out,
            "task": TASK_NAME, "command": task_command()}


def query():
    rc, out = run(["/Query", "/TN", TASK_NAME, "/FO", "JSON"])
    return {"action": "query", "rc": rc, "output": out}


def delete():
    rc, out = run(["/Delete", "/TN", TASK_NAME, "/F"])
    return {"action": "delete", "rc": rc, "output": out}


def trigger():
    rc, out = run(["/Run", "/TN", TASK_NAME])
    return {"action": "trigger", "rc": rc, "output": out}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("action", choices=["register", "query", "trigger", "delete"])
    a = ap.parse_args()
    fn = {"register": register, "query": query, "trigger": trigger, "delete": delete}[a.action]
    print(json.dumps(fn(), ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
