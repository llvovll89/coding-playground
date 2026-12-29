import type { Use } from './repeat';

/** 지렁이가 한 칸 가는 데 걸리는 시간. 아이가 카드와 걸음을 짝지어 볼 수 있을 만큼 느리다. */
export const FIRST_STEP_MS = 450;
export const STEP_MS = 650;
/** 되풀이는 걸음이 많아서 조금 빨리 간다. */
export const LOOP_STEP_MS = 480;
/** '막히면' 카드가 할 일이 없어 지나갈 때. 카드가 빛나는 것만 보이면 된다. */
export const PASS_MS = 160;
/** 별까지 되풀이하는 문제는 걸음이 예순을 넘기도 한다. 몇 바퀴 보고 나면 규칙을 알았으니 빨리 간다. */
const SLOW_LAPS = 3;
export const lapPace = (ms: number, lap = 1) => ms * (lap > SLOW_LAPS ? .55 : 1);
export const untilStep = (use: Use | undefined) => lapPace(use?.passed ? PASS_MS : LOOP_STEP_MS, use?.loop);

/** 지렁이의 빠르기(배). 0.5배는 어른 화면에서만 고른다. */
export const SPEEDS = [.5, 1, 2, 3] as const;
export type Speed = (typeof SPEEDS)[number];
export const isSpeed = (value: unknown): value is Speed => SPEEDS.includes(value as Speed);
/** 단추를 누르면 1배, 2배, 3배를 돌고 다시 1배가 된다. */
export const nextSpeed = (speed: Speed): Speed => (speed === 1 ? 2 : speed === 2 ? 3 : 1);
/** 이보다 짧으면 지나간 카드가 빛나는 것이 보이지 않는다. */
const SHORTEST_MS = 120;
export const pace = (ms: number, speed: Speed) => (speed > 1 ? Math.max(ms / speed, Math.min(ms, SHORTEST_MS)) : ms / speed);
/** 배우는 화면은 빨라지지 않는다. 느리게 한 것만 따른다. */
export const calmPace = (ms: number, speed: Speed) => pace(ms, speed > 1 ? 1 : speed);
/** 첫걸음까지의 시간. '출발'을 두 번 누른 둘째 누름을 버리는 시간이기도 해서, 빠르게 해도 줄이지 않는다. */
export const firstPace = (speed: Speed) => calmPace(FIRST_STEP_MS, speed);
