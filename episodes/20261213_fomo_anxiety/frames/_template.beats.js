/* 占位节拍（new_project.py 生成，仅供 _template.html 预览）。
 * 正式节拍由 subs.py 生成：解说词定稿 + tts_build 跑完后自动刷新。 */
window.__BEATS__ = [
  { text: "开场钩子，一到两句。", start: 0.30, end: 2.40 },
  { text: "用竖线切字幕块，每块不超过16个字。", start: 2.40, end: 4.80 },
  { text: "左边卡片", start: 0.40, end: 2.00 },
  { text: "右边卡片", start: 1.80, end: 3.60 },
  { text: "结论句", start: 3.60, end: 5.60 },
  { text: "证据", start: 6.00, end: 8.00 }
];
window.__SEG__ = { id: "_template", duration: 9.0, speech_end: 8.2, tail: 0.8 };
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
