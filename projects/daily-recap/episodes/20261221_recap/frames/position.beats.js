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
    "text": "说说位置。上证收3624，",
    "start": 0.0,
    "end": 3.176
  },
  {
    "text": "五日线3621、",
    "start": 3.176,
    "end": 4.56
  },
  {
    "text": "二十日线3614，",
    "start": 4.56,
    "end": 7.299
  },
  {
    "text": "都站上去了。就差十日线3629，",
    "start": 7.299,
    "end": 9.465
  },
  {
    "text": "还差五六个点。",
    "start": 9.465,
    "end": 11.046
  },
  {
    "text": "上周我说的那个坎，",
    "start": 11.046,
    "end": 12.656
  },
  {
    "text": "今天摸到了，",
    "start": 12.656,
    "end": 13.87
  },
  {
    "text": "还没过去。",
    "start": 13.87,
    "end": 14.595
  }
];
window.__SEG__ = {"id": "position", "duration": 15.45, "speech_end": 14.595, "tail": 0.855};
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
