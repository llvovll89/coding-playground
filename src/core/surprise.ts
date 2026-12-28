import { mapId, MAP_SIZE } from './custom';
import { DIRS, MAX_SLOTS, move, same, startOf, type Dir, type MapRows, type Pos, type Turn } from './engine';
import { shortest } from './hint';
import type { Level, Stage } from './levels';
import { isStageDone, type Progress } from './progress';
import { solutions } from './repeat';
import { facing, runTurns, startAngle, turnAnswers, TURNS } from './turns';

/** 화살표 길에 섞어 내는 깜짝 문제. 이름은 그 카드를 배우는 단계와 같다. */
export const MIXES = ['loop', 'turn', 'spin', 'until', 'sense'] as const satisfies readonly Stage[];
export type Mix = (typeof MIXES)[number];

/** 이번에 낼 종류. 다 푼 단계의 카드만 차례로 섞는다. mix가 null이면 화살표 길이다. round는 종류를 몇 바퀴 돌았는지로, 같은 종류끼리 배경과 말을 바꿀 때 쓴다. */
export function mixFor(number: number, progress: Progress): { mix: Mix | null; round: number } {
  const kinds = [null, ...MIXES.filter(mix => isStageDone(mix, progress))];
  return { mix: kinds[number % kinds.length], round: Math.floor(number / kinds.length) };
}

/** 별까지 저절로 되풀이하는 문제는 길이 길어야 몇 번인지 안 세는 뜻이 산다. */
const BIG = 5;
const emptyRows = (size: number): MapRows => Array.from({ length: size }, () => '.'.repeat(size));
type Random = () => number;
const pickFrom = <T,>(list: readonly T[], random: Random) => list[Math.floor(random() * list.length)];

/** 이 걸음대로 가면 별에 닿는 지도. 밖으로 나가거나 지나온 칸을 다시 밟으면 null. 나머지 칸은 wall만큼 막는다. */
function carve(dirs: readonly Dir[], wall: number, random: Random, size = MAP_SIZE): MapRows | null {
  const empty = emptyRows(size);
  const path: Pos[] = [{ r: Math.floor(random() * size), c: Math.floor(random() * size) }];
  for (const dir of dirs) {
    const to = move(empty, path[path.length - 1], dir);
    if (!to || path.some(at => same(at, to))) return null;
    path.push(to);
  }
  return empty.map((row, r) => [...row].map((_, c) => {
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
type Draft = Pick<Level, 'rows' | 'slots' | 'repeat' | 'face' | 'until' | 'sense' | 'say'>;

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
  until(random) {
    const face = pickFrom(DIRS, random);
    // 두 장으로는 한 칸짜리 네모만 맴돈다.
    const slots = 3 + Math.floor(random() * 2);
    const program = Array.from({ length: slots }, () => pickFrom(TURNS, random));
    // 세 바퀴째나 그 뒤에 별에 닿는다. 두 바퀴면 빙글빙글 문제와 다를 것이 없다.
    const steps = slots * 2 + 1 + Math.floor(random() * slots * 3);
    const all = Array.from({ length: steps }, (_, i) => program[i % slots]);
    if (all[steps - 1] !== 'go' || turnsTwice(all)) return null;
    const rows = carve(walk(all, face), .7, random, BIG);
    if (!rows) return null;
    const draft = { rows, slots, until: true, face, say: `카드 ${COUNT[slots]} 장이면 돼. 별까지 저절로 되풀이해!` };
    const level = named('until', 0, draft);
    return turnAnswers(level).every(answer => answer.length === slots && answer.some(card => card !== 'go') && runTurns(level, answer).uses.at(-1)!.loop > 2) ? draft : null;
  },
  sense(random) {
    const face = pickFrom(DIRS, random);
    const steps: Turn[] = [];
    let corners = 0;
    for (let part = 0, parts = 3 + Math.floor(random() * 2); part < parts; part++) {
      // 가끔은 처음부터 앞이 막혀 있다.
      if (part || random() < .25) { steps.push(pickFrom(['turnL', 'turnR'], random)); corners++; }
      steps.push(...Array.from({ length: 1 + Math.floor(random() * 4) }, () => 'go' as const));
    }
    // 너무 짧으면 규칙이 필요 없고, 너무 길면 보고 있기 지루하다.
    const far = steps.length - corners;
    if (far < 5 || far > 10) return null;
    // 모퉁이마다 앞이 막히도록 외길로 만든다. 길끼리 붙어서 지름길이 생기면 버린다.
    const rows = carve(walk(steps, face), 1, random, BIG);
    if (!rows || shortest(rows, startOf(rows))!.length !== far) return null;
    const draft = { rows, slots: 4, until: true, sense: true, face, say: '' };
    const slots = turnAnswers(named('sense', 0, draft))[0]?.length;
    return slots ? { ...draft, slots, say: `막힐 때만 돌면서 별까지 가 보자. 카드는 ${COUNT[slots]} 장!` } : null;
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
