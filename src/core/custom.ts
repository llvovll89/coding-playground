import { applesOf, MAX_SLOTS, starOf, startOf, type MapRows, type Pos } from './engine';
import { shortest } from './hint';
import type { Level } from './levels';

/** 아이가 만든 길. 지도 자체를 이름에 담아서(my-xxxt…) 서버 없이 주소만으로 다시 열 수 있다. */
export const MAP_SIZE = 4;
export const MAX_MAPS = 20;
export const MAX_APPLES = 3;
const PREFIX = 'my-';
const LETTER: Record<string, string> = { S: 's', '*': 't', '.': 'o', '#': 'x', a: 'a' };
const MARK: Record<string, string> = Object.fromEntries(Object.entries(LETTER).map(([mark, letter]) => [letter, mark]));

export const BLANK_MAP: MapRows = ['...*', '.#..', '....', 'S...'];
export const isMine = (id: string) => id.startsWith(PREFIX);
export const mapId = (rows: MapRows) => PREFIX + [...rows.join('')].map(mark => LETTER[mark]).join('');

/** 주소나 저장된 값에서 지도를 되살린다. 모양이 틀렸으면 null. */
export function readMap(id: string): MapRows | null {
  const code = id.slice(PREFIX.length);
  if (!isMine(id) || code.length !== MAP_SIZE ** 2 || !/^[stoxa]+$/.test(code)) return null;
  if (code.split('a').length - 1 > MAX_APPLES) return null;
  if (code.split('s').length !== 2 || code.split('t').length !== 2) return null;
  const all = [...code].map(letter => MARK[letter]).join('');
  return Array.from({ length: MAP_SIZE }, (_, r) => all.slice(r * MAP_SIZE, (r + 1) * MAP_SIZE));
}

/** 풀 수 없는 까닭. 막혔거나(blocked), 카드가 모자랄 만큼 멀다(far). */
export function mapProblem(rows: MapRows): 'blocked' | 'far' | null {
  const way = shortest(rows, startOf(rows));
  if (!way) return 'blocked';
  return way.length > MAX_SLOTS ? 'far' : null;
}

export function customLevel(id: string): Level | undefined {
  const rows = readMap(id);
  if (!rows || mapProblem(rows)) return undefined;
  return { id, stage: 'my', rows, slots: MAX_SLOTS, say: rows.some(row => row.includes('a')) ? '누가 만든 길일까? 사과를 먹고 별까지 가 보자!' : '누가 만든 길일까? 별까지 가 보자!' };
}

/** 깜짝 문제의 길. 많이 풀수록 멀어지고 사과도 나온다. 카드 수는 가장 짧은 길보다 넉넉하게 여섯 장이다. */
export function surpriseMap(number: number, random: () => number = Math.random): MapRows {
  const [near, far] = number <= 3 ? [3, 4] : number <= 8 ? [4, 5] : [5, 6];
  const apples = number <= 5 ? 0 : number <= 12 ? 1 : 2;
  const pick = (count: number) => Math.floor(random() * count);
  for (let i = 0; i < 3000; i++) {
    const cells: string[] = Array.from({ length: MAP_SIZE ** 2 }, () => (random() < .38 ? '#' : '.'));
    const start = pick(cells.length), star = pick(cells.length);
    const spots = new Set([start, star, ...Array.from({ length: apples }, () => pick(cells.length))]);
    if (spots.size !== apples + 2) continue;
    for (const spot of spots) cells[spot] = 'a';
    cells[start] = 'S';
    cells[star] = '*';
    const rows = Array.from({ length: MAP_SIZE }, (_, r) => cells.slice(r * MAP_SIZE, (r + 1) * MAP_SIZE).join(''));
    const way = shortest(rows, startOf(rows));
    if (way && way.length >= near && way.length <= far) return rows;
  }
  return BLANK_MAP;
}

export type Tool = 'bush' | 'apple' | 'start' | 'star';

/** 칸 하나를 바꾼다. 지렁이와 별은 언제나 하나씩 있도록 자리를 옮기고, 풀숲과 사과는 놓았다 치웠다 한다. */
export function paint(rows: MapRows, tool: Tool, { r, c }: Pos): MapRows {
  const grid = rows.map(row => [...row]);
  const cell = grid[r][c];
  if (tool === 'bush' || tool === 'apple') {
    const mark = tool === 'bush' ? '#' : 'a';
    if (cell === 'S' || cell === '*' || (mark === 'a' && cell !== 'a' && applesOf(rows).length >= MAX_APPLES)) return rows;
    grid[r][c] = cell === mark ? '.' : mark;
  } else {
    const from = tool === 'start' ? startOf(rows) : starOf(rows);
    // 서로의 자리를 고르면 둘을 맞바꾼다. 풀숲을 골랐으면 옮기면서 치운다.
    const other = tool === 'start' ? '*' : 'S';
    grid[r][c] = tool === 'start' ? 'S' : '*';
    if (from.r !== r || from.c !== c) grid[from.r][from.c] = cell === other ? other : '.';
  }
  return grid.map(row => row.join(''));
}
