import { DIR_NAME, DIRS, runProgram, type Dir, type MapRows, type RunResult } from './engine';
import type { Level, Stage } from './levels';
import { MAX_TIMES, type Plan } from './repeat';

/** 놓은 카드를 파이썬으로 쓴 것의 한 덩어리. times가 있으면 for로 되풀이하고, null이면 dirs를 그냥 한 줄씩 쓴다. */
export interface Chunk { times: number | null; dirs: readonly Dir[] }
export type Code = readonly Chunk[];
/** 코드 한 줄. at이 null이면 for가 있는 줄이고, 아니면 그 덩어리의 몇 번째 명령인지다. */
export interface CodeLine { chunk: number; at: number | null }
/** 실제로 간 한 걸음이 어느 줄의 몇 번째 되풀이인지. */
export interface CodeStep { chunk: number; at: number; nth: number; dir: Dir }

/** 진짜 코드를 보여 주는 단계. 새 문법이 필요한 단계는 아직 글로만 보여 준다(blocks.ts). */
export const hasCode = ({ stage }: Pick<Level, 'stage'>) => stage === 'seq' || stage === 'loop';

/** 단계에서 배운 것을 코딩에서 부르는 이름. 상장을 받을 때 한 번 알려 준다. */
export const CODING_WORD: Partial<Record<Stage, { name: string; what: string; say: string }>> = {
  seq: { name: '순차', what: '차례대로 하기', say: '차례대로 하는 걸 코딩에서는 ‘순차’라고 해.' },
  loop: { name: '반복', what: '되풀이하기', say: '되풀이하는 걸 코딩에서는 ‘반복’이라고 해.' },
};

/** 한 번만 하는 것에는 for를 쓰지 않는다. */
export function toCode({ program, times, loops }: Plan): Code {
  const dirs = program as readonly Dir[]; // 다 푼 순서·반복 문제에는 빈칸도 다른 카드도 없다
  return loops > 1 ? [{ times: loops, dirs }] : dirs.map((dir, i) => ({ times: times[i] > 1 ? times[i] : null, dirs: [dir] }));
}

export const linesOf = (code: Code): CodeLine[] => code.flatMap(({ times, dirs }, chunk) => [...(times === null ? [] : [{ chunk, at: null }]), ...dirs.map((_, at) => ({ chunk, at }))]);

/** 파이썬 글 그대로. 명령은 카드 이름과 같아서 아이가 아는 낱말이다. 파이썬은 한글 이름도 쓸 수 있다. */
export const pythonOf = (code: Code) => linesOf(code).map(({ chunk, at }) => {
  const { times, dirs } = code[chunk];
  return at === null ? `for i in range(${times}):` : `${times === null ? '' : '    '}${DIR_NAME[dirs[at]]}()`;
}).join('\n');

const TOWARD: Record<Dir, string> = { up: '위로', down: '아래로', left: '왼쪽으로', right: '오른쪽으로' };
/** 코드를 모르는 어른도 소리 내어 읽어 주면 되도록, 줄마다 옆에 붙이는 우리말. 지렁이에게 시키는 말로 쓴다. */
export function meaningOf(code: Code, { chunk, at }: CodeLine): string {
  const { times, dirs } = code[chunk];
  return at === null ? `${times}번 되풀이해!` : `${TOWARD[dirs[at]]} 한 칸 가!`;
}

export function runCode(rows: MapRows, code: Code): { result: RunResult; steps: CodeStep[] } {
  const steps = code.flatMap(({ times, dirs }, chunk) => Array.from({ length: times ?? 1 }, (_, i) => dirs.map((dir, at) => ({ chunk, at, nth: i + 1, dir }))).flat());
  return { result: runProgram(rows, steps.map(step => step.dir)), steps };
}

const CLOCKWISE: readonly Dir[] = ['up', 'right', 'down', 'left'];
/** 글자를 치지 않고 누르기만 해서 고친다. 숫자는 하나씩 커지다가 1로, 방향은 시계 방향으로 돌아온다. */
export const changeLine = (code: Code, line: CodeLine): Code => code.map((chunk, i) => {
  if (i !== line.chunk) return chunk;
  if (line.at === null) return { ...chunk, times: chunk.times! % MAX_TIMES + 1 };
  return { ...chunk, dirs: chunk.dirs.map((dir, at) => (at === line.at ? CLOCKWISE[(CLOCKWISE.indexOf(dir) + 1) % DIRS.length] : dir)) };
});

export const CODE_WORDS = {
  first: '지렁이한테 시키는 말이야. 실행을 눌러 봐!',
  running: '빛나는 줄을 잘 봐!',
  changed: '코드가 바뀌었어! 실행을 눌러 봐.',
} as const;
/** 끝난 뒤의 말. 고쳐 보는 놀이라서 틀렸다고 하지 않는다. */
export function codeEndWords({ result: { path, end }, steps }: ReturnType<typeof runCode>): string {
  if (end.kind === 'win') return path.length <= steps.length ? '별에 닿아서 여기서 멈췄어!' : '코드대로 별까지 갔어! 색깔 글자를 눌러서 바꿔 봐.';
  return end.kind === 'bump' ? '쿵! 코드대로 갔더니 막혔어. 또 바꿔 볼까?' : '코드대로 갔더니 여기야. 또 바꿔 볼까?';
}

/** 코드가 무엇인지 풀어 주는 장. 카드가 코드가 되고(card), 되풀이를 쓰고(loop), 왜 움직이는지(why) 본 뒤에 어른이 읽을 것(adult)이 나온다. */
export type StoryPage = { say: string } & (
  | { id: 'card'; dir: Dir }
  | { id: 'loop' | 'why'; rows: readonly { code: string; what: string }[] }
  | { id: 'adult'; ask: string });
export type StoryId = StoryPage['id'];
export const STORY_IDS: readonly StoryId[] = ['card', 'loop', 'why', 'adult'];

/** 명령을 부르면 컴퓨터가 하는 일. 파이썬으로 그려도 되는 모양이다. */
const INSIDE: Record<Dir, string> = { up: '지렁이.y += 1', down: '지렁이.y -= 1', left: '지렁이.x -= 1', right: '지렁이.x += 1' };

/** 지금 화면에 있는 코드로 설명한다. 되풀이가 없는 코드에서는 되풀이를 말하지 않는다. */
export function storyOf(code: Code): StoryPage[] {
  const { dirs: [dir] } = code[0];
  const loop = code.find(({ times }) => times !== null);
  return [
    { id: 'card', dir, say: '카드를 놓는 대신 글로 시키는 거야. 이게 코딩이야!' },
    ...(loop ? [{ id: 'loop' as const, say: '똑같은 말을 여러 번 쓰지 않아도 돼. 숫자만 잘 봐!', rows: [
      { code: `for i in range(${loop.times}):`, what: `아래 줄을 ${loop.times}번 되풀이해!` },
      { code: `    ${DIR_NAME[loop.dirs[0]]}()`, what: '안으로 들어간 줄만 되풀이하는 거야' },
    ] }] : []),
    { id: 'why', say: `컴퓨터는 ‘${DIR_NAME[dir]}’ 카드를 몰라. 그래서 뜻을 미리 적어 둬. 이게 ‘함수’야!`, rows: [
      { code: `def ${DIR_NAME[dir]}():`, what: '이 말을 들으면' },
      { code: `    ${INSIDE[dir]}`, what: `지렁이를 ${TOWARD[dir]} 한 칸 옮겨!` },
    ] },
    { id: 'adult', say: '이건 어른이 읽는 거야. 옆에 있는 어른에게 보여 줘!', ask: loop ? '“숫자를 바꾸면 지렁이가 어디까지 갈까?”' : '“이 글자를 바꾸면 지렁이가 어디로 갈까?”' },
  ];
}
