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
    "text": "31 个申万一级行业，",
    "start": 0.0,
    "end": 1.925
  },
  {
    "text": "今天最宽的计算机",
    "start": 1.925,
    "end": 3.65
  },
  {
    "text": "百分之六十九，",
    "start": 3.65,
    "end": 4.807
  },
  {
    "text": "最窄的传媒",
    "start": 4.807,
    "end": 6.057
  },
  {
    "text": "百分之十四点七，",
    "start": 6.057,
    "end": 7.435
  },
  {
    "text": "中位数只有",
    "start": 7.435,
    "end": 8.557
  },
  {
    "text": "百分之三十点九五。",
    "start": 8.557,
    "end": 10.556
  },
  {
    "text": "标准差 15 个点；",
    "start": 10.556,
    "end": 12.072
  },
  {
    "text": "去掉最高和最低，",
    "start": 12.072,
    "end": 13.542
  },
  {
    "text": "差距仍有 46 个点。",
    "start": 13.542,
    "end": 15.602
  },
  {
    "text": "所以这不是极值行业讲的故事，",
    "start": 15.602,
    "end": 18.299
  },
  {
    "text": "是整个分布被拉开了。",
    "start": 18.299,
    "end": 20.019
  }
];
window.__SEG__ = {"id": "narrow_dist", "duration": 20.14, "speech_end": 20.019, "tail": 0.121};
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
