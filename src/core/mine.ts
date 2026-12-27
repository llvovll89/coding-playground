import { allAnswers, closestHint } from './answers';
import { DIRS, runProgram, type Card, type Cards, type Dir, type Program, type RunResult } from './engine';
import type { Hint } from './hint';
import type { Level } from './levels';
import type { Use } from './repeat';

/** 내 카드 문제. use는 정해진 묶음을 가져다 쓰고, make는 놓인 자리에 맞게 묶음 속을 채운다. 아이가 고치는 줄은 언제나 하나다. */
export type Mine = { kind: 'use'; cards: readonly Dir[] } | { kind: 'make'; cards: readonly (Dir | 'me')[] };

/** 지렁이가 갈 순서와 내 카드 속. 어느 쪽을 아이가 놓았는지는 문제에 따라 다르다. */
export function mineRows(mine: Mine, program: readonly (Dir | 'me' | null)[]): { main: readonly (Dir | 'me' | null)[]; inside: Program } {
  return mine.kind === 'use' ? { main: program, inside: mine.cards } : { main: mine.cards, inside: program as Program };
}

/** 내 카드를 만날 때마다 그 속을 펼쳐서 실행한다. */
export function runMine({ rows, mine }: Level, program: Cards): { result: RunResult; uses: Use[] } {
  const { main, inside } = mineRows(mine!, program as readonly (Dir | 'me' | null)[]);
  const uses = main.flatMap((card, at): Use[] => {
    const edited = (within: number) => (mine!.kind === 'use' ? at : within);
    if (card !== 'me') return [{ card: edited(-1), nth: 1, loop: 1, main: at, dir: card }];
    return inside.map((dir, within) => ({ card: edited(within), nth: within + 1, loop: 1, main: at, inside: within, dir }));
  });
  return { result: runProgram(rows, uses.map(use => use.dir ?? null)), uses };
}
export const mineWins = (level: Level, program: Cards) => runMine(level, program).result.end.kind === 'win';

/** 칸이 세 개까지라 모두 해 본다. */
export const mineAnswers = (level: Level): Card[][] => allAnswers(level, level.mine!.kind === 'use' ? [...DIRS, 'me'] : DIRS, mineWins);
export const findMineHint = (level: Level, program: Cards): Hint | null => (mineWins(level, program) ? null : closestHint(mineAnswers(level), program));
