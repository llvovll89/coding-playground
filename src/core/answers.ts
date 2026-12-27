import type { Card, Cards } from './engine';
import type { Hint } from './hint';
import type { Level } from './levels';

const known = new Map<string, Card[][]>();
/** 칸 안에서 놓을 수 있는 카드 목록을 모두 해 보고, 풀리는 것을 짧은 것부터 돌려준다. */
export function allAnswers(level: Level, cards: readonly Card[], wins: (level: Level, program: Cards) => boolean): Card[][] {
  const before = known.get(level.id);
  if (before) return before;
  const found: Card[][] = [];
  let lists: Card[][] = [[]];
  for (let size = 1; size <= level.slots; size++) {
    lists = lists.flatMap(list => cards.map(card => [...list, card]));
    found.push(...lists.filter(list => wins(level, list)));
  }
  known.set(level.id, found);
  return found;
}

/** 가장 적게 고치면 되는 답을 골라, 앞에서부터 처음 다른 카드 하나를 알려 준다. */
export function closestHint(answers: readonly Card[][], program: Cards): Hint | null {
  const wrong = (answer: Card[]) => Array.from({ length: Math.max(answer.length, program.length) }).filter((_, i) => answer[i] !== program[i]).length;
  const best = [...answers].sort((a, b) => wrong(a) - wrong(b))[0];
  if (!best) return null;
  const index = best.findIndex((card, i) => program[i] !== card);
  if (index < 0) return { kind: 'remove', index: program.length - 1 };
  return { kind: index >= program.length ? 'add' : 'replace', index, need: best[index] };
}
