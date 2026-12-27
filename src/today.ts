import { useState, useSyncExternalStore } from 'react';
import { useProgress } from './core/progress';
import { DAILY_GOAL, dayKey, solvedOn } from './core/stamps';

/** 오늘 날짜. 태블릿은 앱을 며칠씩 켜 두므로, 화면을 다시 볼 때마다 새로 센다. */
export const useToday = () => useSyncExternalStore(
  listener => { document.addEventListener('visibilitychange', listener); return () => document.removeEventListener('visibilitychange', listener); },
  () => dayKey(),
);

/**
 * 이 문제로 오늘 몫을 채우면 도장을 알리고, 쉬어도 된다고 말해 준다. 문제마다 새로 그리는 화면에서 부른다.
 * 푼 수는 성공한 화면을 그린 뒤에 늘어나므로, 지금 수를 보면 말이 도중에 바뀐다. 시작할 때의 수로 정한다.
 */
export function useWinWords(say: string): string {
  const progress = useProgress();
  const today = useToday();
  const [start] = useState(() => ({ day: today, solved: solvedOn(progress, today) }));
  return start.day === today && start.solved === DAILY_GOAL - 1 ? '별을 먹었어! 오늘의 도장 꾹! 이제 쉬어도 좋아.' : say;
}
