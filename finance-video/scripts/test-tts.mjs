import { synthesize } from './tts.mjs';

const text = '今天市场宽度明显收窄，上涨家数从七成降到四成。指数还在高位，但走强的品种越来越少。分化加大时，仓位管理比方向判断更重要。';

const result = await synthesize(text, 's01.mp3');
const { captions, durationMs, audioSrc } = result;

console.log('audioSrc:', audioSrc);
console.log('caption count:', captions.length);
console.log('durationMs:', durationMs);
console.log('first 3:', JSON.stringify(captions.slice(0, 3)));
console.log('last 3:', JSON.stringify(captions.slice(-3)));

const firstStart = captions[0]?.startMs ?? Infinity;
const lastEnd = captions[captions.length - 1]?.endMs ?? 0;
const firstOk = firstStart >= 0 && firstStart <= 300;
const lastOk = lastEnd >= 7000 && lastEnd <= 15000;
console.log(`check first startMs near 0: ${firstOk} (${firstStart})`);
console.log(`check last endMs near 10000: ${lastOk} (${lastEnd})`);
console.log(firstOk && lastOk ? 'PASS' : 'FAIL');
