import { useRef, useState } from 'react';
import { CaretLeftIcon } from '@phosphor-icons/react/dist/icons/CaretLeft';
import { CaretRightIcon } from '@phosphor-icons/react/dist/icons/CaretRight';
import { useProgress } from '../core/progress';
import { DAILY_GOAL, monthDays, solvedOn } from '../core/stamps';
import { useToday } from '../today';
import { StampShape } from './Stamp';

/** 홈의 도장 단추와 달력. */
export function StampBook() {
  const progress = useProgress();
  const today = useToday();
  const dialog = useRef<HTMLDialogElement>(null);
  /** 몇 달 전을 보고 있는지. */
  const [back, setBack] = useState(0);
  const { stamps } = progress;
  const left = DAILY_GOAL - solvedOn(progress, today);
  const got = stamps.includes(today);
  const [year, month] = today.split('-').map(Number);
  const shown = new Date(year, month - 1 - back, 1);

  return (
    <>
      <button type="button" className="round-button stamp-button" aria-label={`도장 달력, ${got ? '오늘 도장을 받았어요' : `오늘 ${left}개 더 풀면 도장`}`} onClick={() => { setBack(0); dialog.current?.showModal(); }}>
        <StampShape empty={!got} />
      </button>
      <dialog ref={dialog} className="picker" aria-labelledby="stamps-title" onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
        <div className="grid gap-3 p-5">
          <div className="flex items-center justify-between">
            <button type="button" className="round-button month-button" aria-label="지난달" onClick={() => setBack(back + 1)}><CaretLeftIcon weight="bold" /></button>
            <h2 id="stamps-title" className="title">{shown.getFullYear() !== year && `${shown.getFullYear()}년 `}{shown.getMonth() + 1}월</h2>
            <button type="button" className="round-button month-button" aria-label="다음 달" disabled={!back} onClick={() => setBack(back - 1)}><CaretRightIcon weight="bold" /></button>
          </div>
          <ol className="month">
            {[...'일월화수목금토'].map(name => <li key={name} className="weekday" aria-hidden="true">{name}</li>)}
            {monthDays(shown).map((day, i) => {
              if (!day) return <li key={i} aria-hidden="true" />;
              const stamped = stamps.includes(day);
              const date = Number(day.slice(8));
              return <li key={i} className={day === today ? 'day today-cell' : 'day'}>{stamped ? <><StampShape /><span className="sr-only">{date}일, 도장</span></> : date}</li>;
            })}
          </ol>
          <p className="text-center">{got ? '오늘 도장 꾹! 내일 또 만나.' : `오늘 ${left}개 더 풀면 도장을 받아!`}</p>
          <button type="button" className="big-button go-button" onClick={() => dialog.current?.close()}>좋아!</button>
        </div>
      </dialog>
    </>
  );
}
