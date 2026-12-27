import { runProgram, same, startOf, type Pos } from './engine';
import type { Level } from './levels';
import { STEP_WORDS } from './puzzle';

/** 맞혀 보기: 놓인 카드를 읽고, 지렁이가 도착할 칸에 별을 놓는다. */
export interface GuessState {
  level: Level;
  /** 카드대로 가는 길. 마지막 칸이 답이다. */
  path: readonly Pos[];
  star: Pos | null;
  phase: 'pick' | 'running' | 'missed' | 'won';
  frame: number;
  /** 한 칸씩 보는 중. */
  manual: boolean;
  say: string;
}
export type GuessAction = { type: 'star'; at: Pos } | { type: 'go' | 'tick' | 'step' | 'stop' };

export const initGuess = (level: Level): GuessState => ({ level, path: runProgram(level.rows, level.given ?? []).path, star: null, phase: 'pick', frame: 0, manual: false, say: level.say });

export function guessReducer(state: GuessState, action: GuessAction): GuessState {
  const { path, star, phase, frame, level } = state;
  if (phase === 'won') return state;
  if (action.type === 'step') return phase === 'running' && frame > 0 ? guessReducer({ ...state, manual: true, say: STEP_WORDS }, { type: 'tick' }) : state;
  if (action.type === 'tick') {
    if (phase !== 'running' || !star) return state;
    if (frame < path.length - 1) return { ...state, frame: frame + 1 };
    if (same(star, path[frame])) return { ...state, phase: 'won', say: '딱 맞혔어! 별을 먹었어!' };
    const passed = path.some(at => same(at, star));
    return { ...state, phase: 'missed', say: `${passed ? '앗, 별을 지나쳤어.' : '아하, 여기까지 왔네.'} 별을 옮겨 볼까?` };
  }
  if (action.type === 'stop') {
    // 출발을 두 번 누르면 둘째 누름이 같은 자리의 멈춤에 닿는다. 첫걸음 전에는 받지 않는다.
    return phase === 'running' && frame > 0 ? { ...state, phase: 'pick', frame: 0, say: level.say } : state;
  }
  if (phase === 'running') return state;
  if (action.type !== 'star') return star ? { ...state, phase: 'running', frame: 0, manual: false, say: '출발!' } : { ...state, say: '먼저 별을 놓을 칸을 눌러 봐!' };
  if (same(action.at, startOf(level.rows))) return { ...state, say: '여기는 지렁이가 나오는 곳이야. 다른 칸을 눌러 봐.' };
  return { ...state, star: action.at, phase: 'pick', frame: 0, say: '좋아! 이제 출발을 눌러 봐.' };
}
