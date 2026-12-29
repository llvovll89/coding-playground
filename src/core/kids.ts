import { useSyncExternalStore } from 'react';
import { safeGetItem, safeSetItem, storageKey } from '../storage';
import { EMPTY, NAME_MAX, parseProgress, PROGRESS_KEY, progressStore, type Progress } from './progress';

/** 한 기기를 같이 쓰는 아이의 수. 지금 노는 아이까지 센다. */
export const MAX_KIDS = 4;
/** 지금 놀지 않는 아이들의 기록. 지금 노는 아이의 기록은 전과 같은 자리(progress-v1)에 그대로 있어서, 혼자 쓰던 기기는 달라지는 것이 없다. */
export const KIDS_KEY = storageKey('kids-v1');

const tidy = (kid: Progress) => JSON.stringify(parseProgress(JSON.stringify(kid)));

/** 깨진 것은 버린다. 바꾸는 도중에 꺼졌으면 지금 노는 아이가 여기에도 남아 있어서 그것도 뺀다. */
export function parseKids(raw: string | null, now: Progress): Progress[] {
  let value: unknown = null;
  try { value = JSON.parse(raw ?? 'null'); } catch { /* 깨진 값은 아무도 없는 것으로 */ }
  if (!Array.isArray(value)) return [];
  const same = tidy(now);
  return value.filter(item => item && typeof item === 'object' && !Array.isArray(item)).map(item => parseProgress(JSON.stringify(item))).filter(kid => JSON.stringify(kid) !== same).slice(0, MAX_KIDS - 1);
}

/** 아이가 아니라 기기에 딸린 설정. 차례가 바뀌어도 그대로 따라간다. '모든 문제 열기'는 아이마다 다르다. */
const deviceSettings = ({ input, muted, noRead, speed, restAfter }: Progress) => ({ input, muted, noRead, speed, restAfter });

/** 새 아이는 처음부터 시작한다. 손가락인지 마우스인지와 소리 같은 기기 설정만 이어받는다. */
export const newKid = (from: Progress, name: string): Progress => ({ ...EMPTY, name: name.slice(0, NAME_MAX), ...deviceSettings(from) });

/** 차례를 넘겨받는 아이. 자기 기록에 지금 기기의 설정을 입힌다. */
export const takeTurn = (kid: Progress, from: Progress): Progress => ({ ...kid, ...deviceSettings(from) });

export const kidName = (kid: Progress) => kid.name.trim() || '이름 없는 친구';

/** 새 아이의 이름으로 쓸 수 없는 까닭. 얼굴이 같을 수 있어서 이름으로 가린다. */
export function nameProblem(name: string, kids: readonly Progress[]): 'empty' | 'taken' | null {
  if (!name.trim()) return 'empty';
  return kids.some(kid => kid.name.trim() === name.trim()) ? 'taken' : null;
}

let others: readonly Progress[] | null = null;
/** 아이를 바꾼 횟수. 바뀌면 지도를 새로 그린다. */
let turn = 0;
const listeners = new Set<() => void>();
const save = (list: readonly Progress[]) => safeSetItem(KIDS_KEY, JSON.stringify(list));
function put(list: readonly Progress[]) {
  others = list;
  for (const listener of [...listeners]) listener();
}

/** 지금 노는 아이를 next로 바꾸고, 나머지를 rest로 남긴다. 저장하지 못하면 그대로 두고 false. */
function change(next: Progress, rest: readonly Progress[]): boolean {
  const now = progressStore.get();
  const before = kidsStore.get();
  // 도중에 꺼져도 아무도 잃지 않도록, 먼저 모두를 적어 두고 지금 아이를 바꾼 다음에 남은 아이만 추린다.
  // 모두를 적을 자리가 없으면(지금 아이가 잠깐 두 번 들어간다) 그 단계를 건너뛴다. 못 바꾸는 것보다 낫다.
  save([...before, now]);
  if (!progressStore.set(next) || !save(rest)) {
    progressStore.set(now);
    save(before);
    return false;
  }
  turn++;
  put(rest);
  return true;
}

export const kidsStore = {
  get(): readonly Progress[] {
    if (!others) {
      const raw = safeGetItem(KIDS_KEY);
      others = parseKids(raw, progressStore.get());
      // 바꾸다 꺼져서 남은 지금 아이의 사본은 바로 치운다. 두면 그 아이가 별을 더 모은 뒤에는 다른 아이로 보인다.
      if (raw !== null && JSON.stringify(others) !== raw) save(others);
    }
    return others;
  },
  turn: () => turn,
  /** 새 아이를 만들고 그 아이의 차례로 바꾼다. */
  add(name: string): boolean {
    const now = progressStore.get();
    const before = kidsStore.get();
    if (before.length + 1 >= MAX_KIDS || nameProblem(name, [now, ...before])) return false;
    return change(newKid(now, name.trim()), [...before, now]);
  },
  /** 지금 아이는 고른 아이가 있던 자리로 간다. */
  switchTo(index: number): boolean {
    const now = progressStore.get();
    const before = kidsStore.get();
    return index in before && change(takeTurn(before[index], now), before.map((kid, i) => (i === index ? now : kid)));
  },
  /** 기록 파일에 든 아이들로 모두 바꾼다. 이 기기에 있던 아이들은 지워진다. */
  restore(next: Progress, rest: readonly Progress[]): boolean {
    const now = progressStore.get();
    const before = kidsStore.get();
    // 먼저 비우고 채운다. 그래야 다 바꾼 뒤보다 자리를 더 쓰는 순간이 없고, 도중에 꺼져도 이 기기의 아이와 파일의 아이가 섞여 남지 않는다.
    if (!save([]) || !progressStore.set(next) || !save(rest)) {
      progressStore.set(now);
      save(before);
      return false;
    }
    turn++;
    put(rest);
    return true;
  },
  remove(index: number): boolean {
    const rest = kidsStore.get().filter((_, i) => i !== index);
    if (!save(rest)) return false;
    put(rest);
    return true;
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

// 다른 탭에서 아이를 바꾸거나 지웠으면 따라간다. 지금 아이가 바뀌어도 다시 읽어야 같은 아이가 두 번 나오지 않는다.
if (typeof window !== 'undefined') window.addEventListener('storage', event => {
  if (event.key !== KIDS_KEY && event.key !== PROGRESS_KEY && event.key !== null) return;
  others = null;
  for (const listener of [...listeners]) listener();
});

export const useKids = () => useSyncExternalStore(kidsStore.subscribe, kidsStore.get, kidsStore.get);
export const useKidTurn = () => useSyncExternalStore(kidsStore.subscribe, kidsStore.turn, kidsStore.turn);
