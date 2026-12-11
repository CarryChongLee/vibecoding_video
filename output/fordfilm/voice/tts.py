# fordfilm/voice/tts.py —— 逐句合成旁白，输出 wav + 时间轴 json
# 本机只有 SAPI 的 Huihui；edge-tts 的云健(Yunjian)需外网，此环境不通。
# 换声音只改 VOICE，其余不变。
import pyttsx3, wave, json, os, sys, time

VOICE = r'HKEY_LOCAL_MACHINE\SOFTWARE\Microsoft\Speech\Voices\Tokens\TTS_MS_ZH-CN_HUIHUI_11.0'
RATE = 178
LINES = [
    ("s1", "一八九六年，底特律。福特造好了他的第一辆车。"),
    ("s2", "门太窄，车推不出去。"),
    ("s3", "他让人把墙拆了。"),
    ("s4", "很多年后他说，那面墙，是他拆的第一样东西。"),
]

def synth(text, path):
    e = pyttsx3.init('sapi5')
    e.setProperty('voice', VOICE)
    e.setProperty('rate', RATE)
    e.setProperty('volume', 1.0)
    e.save_to_file(text, path)
    e.runAndWait()
    e.stop()
    with wave.open(path) as w:
        return w.getnframes() / w.getframerate(), w.getframerate(), w.getnchannels()

out = []
os.makedirs('voice/clips', exist_ok=True)
for tag, txt in LINES:
    p = os.path.abspath(f'voice/clips/{tag}.wav')
    if os.path.exists(p): os.remove(p)
    d, sr, ch = synth(txt, p)
    out.append({'id': tag, 'text': txt, 'wav': p, 'sec': round(d, 3), 'sr': sr, 'ch': ch})
    print(tag, round(d, 2), 's', sr, ch)

json.dump(out, open('voice/lines.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('total %.2fs' % sum(x['sec'] for x in out))
