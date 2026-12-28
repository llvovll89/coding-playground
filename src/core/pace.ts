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
export const untilStep = (use: Use | undefined) => (use?.passed ? PASS_MS : LOOP_STEP_MS) * (use && use.loop > SLOW_LAPS ? .55 : 1);
/** 어른 화면에서 '천천히 움직이기'를 켰을 때 늘어나는 배수. */
const SLOW = 1.8;
export const pace = (ms: number, slow: boolean) => (slow ? ms * SLOW : ms);
