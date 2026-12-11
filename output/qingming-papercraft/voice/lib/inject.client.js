/* =============================================================
 * inject.client.js —— 注入到 voice.html 的浏览器端脚本
 * 职责：
 *   1) 由 __VOICE_SPEC__ 计算时间轴（每句起止帧 / 起止秒 / 每帧推进量）
 *   2) 创建气泡 DOM，按「当前时刻」逐帧求值 transform / opacity
 *   3) 对外暴露 window.__voice：setTime(t) / setLine(i) / 播放暂停
 *   4) 录制模式下完全被动：只响应 setTime，不自己跑时钟
 * 注意：本文件被 build_voice.js 原样内联，不得使用 import / export
 * ============================================================= */
(function () {
  'use strict';

  var SPEC = window.__VOICE_SPEC__;
  if (!SPEC || !SPEC.lines || !SPEC.lines.length) {
    console.error('[voice] 缺少 __VOICE_SPEC__');
    return;
  }

  var FPS = SPEC.fps || 30;
  var DIR = SPEC.direction || 1;
  var SETTLE = SPEC.settleFrames == null ? 2 : SPEC.settleFrames;   // 句末结算帧：不推量，等相机缓动追上

  /* ---------- 1. 时间轴 ---------- */
  // 未写 advance 的句子，按时长占比分配剩余推进量
  var fixed = 0, freeSec = 0;
  SPEC.lines.forEach(function (l) {
    if (l.advance != null) fixed += l.advance;
    else freeSec += l.seconds;
  });
  var rest = SPEC.total_advance - fixed;
  SPEC.lines.forEach(function (l) {
    if (l.advance == null) l.advance = freeSec > 0 ? rest * (l.seconds / freeSec) : 0;
  });

  var acc = 0;
  var lines = SPEC.lines.map(function (l, i) {
    var f0 = Math.round(acc * FPS);
    acc += l.seconds;
    var f1 = Math.round(acc * FPS);
    var frames = Math.max(1, f1 - f0);
    var pushFrames = Math.max(1, frames - SETTLE);
    return {
      i: i,
      spec: l,
      f0: f0,
      f1: f1,
      frames: frames,
      t0: f0 / FPS,
      t1: f1 / FPS,
      // 每帧应派发的 du（不含方向），record / preview 共用
      duFrame: l.advance / pushFrames,
      pushFrames: pushFrames
    };
  });
  var TOTAL_FRAMES = acc * FPS | 0;
  var TL = { fps: FPS, lines: lines, totalFrames: Math.round(acc * FPS), totalSec: acc, dir: DIR, settle: SETTLE };

  /* ---------- 2. 气泡 DOM ---------- */
  var bub = document.createElement('div');
  bub.id = 'bub';
  bub.innerHTML = '<div class="tag"></div><div class="tx"></div><div class="chips"></div>';
  document.body.appendChild(bub);

  var elTag = bub.querySelector('.tag');
  var elTx = bub.querySelector('.tx');
  var elChips = bub.querySelector('.chips');

  var guide = document.createElement('div');
  guide.id = 'safeguide';
  guide.innerHTML = '<i class="b"></i><i class="r"></i><em class="b">底部 22% 安全区</em><em class="r">右侧 12%</em>';
  document.body.appendChild(guide);

  var OP = parseFloat(
    (document.getElementById('voice-vars') || {}).getAttribute
      ? (document.getElementById('voice-vars').getAttribute('data-op') || '0.90')
      : '0.90'
  );
  if (!isFinite(OP)) OP = 0.90;

  /* ---------- 3. 逐帧求值（录制与预览共用同一函数） ---------- */
  var IN_D = 0.25, OUT_D = 0.20;

  function stateAt(t, L) {
    var lt = t - L.t0;                      // 句内时间
    var dur = L.t1 - L.t0;
    var sc, op;

    if (lt < 0) return { op: 0, sc: 0.86 };

    if (lt < IN_D) {
      var k = lt / IN_D;
      var e = 1 - Math.pow(1 - k, 3);       // easeOutCubic
      var os = 1 + 0.055 * Math.sin(k * Math.PI);   // 轻微过冲，做出「弹一下」
      sc = 0.86 + 0.14 * e * os;
      op = Math.min(1, k * 3.2);
    } else if (lt > dur - OUT_D) {
      var k2 = Math.min(1, (lt - (dur - OUT_D)) / OUT_D);
      sc = 1 - 0.055 * k2;
      op = Math.max(0, 1 - k2);
    } else {
      sc = 1; op = 1;
    }
    return { op: op * OP, sc: sc };
  }

  function applyLine(i) {
    var l = TL.lines[i].spec;
    elTag.textContent = l.tag || '';
    elTag.style.display = l.tag ? '' : 'none';
    elTx.textContent = l.text || '';
    elChips.innerHTML = '';
    var chips = l.chips || [];
    for (var c = 0; c < chips.length; c++) {
      var s = document.createElement('span');
      s.className = chips[c].tone || 'neutral';
      s.textContent = chips[c].label || '';
      elChips.appendChild(s);
    }
    elChips.style.display = chips.length ? '' : 'none';
  }

  var curLine = -1;
  function lineIndexAt(t) {
    for (var i = 0; i < TL.lines.length; i++) {
      if (t < TL.lines[i].t1) return i;
    }
    return TL.lines.length - 1;
  }

  /* ---------- 4. 对外 API ---------- */
  function setTime(t) {
    if (t < 0) t = 0;
    var i = lineIndexAt(t);
    if (i !== curLine) { curLine = i; applyLine(i); }
    var st = stateAt(t, TL.lines[i]);
    bub.style.opacity = st.op.toFixed(4);
    bub.style.transform = 'scale(' + st.sc.toFixed(4) + ') rotate(-1deg)';
    return st;
  }

  function wheelDu(du) {
    var cv = document.querySelector('canvas');
    if (!cv || !du) return;
    cv.dispatchEvent(new WheelEvent('wheel', {
      deltaY: du / 42e-5, bubbles: true, cancelable: true
    }));
  }

  /* ---------- 5. 预览模式：实时播放 ---------- */
  var REC = /[?&]rec=1/.test(location.search);
  var AUTO = !REC;
  var clock = 0, playing = false, last = 0, speed = 1;

  var ui = document.createElement('div');
  ui.id = 'voice-ui';
  ui.innerHTML = '<button id="vplay">❚❚ 暂停</button><span id="vtime">0.00s</span>';
  if (!REC) document.body.appendChild(ui);
  var btn = ui.querySelector('#vplay');
  var vt = ui.querySelector('#vtime');

  function tick(now) {
    requestAnimationFrame(tick);
    if (!AUTO || !playing) { last = now; return; }
    var dt = (now - last) / 1000;
    last = now;
    if (dt > 0.1) dt = 0.1;                 // 掉帧时不让时钟跳
    dt *= speed;

    var prev = clock;
    clock += dt;
    if (clock >= TL.totalSec) { clock = TL.totalSec - 1e-4; playing = false; btn.textContent = '▶ 播放'; }

    // 按时间区间折算该帧应推的 du，句末结算帧不推
    var from = prev, to = clock;
    for (var i = 0; i < TL.lines.length; i++) {
      var L = TL.lines[i];
      var a = Math.max(from, L.t0), b = Math.min(to, L.t1);
      if (b <= a) continue;
      var pushEnd = L.t0 + L.pushFrames / FPS;
      var a2 = Math.max(a, L.t0), b2 = Math.min(b, pushEnd);
      if (b2 > a2) wheelDu(L.duFrame * (b2 - a2) * FPS * TL.dir);
    }

    window.__papercraft.step(dt, 60);
    setTime(clock);

    vt.textContent = clock.toFixed(2) + 's / ' + TL.totalSec.toFixed(2) + 's';
  }

  if (AUTO && window.__papercraft) {
    playing = true;
    last = performance.now();
    requestAnimationFrame(tick);
  }

  btn && btn.addEventListener('click', function () {
    playing = !playing;
    last = performance.now();
    btn.textContent = playing ? '❚❚ 暂停' : '▶ 播放';
    if (playing && clock >= TL.totalSec - 1e-3) { clock = 0; curLine = -1; }
  });

  addEventListener('keydown', function (e) {
    if (e.code === 'Space') { e.preventDefault(); btn && btn.click(); }
  });

  window.__voice = {
    spec: SPEC,
    timeline: TL,
    setTime: setTime,
    setLine: function (i) { curLine = -1; applyLine(i); curLine = i; },
    wheelDu: wheelDu,
    showGuide: function (on) { guide.classList.toggle('on', !!on); },
    seek: function (t) { clock = t; playing = false; setTime(t); },
    get clock() { return clock; },
    get playing() { return playing; },
    ready: true
  };

  setTime(0);
  document.documentElement.setAttribute('data-voice-ready', '1');
})();
