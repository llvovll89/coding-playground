import { useSyncExternalStore } from 'react';
import { progressStore } from './core/progress';
import { addPlay, isRestTime, NEW_CLOCK, skipPlay } from './core/rest';

let clock = NEW_CLOCK;
/** 아직 기록에 적지 않은 놀이 시간. 누를 때마다 저장하면 사진까지 매번 다시 쓰게 되어, 모아서 적는다. */
let unsaved = 0;
function saveTime() {
  if (!unsaved) return;
  const ms = unsaved;
  unsaved = 0;
  progressStore.addTime(ms);
}
function pressed() {
  if (start !== null || aside()) return;
  const next = addPlay(clock, Date.now());
  unsaved += Math.max(0, next.played - clock.played); // 오래 비워서 0으로 돌아간 것은 논 시간이 아니다.
  clock = next;
  if (unsaved >= 60_000) saveTime();
}
/** 다른 아이의 차례가 될 때 바꾸기 전에 부른다. 앞 아이가 논 시간을 그 아이에게 적고 처음부터 센다. */
export function changePlayer() {
  saveTime();
  clock = NEW_CLOCK;
}
/** 쉬기 시작한 때. 쉬는 중이 아니면 null. 화면을 옮겨 다녀도 이어지도록 컴포넌트 밖에 둔다. */
let start: number | null = null;
const listeners = new Set<() => void>();
function setStart(next: number | null) {
  start = next;
  for (const listener of [...listeners]) listener();
}

/** 쉴 때가 됐으면 쉬는 화면을 연다. 문제를 풀다 끊기지 않도록 화면이 바뀌는 틈에만 부른다. */
export function offerRest() {
  if (start === null && isRestTime(clock, progressStore.get().restAfter, Date.now())) setStart(Date.now());
}
export function endRest() {
  clock = NEW_CLOCK;
  setStart(null);
}
/** 쉰 시간. 기기 시계가 뒤로 가면 그때부터 다시 세어서, 쉬는 화면에 갇히지 않게 한다. */
export function restedFor(): number {
  if (start === null) return 0;
  start = Math.min(start, Date.now());
  return Date.now() - start;
}
export const useResting = () => useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => start !== null, () => false);
// 쉬는 중에 어른이 끄면 바로 끝낸다.
progressStore.subscribe(() => { if (start !== null && !progressStore.get().restAfter) endRest(); });

/** 어른이 보는 화면과 상장은 놀이로 치지 않고, 그 앞에서 막지도 않는다. */
const aside = () => /^#\/(grownup|award|paper)/.test(window.location.hash);

// 화면이 새로 그려지기 전에 정해야 다음 문제가 잠깐 비치거나 읽히지 않는다. 그래서 컴포넌트보다 먼저 듣는다.
if (typeof window !== 'undefined') {
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, pressed, { capture: true, passive: true });
  let wasAside = aside();
  window.addEventListener('hashchange', () => {
    saveTime();
    // 어른 화면에서 활동지로 가는 것처럼 놀이 밖에서 옮길 때는 그대로 둔다. 다시 세면 오래 비운 것을 모른다.
    if (wasAside && !aside()) clock = skipPlay(clock, Date.now());
    wasAside = aside();
    if (!wasAside) offerRest();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveTime(); });
}
