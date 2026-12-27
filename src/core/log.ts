import { DAILY_GOAL, dayKey, isDay, type Stamps } from './stamps';

/** 하루에 놀이한 시간과 푼 수. 어른 화면에서 본다. */
export interface DayLog { day: string; ms: number; solved: number }
const KEEP = 14;
const count = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) && value > 0 ? Math.floor(value) : 0);

/** 저장된 기록을 읽는다. 1.1까지는 기록이 없었으므로, 도장을 받은 날은 적어도 그만큼 푼 것으로 채운다. */
export function readLog(value: unknown, { day, solved, stamps }: Stamps): DayLog[] {
  if (value === undefined) return [...stamps.filter(item => item !== day).map(item => ({ day: item, ms: 0, solved: DAILY_GOAL })), ...(day ? [{ day, ms: 0, solved }] : [])].slice(-KEEP);
  if (!Array.isArray(value)) return [];
  const days = value.filter((item): item is DayLog => !!item && typeof item === 'object' && isDay((item as DayLog).day));
  return days.reduce<DayLog[]>((log, item) => addLog(log, item.day, { ms: count(item.ms), solved: count(item.solved) }), []);
}

/** 날짜순이 아니라 적은 차례로 남긴다. 기기 날짜가 한동안 미래였더라도 오늘 기록이 밀려나지 않는다. */
export function addLog(log: readonly DayLog[], day: string, { ms = 0, solved = 0 }: { ms?: number; solved?: number }): DayLog[] {
  const before = log.find(item => item.day === day) ?? { day, ms: 0, solved: 0 };
  return [...log.filter(item => item.day !== day), { day, ms: before.ms + ms, solved: before.solved + solved }].slice(-KEEP);
}

/** 오늘까지 이레. 놀지 않은 날도 0으로 넣는다. */
export function lastWeek(log: readonly DayLog[], now: Date = new Date()): (DayLog & { weekday: string })[] {
  return Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6 + i);
    const day = dayKey(date);
    return { ...(log.find(item => item.day === day) ?? { day, ms: 0, solved: 0 }), weekday: '일월화수목금토'[date.getDay()] };
  });
}
/** 잠깐이라도 놀았으면 1분으로 적는다. */
export const minutes = (ms: number) => (ms > 0 ? Math.max(1, Math.round(ms / 60_000)) : 0);
