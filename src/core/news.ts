import { LEVELS, levelName, STAGES, type Level, type Stage } from './levels';
import { lastWeek, minutes } from './log';
import { starsIn, stuckLevels, type Progress } from './progress';

/** 떨어져 있는 가족에게 보낼 짧은 글. 어른이 읽어 보고 직접 보낸다. */
export function newsWords(progress: Progress, now: Date = new Date()): string {
  const week = lastWeek(progress.log, now);
  const played = week.filter(({ ms, solved }) => ms > 0 || solved > 0);
  const sum = (key: 'ms' | 'solved') => week.reduce((total, item) => total + item[key], 0);
  const spent = minutes(sum('ms'));
  const next = LEVELS.find(level => !progress.done.includes(level.id));
  const stuck = stuckLevels(progress).slice(0, 3).map(level => `${levelName(level as Level & { stage: Stage })}(${progress.fails[level.id]}번${progress.done.includes(level.id) ? ', 풀었어요' : ''})`);
  return [
    `${progress.name.trim() ? `${progress.name.trim()}의 ` : ''}꼬마 코딩 소식 (${now.getMonth() + 1}월 ${now.getDate()}일)`,
    `푼 문제: ${STAGES.reduce((total, { id }) => total + starsIn(id, progress), 0)} / ${LEVELS.length}`,
    played.length ? `최근 7일: ${played.length}일 동안 ${spent ? `약 ${spent}분 놀고 ` : ''}${sum('solved')}번 풀었어요.` : '최근 7일: 아직 놀지 않았어요.',
    next ? `다음 문제: ${levelName(next as Level & { stage: Stage })}` : '모든 문제를 풀었어요!',
    ...(stuck.length ? [`여러 번 틀린 문제: ${stuck.join(', ')}`] : []),
  ].join('\n');
}
