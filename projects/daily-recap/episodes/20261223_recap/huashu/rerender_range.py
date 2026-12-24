# -*- coding: utf-8 -*-
"""只重渲指定帧区间（复用 render_fast._worker），用于局部改版后补帧。"""
import sys
from render_fast import _worker

s, e = int(sys.argv[1]), int(sys.argv[2])
print("rerendered", _worker((s, e)), "frames", s, "..", e)
