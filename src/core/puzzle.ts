import { applesLeft, lastFrame, runProgram, same, starOf, startOf, type Cards, type Card, type Program, type RunResult } from './engine';
import { findHint, shortest, type Hint } from './hint';
import type { Level } from './levels';
import { findMineHint, mineAnswers, runMine } from './mine';
import { findTurnHint, runTurns, turnAnswers } from './turns';
import { findRuleHint, ruleAnswers, runRules } from './rules';
import { findRepeatHint, flatten, MAX_TIMES, solutions, unroll, type Plan, type Use } from './repeat';

/** 문제 하나를 푸는 동안의 상태. 화면은 이 값만 보고 그린다. */
export interface PuzzleState extends Plan {
  level: Level;
  selected: number | null;
  /** 횟수를 바꾸려고 고른 상태. 이때 화살표를 누르면 고른 카드를 바꾸지 않고 새 카드를 놓는다. */
  counting: boolean;
  phase: 'edit' | 'running' | 'failed' | 'won';
  /** 실행 중이거나 실행이 끝난 뒤의 기록. 카드를 고치면 지운다. */
  run: { result: RunResult; uses: readonly Use[]; frame: number } | null;
  /** 한 칸씩 보는 중. 누를 때만 다음 걸음으로 간다. */
  manual: boolean;
  /** 지렁이가 푸는 법을 보여 주는 중. 끝까지 가도 푼 것으로 치지 않는다. */
  demo: boolean;
  fails: number;
  /** 둘이서 할 때 누구 차례인지. 카드를 한 장 놓을 때마다 바뀐다. */
  turn: 0 | 1;
  hint: Hint | null;
  say: string;
}

export type PuzzleAction =
  | { type: 'slot'; index: number }
  | { type: 'card'; dir: Card }
  | { type: 'again' | 'unloop' | 'remove' | 'go' | 'stop' | 'step' | 'tick' | 'reset' | 'show' };

export function initPuzzle(level: Level): PuzzleState {
  return { level, program: level.given ?? [], times: (level.given ?? []).map(() => 1), loops: 1, selected: null, counting: false, phase: 'edit', run: null, manual: false, demo: false, fails: 0, turn: 0, hint: null, say: level.say };
}

const WHAT_HAPPENED = {
  bump: '여기서 쿵! 길이 막혔어.',
  hole: '앗, 여기 카드가 없어.',
  short: '아직 별에 못 갔어.',
  apple: '사과가 아직 남아 있어.',
  round: '같은 길만 빙빙 돌고 있어.',
  still: '제자리에만 있어.',
} as const;

/** 처음엔 스스로 찾게 두고, 2번째는 자리, 3번째는 필요한 카드까지 알려 준다. */
function hintWords(hint: Hint, showCard: boolean): string {
  if (hint.kind === 'remove') return showCard ? '반짝이는 카드는 필요 없어. 빼기를 눌러 봐.' : '반짝이는 카드가 꼭 필요할까?';
  if (hint.kind === 'more') {
    if (showCard) return '또!를 눌러서 늘려 봐.';
    return hint.index === null ? '몇 번 되풀이하면 될까?' : '반짝이는 카드는 몇 번 가야 할까?';
  }
  if (hint.kind === 'less') return showCard ? '너무 많이 갔어. 빼기를 눌러서 줄여 봐.' : '반짝이는 카드는 몇 번 가야 할까?';
  if (showCard && (hint.need === 'ifL' || hint.need === 'ifR')) return '반짝이는 ‘막히면’ 카드를 눌러 봐.';
  if (showCard) return hint.need === 'me' ? '반짝이는 내 카드를 눌러 봐.' : hint.need === 'turnL' || hint.need === 'turnR' ? '반짝이는 돌기 카드를 눌러 봐.' : '반짝이는 화살표를 눌러 봐.';
  if (hint.kind === 'replace') return '반짝이는 카드를 바꿔 보자.';
  return '반짝이는 칸에 카드를 넣어 보자.';
}

/** 이만큼 틀리면 푸는 법을 보여 줄 수 있다. 카드까지 알려 준 힌트로도 안 됐을 때다. */
export const SHOW_AFTER = 4;
export const canShow = ({ phase, fails }: PuzzleState) => phase === 'failed' && fails >= SHOW_AFTER;

/** 문제마다 답을 찾는 법이 달라도, 보여 줄 때는 카드가 가장 적은 답 하나면 된다. */
export function answerOf(level: Level): Plan | null {
  if (level.repeat) return solutions(level)[0] ?? null;
  const cards: Cards | null | undefined = level.mine ? mineAnswers(level)[0] : level.face ? turnAnswers(level)[0] : level.rules ? ruleAnswers(level)[0] : shortest(level.rows, startOf(level.rows));
  return cards ? { program: cards, times: cards.map(() => 1), loops: 1 } : null;
}

export const YOUR_TURN = '이제 네 차례야! 똑같이 해 보자.';
/** 보여 주기를 마치면 카드를 처음으로 돌린다. 다음에 틀리면 바로 카드까지 알려 주는 힌트가 나온다. */
const yourTurn = ({ level, turn }: PuzzleState): PuzzleState => ({ ...initPuzzle(level), turn, fails: 2, say: YOUR_TURN });

function settle(state: PuzzleState, result: RunResult): PuzzleState {
  if (state.demo) return yourTurn(state);
  if (result.end.kind === 'win') return { ...state, phase: 'won', hint: null, say: state.level.cheer ?? '냠냠! 별을 먹었어!' };
  const [start, ...rest] = result.path;
  const { rows } = state.level;
  const hungry = applesLeft(rows, result.path).length > 0;
  // 맴돌더라도 별을 지나쳤으면, 길이 아니라 남은 사과가 까닭이다.
  const what = result.end.kind === 'round' && rest.every(at => same(at, start)) ? 'still'
    : hungry && (result.end.kind === 'short' || (result.end.kind === 'round' && result.path.some(at => same(at, starOf(rows))))) ? 'apple' : result.end.kind;
  const arrows = state.program as Program; // me는 내 카드 문제에만 있다
  const fails = state.fails + 1;
  const hint = fails < 2 ? null : state.level.mine ? findMineHint(state.level, state.program) : state.level.repeat ? findRepeatHint(state.level, state) : state.level.face ? findTurnHint(state.level, state.program) : state.level.rules ? findRuleHint(state.level, arrows) : findHint(state.level.rows, state.level.slots, arrows);
  const next = fails >= SHOW_AFTER ? '전구를 누르면 내가 보여 줄게!' : hint ? hintWords(hint, fails >= 3) : '카드를 하나씩 살펴보자.';
  return {
    ...state, phase: 'failed', fails, hint,
    // 고칠 카드를 미리 골라 두면 화살표만 누르면 된다.
    selected: hint && hint.kind !== 'add' ? hint.index : null,
    counting: hint?.kind === 'more' || hint?.kind === 'less',
    say: `${WHAT_HAPPENED[what]} ${next}`,
  };
}

/** 놓은 카드를 끝까지 실행해 본다. 문제마다 규칙이 달라도 화면은 같은 기록을 받는다. */
export const execute = (state: Plan & { level: Level }) => (state.level.mine ? runMine(state.level, state.program) : state.level.face ? runTurns(state.level, state.program, state.loops) : state.level.rules
  ? runRules(state.level, state.program as Program)
  : { result: runProgram(state.level.rows, flatten(state)), uses: unroll(state) });

/** 한 칸씩 볼 때의 말. 카드와 걸음을 짝지어 보게 한다. */
export const STEP_WORDS = '한 칸씩 가 보자. 빛나는 카드를 잘 봐!';
/** '막히면' 카드는 지나가면 아무 일도 없어 보인다. 한 칸씩 볼 때는 왜 그런지 말해 준다. */
export const PASS_WORDS = '길이 있네? 그냥 지나가!';
export const BLOCKED_WORDS = '앞이 막혔어! 돌자.';
function stepWords({ level, program, run }: PuzzleState): string {
  const use = level.sense ? run?.uses[run.frame - 1] : undefined;
  return !use || program[use.card] === 'go' ? STEP_WORDS : use.passed ? PASS_WORDS : BLOCKED_WORDS;
}
export const TRY_AGAIN = '좋아! 다시 출발해 보자.';

/** 카드를 고치면 지렁이는 출발 자리로 돌아가고, 힌트와 지난 안내도 사라진다. */
const edited = (state: PuzzleState, plan: Partial<Plan>, selected: number | null = null): PuzzleState => ({
  ...state, ...plan, selected, counting: selected !== null, phase: 'edit', run: null, hint: null,
  say: state.run || state.say === TRY_AGAIN ? TRY_AGAIN : state.level.say,
});

export function puzzleReducer(state: PuzzleState, action: PuzzleAction): PuzzleState {
  const { program, times, loops, level, phase } = state;
  if (action.type === 'reset') return { ...initPuzzle(level), fails: state.fails, turn: state.turn };
  if (action.type === 'stop') {
    // 출발을 두 번 누르면 둘째 누름이 같은 자리의 멈춤에 닿는다. 첫걸음 전에는 받지 않는다.
    if (phase !== 'running' || !state.run?.frame) return state;
    if (state.demo) return yourTurn(state);
    return { ...state, phase: 'edit', run: null, say: level.say };
  }
  if (action.type === 'step') {
    // 멈춤과 같은 까닭으로 첫걸음 전에는 받지 않는다.
    if (phase !== 'running' || !state.run?.frame) return state;
    const next = puzzleReducer({ ...state, manual: true }, { type: 'tick' });
    return next.phase === 'running' ? { ...next, say: stepWords(next) } : next;
  }
  if (action.type === 'tick') {
    if (phase !== 'running' || !state.run) return state;
    const { result, frame } = state.run;
    return frame < lastFrame(result) ? { ...state, run: { ...state.run, frame: frame + 1 } } : settle(state, result);
  }
  if (phase === 'running' || phase === 'won') return state;
  if (action.type === 'show') {
    const answer = canShow(state) ? answerOf(level) : null;
    if (!answer) return state;
    const shown = { ...state, ...answer };
    return { ...shown, phase: 'running', demo: true, manual: false, selected: null, counting: false, hint: null, run: { ...execute(shown), frame: 0 }, say: '잘 봐! 내가 해 볼게.' };
  }

  switch (action.type) {
    case 'slot':
      if (action.index >= program.length) return state;
      // 힌트가 이미 골라 둔 카드는 다시 눌러도 풀지 않는다. 아이는 반짝이는 카드부터 누른다.
      return { ...state, counting: false, selected: state.selected === action.index && !state.counting && state.hint?.index !== action.index ? null : action.index };
    case 'card': {
      const hole = program.indexOf(null);
      const index = (state.counting ? null : state.selected) ?? (hole >= 0 ? hole : program.length);
      if (index >= level.slots) return { ...state, say: '칸이 꽉 찼어. 바꿀 카드를 먼저 눌러 봐.' };
      const turn = state.turn ? 0 : 1;
      if (index === program.length) return edited({ ...state, turn }, { program: [...program, action.dir], times: [...times, 1] });
      return edited({ ...state, turn }, { program: program.map((card, i) => (i === index ? action.dir : card)) });
    }
    case 'again': {
      if (!program.length) return { ...state, say: '카드를 먼저 놓아 봐!' };
      const index = state.selected ?? program.length - 1;
      if ((level.repeat === 'all' ? loops : times[index]) >= MAX_TIMES) return { ...state, say: '다섯 번까지만 할 수 있어.' };
      if (level.repeat === 'all') return edited(state, { loops: loops + 1 });
      // 여러 번 누를 수 있도록 고른 카드는 그대로 둔다.
      return level.repeat ? edited(state, { times: times.map((n, i) => (i === index ? n + 1 : n)) }, state.selected) : state;
    }
    case 'unloop':
      return loops > 1 ? edited(state, { loops: loops - 1 }) : state;
    case 'remove': {
      if (!program.length) return state;
      const index = state.selected ?? program.length - 1;
      if (times[index] > 1) return edited(state, { times: times.map((n, i) => (i === index ? n - 1 : n)) }, state.selected);
      if (level.rules) {
        // 카드마다 꽃이 정해져 있으므로, 앞의 것을 빼도 뒤의 카드가 당겨지면 안 된다. 자리를 비워 둔다.
        const left = program.map((card, i) => (i === index ? null : card));
        while (left.length && left[left.length - 1] === null) left.pop();
        return edited(state, { program: left, times: left.map(() => 1) });
      }
      return edited(state, { program: program.filter((_, i) => i !== index), times: times.filter((_, i) => i !== index) });
    }
    case 'go':
      if (!program.length) return { ...state, say: '카드를 먼저 놓아 봐!' };
      return { ...state, phase: 'running', selected: null, hint: null, manual: false, run: { ...execute(state), frame: 0 }, say: '출발!' };
  }
}
