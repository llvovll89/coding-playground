import { useProgress } from '../core/progress';
import { DAILY_GOAL, solvedOn } from '../core/stamps';
import { useToday } from '../today';
import { StarShape } from './Stars';

/** 학교에서 받는 '참 잘했어요' 도장처럼, 물결 테두리 안에 별이 있다. 아직이면 자리만 보여 준다. */
export function StampShape({ empty, className }: { empty?: boolean; className?: string }) {
  const petals = Array.from({ length: 12 }, (_, i) => i * 30);
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      {empty ? <circle cx="40" cy="40" r="31" fill="none" stroke="#75658c" strokeWidth="5" strokeDasharray="10 9" strokeLinecap="round" /> : <>
        {petals.map(a => <circle key={a} cx="40" cy="11" r="9" fill="#d5333c" transform={`rotate(${a} 40 40)`} />)}
        <circle cx="40" cy="40" r="30" fill="#d5333c" /><circle cx="40" cy="40" r="25" fill="none" stroke="#fff" strokeWidth="3" />
      </>}
      <path d="M40 22l5.5 11.5 12.5 1.7-9.2 8.7 2.3 12.5L40 50.3l-11.1 6.1 2.3-12.5-9.2-8.7 12.5-1.7z" fill={empty ? '#cdbfe0' : '#fff'} />
    </svg>
  );
}

/** 문제를 푼 뒤 제목 줄에 뜬다. 하루 몫을 채우면 도장으로 바뀐다. */
export function TodayDots() {
  const progress = useProgress();
  const solved = solvedOn(progress, useToday());
  if (solved >= DAILY_GOAL) return <span className="today" role="img" aria-label="오늘의 도장을 받았어요"><StampShape className="today-stamp" /></span>;
  return (
    <span className="today" role="img" aria-label={`오늘 ${solved}개 풀었어요. ${DAILY_GOAL}개를 풀면 도장을 받아요`}>
      {Array.from({ length: DAILY_GOAL }, (_, i) => <StarShape key={i} className={i < solved ? '' : 'empty'} />)}
    </span>
  );
}
