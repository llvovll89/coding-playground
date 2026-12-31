import type { Card } from '../core/engine';
import { progressStore } from '../core/progress';

/** 효과음은 파일 없이 음의 목록으로 만든다. GH ARCADE의 sound.ts에서 음 합성 부분만 가져왔다. */
interface Tone { f: number; to?: number; dur: number; at?: number; type?: OscillatorType; gain?: number }

const SOUNDS = {
  tap: [{ f: 520, to: 700, dur: 0.08, gain: 0.18 }],
  remove: [{ f: 480, to: 300, dur: 0.1, gain: 0.16 }],
  step: [{ f: 330, to: 440, dur: 0.12, type: 'triangle', gain: 0.22 }],
  bump: [{ f: 170, to: 90, dur: 0.2, type: 'triangle', gain: 0.35 }],
  pop: [{ f: 620, to: 1040, dur: 0.11, gain: 0.2 }],
  win: [{ f: 523, dur: 0.14, gain: 0.2 }, { f: 659, dur: 0.14, at: 0.12, gain: 0.2 }, { f: 784, dur: 0.14, at: 0.24, gain: 0.2 }, { f: 1047, dur: 0.35, at: 0.36, gain: 0.22 }],
} satisfies Record<string, Tone[]>;

let ctx: AudioContext | null = null;

/** 카드마다 음이 다르다. 어떤 순서로 놓아도 듣기 좋게 도, 레, 미, 솔만 쓰고 위로 갈수록 높다. */
const NOTES: Partial<Record<Card, number>> = { down: 262, left: 294, right: 330, up: 392, go: 392, turnL: 294, turnR: 330, ifL: 294, ifR: 330 };

/** 카드를 놓을 때와 그 카드로 움직일 때 같은 음을 낸다. 그래서 출발하면 놓은 순서가 멜로디로 들린다. */
export function playNote(card: Card) {
  const f = NOTES[card];
  if (f) play([{ f: f * 2, dur: 0.28, type: 'triangle', gain: 0.24 }, { f: f * 4, dur: 0.12, gain: 0.05 }]);
  else playSound('tap');
}

/** 반짝반짝 작은 별. 내 게임에서 노래할 때마다 다음 음이 하나씩 나온다. */
const TUNE = [262, 262, 392, 392, 440, 440, 392, 349, 349, 330, 330, 294, 294, 262];
export function playTune(nth: number) {
  const f = TUNE[nth % TUNE.length] * 2;
  play([{ f, dur: 0.3, type: 'triangle', gain: 0.24 }, { f: f * 2, dur: 0.14, gain: 0.05 }]);
}

export const playSound = (id: keyof typeof SOUNDS) => play(SOUNDS[id]);

function play(tones: readonly Tone[]) {
  if (progressStore.get().muted) return;
  try {
    ctx ??= new AudioContext();
    // 브라우저는 첫 터치 전까지 소리를 막는다. 막혀 있으면 깨우기만 한다.
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    for (const tone of tones) {
      const start = ctx.currentTime + (tone.at ?? 0);
      const end = start + tone.dur;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, start);
      env.gain.exponentialRampToValueAtTime(tone.gain ?? 0.2, start + 0.01);
      env.gain.exponentialRampToValueAtTime(0.0001, end);
      env.connect(ctx.destination);
      const osc = ctx.createOscillator();
      osc.type = tone.type ?? 'sine';
      osc.frequency.setValueAtTime(tone.f, start);
      osc.frequency.exponentialRampToValueAtTime(tone.to ?? tone.f, end);
      osc.connect(env);
      osc.start(start);
      osc.stop(end + 0.02);
      osc.onended = () => env.disconnect();
    }
  } catch { /* 소리가 안 나도 놀이는 계속된다 */ }
}
