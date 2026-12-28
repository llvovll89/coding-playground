import { mapId, MAP_SIZE } from './custom';
import { DIRS, MAX_SLOTS, move, same, startOf, type Dir, type MapRows, type Pos, type Turn } from './engine';
import { shortest } from './hint';
import type { Level, Stage } from './levels';
import { isStageDone, type Progress } from './progress';
import { solutions } from './repeat';
import { facing, startAngle, turnAnswers, TURNS } from './turns';

/** 화살표 길에 섞어 내는 깜짝 문제. 이름은 그 카드를 배우는 단계와 같다. */
export const MIXES = ['loop', 'turn', 'spin'] as const satisfies readonly Stage[];
export type Mix = (typeof MIXES)[number];

/** 이번에 낼 종류. 다 푼 단계의 카드만 차례로 섞는다. mix가 null이면 화살표 길이다. round는 종류를 몇 바퀴 돌았는지로, 같은 종류끼리 배경과 말을 바꿀 때 쓴다. */
export function mixFor(number: number, progress: Progress): { mix: Mix | null; round: number } {
  const kinds = [null, ...MIXES.filter(mix => isStageDone(mix, progress))];
  return { mix: kinds[number % kinds.length], round: Math.floor(number / kinds.length) };
}

const EMPTY_ROWS: MapRows = Array.from({ length: MAP_SIZE }, () => '.'.repeat(MAP_SIZE));
type Random = () => number;
const pickFrom = <T,>(list: readonly T[], random: Random) => list[Math.floor(random() * list.length)];

/** 이 걸음대로 가면 별에 닿는 지도. 밖으로 나가거나 지나온 칸을 다시 밟으면 null. 나머지 칸은 wall만큼 막는다. */
function carve(dirs: readonly Dir[], wall: number, random: Random): MapRows | null {
  const path: Pos[] = [{ r: Math.floor(random() * MAP_SIZE), c: Math.floor(random() * MAP_SIZE) }];
  for (const dir of dirs) {
    const to = move(EMPTY_ROWS, path[path.length - 1], dir);
    if (!to || path.some(at => same(at, to))) return null;
    path.push(to);
  }
  return EMPTY_ROWS.map((row, r) => [...row].map((_, c) => {
    const step = path.findIndex(at => same(at, { r, c }));
    return step === 0 ? 'S' : step === path.length - 1 ? '*' : step > 0 ? '.' : random() < wall ? '#' : '.';
  }).join(''));
}

/** 돌기 카드대로 갔을 때 실제로 가는 방향들. */
function walk(program: readonly Turn[], face: Dir): Dir[] {
  let angle = startAngle(face);
  return program.flatMap(card => {
    if (card === 'go') return [facing(angle)];
    angle += card === 'turnL' ? -90 : 90;
    return [];
  });
}

const turnsTwice = (program: readonly Turn[]) => program.some((card, i) => card !== 'go' && i > 0 && program[i - 1] !== 'go');
const COUNT = ['', '한', '두', '세', '네'];
type Draft = Pick<Level, 'rows' | 'slots' | 'repeat' | 'face' | 'say'>;

/** 답부터 정하고 그 길로 지도를 만든다. 그래서 언제나 풀 수 있다. */
const DRAFT: Record<Mix, (random: Random) => Draft | null> = {
  loop(random) {
    const dirs: Dir[] = [];
    let dir = pickFrom(DIRS, random);
    for (let part = 0, parts = 2 + Math.floor(random() * 2); part < parts; part++) {
      if (part) dir = pickFrom(dir === 'up' || dir === 'down' ? ['left', 'right'] : ['up', 'down'], random);
      dirs.push(...Array.from({ length: 1 + Math.floor(random() * 3) }, () => dir));
    }
    const rows = carve(dirs, .6, random);
    const slots = 3;
    // 되풀이하지 않고도 갈 수 있는 길이면 반복 문제가 아니다.
    if (!rows || shortest(rows, startOf(rows))!.length <= slots) return null;
    return { rows, slots, repeat: 'card', say: '카드는 세 장까지야. 또!를 눌러서 별까지 가 보자.' };
  },
  turn(random) {
    const face = pickFrom(DIRS, random);
    const program = Array.from({ length: 4 + Math.floor(random() * 3) }, () => pickFrom(TURNS, random));
    if (program[program.length - 1] !== 'go' || turnsTwice(program)) return null;
    const rows = carve(walk(program, face), .4, random);
    if (!rows) return null;
    const draft = { rows, slots: MAX_SLOTS, face, say: '지렁이가 보는 쪽을 잘 봐. 돌면서 별까지 가 보자!' };
    return turnAnswers(named('turn', 0, draft)).every(answer => answer.length > 2 && answer.some(card => card !== 'go')) ? draft : null;
  },
  spin(random) {
    const face = pickFrom(DIRS, random);
    const slots = 2 + Math.floor(random() * 3);
    const program = Array.from({ length: slots }, () => pickFrom(TURNS, random));
    // 묶음을 한 번 넘게, 다섯 번 안에 되풀이한다. 마지막 바퀴는 별에서 멈춘다.
    const steps = slots + 1 + Math.floor(random() * slots * 3);
    const all = Array.from({ length: steps }, (_, i) => program[i % slots]);
    if (all[steps - 1] !== 'go' || turnsTwice(all)) return null;
    const dirs = walk(all, face);
    const rows = dirs.length > 2 ? carve(dirs, .6, random) : null;
    if (!rows) return null;
    const draft = { rows, slots, repeat: 'all' as const, face, say: `카드 ${COUNT[slots]} 장을 되풀이해서 별까지 가 보자!` };
    return solutions(named('spin', 0, draft)).every(plan => plan.loops > 1 && plan.program.some(card => card !== 'go')) ? draft : null;
  },
};

/** 찾아 둔 답을 이름으로 기억하므로(answers.ts, repeat.ts), 답이 달라지는 것은 모두 이름에 넣는다. */
const named = (mix: Mix, number: number, draft: Draft): Level => ({ id: `new-${mix}${draft.slots}-${number}-${draft.face ?? ''}-${mapId(draft.rows)}`, stage: 'new', ...draft });

/** 배운 카드로 푸는 깜짝 문제. 끝내 못 만들면 null이고, 그때는 화살표 길을 낸다. */
export function mixedLevel(mix: Mix, number: number, random: Random = Math.random): Level | null {
  for (let i = 0; i < 3000; i++) {
    const draft = DRAFT[mix](random);
    if (draft) return named(mix, number, draft);
  }
  return null;
}
