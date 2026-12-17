import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {synthesize} from './tts.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT_PATH = path.join(ROOT, 'script.txt');
const THEMES_DIR = path.join(ROOT, 'themes');
const OUT_DIR = path.join(ROOT, 'out');

const TYPE_RULES = [
  {type: 'metric', re: /涨停|胜率|中位数/},
  {type: 'admit', re: /认错|扔了|都认/},
  {type: 'cta', re: /手痒|锤子/},
  {type: 'level', re: /2407|站上/},
];

const VALID_TYPES = new Set(['hook', 'metric', 'chart', 'admit', 'cta', 'level']);
const TONES = new Set(['up', 'down', 'warn', 'neutral']);

const normalizeType = (value) => (VALID_TYPES.has(value) ? value : null);
const normalizeTone = (value) => (TONES.has(value) ? value : undefined);

export function inferType(text) {
  for (const rule of TYPE_RULES) {
    if (rule.re.test(text)) return rule.type;
  }
  return 'hook';
}

export function parseScript(raw) {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const specs = [];
  let current = null;

  for (const line of lines) {
    const trimmed = line.trim();
    const marker = trimmed.match(/^@scene\s+([^|\s]+)\s*\|\s*([A-Za-z]+)$/);
    if (marker) {
      current = {
        id: marker[1],
        type: normalizeType(marker[2].toLowerCase()) ?? inferType(trimmed),
        visual: {},
        narration: [],
      };
      specs.push(current);
      continue;
    }
    if (!current || !trimmed) continue;

    const kv = trimmed.match(/^([A-Za-z]+)\s*:\s*(.+)$/);
    if (kv) {
      const key = kv[1].toLowerCase();
      const value = kv[2].trim();
      if (key === 'metric') {
        const parts = value.split('|').map((part) => part.trim());
        (current.visual.metrics ??= []).push({
          label: parts[0] ?? '',
          value: parts[1] ?? '',
          tone: normalizeTone(parts[2]),
        });
      } else if (key === 'chart') {
        const parts = value.split('|').map((part) => part.trim());
        (current.visual.chartData ??= []).push({
          label: parts[0] ?? '',
          value: Number(parts[1]) || 0,
          ...(parts[2] ? {color: parts[2]} : {}),
        });
      } else if (key === 'emphasis') {
        current.visual.emphasis = value.split(/[,，]/).map((part) => part.trim()).filter(Boolean);
      } else if (key === 'bigvalue') {
        current.visual.bigValue = value;
      } else if (['kicker', 'headline', 'footer'].includes(key)) {
        current.visual[key] = value;
      }
      continue;
    }
    current.narration.push(trimmed);
  }

  if (specs.length) {
    return specs.map((spec) => ({...spec, narration: spec.narration.join('')}));
  }

  const paragraphs = raw
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0 && !part.startsWith('@scene'));

  return paragraphs.map((paragraph, index) => {
    const text = paragraph.replace(/\n/g, '');
    return {
      id: `s${String(index + 1).padStart(2, '0')}`,
      type: inferType(text),
      visual: {headline: text.slice(0, 12)},
      narration: text,
    };
  });
}

function mockSpecs() {
  return [
    {
      id: 's01',
      type: 'hook',
      words: ['今天', '市场', '宽度', '明显', '收窄'],
      visual: {kicker: '市场观察', headline: '宽度收窄的信号', bigValue: '18.4%'},
    },
    {
      id: 's02',
      type: 'metric',
      words: ['涨停', '只有', '二十一家', '胜率', '跌破', '四成', '中位数', '转负'],
      visual: {
        kicker: '三个数字',
        headline: '赚钱效应退潮',
        bigValue: '38%',
        metrics: [
          {label: '涨停家数', value: '21', tone: 'down'},
          {label: '胜率', value: '38%', tone: 'down'},
          {label: '中位数', value: '-1.2%', tone: 'down'},
        ],
      },
    },
    {
      id: 's03',
      type: 'cta',
      words: ['手痒', '的时候', '别乱动', '等信号', '再动手'],
      visual: {kicker: '明日计划', headline: '动个锤子', footer: '控制仓位，等待确认'},
    },
  ];
}

function fakeCaptions(words, durationMs) {
  const step = durationMs / (words.length + 1);
  return words.map((text, index) => ({
    text,
    startMs: Math.round(index * step),
    endMs: Math.round((index + 1) * step - step * 0.15),
  }));
}

async function loadTheme(themeName) {
  const filePath = path.join(THEMES_DIR, `${themeName}.json`);
  const theme = JSON.parse(await readFile(filePath, 'utf8'));
  const required = [
    'backgroundColor', 'textColor', 'accentColor', 'positiveColor',
    'negativeColor', 'fontFamily', 'cardStyle', 'titleSize', 'bodySize',
  ];
  for (const key of required) {
    if (!(key in theme)) throw new Error(`主题 ${themeName}.json 缺少字段: ${key}`);
  }
  return theme;
}

export async function buildProps({themeName = 'default', mock = false} = {}) {
  const theme = await loadTheme(themeName);
  const scenes = [];

  if (mock) {
    for (const spec of mockSpecs()) {
      scenes.push({
        id: spec.id,
        type: spec.type,
        audioSrc: `audio/${spec.id}.mp3`,
        captions: fakeCaptions(spec.words, 3000),
        durationMs: 3000,
        visual: spec.visual,
      });
    }
  } else {
    const script = await readFile(SCRIPT_PATH, 'utf8');
    const specs = parseScript(script);
    for (const spec of specs) {
      const {audioSrc, captions, durationMs} = await synthesize(spec.narration, spec.id);
      scenes.push({
        id: spec.id,
        type: spec.type,
        audioSrc,
        captions,
        durationMs,
        visual: spec.visual,
      });
    }
  }

  const props = {theme, scenes};
  await mkdir(OUT_DIR, {recursive: true});
  await writeFile(path.join(OUT_DIR, 'props.json'), JSON.stringify(props, null, 2), 'utf8');
  return props;
}
