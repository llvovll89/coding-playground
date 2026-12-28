import { applesOf, DIRS, MAX_SLOTS, starOf, startOf, type Dir, type MapRows, type Pos } from './engine';
import { shortest } from './hint';
import type { Level } from './levels';
import { turnAnswers } from './turns';

/** 아이가 만든 길. 지도 자체를 이름에 담아서(my-xxxt…) 서버 없이 주소만으로 다시 열 수 있다. */
export const MAP_SIZE = 4;
export const MAX_MAPS = 20;
export const MAX_APPLES = 3;
const PREFIX = 'my-';
const LETTER: Record<string, string> = { S: 's', '*': 't', '.': 'o', '#': 'x', a: 'a' };
const MARK: Record<string, string> = Object.fromEntries(Object.entries(LETTER).map(([mark, letter]) => [letter, mark]));

export const BLANK_MAP: MapRows = ['...*', '.#..', '....', 'S...'];
export const isMine = (id: string) => id.startsWith(PREFIX);
/** '막히면' 카드로 푸는 길은 지렁이가 처음에 보는 쪽 한 글자를 앞에 더 적는다. */
const FACE_LETTER: Record<Dir, string> = { up: 'u', down: 'd', left: 'l', right: 'r' };
export const mapId = (rows: MapRows, face?: Dir) => PREFIX + (face ? FACE_LETTER[face] : '') + [...rows.join('')].map(mark => LETTER[mark]).join('');
/** 지렁이가 처음에 보는 쪽. 화살표로 푸는 길이면 undefined. */
export const readFace = (id: string) => (isMine(id) && id.length === PREFIX.length + 1 + MAP_SIZE ** 2 ? DIRS.find(dir => FACE_LETTER[dir] === id[PREFIX.length]) : undefined);

/** 주소나 저장된 값에서 지도를 되살린다. 모양이 틀렸으면 null. */
export function readMap(id: string): MapRows | null {
  const code = id.slice(PREFIX.length + (readFace(id) ? 1 : 0));
  if (!isMine(id) || code.length !== MAP_SIZE ** 2 || !/^[stoxa]+$/.test(code)) return null;
  if (code.split('a').length - 1 > MAX_APPLES) return null;
  if (code.split('s').length !== 2 || code.split('t').length !== 2) return null;
  const all = [...code].map(letter => MARK[letter]).join('');
  return Array.from({ length: MAP_SIZE }, (_, r) => all.slice(r * MAP_SIZE, (r + 1) * MAP_SIZE));
}

/** '막히면' 카드 두 가지와 앞으로 카드로 왼쪽 길과 오른쪽 길을 모두 살피려면 네 장이 있어야 한다. */
const SENSE_SLOTS = 4;
const senseLevel = (rows: MapRows, face: Dir): Level => ({ id: mapId(rows, face), stage: 'my', rows, slots: SENSE_SLOTS, face, until: true, sense: true, say: `${applesOf(rows).length ? '사과를 먹고 별까지!' : '누가 만든 길일까?'} ‘막히면’ 카드는 앞이 막혔을 때만 돌아!` });
/** 지렁이가 스스로 별까지 갈 수 있게 처음에 볼 쪽. 어느 쪽을 봐도 안 되면 undefined. */
export const goodFace = (rows: MapRows) => DIRS.find(face => turnAnswers(senseLevel(rows, face)).length);

/** 풀 수 없는 까닭. 막혔거나(blocked), 카드가 모자랄 만큼 멀다(far). '막히면' 카드로는 보는 쪽만 바꾸면 되거나(face), 사과까지는 못 먹거나(lostApples), 길을 못 찾는다(lost). */
export function mapProblem(rows: MapRows, face?: Dir): 'blocked' | 'far' | 'face' | 'lostApples' | 'lost' | null {
  const way = shortest(rows, startOf(rows));
  if (!way) return 'blocked';
  if (face) {
    if (turnAnswers(senseLevel(rows, face)).length) return null;
    return goodFace(rows) ? 'face' : applesOf(rows).length && goodFace(rows.map(row => row.replaceAll('a', '.'))) ? 'lostApples' : 'lost';
  }
  return way.length > MAX_SLOTS ? 'far' : null;
}

export function customLevel(id: string): Level | undefined {
  const rows = readMap(id);
  const face = readFace(id);
  if (!rows || mapProblem(rows, face)) return undefined;
  if (face) return senseLevel(rows, face);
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
