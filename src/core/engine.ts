/** 카드 목록을 실행하는 규칙. React도 화면도 모른다. */
export type Dir = 'up' | 'down' | 'left' | 'right';
/** null은 고치기 문제에서 비워 둔 칸이다. */
export type Program = readonly (Dir | null)[];
/** 돌기 문제의 카드. 보는 쪽으로 한 칸 가거나, 제자리에서 왼쪽·오른쪽으로 돈다. if가 붙은 카드는 앞이 막혔을 때만 돌고, 아니면 그냥 지나간다. */
export type Turn = 'go' | 'turnL' | 'turnR' | 'ifL' | 'ifR';
/** me는 다른 카드를 묶어 둔 '내 카드'다. 내 카드 문제에서만 나오고, 실행하기 전에 펼친다. */
export type Card = Dir | 'me' | Turn;
export type Cards = readonly (Card | null)[];
export interface Pos { r: number; c: number }

/** 놓을 수 있는 카드 수. 휴대폰 한 줄에 들어가도록 6장을 넘기지 않는다. */
export const MAX_SLOTS = 6;
export const DIRS: readonly Dir[] = ['up', 'down', 'left', 'right'];
export const DIR_NAME: Record<Card, string> = { me: '내 카드', go: '앞으로', turnL: '왼쪽 돌기', turnR: '오른쪽 돌기', ifL: '막히면 왼쪽', ifR: '막히면 오른쪽', up: '위', down: '아래', left: '왼쪽', right: '오른쪽' };
const DELTA: Record<Dir, Pos> = { up: { r: -1, c: 0 }, down: { r: 1, c: 0 }, left: { r: 0, c: -1 }, right: { r: 0, c: 1 } };

/** 지도 한 줄이 문자열 하나다. S 출발, * 별, . 길, # 덤불 */
export type MapRows = readonly string[];

function find(rows: MapRows, mark: string): Pos {
  for (let r = 0; r < rows.length; r++) {
    const c = rows[r].indexOf(mark);
    if (c >= 0) return { r, c };
  }
  throw new Error(`지도에 ${mark}가 없습니다: ${rows.join('/')}`);
}
export const startOf = (rows: MapRows) => find(rows, 'S');
export const starOf = (rows: MapRows) => find(rows, '*');
export const same = (a: Pos, b: Pos) => a.r === b.r && a.c === b.c;

/** 사과가 있는 자리. 모두 먹어야 별을 먹을 수 있다. */
export const applesOf = (rows: MapRows): Pos[] => rows.flatMap((row, r) => [...row].flatMap((cell, c) => (cell === 'a' ? [{ r, c }] : [])));
/** 이 길을 지나온 뒤 남은 사과. */
export const applesLeft = (rows: MapRows, path: readonly Pos[]) => applesOf(rows).filter(apple => !path.some(at => same(at, apple)));

/** 한 칸 움직인 자리. 지도 밖이거나 덤불이면 null. */
export function move(rows: MapRows, from: Pos, dir: Dir): Pos | null {
  const to = { r: from.r + DELTA[dir].r, c: from.c + DELTA[dir].c };
  const cell = rows[to.r]?.[to.c];
  return cell === undefined || cell === '#' ? null : to;
}

export type RunEnd =
  | { kind: 'win' }
  /** 카드를 다 썼는데 별에 못 갔다. */
  | { kind: 'short' }
  /** 별까지 되풀이하는데, 별에 못 닿고 같은 길만 맴돈다. */
  | { kind: 'round' }
  /** index번째 카드에서 부딪혔거나, 그 칸이 비어 있다. */
  | { kind: 'bump' | 'hole'; index: number };

export interface RunResult {
  /** path[0]은 출발, path[k]는 카드 k장을 쓴 뒤의 자리. */
  path: Pos[];
  end: RunEnd;
}

/** 별에 닿으면 바로 성공이고, 남은 카드는 쓰지 않는다. 사과가 남았으면 별을 그냥 지나간다. */
export function runProgram(rows: MapRows, program: Program): RunResult {
  const star = starOf(rows);
  const path = [startOf(rows)];
  for (let index = 0; index < program.length; index++) {
    const dir = program[index];
    if (dir === null) return { path, end: { kind: 'hole', index } };
    const to = move(rows, path[path.length - 1], dir);
    if (!to) return { path, end: { kind: 'bump', index } };
    path.push(to);
    if (same(to, star) && !applesLeft(rows, path).length) return { path, end: { kind: 'win' } };
  }
  return { path, end: { kind: 'short' } };
}

export const wins = (rows: MapRows, program: Program) => runProgram(rows, program).end.kind === 'win';

/** 화면이 보여 줄 마지막 장면 번호. n번째 장면에서는 n번째 카드가 빛난다. */
export function lastFrame({ path, end }: RunResult): number {
  return path.length - 1 + (end.kind === 'bump' || end.kind === 'hole' ? 1 : 0);
}
