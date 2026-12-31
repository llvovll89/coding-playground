/** 내 게임. ‘무슨 일이 생기면’(이벤트) 할 일을 골라 게임을 만들고 바로 논다. React도 화면도 모른다. */
export type GameEvent = 'press' | 'apple' | 'rock';
export type GameAct = 'jump' | 'grow' | 'shrink' | 'sing' | 'star' | 'end';
/** 일이 생겼을 때 할 일. 아직 고르지 않았으면 null. */
export type Game = Readonly<Record<GameEvent, GameAct | null>>;
export const NEW_GAME: Game = { press: null, apple: null, rock: null };

export const EVENTS: readonly { id: GameEvent; when: string; code: string; ask: string }[] = [
  { id: 'press', when: '화면을 누르면', code: '누르면', ask: '화면을 누르면 지렁이가 무엇을 할까?' },
  { id: 'apple', when: '사과에 닿으면', code: '사과에닿으면', ask: '사과에 닿으면 어떻게 될까?' },
  { id: 'rock', when: '돌에 닿으면', code: '돌에닿으면', ask: '돌에 닿으면 어떻게 될까?' },
];
export const ACTS: readonly { id: GameAct; name: string; code: string; what: string }[] = [
  { id: 'jump', name: '점프', code: '점프', what: '점프해!' },
  { id: 'grow', name: '커지기', code: '커지기', what: '커져!' },
  { id: 'shrink', name: '작아지기', code: '작아지기', what: '작아져!' },
  { id: 'sing', name: '노래', code: '노래하기', what: '노래해!' },
  { id: 'star', name: '별 받기', code: '별받기', what: '별을 받아!' },
  { id: 'end', name: '끝내기', code: '끝내기', what: '게임이 끝나!' },
];
export const eventOf = (id: GameEvent) => EVENTS.find(event => event.id === id)!;
export const actOf = (id: GameAct) => ACTS.find(act => act.id === id)!;

/** 저장된 규칙을 읽는다. 모르는 것은 빈칸으로 둔다. */
export function readGame(value: unknown): Game {
  const saved = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const act = (id: GameEvent) => ACTS.find(act => act.id === saved[id])?.id ?? null;
  return { press: act('press'), apple: act('apple'), rock: act('rock') };
}
/** 고른 것을 한 번 더 누르면 뺀다. */
export const setRule = (game: Game, event: GameEvent, act: GameAct): Game => ({ ...game, [event]: game[event] === act ? null : act });
/** 아직 빈 규칙. from 다음부터 찾는다. */
export function emptyRule(game: Game, from?: GameEvent): GameEvent | null {
  const at = EVENTS.findIndex(({ id }) => id === from) + 1;
  return [...EVENTS.slice(at), ...EVENTS.slice(0, at)].find(({ id }) => !game[id])?.id ?? null;
}

/** 규칙 하나가 파이썬 한 줄이다. 할 일이 없을 때 쓰는 pass까지 진짜 파이썬에 있는 말이다. */
export const gameCode = (game: Game) => EVENTS.map(({ id, when, code }) => {
  const act = game[id] && actOf(game[id]);
  return { id, code: `def ${code}(): ${act ? `${act.code}()` : 'pass'}`, what: act ? `${when} ${act.what}` : '아직 할 일이 없어' };
});

/** 무대의 크기. 지렁이는 제자리에서 뛰고, 사과와 돌이 오른쪽에서 온다. */
export const STAGE = { width: 200, height: 130, ground: 112, worm: 48 } as const;
/** 지렁이의 크기는 세 가지다. 처음은 가운데. */
export const SIZES = [.65, 1, 1.4] as const;
/** 크기가 1일 때 지렁이의 키. */
export const WORM = 40;
/** 사과가 떠 있는 높이. 낮은 것은 그냥 닿고, 높은 것은 뛰거나 커져야 닿는다. */
const LOW = 14, HIGH = 62, APPLE_REACH = 8, ROCK_HEIGHT = 12;
const SPEED = 60, GAP = 90, FIRST = 230, GONE = -20;
/** 뛰어서 가장 높이 올라가는 높이와 떠 있는 시간(초). 돌을 넘을 틈이 0.5초쯤 되도록 느긋하게 뛴다. */
const JUMP_HEIGHT = 60, JUMP_TIME = 1.1;
const JUMP_SPEED = (4 * JUMP_HEIGHT) / JUMP_TIME, GRAVITY = (2 * JUMP_SPEED) / JUMP_TIME;

/** 공중에서 사과에 튕겨도 이보다 높이 가지 않는다. 더 가면 지렁이가 무대 위로 사라진다. */
export const TOP = 66;

export interface Thing { kind: 'apple' | 'rock'; x: number; /** 가운데의 높이. */ y: number; /** 한 번 닿은 것에는 또 닿지 않는다. */ touched: boolean; /** 먹어서 없어졌다. */ eaten: boolean }
export interface GamePlay {
  /** 시작한 뒤 흐른 시간(ms). */
  time: number;
  things: readonly Thing[];
  /** 땅에서 떨어진 높이와 올라가는 빠르기. */
  y: number; rise: number;
  size: number;
  stars: number;
  /** 지금까지 부른 음의 수. 부를 때마다 노래의 다음 음이 나온다. */
  notes: number;
  /** 마지막으로 생긴 일. nth는 몇 번째 일인지, at은 생긴 때다. */
  last: { event: GameEvent; act: GameAct | null; nth: number; at: number } | null;
  /** 일은 생겼는데 할 일이 없던 규칙. */
  idle: readonly GameEvent[];
  /** 끝내기 규칙으로 끝났거나(act), 사과와 돌이 다 지나갔다(all). */
  end: 'act' | 'all' | null;
}

const thing = (kind: 'low' | 'high' | 'rock') => ({ kind: kind === 'rock' ? 'rock' : 'apple', y: kind === 'high' ? HIGH : kind === 'low' ? LOW : 0 }) as const;
/** 처음 셋은 늘 낮은 사과, 높은 사과, 돌이라서 규칙 셋을 모두 겪어 본다. 나머지는 섞는다. */
export function startGame(random: () => number = Math.random): GamePlay {
  const rest = (['low', 'low', 'low', 'high', 'high', 'high', 'rock', 'rock', 'rock'] as const).map(kind => ({ kind, order: random() })).sort((a, b) => a.order - b.order);
  const things = (['low', 'high', 'rock', ...rest.map(({ kind }) => kind)] as const).map((kind, i) => ({ ...thing(kind), x: FIRST + i * GAP, touched: false, eaten: false }));
  return { time: 0, things, y: 0, rise: 0, size: 1, stars: 0, notes: 0, last: null, idle: [], end: null };
}

/** 일이 생겼다. 규칙에 적힌 일을 한다. */
function happen(game: Game, play: GamePlay, event: GameEvent): GamePlay {
  const act = game[event];
  const next = { ...play, last: { event, act, nth: (play.last?.nth ?? 0) + 1, at: play.time } };
  switch (act) {
    case null: return { ...next, idle: play.idle.includes(event) ? play.idle : [...play.idle, event] };
    // 누를 때는 땅에 있어야 뛴다. 닿아서 뛰는 것은 튕기는 것이라 공중에서도 된다.
    case 'jump': return event === 'press' && play.y > 0 ? next : { ...next, rise: Math.min(JUMP_SPEED, Math.sqrt(2 * GRAVITY * Math.max(TOP - play.y, 0))) };
    case 'grow': return { ...next, size: Math.min(play.size + 1, SIZES.length - 1) };
    case 'shrink': return { ...next, size: Math.max(play.size - 1, 0) };
    case 'sing': return { ...next, notes: play.notes + 1 };
    case 'star': return { ...next, stars: play.stars + 1 };
    case 'end': return { ...next, end: 'act' };
  }
}
export const pressGame = (game: Game, play: GamePlay): GamePlay => (play.end ? play : happen(game, play, 'press'));

function touches({ kind, x, y }: Thing, play: GamePlay): boolean {
  const size = SIZES[play.size], apart = Math.abs(x - STAGE.worm);
  if (kind === 'rock') return apart < 8 + 7 * size && play.y < ROCK_HEIGHT;
  return apart < APPLE_REACH + 14 * size && y + APPLE_REACH > play.y && y - APPLE_REACH < play.y + WORM * size;
}

/** 시간이 ms만큼 흐른다. 기기가 멈칫해도 돌을 건너뛰지 않게 한 번에 조금만 간다. */
export function stepGame(game: Game, play: GamePlay, ms: number): GamePlay {
  if (play.end) return play;
  const passed = Math.min(Math.max(ms, 0), 50), seconds = passed / 1000;
  const y = Math.max(0, play.y + play.rise * seconds - (GRAVITY * seconds * seconds) / 2);
  let next: GamePlay = { ...play, time: play.time + passed, y, rise: y > 0 ? play.rise - GRAVITY * seconds : 0, things: play.things.map(item => ({ ...item, x: item.x - SPEED * seconds })) };
  for (let i = 0; i < next.things.length && !next.end; i++) {
    const item = next.things[i];
    if (item.touched || !touches(item, next)) continue;
    // 할 일이 없으면 사과도 그대로 지나간다. 규칙을 넣어야 먹는다는 것을 눈으로 본다.
    const eaten = item.kind === 'apple' && game.apple !== null;
    next = happen(game, { ...next, things: next.things.map((other, at) => (at === i ? { ...other, touched: true, eaten } : other)) }, item.kind);
  }
  return !next.end && next.things.every(({ x }) => x < GONE) ? { ...next, end: 'all' } : next;
}

export const GAME_WORDS = {
  start: '규칙을 골라서 게임을 만들어 봐! 화면을 누르면 무엇을 할까?',
  none: '먼저 할 일을 하나 골라 봐!',
  full: '다 만들었어! 해 보기를 눌러 봐.',
  press: '시작! 지렁이가 있는 화면을 눌러 봐.',
  watch: '시작! 지렁이가 어떻게 하는지 잘 봐.',
} as const;
/** 할 일을 고르거나 뺀 뒤의 말. 다음에 고를 규칙도 함께 묻는다. */
export function ruleWords(game: Game, event: GameEvent, next: GameEvent | null): string {
  const act = game[event];
  if (!act) return `뺐어. ${eventOf(event).ask}`;
  return `${eventOf(event).when} ${actOf(act).what} ${next ? eventOf(next).ask : GAME_WORDS.full}`;
}
/** 노는 동안 일은 생겼는데 비어 있던 첫 규칙. 끝난 뒤에 이것을 골라 보라고 한다. */
export const idleRule = ({ idle }: Pick<GamePlay, 'idle'>) => EVENTS.find(({ id }) => idle.includes(id)) ?? null;
/** 끝난 뒤의 말. 두 줄을 넘으면 작은 휴대폰에서 무대가 줄어드니 짧게 쓴다. 틀렸다고 하지 않고, 겪었는데 비어 있던 규칙이나 새 낱말을 하나만 말한다. */
export function gameEndWords(game: Game, { end, stars, idle }: Pick<GamePlay, 'end' | 'stars' | 'idle'>): string {
  const how = `${end === 'act' ? '게임 끝!' : '끝까지 갔어!'}${stars ? ` 별 ${stars}개!` : ''}`;
  const empty = idleRule({ idle });
  if (empty) return `${how} ${empty.when} 할 일도 골라 볼까?`;
  return emptyRule(game) ? `${how} 규칙을 더 넣어 볼까?` : `${how} 이런 규칙을 코딩에서는 ‘이벤트’라고 해.`;
}
