import { changeLine, runCode, valueOf, type Code, type CodeLine } from './code';
import type { Dir, MapRows } from './engine';

/** 빈 화면에 코드를 한 줄씩 놓아 푸는 문제. code는 예시 답이고, 이것과 달라도 별까지 가면 맞다. 줄은 예시 답의 수만큼만 놓을 수 있어서, 되풀이를 배우는 문제는 for 없이 풀리지 않는다. */
export interface Write {
  id: string; rows: MapRows; code: Code;
  /** for와 '밖으로'를 쓰는 문제. */
  loops: boolean;
  say: string;
}

const go = (dir: Dir, depth = 0): CodeLine => ({ kind: 'go', dir, depth });
const loop = (times: number, depth = 0): CodeLine => ({ kind: 'loop', times, depth });

/** 새 문제는 맨 뒤에 더한다. 배울 것을 꼭 써야 풀리는지는 테스트가 확인한다. */
export const WRITES: readonly Write[] = [
  { id: 'write-1', loops: false, rows: ['..*', '.##', 'S##'], code: [go('up'), go('up'), go('right'), go('right')], say: '이번에는 네가 코드를 쓰는 거야! 아래에서 골라 한 줄씩 놓아 봐.' },
  { id: 'write-2', loops: false, rows: ['S.##', '#..#', '##.*'], code: [go('right'), go('down'), go('right'), go('down'), go('right')], say: '계단이야. 다섯 줄로 별까지 보내 봐!' },
  { id: 'write-3', loops: true, rows: ['S....*'], code: [loop(5), go('right', 1)], say: '두 줄만 쓸 수 있어. for를 놓고, 숫자를 눌러서 바꿔 봐!' },
  { id: 'write-4', loops: true, rows: ['S###', '..##', '#..#', '##.*'], code: [loop(3), go('down', 1), go('right', 1)], say: '세 줄 안에 써 봐! 되풀이 안에 두 줄을 넣을 수 있어.' },
  { id: 'write-5', loops: true, rows: ['S...', '###.', '###.', '###*'], code: [loop(3), go('right', 1), loop(3), go('down', 1)], say: '되풀이가 두 번 필요해. ‘밖으로’를 누르면 되풀이가 끝나!' },
  { id: 'write-6', loops: true, rows: ['S...', '###*'], code: [loop(3), go('right', 1), go('down')], say: '되풀이가 끝나고 한 번만 할 일이 있어. ‘밖으로’를 눌러 봐.' },
  { id: 'write-7', loops: true, rows: ['S.##', '#..#', '##.#', '##*#'], code: [loop(2), go('right', 1), go('down', 1), go('down')], say: '계단을 내려와서 한 칸 더! 무엇을 밖에 놓을까?' },
  { id: 'write-8', loops: true, rows: ['S...###', '###....', '######*'], code: [loop(2), loop(3, 1), go('right', 2), go('down', 1)], say: '되풀이 속에 되풀이를 넣을 수 있어! 똑같은 모양이 두 번 보이니?' },
];

export type Piece = Dir | 'loop';
export type Press = Piece | 'out' | 'remove' | 'go';
/** for 속의 for까지만 놓는다. */
const MAX_DEPTH = 2;

export interface WriteState {
  write: Write;
  code: Code;
  /** 다음 줄이 놓일 깊이. */
  depth: number;
  /** 방금 값을 바꾼 줄. 잇달아 누르는 동안 코드 칸이 넘어가 다른 줄이 눌리지 않게 한다. */
  touched: number | null;
  phase: 'edit' | 'running' | 'missed' | 'won';
  frame: number;
  misses: number;
  say: string;
}
export type WriteAction = { type: 'put'; piece: Piece } | { type: 'change'; line: number } | { type: 'out' | 'remove' | 'go' | 'tick' | 'stop' };

export const initWrite = (write: Write): WriteState => ({ write, code: [], depth: 0, touched: null, phase: 'edit', frame: 0, misses: 0, say: write.say });

export const isFull = ({ write, code }: Pick<WriteState, 'write' | 'code'>) => code.length >= write.code.length;
/** 마지막 줄에 바로 이어지는 깊이. for 다음은 그 안이다. */
const following = (code: Code) => { const last = code[code.length - 1]; return !last ? 0 : last.kind === 'loop' ? last.depth + 1 : last.depth; };
const openLoop = (code: Code) => code[code.length - 1]?.kind === 'loop';

/** 지금 누를 수 없는 까닭. 누를 수 있으면 null. */
export function whyNot(state: WriteState, press: Press): string | null {
  const { write, code, depth } = state;
  if (press === 'go') return !code.length ? '먼저 아래에서 하나 골라 봐!' : openLoop(code) ? '되풀이 안에 할 일을 넣어 줘!' : null;
  if (press === 'remove') return code.length ? null : '아직 놓은 줄이 없어.';
  if (isFull(state)) return '줄이 꽉 찼어! 실행하거나 빼기를 눌러 봐.';
  if (press === 'out') return openLoop(code) ? '되풀이 안에 할 일을 먼저 넣어 줘!' : depth ? null : '벌써 맨 바깥이야.';
  if (press !== 'loop') return null;
  if (depth >= MAX_DEPTH) return '더 안으로는 못 들어가.';
  return code.length === write.code.length - 1 ? '안에 넣을 자리가 없어. 빼기를 눌러 봐.' : null;
}

/** 예시 답과 처음 달라지는 곳에서 눌러야 할 것. 값만 다르면 그 줄(line), 아니면 단추(press)다. */
function nextPress({ write, code, depth }: WriteState): { line: number | null; press: Press | null } {
  const press = (press: Press) => ({ line: null, press });
  const off = code.findIndex((line, i) => { const right = write.code[i]; return line.kind !== right.kind || line.depth !== right.depth || valueOf(line) !== valueOf(right); });
  if (off >= 0) return code[off].kind === write.code[off].kind && code[off].depth === write.code[off].depth ? { line: off, press: null } : press('remove');
  const next = write.code[code.length];
  if (!next) return press('go');
  if (depth !== next.depth) return press(depth > next.depth ? 'out' : 'remove');
  return press(next.kind === 'go' ? next.dir : 'loop');
}
/** 세 번 틀리면 눌러야 할 것이 반짝인다. 반짝이는 것만 따라 누르면 풀린다. */
export function writeHint(state: WriteState): { line: number | null; press: Press | null } {
  return state.misses < 3 || state.phase === 'running' || state.phase === 'won' ? { line: null, press: null } : nextPress(state);
}

/** 작은 화면에서 고치는 동안 보여 줄 줄. 값을 바꾸는 중이면 그 줄, 다음은 반짝이는 줄, 아니면 놓을 자리(꽉 찼으면 마지막 줄)다. */
export const lineInView = (state: WriteState) => state.touched ?? writeHint(state).line ?? (isFull(state) ? state.code.length - 1 : state.code.length);

const GLOW = '반짝이는 것을 눌러 봐!';
function missWords(state: WriteState, bumped: boolean): string {
  const { code, misses } = state;
  const why = bumped ? '쿵! 막혔어.' : '별까지 못 갔어.';
  if (misses > 2) return `${why} ${GLOW}`;
  if (misses < 2) return `${why} 코드를 고쳐 볼까?`;
  const { line, press } = nextPress(state);
  if (line !== null) return `${why} ${code[line].kind === 'loop' ? '몇 번 되풀이할지 숫자를 잘 봐.' : `${line + 1}째 줄이 어느 쪽인지 잘 봐.`}`;
  if (press === 'out') return `${why} ‘밖으로’를 누르고 할 일이 더 있어.`;
  if (press === 'remove') return `${why} 빼고 다시 놓아 볼까?`;
  return `${why} 할 일이 더 남았어.`;
}
/** 고치는 동안의 말. 처음 보는 자리가 생겼을 때만 새로 말한다. */
function editWords(state: WriteState): string {
  if (state.misses > 2) return GLOW;
  if (openLoop(state.code)) return '이제 되풀이할 일을 놓아 봐!';
  if (state.depth < following(state.code)) return '이제 되풀이 밖이야. 여기 놓으면 되풀이가 끝나고 해!';
  return isFull(state) ? '다 놓았어! 실행을 눌러 봐.' : state.write.say;
}

export function writeReducer(state: WriteState, action: WriteAction): WriteState {
  const { write, code, depth, phase, frame } = state;
  if (phase === 'won') return state;
  if (phase === 'running') {
    // 실행을 두 번 누르면 둘째 누름이 같은 자리의 멈춤에 닿는다. 첫걸음 전에는 받지 않는다.
    if (action.type === 'stop') return frame ? edited({}) : state;
    if (action.type !== 'tick') return state;
    const { steps, end } = runCode(write.rows, code);
    if (frame < steps.length) return { ...state, frame: frame + 1 };
    if (end === 'win') return { ...state, phase: 'won', say: '네가 쓴 코드로 별까지 갔어!' };
    const missed: WriteState = { ...state, phase: 'missed', misses: state.misses + 1 };
    return { ...missed, say: missWords(missed, end === 'bump') };
  }
  function edited(patch: Partial<Pick<WriteState, 'code' | 'depth' | 'touched'>>): WriteState {
    const next: WriteState = { ...state, touched: null, ...patch, phase: 'edit', frame: 0 };
    return { ...next, say: editWords(next) };
  }
  if (action.type === 'tick' || action.type === 'stop') return state;
  if (action.type === 'change') return edited({ code: changeLine(code, action.line), touched: action.line });
  if (action.type === 'put' && action.piece === 'loop' && !write.loops) return state;
  const why = whyNot(state, action.type === 'put' ? action.piece : action.type);
  if (why) return { ...state, say: why };
  switch (action.type) {
    case 'put': return action.piece === 'loop' ? edited({ code: [...code, loop(2, depth)], depth: depth + 1 }) : edited({ code: [...code, go(action.piece, depth)] });
    case 'out': return edited({ depth: depth - 1 });
    // 밖으로 나와 있으면 줄은 두고 자리만 되돌린다. 누른 차례를 기억하지 않아도 줄을 뜻밖에 잃지 않는다.
    case 'remove': return depth < following(code) ? edited({ depth: depth + 1 }) : edited({ code: code.slice(0, -1), depth: code[code.length - 1].depth });
    case 'go': return { ...state, phase: 'running', frame: 0, say: '빛나는 줄을 잘 봐!' };
  }
}
