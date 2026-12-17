/* 自动生成（subs.py）——解说词/配音改动后重跑即全量刷新，别手改。
 * B(text)  → 该字幕块起播秒（本地坐标系，0 = 本场景第 0 帧）
 * Be(text) → 该块收尾秒
 * ★ 匹配规则是「从头开始的前缀匹配」：bt === t || bt.startsWith(t) || t.startsWith(bt)
 *   也就是 text 必须是**块文本的开头**（唯一推荐用法），或与它整体一致。
 *   **取中间一段会抛错**：
 *   块文本「一位父亲写下《被网游毁掉的孩子》」→ B('一位父亲写下') ✓ / B('被网游毁掉的孩子') ✗
 *   归一化会去 ，。、！？；：,.!?;:| 与空白（保留数字内小数点），但**不去《》「」**。
 *   拿不准就抄块文本的前 6–10 个字。构建期先跑 scripts/check_beats_refs.py 全量校验。
 * __SEG_INFO__：{id, duration, speech_end, tail} —— duration 对帧长、
 * speech_end 是语音真实结束（按它排主体动画，尾部留静止呼吸）。
 * 用法：window.__SEG__.speech_end / window.__SEG__.duration */
window.__BEATS__ = [
  {
    "text": "同一个中证500：",
    "start": 0.0,
    "end": 1.5
  },
  {
    "text": "嘉实那只成交 52 亿、",
    "start": 1.5,
    "end": 3.548
  },
  {
    "text": "量比 15 倍，",
    "start": 3.548,
    "end": 4.798
  },
  {
    "text": "南方那只量比 0.76。",
    "start": 4.798,
    "end": 7.063
  },
  {
    "text": "同一个科创50：",
    "start": 7.063,
    "end": 8.591
  },
  {
    "text": "易方达 109 亿、",
    "start": 8.591,
    "end": 10.234
  },
  {
    "text": "量比 2.09，",
    "start": 10.234,
    "end": 11.542
  },
  {
    "text": "华夏 0.83。",
    "start": 11.542,
    "end": 13.151
  },
  {
    "text": "而沪深300 华泰",
    "start": 13.151,
    "end": 14.829
  },
  {
    "text": "只有 21 亿、",
    "start": 14.829,
    "end": 16.079
  },
  {
    "text": "量比 0.29。",
    "start": 16.079,
    "end": 17.328
  }
];
window.__SEG__ = {"id": "etf", "duration": 17.45, "speech_end": 17.328, "tail": 0.122};
(function () {
  var B = window.__BEATS__;
  function norm(s) {
    // 小数点不是标点：先护住「数字.数字」，去完标点再还原，否则 B('2.4%') 会被削成 '24%'。
    return String(s || '').replace(/(\d)\.(\d)/g, '$1\u0000$2')
      .replace(/[\s，。、！？；：,.!?;:|]/g, '')
      .replace(/\u0000/g, '.');
  }
  function find(text) {
    var t = norm(text);
    for (var i = 0; i < B.length; i++) {
      var bt = norm(B[i].text);
      if (bt === t || bt.indexOf(t) === 0 || t.indexOf(bt) === 0) return B[i];
    }
    throw new Error('B() 找不到节拍: ' + text);
  }
  window.B = function (text) { return find(text).start; };
  window.Be = function (text) { return find(text).end; };
})();
