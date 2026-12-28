import { DIRS, startOf, wins, type Card, type Cards, type Dir, type Program } from './engine';
import { shortest, type Hint } from './hint';
import type { Level } from './levels';
import { runTurns, TURNS } from './turns';

/** 카드 한 장, 또는 카드 묶음을 되풀이할 수 있는 가장 큰 수. */
export const MAX_TIMES = 5;

/** 놓은 카드와 되풀이 수. 되풀이가 없는 문제에서는 모두 1이다. */
export interface Plan { program: Cards; times: readonly number[]; loops: number }
/** 실제로 실행되는 한 걸음이 몇 번째 카드의 몇 번째, 몇 바퀴째인지. */
export interface Use {
  card: number; nth: number; loop: number;
  /** 내 카드 문제에서만: 갈 순서의 몇 번째 카드, 내 카드 속의 몇 번째, 실제로 간 방향. */
  main?: number; inside?: number; dir?: Dir | null;
  /** 돌기 문제에서만: 이 걸음 뒤에 보는 각도, 제자리에서 돌기만 했는지. */
  angle?: number; turned?: boolean;
  /** 길 찾기 문제에서만: 앞이 막히지 않아서 아무것도 하지 않고 지나간 카드. */
  passed?: boolean;
}

export function unroll({ program, times, loops }: Plan): Use[] {
  const uses: Use[] = [];
  for (let loop = 1; loop <= loops; loop++) {
    for (let card = 0; card < program.length; card++) {
      for (let nth = 1; nth <= times[card]; nth++) uses.push({ card, nth, loop });
    }
  }
  return uses;
}
export const flatten = (plan: Plan): Program => unroll(plan).map(use => plan.program[use.card] as Dir | null);

/** 되풀이해서 별까지 가는지. 빙글빙글 문제는 보는 쪽을 따라간다. */
export const repeatWins = (level: Level, plan: Plan) => (level.face ? runTurns(level, plan.program, plan.loops).result.end.kind === 'win' : wins(level.rows, flatten(plan)));

const answers = new Map<string, Plan[]>();
/** 풀리는 카드 묶음을 모두 찾아 둔다. 칸이 적어서 다 해 봐도 금방이다. */
export function solutions(level: Level): Plan[] {
  const known = answers.get(level.id);
  if (known) return known;
  if (level.slots > 3 && !level.face) {
    // 다 해 보기에는 너무 많다. 길이 한 갈래이므로 이어지는 같은 방향을 한 장으로 묶은 것이 유일한 답이다.
    const program: Dir[] = [], times: number[] = [];
    for (const dir of shortest(level.rows, startOf(level.rows)) ?? []) {
      if (program[program.length - 1] === dir) times[times.length - 1]++;
      else { program.push(dir); times.push(1); }
    }
    const only = [{ program, times, loops: 1 }];
    answers.set(level.id, only);
    return only;
  }
  const counts = Array.from({ length: MAX_TIMES }, (_, i) => i + 1);
  // 빙글빙글 문제는 카드가 세 가지뿐이라 네 장까지도 금방이다.
  const cards = (level.face ? TURNS : DIRS).flatMap((dir: Card) => (level.repeat === 'card' ? counts : [1]).map(n => ({ dir, n })));
  const found: Plan[] = [];
  let lists: (typeof cards)[] = [[]];
  for (let size = 1; size <= level.slots; size++) {
    lists = lists.flatMap(list => cards.map(card => [...list, card]));
    for (const list of lists) {
      const program = list.map(card => card.dir), times = list.map(card => card.n);
      for (const loops of level.repeat === 'all' ? counts : [1]) {
        const plan = { program, times, loops };
        if (!repeatWins(level, plan)) continue;
        found.push(plan);
        break;
      }
    }
  }
  answers.set(level.id, found);
  return found;
}

/** 지금 카드를 답으로 바꾸려면 몇 번 눌러야 하는지. 바퀴 수는 넘쳐도 별에서 멈추므로 모자란 만큼만 센다. */
function distance(from: Plan, to: Plan): number {
  let sum = Math.max(0, to.loops - from.loops);
  for (let i = 0; i < Math.max(from.program.length, to.program.length); i++) {
    if (i >= from.program.length) sum += to.times[i];
    else if (i >= to.program.length) sum += from.times[i];
    else sum += Number(from.program[i] !== to.program[i]) + Math.abs(from.times[i] - to.times[i]);
  }
  return sum;
}

/** 가장 가까운 답을 골라, 앞에서부터 처음 다른 곳 하나를 알려 준다. 따라 하면 거리가 꼭 1씩 줄어든다. */
export function findRepeatHint(level: Level, plan: Plan): Hint | null {
  let best: Plan | null = null;
  for (const answer of solutions(level)) if (!best || distance(plan, answer) < distance(plan, best)) best = answer;
  if (!best || distance(plan, best) === 0) return null;
  const { program, times } = plan;
  for (let i = 0; i < best.program.length; i++) {
    const need = best.program[i]!;
    if (i >= program.length) return { kind: 'add', index: i, need };
    if (program[i] !== need) return { kind: 'replace', index: i, need };
    if (times[i] !== best.times[i]) return { kind: times[i] < best.times[i] ? 'more' : 'less', index: i };
  }
  if (program.length > best.program.length) {
    const index = program.length - 1;
    return { kind: times[index] > 1 ? 'less' : 'remove', index };
  }
  return { kind: 'more', index: null };
}
