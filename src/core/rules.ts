import { DIRS, move, same, startOf, starOf, type Dir, type Program, type RunResult } from './engine';
import type { Hint } from './hint';
import type { Level } from './levels';
import type { Use } from './repeat';

/** 길 위의 꽃. 지도에는 첫 글자로 적는다. 색을 구별하기 어려워도 모양으로 알 수 있게 그린다. */
export type Flower = 'r' | 'b' | 'w';
export const FLOWER_NAME: Record<Flower, string> = { r: '빨간 꽃', b: '파란 꽃', w: '하얀 꽃' };
export const isFlower = (cell: string): cell is Flower => cell in FLOWER_NAME;

/**
 * '만약에' 문제의 실행. 첫 카드의 방향으로 계속 가다가, 꽃을 만나면 그 꽃의 카드대로 방향을 바꾼다.
 * 같은 자리를 같은 방향으로 다시 지나면 끝없이 도는 것이므로 멈춘다.
 */
export function runRules({ rows, rules = [] }: Level, program: Program): { result: RunResult; uses: Use[] } {
  const star = starOf(rows);
  const path = [startOf(rows)];
  const uses: Use[] = [];
  const seen = new Set<string>();
  for (let card = 0; ;) {
    const at = path[path.length - 1];
    const cell = rows[at.r][at.c];
    if (isFlower(cell)) card = rules.indexOf(cell) + 1;
    const index = uses.length;
    const visit = `${at.r},${at.c},${card}`;
    if (seen.has(visit)) return { result: { path, end: { kind: 'short' } }, uses };
    seen.add(visit);
    uses.push({ card, nth: 1, loop: 1 });
    const dir = program[card];
    if (!dir) return { result: { path, end: { kind: 'hole', index } }, uses };
    const to = move(rows, at, dir);
    if (!to) return { result: { path, end: { kind: 'bump', index } }, uses };
    path.push(to);
    if (same(to, star)) return { result: { path, end: { kind: 'win' } }, uses };
  }
}
export const rulesWin = (level: Level, program: Program) => runRules(level, program).result.end.kind === 'win';

/** 카드가 많아야 네 장이라 모두 해 본다. */
export function ruleAnswers(level: Level): Dir[][] {
  let lists: Dir[][] = [[]];
  for (let i = 0; i < level.slots; i++) lists = lists.flatMap(list => DIRS.map(dir => [...list, dir]));
  return lists.filter(list => rulesWin(level, list));
}

/** 가장 적게 고치면 되는 답을 골라, 앞에서부터 처음 다른 카드 하나를 알려 준다. */
export function findRuleHint(level: Level, program: Program): Hint | null {
  if (rulesWin(level, program)) return null;
  const wrong = (answer: Dir[]) => answer.filter((dir, i) => program[i] !== dir).length;
  const best = ruleAnswers(level).sort((a, b) => wrong(a) - wrong(b))[0];
  if (!best) return null;
  const index = best.findIndex((dir, i) => program[i] !== dir);
  if (index < 0) return null;
  const kind = index >= program.length ? 'add' : program[index] === null ? 'fill' : 'replace';
  return { kind, index, need: best[index] };
}
