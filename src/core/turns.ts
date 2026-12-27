import { move, same, starOf, startOf, applesLeft, type Card, type Cards, type Dir, type RunResult, type Turn } from './engine';
import { allAnswers, closestHint } from './answers';
import type { Hint } from './hint';
import type { Level } from './levels';
import type { Use } from './repeat';

export const TURNS: readonly Turn[] = ['turnL', 'go', 'turnR'];
/** 오른쪽으로 도는 차례. */
const ROUND: readonly Dir[] = ['up', 'right', 'down', 'left'];
/** 처음에 보는 쪽을 위에서부터 잰 각도. */
export const startAngle = (face: Dir) => ROUND.indexOf(face) * 90;
/** 각도는 한 바퀴를 넘어도 줄이지 않는다. 그래야 화면에서 늘 짧은 쪽으로 돈다. */
export const facing = (angle: number): Dir => ROUND[(((angle / 90) % 4) + 4) % 4];

/** 돌기 문제. 도는 카드는 제자리에서 보는 쪽만 바꾸고, 앞으로 카드는 보는 쪽으로 한 칸 간다. */
export function runTurns({ rows, face }: Level, program: Cards): { result: RunResult; uses: Use[] } {
  const star = starOf(rows);
  const path = [startOf(rows)];
  const uses: Use[] = [];
  let angle = startAngle(face!);
  for (const [index, card] of program.entries()) {
    const at = path[path.length - 1];
    if (card !== 'go') {
      angle += card === 'turnL' ? -90 : 90;
      uses.push({ card: index, nth: 1, loop: 1, dir: facing(angle), angle, turned: true });
      path.push(at);
      continue;
    }
    uses.push({ card: index, nth: 1, loop: 1, dir: facing(angle), angle });
    const to = move(rows, at, facing(angle));
    if (!to) return { result: { path, end: { kind: 'bump', index } }, uses };
    path.push(to);
    if (same(to, star) && !applesLeft(rows, path).length) return { result: { path, end: { kind: 'win' } }, uses };
  }
  return { result: { path, end: { kind: 'short' } }, uses };
}
export const turnWins = (level: Level, program: Cards) => runTurns(level, program).result.end.kind === 'win';
/** 카드가 세 가지뿐이라 여섯 장까지 모두 해 봐도 금방이다. */
export const turnAnswers = (level: Level): Card[][] => allAnswers(level, TURNS, turnWins);
export const findTurnHint = (level: Level, program: Cards): Hint | null => (turnWins(level, program) ? null : closestHint(turnAnswers(level), program));
