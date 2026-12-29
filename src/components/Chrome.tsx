import { useEffect, useRef, type ReactNode } from 'react';
import { BookOpenIcon } from '@phosphor-icons/react/dist/icons/BookOpen';
import { HouseIcon } from '@phosphor-icons/react/dist/icons/House';
import { SpeakerHighIcon } from '@phosphor-icons/react/dist/icons/SpeakerHigh';
import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/icons/ArrowFatRight';
import { useArrive } from '../arrive';
import { speak, useAutoSpeak, useCanSpeak } from '../audio/speech';
import { isMakeOpen, newAward, stepAfter, useProgress } from '../core/progress';
import { isMine } from '../core/custom';
import { levelsOf, type Stage } from '../core/levels';
import { StarShape } from './Stars';
import { Words } from './Words';
import { awardHref, HOME, fromToday, hrefFor, MAKE, replaceRoute, TODAY, useRoute } from '../route';

/** 이 단계를 얼마나 풀었는지. 풀 때마다 지렁이 몸이 별 쪽으로 자란다. */
function StageWorm({ stage }: { stage: Stage }) {
  const { done } = useProgress();
  const levels = levelsOf(stage);
  const solved = levels.filter(level => done.includes(level.id)).length;
  return (
    <span className="stage-worm" role="img" aria-label={`${levels.length}개 중 ${solved}개 풀었어요`}>
      <i style={{ width: `${(solved / levels.length) * 100}%` }} /><StarShape className={solved === levels.length ? '' : 'asleep'} />
    </span>
  );
}

export function TopBar({ title, stage, onHelp, children }: { title: string; /** 배우는 문제면 그 단계. 제목 아래에 얼마나 풀었는지 보여 준다. */ stage?: Stage; /** 있으면 제목 옆에 그림 설명 단추를 둔다. */ onHelp?: () => void; children?: ReactNode }) {
  const heading = useArrive(title);
  return (
    <header className="top-bar">
      <a href={HOME} className="round-button" aria-label="처음 화면으로"><HouseIcon weight="fill" /></a>
      <div className="top-title"><h1 ref={heading} tabIndex={-1} className="title truncate">{title}</h1>{stage && <StageWorm stage={stage} />}</div>
      {onHelp && <button type="button" className="round-button help-button" aria-label="그림 설명 보기" onClick={onHelp}><BookOpenIcon weight="fill" /></button>}
      {children}
    </header>
  );
}

/** 안내 말풍선. 바뀔 때마다 읽어 주고, 스피커를 누르면 다시 읽는다. */
export function SayBar({ text, cards, children }: { text: string; /** 화살표 카드로 푸는 화면. 다른 화면의 '왼쪽 단추'나 '사과 위에서'까지 카드로 그리면 안 되고, 돌기는 왼쪽·오른쪽이 지렁이 기준이라 뺀다. */ cards?: boolean; /** 말 옆에 두는 단추. */ children?: ReactNode }) {
  useAutoSpeak(text);
  const canSpeak = useCanSpeak();
  return (
    <div className="say">
      {canSpeak && <button type="button" className="round-button" aria-label="다시 읽어 주기" onClick={() => speak(text)}><SpeakerHighIcon weight="fill" /></button>}
      <p role="status">{cards ? <Words text={text} /> : text}</p>
      {children}
    </div>
  );
}

/** 끝낸 뒤의 큰 버튼 하나. 다음 것이 없으면 처음 화면으로 간다. */
export function NextButton({ id }: { id: string }) {
  const progress = useProgress();
  const next = stepAfter(id, progress);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => { link.current?.focus({ preventScroll: true }); }, []);
  // 받은 길을 푼 기기에서는 만들기가 아직 잠겨 있을 수 있다.
  const mine = isMine(id) && isMakeOpen(progress);
  const { today } = useRoute();
  const award = newAward(id, progress);
  const href = award ? (today ? fromToday(awardHref(award)) : awardHref(award)) : today ? TODAY : mine ? MAKE : next ? hrefFor(next) : HOME;
  return (
    <a href={href} className="big-button next-button" ref={link} onClick={event => { event.preventDefault(); replaceRoute(href); }}>
      {award === 'all' ? '졸업장 받기' : award ? '상장 받기' : today ? '다음' : mine ? '또 만들기' : next ? '다음' : '처음으로'}<ArrowFatRightIcon weight="fill" aria-hidden="true" />
    </a>
  );
}
