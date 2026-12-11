import { Communicate } from '@edge-tts/universal';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const VOICE = 'zh-CN-YunjianNeural';
const AUDIO_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio');

export async function synthesize(text, outputAudioPath) {
  const id = path.basename(String(outputAudioPath)).replace(/\.mp3$/i, '') || 'audio';
  const audioChunks = [];
  const captions = [];

  const communicate = new Communicate(text, { voice: VOICE });
  for await (const chunk of communicate.stream()) {
    if (chunk.type === 'audio' && chunk.data) {
      audioChunks.push(Buffer.from(chunk.data));
    } else if (chunk.type === 'WordBoundary' && chunk.offset !== undefined && chunk.duration !== undefined && chunk.text !== undefined) {
      captions.push({
        text: chunk.text,
        startMs: chunk.offset / 10_000,
        endMs: (chunk.offset + chunk.duration) / 10_000,
      });
    }
  }

  await mkdir(AUDIO_DIR, { recursive: true });
  await writeFile(path.join(AUDIO_DIR, `${id}.mp3`), Buffer.concat(audioChunks));

  return {
    audioSrc: `audio/${id}.mp3`,
    captions,
    durationMs: captions.length ? captions[captions.length - 1].endMs : 0,
  };
}
