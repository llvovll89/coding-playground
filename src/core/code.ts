import { applesLeft, applesOf, DIR_NAME, DIRS, move, same, starOf, startOf, type Dir, type MapRows, type Pos, type RunEnd, type Turn } from './engine';
import type { Level, Stage } from './levels';
import { mineRows } from './mine';
import { MAX_TIMES, type Plan } from './repeat';
import { isFlower, type Flower } from './rules';
import { facing, startAngle } from './turns';

/** 돌기 단계에서 시키는 일. 누를 때 바뀌는 차례대로다. '막히면' 카드는 if 한 줄과 돌기 한 줄로 나눠 쓴다. */
const ACTS = ['go', 'turnL', 'turnR'] as const satisfies readonly Turn[];
export type Act = (typeof ACTS)[number];
export const isAct = (value: unknown): value is Act => ACTS.includes(value as Act);
/** 파이썬 이름에는 빈칸을 쓸 수 없어서 카드 이름을 붙여 쓴다. */
export const ACT_CODE: Record<Act, string> = { go: '앞으로', turnL: '왼쪽돌기', turnR: '오른쪽돌기' };

/**
 * 놓은 카드를 파이썬으로 쓴 것의 한 줄. depth는 안으로 들어간 만큼이고, 되풀이·조건·내 카드의 속은 바로 아래에 이어지는 더 깊은 줄들이다.
 * go 한 칸 가기, loop 몇 번 되풀이, def 내 카드의 뜻, call 내 카드 하기, look 보는 쪽 바꾸기, ahead 보는 쪽으로 가기, until 별까지 되풀이, if 꽃을 만났을 때,
 * act 돌기 단계의 카드(앞으로 가거나 제자리에서 돌기), wall 앞이 막혔을 때.
 */
export type CodeLine =
  | { depth: number; kind: 'go'; dir: Dir }
  | { depth: number; kind: 'look'; dir: Dir }
  | { depth: number; kind: 'loop'; times: number }
  | { depth: number; kind: 'if'; flower: Flower }
  | { depth: number; kind: 'act'; card: Act }
  /** apples는 사과가 있는 길이라, 다 먹어야 별을 먹는다는 뜻이다. */
  | { depth: number; kind: 'until'; apples?: boolean }
  | { depth: number; kind: 'def' | 'call' | 'ahead' | 'wall' };
export type Code = readonly CodeLine[];

/** 진짜 코드를 보여 주는 단계. 맞혀 보기는 카드를 놓지 않아서 없고, 내 길과 깜짝 문제는 글로 보여 준다(blocks.ts). */
const CODE_STAGES: readonly Level['stage'][] = ['seq', 'apple', 'fix', 'loop', 'draw', 'rule', 'card', 'turn', 'spin', 'until', 'sense'];
export const hasCode = ({ stage }: Pick<Level, 'stage'>) => CODE_STAGES.includes(stage);

/** 단계에서 배운 것을 코딩에서 부르는 이름. 상장을 받을 때 한 번 알려 준다. */
export const CODING_WORD: Partial<Record<Stage, { name: string; what: string; say: string }>> = {
  seq: { name: '순차', what: '차례대로 하기', say: '차례대로 하는 걸 코딩에서는 ‘순차’라고 해.' },
  fix: { name: '디버깅', what: '틀린 곳을 찾아 고치기', say: '틀린 곳을 찾아 고치는 걸 코딩에서는 ‘디버깅’이라고 해.' },
  loop: { name: '반복', what: '되풀이하기', say: '되풀이하는 걸 코딩에서는 ‘반복’이라고 해.' },
  rule: { name: '조건', what: '만약에', say: '‘만약에’를 코딩에서는 ‘조건’이라고 해.' },
  card: { name: '함수', what: '묶어서 이름 붙이기', say: '묶어서 이름 붙인 걸 코딩에서는 ‘함수’라고 해.' },
  until: { name: '조건 반복', what: '될 때까지 되풀이하기', say: '될 때까지 되풀이하는 걸 코딩에서는 ‘조건 반복’이라고 해.' },
  sense: { name: '알고리즘', what: '문제를 푸는 방법', say: '길을 스스로 찾는 방법을 만들었지? 그런 방법을 코딩에서는 ‘알고리즘’이라고 해.' },
};

const go = (dir: Dir, depth = 0): CodeLine => ({ kind: 'go', dir, depth });
const within = (head: CodeLine, inside: Code): Code => [head, ...inside.map(line => ({ ...line, depth: line.depth + 1 }))];
const loop = (times: number, inside: Code) => within({ kind: 'loop', times, depth: 0 }, inside);
const act = (card: Act): CodeLine => ({ kind: 'act', card, depth: 0 });
const turnCode = (card: Turn): Code => (card === 'ifL' || card === 'ifR' ? within({ kind: 'wall', depth: 0 }, [act(card === 'ifL' ? 'turnL' : 'turnR')]) : [act(card)]);

/** 다 푼 카드를 코드로 쓴다. 한 번만 하는 것에는 되풀이를 쓰지 않고, 비워 둔 꽃의 카드는 적지 않는다. */
export function toCode(level: Partial<Pick<Level, 'mine' | 'rules' | 'face' | 'until' | 'rows'>>, { program, times, loops }: Plan): Code {
  if (level.mine) {
    const { main, inside } = mineRows(level.mine, program as readonly (Dir | 'me' | null)[]);
    return [{ kind: 'def', depth: 0 }, ...(inside as readonly Dir[]).map(dir => go(dir, 1)), ...main.map((card): CodeLine => (card === 'me' ? { kind: 'call', depth: 0 } : go(card!)))];
  }
  if (level.face) {
    const inside = (program as readonly Turn[]).flatMap(turnCode);
    if (level.until) return within({ kind: 'until', depth: 0, ...(level.rows && applesOf(level.rows).length > 0 && { apples: true }) }, inside);
    return loops > 1 ? loop(loops, inside) : inside;
  }
  const dirs = program as readonly Dir[];
  if (level.rules) return [
    { kind: 'look', dir: dirs[0], depth: 0 },
    { kind: 'until', depth: 0 },
    ...level.rules.flatMap((flower, i): CodeLine[] => (dirs[i + 1] ? [{ kind: 'if', flower, depth: 1 }, { kind: 'look', dir: dirs[i + 1], depth: 2 }] : [])),
    { kind: 'ahead', depth: 1 },
  ];
  return loops > 1 ? loop(loops, dirs.map(dir => go(dir))) : dirs.flatMap((dir, i) => (times[i] > 1 ? loop(times[i], [go(dir)]) : [go(dir)]));
}

export const FLOWER_CODE: Record<Flower, string> = { r: '빨간꽃', b: '파란꽃', w: '하얀꽃' };
/** 파이썬 글 한 줄. value는 문제에서 비우거나 바꿀 수 있는 글자다. 명령은 카드 이름과 같아서 아이가 아는 낱말이고, 파이썬은 한글 이름도 쓸 수 있다. */
export function partsOf(line: CodeLine): { before: string; value?: string; after?: string } {
  switch (line.kind) {
    case 'go': return { before: '', value: DIR_NAME[line.dir], after: '()' };
    case 'look': return { before: '보기("', value: DIR_NAME[line.dir], after: '")' };
    case 'loop': return { before: 'for i in range(', value: `${line.times}`, after: '):' };
    case 'if': return { before: 'if ', value: FLOWER_CODE[line.flower], after: '():' };
    case 'def': return { before: 'def 내카드():' };
    case 'call': return { before: '내카드()' };
    case 'ahead': return { before: '앞으로()' };
    case 'act': return { before: '', value: ACT_CODE[line.card], after: '()' };
    case 'until': return { before: 'while not 별():' };
    case 'wall': return { before: 'if 막힘():' };
  }
}
export const textOf = (line: CodeLine) => { const { before, value = '', after = '' } = partsOf(line); return `${'    '.repeat(line.depth)}${before}${value}${after}`; };
export const pythonOf = (code: Code) => code.map(textOf).join('\n');

export const TOWARD: Record<Dir, string> = { up: '위로', down: '아래로', left: '왼쪽으로', right: '오른쪽으로' };
const LOOK: Record<Dir, string> = { up: '위쪽을', down: '아래쪽을', left: '왼쪽을', right: '오른쪽을' };
const FLOWER_IS: Record<Flower, string> = { r: '빨간 꽃이면', b: '파란 꽃이면', w: '하얀 꽃이면' };
const ACT_MEANS: Record<Act, string> = { go: '앞으로 한 칸 가!', turnL: '왼쪽으로 돌아!', turnR: '오른쪽으로 돌아!' };
/** 코드를 모르는 어른도 소리 내어 읽어 주면 되도록, 줄마다 옆에 붙이는 우리말. 지렁이에게 시키는 말로 쓴다. */
export function meaningOf(line: CodeLine): string {
  switch (line.kind) {
    case 'go': return `${TOWARD[line.dir]} 한 칸 가!`;
    case 'look': return `${LOOK[line.dir]} 봐!`;
    case 'loop': return `${line.times}번 되풀이해!`;
    case 'if': return `만약 ${FLOWER_IS[line.flower]}`;
    case 'def': return '내 카드의 뜻이야';
    case 'call': return '내 카드 해!';
    case 'ahead': return ACT_MEANS.go;
    case 'act': return ACT_MEANS[line.card];
    case 'until': return line.apples ? '사과 다 먹고 별까지 되풀이해!' : '별까지 되풀이해!';
    case 'wall': return '만약 앞이 막혔으면';
  }
}

/** 실제로 한 일 하나. */
export interface CodeStep {
  /** 지금 하는 줄과, 그 줄을 하게 만든 줄들(되풀이, 조건, 내 카드). */
  line: number; around: readonly number[];
  /** 몇 번 되풀이하는 줄 안이면 몇 번째인지. */
  nth: number;
  /** 가거나 보는 쪽. moves가 아니면 제자리에서 보기만 한다. */
  dir: Dir; moves: boolean;
  /** 이 일을 한 뒤에 보는 각도. 한 바퀴를 넘어도 줄이지 않는다(turns.ts의 facing). */
  angle: number;
  /** 별까지 되풀이하는 줄 안이면 몇 바퀴째인지. */
  lap: number;
  /** 이 일을 한 뒤에 path의 몇 번째 자리에 있는지. */
  at: number;
}
/** nth를 세고 있는 되풀이 줄. 되풀이가 겹치면 가장 안쪽이고, 되풀이 밖이면 null. */
export const countingLoop = (code: Code, { around }: Pick<CodeStep, 'around'>) => [...around].reverse().find(i => code[i].kind === 'loop') ?? null;
export interface CodeRun {
  path: Pos[]; dirs: Dir[]; steps: CodeStep[]; end: RunEnd['kind'];
  /** 별에 닿아서, 남은 줄을 하지 않고 멈췄다. */
  cut: boolean;
  /** end만으로는 알 수 없는 까닭: 한 칸도 가지 않고 맴돌았거나(still), 사과를 남겨서 별을 못 먹었다(apple). */
  miss: 'still' | 'apple' | null;
}

/** 코드를 위에서부터 한 줄씩 실행한다. 문제를 풀 때처럼 사과를 다 먹고 별에 닿으면 멈춘다. 돌기 단계에서는 처음에 보는 쪽(face)을 함께 준다. */
export function runCode(rows: MapRows, code: Code, face: Dir = 'up'): CodeRun {
  const star = starOf(rows);
  const path = [startOf(rows)], dirs: Dir[] = [], steps: CodeStep[] = [], seen = new Set<string>();
  let angle = startAngle(face), lap = 1, end = null as RunEnd['kind'] | null, cut = false;
  const here = () => path[path.length - 1];
  const won = () => same(here(), star) && !applesLeft(rows, path).length;
  /** 이 줄에 딸린 줄들이 끝나는 곳. */
  const after = (line: number) => { let to = line + 1; while (code[to]?.depth > code[line].depth) to++; return to; };

  function act(line: number, around: readonly number[], nth: number, dir: Dir, moves: boolean) {
    if (won()) { end = 'win'; cut = true; return; }
    const to = moves ? move(rows, here(), dir) : null;
    if (to) { path.push(to); dirs.push(dir); }
    steps.push({ line, around, nth, dir, moves, angle, lap, at: path.length - 1 });
    if (moves && !to) end = 'bump';
  }
  function run(from: number, to: number, around: readonly number[], nth: number) {
    for (let i = from; i < to && !end; i = after(i)) {
      const line = code[i], inside = [...around, i];
      if (line.kind === 'go') act(i, around, nth, line.dir, true);
      else if (line.kind === 'act') {
        if (line.card !== 'go' && !won()) angle += line.card === 'turnL' ? -90 : 90;
        act(i, around, nth, facing(angle), line.card === 'go');
      }
      else if (line.kind === 'ahead') {
        // 같은 자리에서 같은 쪽으로 또 가려고 하면 끝없이 맴도는 것이다.
        const now = `${here().r},${here().c},${facing(angle)}`;
        if (seen.has(now)) end = 'round';
        else { seen.add(now); act(i, around, nth, facing(angle), true); }
      }
      else if (line.kind === 'look') { angle = startAngle(line.dir); act(i, around, nth, line.dir, false); }
      else if (line.kind === 'loop') for (let n = 1; n <= line.times && !end; n++) run(i + 1, after(i), inside, n);
      else if (line.kind === 'call') { const def = code.findIndex(({ kind }) => kind === 'def'); run(def + 1, after(def), [...inside, def], nth); }
      else if (line.kind === 'if') { const cell = rows[here().r][here().c]; if (isFlower(cell) && cell === line.flower) run(i + 1, after(i), inside, nth); }
      else if (line.kind === 'wall') { if (!move(rows, here(), facing(angle))) run(i + 1, after(i), inside, nth); }
      else if (line.kind === 'until') {
        // 바퀴를 시작할 때의 모습이 전과 똑같으면, 그 뒤로도 똑같은 길만 돈다.
        const laps = new Set<string>();
        for (lap = 1; !won() && !end; lap++) {
          const now = [here().r, here().c, facing(angle), applesLeft(rows, path).length].join();
          if (laps.has(now)) end = 'round';
          else { laps.add(now); run(i + 1, after(i), inside, nth); }
        }
      }
    }
  }
  run(0, code.length, [], 1);
  const how = end ?? (won() ? 'win' : 'short');
  const miss = how === 'round' && path.length === 1 ? 'still'
    : applesLeft(rows, path).length && (how === 'short' || (how === 'round' && path.some(at => same(at, star)))) ? 'apple' : null;
  return { path, dirs, steps, end: how, cut, miss };
}

/** 줄에서 바꿀 수 있는 것: 되풀이하는 횟수, 방향, 꽃, 돌기 단계의 명령. */
export type CodeValue = number | Dir | Flower | Act;
export const valueOf = (line: CodeLine): CodeValue | null => (line.kind === 'loop' ? line.times : line.kind === 'act' ? line.card : line.kind === 'go' || line.kind === 'look' ? line.dir : line.kind === 'if' ? line.flower : null);
/** 그 줄의 값만 바꾼다. 줄과 맞지 않는 값이면 그대로 둔다. */
export const setValue = (code: Code, index: number, value: CodeValue): Code => code.map((line, i): CodeLine => {
  if (i !== index) return line;
  if (typeof value === 'number') return line.kind === 'loop' ? { ...line, times: value } : line;
  if (isFlower(value)) return line.kind === 'if' ? { ...line, flower: value } : line;
  if (isAct(value)) return line.kind === 'act' ? { ...line, card: value } : line;
  return line.kind === 'go' || line.kind === 'look' ? { ...line, dir: value } : line;
});
/** 눌러서 고칠 수 있는 줄. 꽃은 길에 있는 것이라 바꾸지 않는다. */
export const isChangeable = ({ kind }: CodeLine) => kind === 'loop' || kind === 'go' || kind === 'look' || kind === 'act';

const CLOCKWISE: readonly Dir[] = ['up', 'right', 'down', 'left'];
/** 글자를 치지 않고 누르기만 해서 고친다. 숫자는 하나씩 커지다가 1로, 방향은 시계 방향으로, 돌기 단계의 명령은 앞으로·왼쪽·오른쪽 차례로 돌아온다. */
export const changeLine = (code: Code, index: number): Code => code.map((line, i) => {
  if (i !== index) return line;
  if (line.kind === 'loop') return { ...line, times: line.times % MAX_TIMES + 1 };
  if (line.kind === 'act') return { ...line, card: ACTS[(ACTS.indexOf(line.card) + 1) % ACTS.length] };
  return line.kind === 'go' || line.kind === 'look' ? { ...line, dir: CLOCKWISE[(CLOCKWISE.indexOf(line.dir) + 1) % DIRS.length] } : line;
});

export const CODE_WORDS = {
  first: '지렁이한테 시키는 말이야. 실행을 눌러 봐!',
  running: '빛나는 줄을 잘 봐!',
  changed: '코드가 바뀌었어! 실행을 눌러 봐.',
} as const;
/** 끝난 뒤의 말. 고쳐 보는 놀이라서 틀렸다고 하지 않는다. */
export function codeEndWords({ end, cut, miss }: Pick<CodeRun, 'end' | 'cut' | 'miss'>): string {
  if (end === 'win') return cut ? '별에 닿아서 여기서 멈췄어!' : '코드대로 별까지 갔어! 색깔 글자를 눌러서 바꿔 봐.';
  if (miss) return miss === 'still' ? '제자리에서만 돌고 있어. 또 바꿔 볼까?' : '사과가 아직 남아 있어. 또 바꿔 볼까?';
  if (end === 'round') return '같은 길만 빙빙 돌고 있어. 또 바꿔 볼까?';
  return end === 'bump' ? '쿵! 코드대로 갔더니 막혔어. 또 바꿔 볼까?' : '코드대로 갔더니 여기야. 또 바꿔 볼까?';
}

/**
 * 코드가 무엇인지 풀어 주는 장. 카드가 코드가 되고(card, look), 그 코드에 나온 것(turn, loop, mine, until, if, wall)과 왜 움직이는지(why)를 본 뒤에
 * 어른이 읽을 것(adult)이 나온다. 처음 만나는 장만 저절로 나온다.
 */
export interface CardPage { id: 'card' | 'look'; say: string; card: Dir | 'go'; /** plain은 카드에 없던 글자라 카드 색을 칠하지 않는다. */ parts: readonly { code: string; what: string; plain?: boolean }[] }
export type StoryPage = CardPage
  | { id: 'turn' | 'loop' | 'mine' | 'until' | 'if' | 'wall' | 'why'; say: string; rows: readonly { code: string; what: string }[] }
  | { id: 'adult'; say: string; ask: string };
export type StoryId = StoryPage['id'];
export const STORY_IDS: readonly StoryId[] = ['card', 'look', 'turn', 'loop', 'mine', 'until', 'if', 'wall', 'why', 'adult'];

/** 명령을 부르면 컴퓨터가 하는 일. 파이썬으로 그려도 되는 모양이다. */
const INSIDE: Record<Dir, string> = { up: '지렁이.y += 1', down: '지렁이.y -= 1', left: '지렁이.x -= 1', right: '지렁이.x += 1' };

/** 지금 화면에 있는 코드로 설명한다. 코드에 없는 것은 말하지 않는다. */
export function storyOf(code: Code): StoryPage[] {
  const pages: StoryPage[] = [];
  const first = <K extends CodeLine['kind']>(kind: K) => code.find((line): line is Extract<CodeLine, { kind: K }> => line.kind === kind);
  const at = (kind: CodeLine['kind']) => code.findIndex(line => line.kind === kind);
  const step = first('go'), look = first('look'), times = first('loop'), applesToo = first('until')?.apples;
  /** 그 줄과 바로 아랫줄. 안으로 들어간 모양이 함께 보여야 한다. */
  const pair = (index: number, first: string, second: string) => [{ code: textOf({ ...code[index], depth: 0 }), what: first }, { code: textOf({ ...code[index + 1], depth: 1 }), what: second }];
  const def = at('def'), until = at('until'), when = at('if'), wall = at('wall');
  const acts = code.flatMap(line => (line.kind === 'act' ? [line.card] : [])), turned = acts.find(card => card !== 'go');
  const named = step?.dir ?? (acts.includes('go') ? 'go' : null);
  if (named) pages.push({ id: 'card', card: named, say: '카드를 놓는 대신 글로 시키는 거야. 이게 코딩이야!', parts: [{ code: DIR_NAME[named], what: '시킬 일' }, { code: '()', what: '지금 해!', plain: true }] });
  if (turned) pages.push({ id: 'turn', say: '지렁이는 어느 쪽을 보는지 기억해. 돌면 그게 바뀌어!', rows: [{ code: `${ACT_CODE[turned]}()`, what: `제자리에서 ${ACT_MEANS[turned]}` }, { code: `${ACT_CODE.go}()`, what: '지금 보는 쪽으로 한 칸 가!' }] });
  if (look) pages.push({ id: 'look', card: look.dir, say: '어느 쪽을 볼지도 글로 시킬 수 있어. 이게 코딩이야!', parts: [{ code: '보기', what: '시킬 일', plain: true }, { code: `("${DIR_NAME[look.dir]}")`, what: '어느 쪽?' }] });
  if (times) pages.push({ id: 'loop', say: '똑같은 말을 여러 번 쓰지 않아도 돼. 숫자만 잘 봐!', rows: pair(at('loop'), `아래 줄을 ${times.times}번 되풀이해!`, '안으로 들어간 줄만 되풀이하는 거야') });
  if (def >= 0) pages.push({ id: 'mine', say: '여러 줄을 묶어서 이름을 붙였어. 네가 ‘함수’를 만든 거야!', rows: [{ code: 'def 내카드():', what: '안으로 들어간 줄이 내 카드의 뜻이야' }, { code: '내카드()', what: '적어 둔 것을 모두 해!' }] });
  if (until >= 0) pages.push({ id: 'until', say: '몇 번인지 안 세어도 돼. 별에 닿으면 저절로 멈춰!', rows: [{ code: 'while not 별():', what: `${applesToo ? '사과를 다 먹고 ' : ''}별에 닿을 때까지 아래 줄을 되풀이해!` }, { code: '    앞으로()', what: '앞으로 한 칸 가!' }] });
  if (when >= 0) pages.push({ id: 'if', say: '꽃을 만났을 때만 하는 거야. ‘만약에’랑 똑같지?', rows: pair(when, meaningOf(code[when]), `${meaningOf(code[when + 1])} 그 꽃이 아니면 그냥 지나가`) });
  if (wall >= 0) pages.push({ id: 'wall', say: '길을 몰라도 돼. 앞이 막혔을 때만 돌라고 시킨 거야!', rows: pair(wall, meaningOf(code[wall]), `${meaningOf(code[wall + 1])} 안 막혔으면 그냥 지나가`) });
  if (step) pages.push({ id: 'why', say: `컴퓨터는 ‘${DIR_NAME[step.dir]}’ 카드를 몰라. 그래서 뜻을 미리 적어 둬. 이게 ‘함수’야!`, rows: [
    { code: `def ${DIR_NAME[step.dir]}():`, what: '이 말을 들으면' },
    { code: `    ${INSIDE[step.dir]}`, what: `지렁이를 ${TOWARD[step.dir]} 한 칸 옮겨!` },
  ] });
  const ask = times ? '“숫자를 바꾸면 지렁이가 어디까지 갈까?”' : def >= 0 ? '“내 카드의 뜻을 바꾸면 어떻게 될까?”' : wall >= 0 ? '“지렁이는 언제 돌까?”' : when >= 0 ? '“이 꽃을 만나면 어느 쪽을 보기로 했지?”' : '“이 글자를 바꾸면 지렁이가 어디로 갈까?”';
  pages.push({ id: 'adult', say: '이건 어른이 읽는 거야. 옆에 있는 어른에게 보여 줘!', ask });
  return pages;
}
