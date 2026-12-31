import { useSyncExternalStore } from 'react';
import { safeGetItem, safeSetItem, storageKey } from '../storage';
import { customLevel, isMine, MAX_MAPS } from './custom';
import { STORY_IDS, type StoryId } from './code';
import { isColor, type ColorId } from './colors';
import { NEW_GAME, readGame, type Game } from './game';
import { isHat, type HatId } from './hats';
import { LEVELS, levelsOf, STAGES, stageOf, type Level, type Stage } from './levels';
import { makePlan, readPlan, type DailyPlan } from './daily';
import { addSolved, dayKey, isDay, readStamps, type Stamps } from './stamps';
import { addLog, readLog, type DayLog } from './log';
import { isPicture, MAX_PICTURES, NEW_PAPER, readPaper, type Paper } from './picture';
import { isSpeed, type Speed } from './pace';
import { isRestAfter } from './rest';
import { QUIZ_OPENS_AFTER, QUIZZES, type Quiz, type QuizStage } from './quiz';
import { WRITES, type Write } from './write';
import { PRACTICES, practicesFor, type InputKind } from './practice';

export interface Progress extends Stamps {
  /** 아직 고르지 않았으면 null이고, 홈에서 먼저 물어본다. */
  input: InputKind | null;
  done: readonly string[];
  unlockAll: boolean;
  /** 효과음을 끈다. */
  muted: boolean;
  /** 안내를 저절로 읽어 주지 않는다. 스피커 버튼은 그대로 읽어 준다. */
  noRead: boolean;
  /** 지렁이의 빠르기(배). */
  speed: Speed;
  /** 이만큼(분) 놀면 쉬는 시간을 알린다. 0이면 알리지 않는다. */
  restAfter: number;
  /** 작게 줄인 사진(data URL). 이 기기에만 있다. */
  photo: string | null;
  /** 직접 만들고 풀어 본 길. 새것이 앞에 온다. */
  maps: readonly string[];
  /** 그림책에 넣은 색칠 그림. 새것이 앞에 온다. */
  pictures: readonly string[];
  /** 그리던 종이. */
  paper: Paper;
  /** 내 게임의 규칙. */
  game: Game;
  /** 지금까지 푼 깜짝 문제의 수. */
  surprises: number;
  hat: HatId;
  /** 지렁이 몸 색. 도장으로 연다. */
  color: ColorId;
  /** 처음 풀기 전까지 틀린 횟수. 어른 화면에서 어디서 막혔는지 보여 준다. */
  fails: Readonly<Record<string, number>>;
  /** 상장에 쓰는 이름. 이 기기에만 있다. */
  name: string;
  /** 그림 설명을 본 단계. */
  lessons: readonly Stage[];
  /** 진짜 코드에서 본 설명. 처음 만나는 것만 저절로 나온다. */
  codeStory: readonly StoryId[];
  /** 푼 코드 문제. 지도의 별과 따로 모은다. */
  quizzes: readonly string[];
  /** 푼 코드 만들기 문제. 코드 풀기와도 따로 모아서, 코드 풀기를 다 푼 기록이 바뀌지 않는다. */
  writes: readonly string[];
  /** 단계마다 상장을 받은 날. */
  awards: Readonly<Partial<Record<AwardId, string>>>;
  /** 졸업할 때 푼 문제의 수. 아직이면 0. 나중에 문제가 늘어도 졸업장은 이 수로 남는다. */
  graduated: number;
  /** 이 기록을 저장한 앱에 있던 문제의 수. 새 단계가 생기기 전에 다 푼 아이를 알아본다. */
  total: number;
  /** 날마다 논 시간과 푼 수. 최근 것만 남긴다. */
  log: readonly DayLog[];
  /** 오늘의 놀이. 날이 바뀌면 새로 고른다. */
  plan: DailyPlan | null;
}
/** 단계마다 하나, 모든 문제를 풀면 졸업장(all) 하나. */
export type AwardId = Stage | 'all';
export const NAME_MAX = 10;

export const EMPTY: Progress = { input: null, done: [], unlockAll: false, muted: false, noRead: false, speed: 1, restAfter: 15, photo: null, maps: [], pictures: [], paper: NEW_PAPER, game: NEW_GAME, surprises: 0, hat: 'sprout', color: 'pink', fails: {}, name: '', lessons: [], codeStory: [], quizzes: [], writes: [], awards: {}, graduated: 0, total: LEVELS.length, log: [], plan: null, day: '', solved: 0, stamps: [] };
export const PROGRESS_KEY = storageKey('progress-v1');
/** 순서 별을 이만큼 모으면 길을 만들고 깜짝 문제를 풀 수 있다. */
export const MAKE_OPENS_AFTER = 5;
const KNOWN = new Set([...LEVELS, ...PRACTICES].map(item => item.id));

/** total이 없던 옛 기록이 저장될 때의 문제 수. 빙글빙글이 생긴 판부터는 graduated가 있다. */
const BEFORE_SPIN = 72, WITH_SPIN = 80;
/** 졸업할 때 푼 문제의 수. 저장할 때 있던 문제를 다 풀었으면, 졸업장을 아직 안 열어 봤어도 졸업한 것이다. 새 단계는 맨 뒤에만 더하므로 앞에서부터 세면 된다. */
function readGraduated({ graduated, total, done, awards }: Record<string, unknown>): number {
  const saved = Number.isSafeInteger(graduated) && (graduated as number) >= 0 ? (graduated as number) : null;
  if (saved && (awards as Record<string, unknown> | undefined)?.all) return saved;
  const before = LEVELS.slice(0, Number.isSafeInteger(total) && (total as number) > 0 ? (total as number) : saved === null ? BEFORE_SPIN : WITH_SPIN);
  return Array.isArray(done) && before.every(level => done.includes(level.id)) ? before.length : saved ?? 0;
}

/** 항목마다 따로 확인해서, 하나가 깨져도 나머지 기록은 살린다. */
export function parseProgress(raw: string | null): Progress {
  let value: unknown = null;
  try { value = JSON.parse(raw ?? 'null'); } catch { /* 깨진 값은 처음 상태로 */ }
  if (!value || typeof value !== 'object') return EMPTY;
  const v = value as Record<string, unknown>;
  const stamps = readStamps(v);
  return {
    input: v.input === 'touch' || v.input === 'mouse' ? v.input : null,
    done: Array.isArray(v.done) ? [...new Set(v.done.filter((id): id is string => typeof id === 'string' && KNOWN.has(id)))] : [],
    unlockAll: v.unlockAll === true,
    muted: v.muted === true,
    // 둘을 한 번에 끄던 옛 기록은 읽어 주기도 꺼진 채로 둔다.
    noRead: typeof v.noRead === 'boolean' ? v.noRead : v.muted === true,
    // '천천히 움직이기'만 있던 옛 기록은 0.5배로 읽는다.
    speed: isSpeed(v.speed) ? v.speed : v.slow === true ? .5 : 1,
    restAfter: isRestAfter(v.restAfter) ? v.restAfter : EMPTY.restAfter,
    photo: typeof v.photo === 'string' && v.photo.startsWith('data:image/') ? v.photo : null,
    maps: Array.isArray(v.maps) ? [...new Set(v.maps.filter((id): id is string => typeof id === 'string' && !!customLevel(id)))].slice(0, MAX_MAPS) : [],
    pictures: Array.isArray(v.pictures) ? [...new Set(v.pictures.filter(isPicture))].slice(0, MAX_PICTURES) : [],
    paper: readPaper(v.paper),
    game: readGame(v.game),
    surprises: Number.isSafeInteger(v.surprises) && (v.surprises as number) > 0 ? (v.surprises as number) : 0,
    hat: isHat(v.hat) ? v.hat : 'sprout',
    color: isColor(v.color) ? v.color : 'pink',
    fails: v.fails && typeof v.fails === 'object' ? Object.fromEntries(Object.entries(v.fails).filter(([id, count]) => KNOWN.has(id) && Number.isSafeInteger(count) && count > 0)) : {},
    name: typeof v.name === 'string' ? v.name.slice(0, NAME_MAX) : '',
    lessons: Array.isArray(v.lessons) ? STAGES.map(({ id }) => id).filter(id => (v.lessons as unknown[]).includes(id)) : [],
    codeStory: Array.isArray(v.codeStory) ? STORY_IDS.filter(id => (v.codeStory as unknown[]).includes(id)) : [],
    quizzes: Array.isArray(v.quizzes) ? QUIZZES.map(({ id }) => id).filter(id => (v.quizzes as unknown[]).includes(id)) : [],
    writes: Array.isArray(v.writes) ? WRITES.map(({ id }) => id).filter(id => (v.writes as unknown[]).includes(id)) : [],
    awards: v.awards && typeof v.awards === 'object' ? Object.fromEntries(Object.entries(v.awards).filter(([id, day]) => (id === 'all' || STAGES.some(stage => stage.id === id)) && isDay(day))) : {},
    graduated: readGraduated(v),
    total: LEVELS.length,
    log: readLog(v.log, stamps),
    plan: readPlan(v.plan),
    ...stamps,
  };
}

export const starsIn = (stage: Stage, progress: Progress) => levelsOf(stage).filter(level => progress.done.includes(level.id)).length;
export const isStageDone = (stage: Stage, progress: Progress) => starsIn(stage, progress) === levelsOf(stage).length;
export const isAllDone = (progress: Progress) => LEVELS.every(level => progress.done.includes(level.id));
/** 졸업장에 적을 문제 수. 졸업장을 볼 수 없으면 0. 이미 받은 졸업장은 문제가 새로 늘어나도 사라지거나 바뀌지 않는다. */
export const diplomaCount = (progress: Progress) => (isAllDone(progress) && !(progress.awards.all && progress.graduated) ? LEVELS.length : progress.graduated);
/** 모든 문제를 풀었는데 아직 졸업장을 안 받았으면 true. */
export const canGraduate = (progress: Progress) => isAllDone(progress) && !progress.awards.all;
/** 이 문제로 단계를 다 풀었는데 아직 상장을 안 받았으면 그 단계. 단계의 상장을 이미 받았으면 졸업장을 살핀다. */
export function newAward(id: string, progress: Progress): AwardId | null {
  const stage = STAGES.find(item => levelsOf(item.id).some(level => level.id === id))?.id;
  if (!stage) return null;
  return !progress.awards[stage] && isStageDone(stage, progress) ? stage : canGraduate(progress) ? 'all' : null;
}
export const isMakeOpen = (progress: Progress) => progress.unlockAll || starsIn('seq', progress) >= MAKE_OPENS_AFTER;

export const isQuizOpen = (stage: QuizStage, progress: Progress) => progress.unlockAll || starsIn(stage, progress) >= QUIZ_OPENS_AFTER;
/** 열려 있고 아직 안 푼 코드 문제. after 다음부터 찾고, 뒤에 없으면 앞에서 찾는다. 모두 풀었으면 null. */
export function nextQuiz(after: string | null, progress: Progress): Quiz | null {
  const from = QUIZZES.findIndex(({ id }) => id === after) + 1;
  return [...QUIZZES.slice(from), ...QUIZZES.slice(0, from)].find(({ id, stage }) => id !== after && !progress.quizzes.includes(id) && isQuizOpen(stage, progress)) ?? null;
}

/** 코드 만들기는 반복의 코드 문제와 함께 열린다. */
export const isWriteOpen = (progress: Progress) => isQuizOpen('loop', progress);
/** 아직 안 푼 코드 만들기. nextQuiz와 같은 차례로 찾는다. */
export function nextWrite(after: string | null, progress: Progress): Write | null {
  if (!isWriteOpen(progress)) return null;
  const from = WRITES.findIndex(({ id }) => id === after) + 1;
  return [...WRITES.slice(from), ...WRITES.slice(0, from)].find(({ id }) => id !== after && !progress.writes.includes(id)) ?? null;
}

export function isStageOpen(stage: Stage, progress: Progress): boolean {
  const { opens } = stageOf(stage);
  return progress.unlockAll || !opens || starsIn(opens.after, progress) >= opens.stars;
}

export function isLevelOpen(level: Level, progress: Progress): boolean {
  if (level.stage === 'my' || level.stage === 'new' || progress.unlockAll || progress.done.includes(level.id)) return true;
  if (!isStageOpen(level.stage, progress)) return false;
  const list = levelsOf(level.stage);
  const index = list.indexOf(level);
  return index === 0 || progress.done.includes(list[index - 1].id);
}

/** 캐릭터가 서 있을 자리: 다음에 할 연습이나 문제. 문제를 다 풀었으면 null. 문제를 풀기 시작했으면 건너뛴 연습으로 되돌리지 않는다. */
export function nextUp(progress: Progress): string | null {
  const practice = progress.input ? practicesFor(progress.input) : [];
  const started = LEVELS.some(level => progress.done.includes(level.id));
  return (started ? LEVELS : [...practice, ...LEVELS]).find(item => !progress.done.includes(item.id))?.id ?? null;
}

/** 연습이나 문제를 끝낸 뒤 이어서 할 것. 없거나 아직 잠겨 있으면 null(홈으로). */
export function stepAfter(id: string, progress: Progress): string | null {
  if (isMine(id)) return null;
  const practice = PRACTICES.find(item => item.id === id);
  const order: (Level | (typeof PRACTICES)[number])[] = [...(practice ? practicesFor(practice.input) : []), ...LEVELS];
  const next = order[order.findIndex(item => item.id === id) + 1];
  return next && (!("stage" in next) || isLevelOpen(next, progress)) ? next.id : null;
}

/** 이만큼 틀렸으면 막혔던 문제로 본다. 힌트가 카드까지 알려 주는 횟수와 같다. */
export const STUCK = 3;
/** 많이 틀린 문제부터. 어른 화면에는 몇 개만 보여 준다. */
export const stuckLevels = ({ fails }: Progress) => LEVELS.filter(level => (fails[level.id] ?? 0) >= STUCK).sort((a, b) => fails[b.id] - fails[a.id]);

let current: Progress | null = null;
/** 다른 탭에서 노는 아이나 그리던 종이를 바꾼 횟수. 열려 있던 색칠 놀이가 남의 종이에 덮어쓰지 않도록 새로 시작시킨다. */
let swaps = 0;
const listeners = new Set<() => void>();

export const progressStore = {
  get(): Progress {
    if (!current) current = parseProgress(safeGetItem(PROGRESS_KEY));
    return current;
  },
  swaps: () => swaps,
  /** 저장에 실패하면 false. 화면에는 바로 반영한다. */
  set(patch: Partial<Progress>): boolean {
    current = { ...progressStore.get(), ...patch };
    const saved = safeSetItem(PROGRESS_KEY, JSON.stringify(current));
    for (const listener of [...listeners]) listener();
    return saved;
  },
  finish(id: string) {
    const { done } = progressStore.get();
    if (!done.includes(id)) progressStore.set({ done: [...done, id] });
  },
  finishQuiz(id: string) {
    const { quizzes } = progressStore.get();
    if (!quizzes.includes(id)) progressStore.set({ quizzes: [...quizzes, id] });
  },
  finishWrite(id: string) {
    const { writes } = progressStore.get();
    if (!writes.includes(id)) progressStore.set({ writes: [...writes, id] });
  },
  /** 그림 설명을 봤다. 다음부터는 저절로 나오지 않는다. */
  learn(stage: Stage) {
    const { lessons } = progressStore.get();
    if (!lessons.includes(stage)) progressStore.set({ lessons: [...lessons, stage] });
  },
  /** 상장을 처음 연 날을 받은 날로 적는다. */
  receive(stage: AwardId) {
    const { awards } = progressStore.get();
    if (!awards[stage]) progressStore.set({ awards: { ...awards, [stage]: dayKey() }, ...(stage === 'all' && { graduated: diplomaCount(progressStore.get()) }) });
  },
  /** 이미 푼 문제를 다시 하다 틀린 것은 세지 않는다. */
  miss(id: string) {
    const { done, fails } = progressStore.get();
    if (KNOWN.has(id) && !done.includes(id)) progressStore.set({ fails: { ...fails, [id]: (fails[id] ?? 0) + 1 } });
  },
  /** 무엇이든 하나 풀 때마다 부른다. 이미 푼 문제를 다시 풀어도 센다. */
  countToday(id: string) {
    const today = dayKey();
    const { plan } = progressStore.get();
    const planned = plan?.day === today && plan.items.includes(id) && !plan.done.includes(id);
    progressStore.set({ ...addSolved(progressStore.get(), today), log: addLog(progressStore.get().log, today, { solved: 1 }), ...(planned && { plan: { ...plan, done: [...plan.done, id] } }) });
  },
  addTime(ms: number) {
    progressStore.set({ log: addLog(progressStore.get().log, dayKey(), { ms }) });
  },
  planFor(day: string) {
    if (progressStore.get().plan?.day !== day) progressStore.set({ plan: makePlan(progressStore.get(), day) });
  },
  keepMap(id: string) {
    const { maps } = progressStore.get();
    if (!maps.includes(id)) progressStore.set({ maps: [id, ...maps].slice(0, MAX_MAPS) });
  },
  /** 그림책에 넣는다. 저장하지 못하면 넣지 않고 false. */
  keepPicture(cells: string): boolean {
    const { pictures } = progressStore.get();
    if (pictures.includes(cells) || progressStore.set({ pictures: [cells, ...pictures].slice(0, MAX_PICTURES) })) return true;
    progressStore.set({ pictures });
    return false;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

// 다른 탭에서 모은 별을 옛 기록으로 덮어쓰지 않도록 따라간다. key가 null이면 전체 지우기다.
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key !== PROGRESS_KEY && event.key !== null) return;
  const before = progressStore.get();
  current = parseProgress(event.newValue);
  if (before.name !== current.name || before.paper.cells !== current.paper.cells || before.paper.model !== current.paper.model) swaps++;
  for (const listener of [...listeners]) listener();
});

export const useProgress = () => useSyncExternalStore(progressStore.subscribe, progressStore.get, progressStore.get);
