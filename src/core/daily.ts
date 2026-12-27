import { LEVELS, type Level } from './levels';
import { isLevelOpen, stuckLevels, type Progress } from './progress';

/** 오늘의 놀이에서 깜짝 문제를 가리키는 이름. */
export const SURPRISE_ITEM = 'new';
export interface DailyPlan {
  day: string;
  /** 할 차례대로: 다시 해 보기, 새 문제, 깜짝 문제. */
  items: readonly string[];
  done: readonly string[];
}

const dayNumber = (day: string) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86_400_000);

/**
 * 날마다 세 개를 고른다. 여러 번 틀렸던 문제와 예전에 푼 문제를 하루씩 번갈아 다시 내고, 아직 안 푼 문제 하나와 깜짝 문제를 붙인다.
 * 날짜로 고르므로 같은 날에는 언제 열어도 같다.
 */
export function makePlan(progress: Progress, day: string): DailyPlan {
  const turn = dayNumber(day);
  const solved = LEVELS.filter(level => progress.done.includes(level.id));
  const hard = stuckLevels(progress).filter(level => solved.includes(level));
  const pick = (list: readonly Level[], n: number) => (list.length ? list[n % list.length].id : undefined);
  // 하루씩 번갈아 고를 때는 두 날에 하나씩 넘겨야 건너뛰는 문제가 없다.
  const half = Math.floor(turn / 2);
  const again = hard.length ? pick(turn % 2 ? hard : solved, half) : pick(solved, turn);
  const fresh = LEVELS.filter(level => !solved.includes(level) && isLevelOpen(level, progress)).map(level => level.id);
  // 다 풀었으면 다시 해 보기를, 푼 것이 없으면 새 문제를 하나 더 내서 늘 셋을 채운다.
  // 11씩 건너뛰며 고르고, 다시 해 보기와 겹치면 그다음 것을 낸다.
  const more = [turn * 11 + 5, turn * 11 + 6].map(n => pick(solved, n)).find(id => id !== again);
  const items = (again ? [again, fresh[0] ?? more] : fresh.slice(0, 2)).filter((id): id is string => !!id);
  return { day, items: [...items, SURPRISE_ITEM], done: [] };
}

export function readPlan(value: unknown): DailyPlan | null {
  if (!value || typeof value !== 'object') return null;
  const { day, items, done } = value as Record<string, unknown>;
  const known = (id: unknown): id is string => id === SURPRISE_ITEM || LEVELS.some(level => level.id === id);
  if (typeof day !== 'string' || !Number.isFinite(dayNumber(day)) || !Array.isArray(items) || !items.length || !items.every(known)) return null;
  return { day, items, done: Array.isArray(done) ? items.filter(id => done.includes(id)) : [] };
}
