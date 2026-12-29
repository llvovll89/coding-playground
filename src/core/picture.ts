import { MAX_SLOTS, move, same, type Dir, type MapRows, type Pos } from './engine';
import { MAX_TIMES, unroll, type Use } from './repeat';

/** 색칠 놀이. 카드 한 장이 "서 있는 칸을 칠하고 한 칸 간다"이다. 정답이 없어서 틀리는 일도 없다. */
export const PAPER_COLS = 7;
export const PAPER_ROWS = 5;
/** 그림책에 모아 두는 그림의 수. 넘으면 가장 오래된 것부터 빠진다. */
export const MAX_PICTURES = 30;

export type Crayon = 'red' | 'yellow' | 'green' | 'blue' | 'purple' | 'black' | 'eraser';
/** letter는 그림을 글자로 저장할 때 쓴다. 지우개는 빈칸이다. */
export const CRAYONS: readonly { id: Crayon; name: string; letter: string; color: string }[] = [
  { id: 'red', name: '빨강', letter: 'r', color: '#e8383f' },
  { id: 'yellow', name: '노랑', letter: 'y', color: '#ffd23f' },
  { id: 'green', name: '초록', letter: 'g', color: '#3fb558' },
  { id: 'blue', name: '파랑', letter: 'b', color: '#3f95e6' },
  { id: 'purple', name: '보라', letter: 'p', color: '#9a63d8' },
  { id: 'black', name: '검정', letter: 'k', color: '#40304f' },
  { id: 'eraser', name: '지우개', letter: '.', color: '#ffffff' },
];
export const crayonOf = (id: Crayon) => CRAYONS.find(crayon => crayon.id === id)!;
/** 이 칸에 칠해진 색. 빈칸이면 undefined. */
export const colorAt = (cells: string, index: number) => (cells[index] === '.' ? undefined : CRAYONS.find(({ letter }) => letter === cells[index]));

export const BLANK = '.'.repeat(PAPER_ROWS * PAPER_COLS);
const ROWS: MapRows = Array.from({ length: PAPER_ROWS }, () => '.'.repeat(PAPER_COLS));
const indexOf = ({ r, c }: Pos) => r * PAPER_COLS + c;
export const isPicture = (value: unknown): value is string => typeof value === 'string' && value.length === BLANK.length && /^[.rygbpk]+$/.test(value);

/** 따라 그릴 본보기. 점이 있는 칸만 같은 색이면 되고, 나머지 칸은 마음대로 칠해도 된다. */
export const MODELS: readonly { id: string; name: string; cells: string; cheer: string }[] = [
  { id: 'heart', name: '하트', cells: ['.rr.rr.', 'rrrrrrr', '.rrrrr.', '..rrr..', '...r...'].join(''), cheer: '우아, 하트를 그렸어!' },
  { id: 'rainbow', name: '무지개', cells: ['rrrrrrr', 'yyyyyyy', 'ggggggg', 'bbbbbbb', 'ppppppp'].join(''), cheer: '우아, 무지개를 그렸어!' },
  { id: 'flower', name: '꽃', cells: ['..rrr..', '..ryr..', '..rrr..', '.g.g.g.', '..ggg..'].join(''), cheer: '우아, 꽃을 그렸어!' },
  { id: 'house', name: '집', cells: ['...r...', '..rrr..', '.rrrrr.', '.yybyy.', '.yybyy.'].join(''), cheer: '우아, 집을 그렸어!' },
  { id: 'fish', name: '물고기', cells: ['..bbb.b', '.bkbbbb', 'bbbbbb.', '.bbbbbb', '..bbb.b'].join(''), cheer: '우아, 물고기를 그렸어!' },
  { id: 'car', name: '자동차', cells: ['..ppp..', '.pypyp.', 'ppppppp', 'ppppppp', '.k...k.'].join(''), cheer: '우아, 자동차를 그렸어!' },
];
const modelOf = (id: string | null) => MODELS.find(model => model.id === id) ?? null;
const matches = (cells: string, model: string) => [...model].every((letter, i) => letter === '.' || letter === cells[i]);

/** 그리던 종이. 화면을 떠났다 와도 이어서 그린다. */
export interface Paper { cells: string; model: string | null }
export const NEW_PAPER: Paper = { cells: BLANK, model: null };
export function readPaper(value: unknown): Paper {
  const { cells, model } = (value ?? {}) as Record<string, unknown>;
  return isPicture(cells) ? { cells, model: typeof model === 'string' && modelOf(model) ? model : null } : NEW_PAPER;
}

/** 그리는 한 걸음. cells와 at은 이 걸음 뒤의 모습이다. */
export interface Stroke { use: Use; at: Pos; cells: string; /** 종이 끝에 부딪혔다. */ bump: boolean }

export interface PictureState extends Paper {
  at: Pos;
  /** 지금 든 크레용. 다음에 놓는 카드가 이 색이 된다. */
  crayon: Crayon;
  program: readonly Dir[];
  crayons: readonly Crayon[];
  times: readonly number[];
  selected: number | null;
  run: { strokes: readonly Stroke[]; frame: number } | null;
  /** 놓은 카드를 끝까지 그려 본 뒤이고 아직 고치지 않았다. 이때의 '빼기'는 줄을 모두 비운다. */
  drawn: boolean;
  /** 되돌리기에 쓰는 앞의 모습들. */
  past: readonly (Paper & { at: Pos })[];
  /** 본보기를 막 다 그렸다. */
  cheer: boolean;
  say: string;
}

export type PictureAction =
  | { type: 'crayon'; crayon: Crayon }
  | { type: 'card'; dir: Dir }
  | { type: 'slot'; index: number }
  | { type: 'place'; at: Pos }
  | { type: 'model'; id: string }
  | { type: 'open'; cells: string }
  | { type: 'again' | 'remove' | 'go' | 'tick' | 'stop' | 'undo' | 'blank' | 'kept' | 'unkept' };

const SAY = {
  start: '색을 고르고 화살표를 놓아 봐! 지나간 칸에 색이 남아.',
  model: '점이 있는 칸을 같은 색으로 칠해 보자.',
  ready: '더 놓아도 좋고, 출발해도 좋아!',
  more: '색이 남았어! 또 출발하면 이어서 그려.',
  bump: '쿵! 종이 끝이야. 칸을 눌러서 지렁이를 옮겨 봐.',
  place: '좋아, 여기서부터 그릴게!',
  empty: '카드를 먼저 놓아 봐!',
  full: '칸이 꽉 찼어. 이제 출발해 볼까?',
  many: '다섯 번까지만 할 수 있어.',
  undo: '조금 전으로 돌아갔어.',
  blank: '새 종이야! 무엇을 그려 볼까?',
  open: '이어서 그려 보자!',
  kept: '그림책에 넣었어!',
  unkept: '그림책에 자리가 없어. 어른을 불러 줘!',
};

const START: Pos = { r: PAPER_ROWS - 1, c: 0 };
const NO_CARDS = { program: [], crayons: [], times: [], selected: null, drawn: false };
export const initPicture = ({ cells, model }: Paper): PictureState => ({ cells, model, at: START, crayon: 'red', ...NO_CARDS, run: null, past: [], cheer: false, say: model ? SAY.model : cells === BLANK ? SAY.start : SAY.open });

/** 종이 끝에 부딪히면 거기까지만 그린다. 서 있던 칸은 칠한 뒤라, 구석 칸도 칠할 수 있다. */
export function draw({ cells, at, program, crayons, times }: Pick<PictureState, 'cells' | 'at' | 'program' | 'crayons' | 'times'>): Stroke[] {
  const strokes: Stroke[] = [];
  for (const use of unroll({ program, times, loops: 1 })) {
    const here = indexOf(at);
    cells = cells.slice(0, here) + crayonOf(crayons[use.card]).letter + cells.slice(here + 1);
    const to = move(ROWS, at, program[use.card]);
    strokes.push({ use, at: to ?? at, cells, bump: !to });
    if (!to) break;
    at = to;
  }
  return strokes;
}

/** 지금 보여 줄 걸음. 아직 첫걸음 전이면 undefined. */
export const strokeNow = ({ run }: PictureState): Stroke | undefined => (run ? run.strokes[run.frame - 1] : undefined);

/** 되돌릴 수 있게 지금 모습을 남기고 바꾼다. */
const turn = (state: PictureState, next: Partial<PictureState>): PictureState => ({ ...state, past: [...state.past, { cells: state.cells, model: state.model, at: state.at }].slice(-30), cheer: false, ...next });

/** 카드를 고치면 앞의 안내를 거둔다. 그래야 따라 한 뒤에도 남아 있지 않고, 같은 말이 또 필요할 때 다시 읽어 준다. */
const edited = (state: PictureState, plan: Partial<PictureState>): PictureState => {
  const next = { ...state, drawn: false, ...plan };
  return { ...next, say: next.program.length ? SAY.ready : next.model ? SAY.model : SAY.start };
};

/** 그리기를 끝낸다. 멈췄으면 거기까지 그린 것이 남는다. */
function finish(state: PictureState): PictureState {
  const last = strokeNow(state);
  if (!last) return { ...state, run: null };
  const model = modelOf(state.model);
  const done = model !== null && matches(last.cells, model.cells);
  return turn(state, {
    cells: last.cells, at: last.at, run: null, drawn: true, cheer: done, model: done ? null : state.model,
    say: done ? `${model.cheer} 그림책에 넣을까?` : last.bump ? SAY.bump : SAY.more,
  });
}

export function pictureReducer(state: PictureState, action: PictureAction): PictureState {
  const { program, crayons, times, selected, run } = state;
  if (run) {
    if (action.type === 'tick') return run.frame < run.strokes.length ? { ...state, run: { ...run, frame: run.frame + 1 } } : finish(state);
    // 출발을 두 번 누르면 둘째 누름이 같은 자리의 멈춤에 닿는다. 첫걸음 전에는 받지 않는다.
    return action.type === 'stop' && run.frame ? finish(state) : state;
  }
  switch (action.type) {
    case 'crayon':
      // 카드를 골라 두었으면 그 카드의 색을 바꾼다.
      return selected === null ? { ...state, crayon: action.crayon } : edited(state, { crayon: action.crayon, crayons: crayons.map((crayon, i) => (i === selected ? action.crayon : crayon)) });
    case 'card': {
      if (selected !== null) return edited(state, { program: program.map((dir, i) => (i === selected ? action.dir : dir)), selected: null });
      if (program.length >= MAX_SLOTS) return { ...state, say: SAY.full };
      return edited(state, { program: [...program, action.dir], crayons: [...crayons, state.crayon], times: [...times, 1] });
    }
    case 'slot':
      return action.index < program.length ? { ...state, selected: selected === action.index ? null : action.index } : state;
    case 'again': {
      if (!program.length) return { ...state, say: SAY.empty };
      const index = selected ?? program.length - 1;
      return times[index] >= MAX_TIMES ? { ...state, say: SAY.many } : edited(state, { times: times.map((n, i) => (i === index ? n + 1 : n)) });
    }
    case 'remove': {
      if (!program.length) return state;
      if (state.drawn && selected === null) return edited(state, NO_CARDS);
      const index = selected ?? program.length - 1;
      if (times[index] > 1) return edited(state, { times: times.map((n, i) => (i === index ? n - 1 : n)) });
      const keep = (_: unknown, i: number) => i !== index;
      return edited(state, { program: program.filter(keep), crayons: crayons.filter(keep), times: times.filter(keep), selected: null });
    }
    case 'go':
      return program.length ? { ...state, selected: null, cheer: false, run: { strokes: draw(state), frame: 0 }, say: '출발!' } : { ...state, say: SAY.empty };
    case 'place':
      return same(action.at, state.at) ? state : { ...state, at: action.at, cheer: false, say: SAY.place };
    case 'undo': {
      const before = state.past[state.past.length - 1];
      return before ? { ...state, ...before, past: state.past.slice(0, -1), cheer: false, say: SAY.undo } : state;
    }
    case 'blank':
      return turn(state, { cells: BLANK, model: null, at: START, ...NO_CARDS, say: SAY.blank });
    case 'model':
      return modelOf(action.id) ? turn(state, { cells: BLANK, model: action.id, at: START, ...NO_CARDS, say: SAY.model }) : state;
    case 'open':
      return turn(state, { cells: action.cells, model: null, at: START, ...NO_CARDS, say: SAY.open });
    case 'kept':
      return { ...state, cheer: false, say: SAY.kept };
    case 'unkept':
      return { ...state, say: SAY.unkept };
    default:
      return state;
  }
}
