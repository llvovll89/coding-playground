/** 어른 화면에서 고르는 시간(분). 0이면 알리지 않는다. */
export const REST_CHOICES: readonly number[] = [0, 10, 15, 20, 30];
export const isRestAfter = (value: unknown): value is number => REST_CHOICES.includes(value as number);

/** 별이 다 뜰 때까지 눈을 쉬는 시간. */
export const REST_MS = 20_000;
export const REST_STARS = 10;

const MINUTE = 60_000;
/** 이만큼 손대지 않았으면 이미 쉰 것으로 본다. */
const AWAY = 5 * MINUTE;

export interface PlayClock { played: number; last: number }
export const NEW_CLOCK: PlayClock = { played: 0, last: -Infinity };

/** 누를 때마다 부른다. 켜 두기만 한 시간은 놀이로 세지 않으려고, 누름 사이는 1분까지만 더한다. */
export function addPlay({ played, last }: PlayClock, now: number): PlayClock {
  const gap = now - last;
  return { played: gap >= AWAY ? 0 : played + Math.min(Math.max(gap, 0), MINUTE), last: now };
}
/** 어른 화면이나 상장을 보고 돌아왔을 때 부른다. 그동안은 논 시간에 넣지 않는다. */
export const skipPlay = ({ played, last }: PlayClock, now: number): PlayClock => ({ played: now - last >= AWAY ? 0 : played, last: now });

/** 누르지 않고 화면이 바뀌기도 하므로(뒤로 가기, 어른 화면에서 나오기), 오래 비웠는지는 여기서도 본다. */
export const isRestTime = ({ played, last }: PlayClock, restAfter: number, now: number) => restAfter > 0 && now - last < AWAY && played >= restAfter * MINUTE;
