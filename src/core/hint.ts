import { applesLeft, DIRS, move, runProgram, same, starOf, wins, type Card, type Dir, type MapRows, type Pos, type Program } from './engine';

export type Hint =
  /** 카드를 빼면 된다. */
  | { kind: 'remove'; index: number }
  /** 있는 카드를 바꾸거나(replace), 빈칸을 채우거나(fill), 끝에 더한다(add). */
  | { kind: 'replace' | 'fill' | 'add'; index: number; need: Card }
  /** 되풀이를 늘리거나(more) 줄인다(less). index가 null이면 카드 묶음 전체다. */
  | { kind: 'more'; index: number | null }
  | { kind: 'less'; index: number };

/** 남은 사과를 모두 먹고 별까지 가는 가장 짧은 카드 목록. 갈 수 없으면 null. */
export function shortest(rows: MapRows, from: Pos, walked: readonly Pos[] = [from]): Dir[] | null {
  const star = starOf(rows);
  const apples = applesLeft(rows, walked);
  const all = (1 << apples.length) - 1;
  const eat = (at: Pos, eaten: number) => { const i = apples.findIndex(apple => same(apple, at)); return i < 0 ? eaten : eaten | (1 << i); };
  const seen = new Set([`${from.r},${from.c},0`]);
  let edge: { at: Pos; eaten: number; cards: Dir[] }[] = [{ at: from, eaten: 0, cards: [] }];
  while (edge.length) {
    const next: typeof edge = [];
    for (const { at, eaten, cards } of edge) {
      if (eaten === all && same(at, star)) return cards;
      for (const dir of DIRS) {
        const to = move(rows, at, dir);
        if (!to) continue;
        const now = eat(to, eaten);
        const key = `${to.r},${to.c},${now}`;
        if (seen.has(key)) continue;
        seen.add(key);
        next.push({ at: to, eaten: now, cards: [...cards, dir] });
      }
    }
    edge = next;
  }
  return null;
}

const put = (program: Program, index: number, dir: Dir) => program.map((card, i) => (i === index ? dir : card));

/**
 * 지금 카드에서 무엇을 하나 고치면 되는지 찾는다. 이미 풀린 목록이면 null.
 * 부딪힌 카드와 잘못된 카드는 다를 수 있어서(앞에서 잘못 가고 뒤에서 부딪힘) 실제로 고쳐 보며 찾는다.
 */
export function findHint(rows: MapRows, slots: number, program: Program): Hint | null {
  if (wins(rows, program)) return null;

  // 1) 카드 하나만 고치면 풀리는 경우. 같은 카드가 이어지면 뒤쪽 것을 빼라고 한다.
  for (let i = program.length - 1; i >= 0; i--) {
    if (program[i] !== null && wins(rows, program.filter((_, j) => j !== i))) return { kind: 'remove', index: i };
  }
  for (let i = 0; i < program.length; i++) {
    for (const need of DIRS) {
      if (wins(rows, put(program, i, need))) return { kind: program[i] === null ? 'fill' : 'replace', index: i, need };
    }
  }

  // 2) 여러 장이 틀렸으면, 남은 칸으로 별까지 갈 수 있는 데까지는 맞다고 보고 그다음 카드를 고친다.
  const { path } = runProgram(rows, program);
  for (let i = path.length - 1; i >= 0; i--) {
    const way = shortest(rows, path[i], path.slice(0, i + 1));
    if (!way || way.length > slots - i) continue;
    const need = way[0];
    if (i >= program.length) return { kind: 'add', index: i, need };
    return { kind: program[i] === null ? 'fill' : 'replace', index: i, need };
  }
  return null;
}
