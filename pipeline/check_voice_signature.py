#!/usr/bin/env python3
"""标志锚点诊断（不阻断审批）。

刻意不进 generate_script.validate()：一期一处自问自答是声线契约，不是合规硬指标。
用法：python3 pipeline/check_voice_signature.py <voice_prompt.md> [--json out.json]
"""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / 'projects/daily-recap/kit'))
import generate_script as gs  # noqa: E402

EMOJI = re.compile(r'[\U0001F300-\U0001FAFF\u2600-\u27BF]')
ASK = ['这叫啥', '叫啥呢', '这叫什么呢', '啥意思呢', '咋说呢']
ANSWER = ['这就叫']
NUMBER_RE = re.compile(r'\d+(?:\.\d+)?')


def numkey(s):
    try:
        return int(round(float(str(s).rstrip('%'))))
    except (ValueError, TypeError):
        return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('script')
    ap.add_argument('--json', default='')
    a = ap.parse_args()

    g = gs.ScriptGenerator('20261225')
    doc = g.parse(Path(a.script).read_text(encoding='utf-8'))
    sents = doc['sentences']
    tech = ROOT / 'projects/daily-recap/episodes/20261225_recap/data/tech_20261225.json'
    obs = json.load(open(tech, encoding='utf-8')) if tech.exists() else {}
    pool = {numkey(n) for o in (obs.get('observations') or []) for n in (o.get('numbers') or [])} - {None}

    anchors = [s for s in sents if s.get('role') == 'catchphrase'
               or (any(m in s['text'] for m in ASK) and any(m in s['text'] for m in ANSWER))]
    checks = {}

    checks['exactly_one'] = len(anchors) == 1
    if anchors:
        s = anchors[0]
        idx = sents.index(s)
        checks['placement'] = 0 < idx < len(sents) - 3
        checks['ask_and_answer'] = any(m in s['text'] for m in ASK) and any(m in s['text'] for m in ANSWER)
        nums = {numkey(n) for n in NUMBER_RE.findall(gs.INDEX_NAME_RE.sub('', s['text']))} - {None}
        # v6：短脆版允许不含数值（口语量词化）；含了就必须全部可溯源
        checks['numbers_traceable'] = nums.issubset(pool)
        comp = g.rules['compliance']
        pats = [comp['futureDirectionPattern'], comp['pointActionPattern'], comp['pointAnchorPattern']]
        checks['no_direction_pattern'] = not any(re.search(p, s['text']) for p in pats)
        banned = g.rules['techObservables']['bannedSignalTerms']['terms']
        checks['no_signal_terms'] = not any(w in s['text'] for w in banned)
        checks['no_advice_terms'] = not any(w in s['text'] for w in comp['adviceTerms'] if w)
        checks['no_emoji'] = not EMOJI.search(s['text'])
        checks['no_hype'] = not any(w in s['text'] for w in comp['hypeTerms'] if w)
        checks['short_enough'] = len(gs.normalize(s['text'])) <= 60
        checks['no_borrowed_catchphrase'] = not any(
            w in s['text'] for w in ['家人们', '一根筋两头堵'])
    else:
        for k in ('placement', 'ask_and_answer', 'numbers_traceable', 'no_direction_pattern',
                  'no_signal_terms', 'no_advice_terms', 'no_emoji', 'no_hype',
                  'short_enough', 'no_borrowed_catchphrase'):
            checks[k] = False

    report = {'script': Path(a.script).name, 'anchors': len(anchors),
              'passed': sum(checks.values()), 'total': len(checks),
              'checks': checks,
              'anchorText': anchors[0]['text'] if anchors else '',
              'note': '诊断项，不阻断审批；标志句不是第 24 条硬规则'}
    print('[%s] %s/%s 锚点=%d %s' % (report['script'], report['passed'], report['total'],
                                     report['anchors'], 'OK' if all(checks.values()) else 'DIAG'))
    for k, v in checks.items():
        if not v:
            print('   miss:', k)
    if a.json:
        Path(a.json).write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return 0


if __name__ == '__main__':
    sys.exit(main())
