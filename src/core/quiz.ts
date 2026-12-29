import { DIR_NAME, same, startOf, type Card, type Dir, type MapRows, type Pos } from './engine';
import { ACT_CODE, changeLine, FLOWER_CODE, isAct, runCode, setValue, storyOf, toCode, TOWARD, valueOf, type Code, type CodeValue, type StoryPage } from './code';
import { getLevel, type Level } from './levels';
import { answerOf } from './puzzle';
import type { Flower } from './rules';

/** 코드 문제가 있는 단계. 카드로 배운 것만 코드로 묻는다. 사과 모으기와 고치기는 순서와, 그리기는 반복과 코드가 같아서 따로 두지 않는다. */
export type QuizStage = 'seq' | 'loop' | 'rule' | 'card' | 'turn' | 'spin' | 'until' | 'sense';
export const QUIZ_STAGES: readonly QuizStage[] = ['seq', 'loop', 'rule', 'card', 'turn', 'spin', 'until', 'sense'];
/** 단계의 별을 이만큼 모으면 그 단계의 코드 문제가 열린다. */
export const QUIZ_OPENS_AFTER = 3;

/** 카드 없이 코드를 읽고 푸는 문제. code는 언제나 별까지 가는 옳은 코드다. face는 돌기 단계들에서 지렁이가 처음에 보는 쪽이다. */
export type Quiz = { id: string; stage: QuizStage; rows: MapRows; code: Code; face?: Dir; say: string } & (
  /** 빈칸 채우기. line번째 줄의 글자가 비어 있고 choices에서 고른다. */
  | { kind: 'fill'; line: number; choices: readonly CodeValue[] }
  /** 틀린 줄 고치기. line번째 줄이 wrong으로 잘못 적혀 있다. */
  | { kind: 'fix'; line: number; wrong: CodeValue }
  /** 어디까지 갈지 맞히기. 지도의 *가 답이고 화면에는 숨긴다. */
  | { kind: 'guess' });

const U: Dir = 'up', D: Dir = 'down', L: Dir = 'left', R: Dir = 'right';
const code = (program: readonly Card[], level: Pick<Level, 'mine' | 'rules'> = {}, { times, loops = 1 }: { times?: number[]; loops?: number } = {}) => toCode(level, { program, times: times ?? program.map(() => 1), loops });
const rules = (...rules: Flower[]) => ({ rules });
const mine = (...cards: Dir[]) => ({ mine: { kind: 'use' as const, cards } });
const ME: Card = 'me';
/** 돌기 단계의 코드. 보는 쪽은 문제에 따로 적으므로 여기서는 돌기 단계라는 것만 알린다. */
const acts = (program: readonly Card[], { loops = 1, until }: { loops?: number; until?: boolean } = {}) => toCode({ face: 'up', until }, { program, times: program.map(() => 1), loops });
const GO: Card = 'go', TL: Card = 'turnL', TR: Card = 'turnR', IL: Card = 'ifL', IR: Card = 'ifR';

/** 단계마다 네 개. 새 문제는 그 단계의 맨 뒤에 더한다. */
export const QUIZZES: readonly Quiz[] = [
  { id: 'seq-1', stage: 'seq', kind: 'guess', rows: ['....', '..*.', 'S...'], code: code([R, R, U]), say: '코드를 읽어 봐. 지렁이가 어디까지 갈까? 그 칸을 눌러!' },
  { id: 'seq-2', stage: 'seq', kind: 'fill', rows: ['S.#', '#.#', '#.*'], code: code([R, D, D, R]), line: 1, choices: [U, D, L], say: '빈칸에 무엇을 넣으면 별까지 갈까?' },
  { id: 'seq-3', stage: 'seq', kind: 'fix', rows: ['..*', '.##', 'S..'], code: code([U, U, R, R]), line: 2, wrong: U, say: '한 줄이 틀렸어! 찾아서 색깔 글자를 눌러 고쳐 봐.' },
  { id: 'seq-4', stage: 'seq', kind: 'guess', rows: ['..*.', '....', '....', 'S...'], code: code([U, U, R, U, R]), say: '다섯 줄이야. 손가락으로 한 줄씩 따라가 봐!' },

  { id: 'loop-1', stage: 'loop', kind: 'fill', rows: ['S...', '###.', '###*'], code: code([R, D], {}, { times: [3, 2] }), line: 0, choices: [2, 3, 4], say: '몇 번 되풀이해야 할까? 빈칸의 숫자를 골라 봐.' },
  { id: 'loop-2', stage: 'loop', kind: 'guess', rows: ['....', '..*.', '....', 'S...'], code: code([R, U], {}, { loops: 2 }), say: '안으로 들어간 두 줄을 되풀이해. 어디까지 갈까?' },
  { id: 'loop-3', stage: 'loop', kind: 'fix', rows: ['#..*', '#.##', '#.##', 'S.##'], code: code([R, U, R], {}, { times: [1, 3, 2] }), line: 1, wrong: 2, say: '한 줄이 틀렸어! 숫자도 잘 살펴봐.' },
  { id: 'loop-4', stage: 'loop', kind: 'fill', rows: ['S###', '..##', '#..#', '##.*'], code: code([D, R], {}, { loops: 3 }), line: 2, choices: [L, R, U], say: '계단이야. 무엇을 되풀이하면 될까?' },

  { id: 'rule-1', stage: 'rule', kind: 'fill', rows: ['S.r', '##.', '##*'], code: code([R, D], rules('r')), line: 2, choices: ['b', 'r', 'w'], say: '어느 꽃을 만났을 때 아래쪽을 봐야 할까?' },
  { id: 'rule-2', stage: 'rule', kind: 'fill', rows: ['*..b', '###.', 'S..r'], code: code([R, U, L], rules('r', 'b')), line: 5, choices: [L, R, D], say: '파란 꽃을 만나면 어느 쪽을 봐야 할까?' },
  { id: 'rule-3', stage: 'rule', kind: 'fix', rows: ['S..r', '###.', '*..b'], code: code([R, D, L], rules('r', 'b')), line: 5, wrong: U, say: '한 줄이 틀렸어! 꽃마다 어느 쪽을 보는지 읽어 봐.' },
  { id: 'rule-4', stage: 'rule', kind: 'fill', rows: ['S.bw', '###.', '*..r'], code: code([R, D, L], rules('w', 'r')), line: 2, choices: ['b', 'w', 'r'], say: '꽃이 세 개야. 어느 꽃에서 아래쪽을 봐야 할까?' },

  { id: 'card-1', stage: 'card', kind: 'guess', rows: ['S...', '....', '...*'], code: code([ME, R, ME], mine(D, R)), say: '내 카드의 뜻을 먼저 읽어 봐. 어디까지 갈까?' },
  { id: 'card-2', stage: 'card', kind: 'fill', rows: ['##*', '#..', '..#', 'S##'], code: code([ME, ME, U], mine(U, R)), line: 2, choices: [L, U, R], say: '내 카드 속에 무엇을 넣으면 될까?' },
  { id: 'card-3', stage: 'card', kind: 'fix', rows: ['S..##', '##...', '####*'], code: code([ME, ME], mine(R, R, D)), line: 3, wrong: U, say: '내 카드 속의 한 줄이 틀렸어! 고쳐 봐.' },
  { id: 'card-4', stage: 'card', kind: 'fill', rows: ['##.*', '##.#', '...#', '.###', 'S###'], code: code([ME, R, ME], mine(U, U, R)), line: 5, choices: [U, D, R], say: '내 카드를 하고 나서, 무엇을 하면 또 내 카드를 할 수 있을까?' },

  { id: 'turn-1', stage: 'turn', kind: 'guess', face: U, rows: ['....', '..*.', '....', 'S...'], code: acts([GO, GO, TR, GO, GO]), say: '지렁이가 보는 쪽부터 봐! 어디까지 갈까?' },
  { id: 'turn-2', stage: 'turn', kind: 'fill', face: R, rows: ['S.#', '#.#', '#*#'], code: acts([GO, TR, GO, GO]), line: 1, choices: ['turnL', 'go', 'turnR'], say: '빈칸에서 무엇을 해야 별 쪽을 볼까?' },
  { id: 'turn-3', stage: 'turn', kind: 'fix', face: U, rows: ['#.*', '#.#', 'S.#'], code: acts([TR, GO, TL, GO, GO, TR, GO]), line: 2, wrong: 'turnR', say: '한 줄이 틀렸어! 지렁이가 되어서 돌아 봐.' },
  { id: 'turn-4', stage: 'turn', kind: 'guess', face: R, rows: ['....', '..*.', '....', 'S...'], code: acts([GO, TL, GO, GO, TR, GO]), say: '두 번 돌아. 돌 때마다 어느 쪽을 보는지 생각해 봐!' },

  { id: 'spin-1', stage: 'spin', kind: 'guess', face: D, rows: ['....', '..*.', '....', 'S...'], code: acts([TL, GO, GO], { loops: 2 }), say: '돌고 두 칸! 두 번 되풀이하면 어디까지 갈까?' },
  { id: 'spin-2', stage: 'spin', kind: 'fill', face: U, rows: ['#S..', '###.', '*...'], code: [...acts([TR, GO, GO], { loops: 3 }), ...acts([GO])], line: 0, choices: [2, 3, 4], say: '몇 번 되풀이하고 나서 한 칸 더 가면 될까?' },
  { id: 'spin-3', stage: 'spin', kind: 'fill', face: R, rows: ['##.*', '#..#', '..##', 'S###'], code: acts([TL, GO, TR, GO], { loops: 3 }), line: 3, choices: ['turnL', 'turnR', 'go'], say: '올라가는 계단이야. 이쪽으로 돌고, 그다음에는?' },
  { id: 'spin-4', stage: 'spin', kind: 'fix', face: U, rows: ['...S', '.###', '.###', '...*'], code: acts([TL, GO, GO, GO], { loops: 3 }), line: 1, wrong: 'turnR', say: '한 줄이 틀렸어! 지렁이가 위를 보고 있어.' },

  { id: 'until-1', stage: 'until', kind: 'fill', face: R, rows: ['######', 'S....*', '######'], code: acts([GO], { until: true }), line: 1, choices: ['turnL', 'go', 'turnR'], say: '별까지 되풀이해. 무엇을 되풀이하면 될까?' },
  { id: 'until-2', stage: 'until', kind: 'fill', face: R, rows: ['S###', '..##', '#..#', '##.*'], code: acts([TR, GO, TL, GO], { until: true }), line: 3, choices: ['turnR', 'go', 'turnL'], say: '내려가는 계단이야. 빈칸에 무엇을 넣을까?' },
  { id: 'until-3', stage: 'until', kind: 'fix', face: D, rows: ['*..', '##.', 'S..'], code: acts([TL, GO, GO], { until: true }), line: 3, wrong: 'turnL', say: '한 줄이 틀려서 빙빙 돌아! 찾아서 고쳐 봐.' },
  { id: 'until-4', stage: 'until', kind: 'fill', face: R, rows: ['##..*', '...##', 'S####'], code: acts([TL, GO, TR, GO, GO], { until: true }), line: 1, choices: ['go', 'turnR', 'turnL'], say: '넓은 계단이야. 맨 처음에 무엇을 해야 할까?' },

  { id: 'sense-1', stage: 'sense', kind: 'fill', face: R, rows: ['S...', '###.', '###*'], code: acts([IR, GO], { until: true }), line: 2, choices: ['turnL', 'go', 'turnR'], say: '앞이 막히면 무엇을 해야 할까?' },
  { id: 'sense-2', stage: 'sense', kind: 'fix', face: U, rows: ['....', '*##.', '###.', '###S'], code: acts([IL, GO], { until: true }), line: 2, wrong: 'turnR', say: '한 줄이 틀렸어! 모퉁이에서 어느 쪽으로 돌까?' },
  { id: 'sense-3', stage: 'sense', kind: 'fill', face: D, rows: ['S###*', '.###.', '.###.', '.....'], code: acts([IL, GO], { until: true }), line: 3, choices: ['turnR', 'turnL', 'go'], say: '안 막혔을 때는 무엇을 해야 별까지 갈까?' },
  { id: 'sense-4', stage: 'sense', kind: 'fix', face: R, rows: ['#####', '*.S..', '#####'], code: acts([IR, IR, GO], { until: true }), line: 4, wrong: 'go', say: '막다른 길이야! 뒤로 돌게 한 줄을 고쳐 봐.' },
];
export const quizzesOf = (stage: QuizStage) => QUIZZES.filter(quiz => quiz.stage === stage);

/** 첫 문제에는 도는 카드가 없는 단계. 돌기까지 설명하려면 둘째 문제로 보여 준다. */
const STORY_LEVEL: Partial<Record<QuizStage, string>> = { turn: 'turn-2', spin: 'spin-2', until: 'until-2' };
/** 처음 보는 문법의 설명. 문제의 코드로 설명하면 답이 보이므로, 그 단계의 첫 카드 문제로 보여 준다. */
export function quizStory({ stage }: Pick<Quiz, 'stage'>): StoryPage[] {
  const level = getLevel(STORY_LEVEL[stage] ?? `${stage}-1`)!;
  return storyOf(toCode(level, answerOf(level)!));
}

export interface QuizState {
  quiz: Quiz;
  code: Code;
  /** 빈칸에 고른 것. 아직이면 null이고, 빈칸이 없는 문제에서는 쓰지 않는다. */
  picked: CodeValue | null;
  /** 도착할 것 같은 칸에 놓은 별. */
  star: Pos | null;
  phase: 'edit' | 'running' | 'missed' | 'won';
  frame: number;
  misses: number;
  say: string;
}
export type QuizAction = { type: 'pick'; value: CodeValue } | { type: 'change'; line: number } | { type: 'star'; at: Pos } | { type: 'go' | 'tick' | 'stop' | 'reset' };

export const initQuiz = (quiz: Quiz): QuizState => ({ quiz, code: quiz.kind === 'fix' ? setValue(quiz.code, quiz.line, quiz.wrong) : quiz.code, picked: null, star: null, phase: 'edit', frame: 0, misses: 0, say: quiz.say });

const runQuiz = ({ quiz, code }: Pick<QuizState, 'quiz' | 'code'>) => runCode(quiz.rows, code, quiz.face);

/** 아직 비어 있는 줄. */
export const blankLine = ({ quiz, picked }: QuizState) => (quiz.kind === 'fill' && picked === null ? quiz.line : null);
export const answerValue = (quiz: Quiz): CodeValue | null => (quiz.kind === 'guess' ? null : valueOf(quiz.code[quiz.line]));

/** 두 번 틀리면 어디인지, 세 번 틀리면 답까지 알려 준다. 고칠 줄은 아직 틀려 있을 때만 짚는다. */
export function quizHint({ quiz, code, phase, misses }: QuizState): { line: number | null; choice: CodeValue | null } {
  const off = phase === 'running' || phase === 'won' || misses < 2;
  return {
    line: !off && quiz.kind === 'fix' && valueOf(code[quiz.line]) !== answerValue(quiz) ? quiz.line : null,
    choice: !off && quiz.kind === 'fill' && misses > 2 ? answerValue(quiz) : null,
  };
}

const READY = '좋아! 이제 실행을 눌러 봐.';
function missWords(state: QuizState): string {
  const { quiz, misses } = state;
  const { path, end, miss } = runQuiz(state);
  if (quiz.kind === 'guess') return `${path.slice(0, -1).some(at => same(at, state.star!)) ? '앗, 별을 지나쳤어.' : '아하, 여기까지 왔네.'} 별을 옮겨 볼까?`;
  const why = miss === 'still' ? '제자리에만 있어.' : end === 'bump' ? '쿵! 막혔어.' : end === 'round' ? '같은 길만 빙빙 돌아.' : '별까지 못 갔어.';
  const answer = answerValue(quiz)!;
  if (quiz.kind === 'fix') {
    if (misses < 2) return `${why} 어느 줄이 틀렸을까?`;
    // 다른 줄까지 바꿔서 틀린 것이면 처음 코드로 돌아가는 편이 쉽다.
    if (quizHint(state).line === null) return `${why} 처음 코드로 돌아가 볼까?`;
    return misses < 3 ? `${why} 반짝이는 줄을 눌러 봐!` : `반짝이는 줄을 ${typeof answer === 'number' ? `${answer}번으로` : isAct(answer) ? `‘${ACT_CODE[answer]}’로` : TOWARD[answer as Dir]} 바꿔 봐!`;
  }
  if (misses < 2) return `${why} 다른 것을 골라 볼까?`;
  if (misses > 2) return '반짝이는 것을 골라 봐!';
  return `${why} ${typeof answer === 'number' ? '몇 칸인지 손가락으로 세어 봐.' : answer === 'go' ? '별 쪽으로 가려면 무엇을 해야 할까?' : isAct(answer) ? '지렁이가 되어서 어느 쪽을 볼지 생각해 봐.' : answer in FLOWER_CODE ? '길이 꺾이는 곳에 무슨 꽃이 있지?' : '지렁이가 멈춘 곳에서 길이 어느 쪽이지?'}`;
}

export function quizReducer(state: QuizState, action: QuizAction): QuizState {
  const { quiz, code, star, phase, frame } = state;
  if (phase === 'won') return state;
  if (phase === 'running') {
    // 실행을 두 번 누르면 둘째 누름이 같은 자리의 멈춤에 닿는다. 첫걸음 전에는 받지 않는다.
    if (action.type === 'stop') return frame ? { ...state, phase: 'edit', frame: 0, say: quiz.say } : state;
    if (action.type !== 'tick') return state;
    const { steps, path, end } = runQuiz(state);
    if (frame < steps.length) return { ...state, frame: frame + 1 };
    if (quiz.kind === 'guess' ? same(star!, path[path.length - 1]) : end === 'win') return { ...state, phase: 'won', say: quiz.kind === 'guess' ? '딱 맞혔어! 코드를 잘 읽었구나!' : quiz.kind === 'fix' ? '고쳤다! 코드대로 별까지 갔어!' : '맞았어! 코드대로 별까지 갔어!' };
    const missed: QuizState = { ...state, phase: 'missed', misses: state.misses + 1 };
    return { ...missed, say: missWords(missed) };
  }
  const edit = { ...state, phase: 'edit' as const, frame: 0 };
  switch (action.type) {
    case 'pick': return quiz.kind === 'fill' ? { ...edit, code: setValue(quiz.code, quiz.line, action.value), picked: action.value, say: READY } : state;
    case 'change': return quiz.kind === 'fix' ? { ...edit, code: changeLine(code, action.line), say: READY } : state;
    case 'reset': return { ...initQuiz(quiz), misses: state.misses };
    case 'star':
      if (quiz.kind !== 'guess') return state;
      return same(action.at, startOf(quiz.rows)) ? { ...state, say: '여기는 지렁이가 나오는 곳이야. 다른 칸을 눌러 봐.' } : { ...edit, star: action.at, say: READY };
    case 'go':
      if (quiz.kind === 'guess' && !star) return { ...state, say: '먼저 별을 놓을 칸을 눌러 봐!' };
      if (blankLine(state) !== null) return { ...state, say: '먼저 빈칸에 넣을 것을 골라 봐!' };
      return { ...edit, phase: 'running', say: '빛나는 줄을 잘 봐!' };
    default: return state;
  }
}

/** 고르는 단추에 쓰는 글자. 코드에 들어가는 글자와 같다. */
export const choiceText = (value: CodeValue) => (typeof value === 'number' ? `${value}` : isAct(value) ? ACT_CODE[value] : value in FLOWER_CODE ? FLOWER_CODE[value as Flower] : DIR_NAME[value as Dir]);
