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
    "text": "下周就盯三件事",
    "start": 0.0,
    "end": 1.502
  },
  {
    "text": "15号社零",
    "start": 1.502,
    "end": 2.773
  },
  {
    "text": "市场估摸着从百分之零点四",
    "start": 2.773,
    "end": 5.223
  },
  {
    "text": "回到百分之一上下",
    "start": 5.223,
    "end": 6.761
  },
  {
    "text": "海外几家央行接连开会",
    "start": 6.761,
    "end": 8.771
  },
  {
    "text": "21号公布LPR",
    "start": 8.771,
    "end": 10.493
  },
  {
    "text": "对了",
    "start": 10.493,
    "end": 11.093
  },
  {
    "text": "美国11月物价数据这周已经出了",
    "start": 11.093,
    "end": 13.99
  },
  {
    "text": "下周不用再等",
    "start": 13.99,
    "end": 15.193
  }
];
window.__SEG__ = {"id": "calendar", "duration": 15.31, "speech_end": 15.193, "tail": 0.117};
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
