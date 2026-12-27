/** 하루에 이만큼 풀면 도장을 찍는다. 10~15분이면 되는 양이다. */
export const DAILY_GOAL = 3;
/** 지난 도장은 이만큼만 간직한다. */
const KEEP = 400;

export interface Stamps {
  /** 마지막으로 푼 날과 그날 푼 수. */
  day: string;
  solved: number;
  /** 도장을 받은 날들. 오래된 것이 앞에 온다. */
  stamps: readonly string[];
}

/** 기기의 시간대로 센 날짜. toISOString은 아침 9시 전을 어제로 센다. */
export const dayKey = (date: Date = new Date()) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const solvedOn = (state: Stamps, day: string) => (state.day === day ? state.solved : 0);

export function addSolved(state: Stamps, day: string): Stamps {
  const solved = solvedOn(state, day) + 1;
  const earned = solved >= DAILY_GOAL && !state.stamps.includes(day);
  return { day, solved, stamps: earned ? [...state.stamps, day].slice(-KEEP) : state.stamps };
}

export const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

export function readStamps(v: Record<string, unknown>): Stamps {
  const counted = isDay(v.day) && Number.isSafeInteger(v.solved) && (v.solved as number) > 0;
  return {
    day: counted ? (v.day as string) : '', solved: counted ? (v.solved as number) : 0,
    stamps: Array.isArray(v.stamps) ? [...new Set(v.stamps.filter(isDay))].slice(-KEEP) : [],
  };
}

/** 달력 한 달. 첫 주 앞의 빈칸은 null이다. */
export function monthDays(date: Date): (string | null)[] {
  const year = date.getFullYear(), month = date.getMonth();
  const blanks = new Date(year, month, 1).getDay();
  const count = new Date(year, month + 1, 0).getDate();
  return [...Array.from({ length: blanks }, () => null), ...Array.from({ length: count }, (_, i) => dayKey(new Date(year, month, i + 1)))];
}
