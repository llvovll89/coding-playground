/** 지렁이가 한 칸 가는 데 걸리는 시간. 아이가 카드와 걸음을 짝지어 볼 수 있을 만큼 느리다. */
export const FIRST_STEP_MS = 450;
export const STEP_MS = 650;
/** 되풀이는 걸음이 많아서 조금 빨리 간다. */
export const LOOP_STEP_MS = 480;
/** 어른 화면에서 '천천히 움직이기'를 켰을 때 늘어나는 배수. */
const SLOW = 1.8;
export const pace = (ms: number, slow: boolean) => (slow ? ms * SLOW : ms);
