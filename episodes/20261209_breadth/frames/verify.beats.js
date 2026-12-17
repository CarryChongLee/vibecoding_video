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
    "text": "今晚美联储议息。",
    "start": 0.0,
    "end": 1.776
  },
  {
    "text": "明天验证三件事，都不靠猜：",
    "start": 1.776,
    "end": 4.16
  },
  {
    "text": "科技行业内部宽度有没有扩散，",
    "start": 4.16,
    "end": 6.486
  },
  {
    "text": "还是只有几只权重；",
    "start": 6.486,
    "end": 8.084
  },
  {
    "text": "中证500 和科创50 的",
    "start": 8.084,
    "end": 10.294
  },
  {
    "text": "ETF 份额有没有续增，",
    "start": 10.294,
    "end": 12.192
  },
  {
    "text": "份额比成交额更能",
    "start": 12.192,
    "end": 14.091
  },
  {
    "text": "分清真实申购和套利对倒；",
    "start": 14.091,
    "end": 16.123
  },
  {
    "text": "过滤掉贴线噪声之后，",
    "start": 16.123,
    "end": 17.894
  },
  {
    "text": "宽度还稳不稳。",
    "start": 17.894,
    "end": 19.118
  }
];
window.__SEG__ = {"id": "verify", "duration": 19.24, "speech_end": 19.118, "tail": 0.122};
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
