# -*- coding: utf-8 -*-
"""把某一期的私有素材同步到 Remotion 工程的 public/ 下（渲染用，不进源码）。

用法：
  python engines/remotion/scripts/sync_assets.py projects/china-industry-map/episodes/yichang
  python engines/remotion/scripts/sync_assets.py projects/daily-recap/episodes/20261222_recap --clean
  python engines/remotion/scripts/sync_assets.py projects/pear-ta-notes/episodes/long-upper-shadow --clean --data

规则：
- 源：<期目录>/assets/ 下的所有文件（口播.wav、分镜图、截图…），期私有，绝不进 shared/
- 目标：engines/remotion/public/<栏目>/<期>/assets/
- props.json 里的 audioSrc / scenes[].visual 写成 public 下的相对路径：
    <栏目>/<期>/assets/voice.wav
- --clean 先删目标目录再复制（用于重新渲染；只删本脚本管理的目标路径）
- --data  额外把 <期目录>/data/ 同步到 public/<栏目>/<期>/data/（默认关，其它项目零影响）。
          ta 模板的行情快照 bars.json 由此进入渲染期：props 里 replay.dataFile = "data/bars.json"，
          模板用 staticFile("<栏目>/<期>/data/bars.json") 取数。
"""
import argparse
import os
import shutil
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
PUBLIC = os.path.join(ROOT, "engines", "remotion", "public")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("episode", help="期目录，如 projects/china-industry-map/episodes/yichang")
    ap.add_argument("--clean", action="store_true")
    ap.add_argument("--data", action="store_true",
                    help="同时把 <期>/data/ 同步到 public/<栏目>/<期>/data/（默认关，其它项目零影响）")
    a = ap.parse_args()

    ep = os.path.abspath(os.path.join(ROOT, a.episode))
    if not os.path.isdir(ep):
        print("找不到期目录：%s" % ep)
        return 2
    src = os.path.join(ep, "assets")
    if not os.path.isdir(src):
        print("期目录缺 assets/：%s" % ep)
        return 2

    column = os.path.basename(os.path.dirname(os.path.dirname(ep)))
    slug = os.path.basename(ep)
    dst = os.path.join(PUBLIC, column, slug, "assets")
    if a.clean and os.path.isdir(dst):
        shutil.rmtree(dst)
    os.makedirs(dst, exist_ok=True)

    n = 0
    for name in sorted(os.listdir(src)):
        s = os.path.join(src, name)
        d = os.path.join(dst, name)
        if os.path.isdir(s):
            if os.path.exists(d):
                shutil.rmtree(d)
            shutil.copytree(s, d)
            n += sum(len(f) for _, _, f in os.walk(s))
        elif os.path.isfile(s):
            shutil.copy2(s, d)
            n += 1
    print("[ok] %s -> %s (%d files)" % (src, dst, n))
    print("props 路径前缀：%s/%s/assets/" % (column, slug))

    # --data：期私有数据（行情快照 data/bars.json 等）→ public/<栏目>/<期>/data/
    # 渲染期由模板 fetch(staticFile("<栏目>/<期>/data/bars.json")) 取数；默认关，不影响既有项目。
    if a.data:
        dsrc = os.path.join(ep, "data")
        if not os.path.isdir(dsrc):
            print("[warn] 未找到 data/：%s（跳过 --data）" % dsrc)
        else:
            ddst = os.path.join(PUBLIC, column, slug, "data")
            if a.clean and os.path.isdir(ddst):
                shutil.rmtree(ddst)
            os.makedirs(ddst, exist_ok=True)
            m = 0
            for name in sorted(os.listdir(dsrc)):
                s = os.path.join(dsrc, name)
                d = os.path.join(ddst, name)
                if os.path.isdir(s):
                    if os.path.exists(d):
                        shutil.rmtree(d)
                    shutil.copytree(s, d)
                    m += sum(len(f) for _, _, f in os.walk(s))
                elif os.path.isfile(s):
                    shutil.copy2(s, d)
                    m += 1
            print("[ok] %s -> %s (%d files)" % (dsrc, ddst, m))
            print("data 路径前缀：%s/%s/data/" % (column, slug))

    return 0


if __name__ == "__main__":
    sys.exit(main())
