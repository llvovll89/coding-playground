import { useEffect, useState, type MouseEvent } from 'react';
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/icons/ArrowsClockwise';
import { GiftIcon } from '@phosphor-icons/react/dist/icons/Gift';
import { HouseIcon } from '@phosphor-icons/react/dist/icons/House';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { SparkleIcon } from '@phosphor-icons/react/dist/icons/Sparkle';
import { Character } from '../components/Character';
import { SayBar, TopBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { StampShape } from '../components/Stamp';
import { StarShape } from '../components/Stars';
import { SURPRISE_ITEM } from '../core/daily';
import { LEVELS, levelName, type Level, type Stage } from '../core/levels';
import { progressStore, useProgress } from '../core/progress';
import { WORLD_OF } from '../core/world';
import { fromToday, HOME, hrefFor, replaceRoute, SURPRISE } from '../route';
import { useToday } from '../today';

/** 오늘의 놀이. 하나를 풀 때마다 여기로 돌아와 다음 것을 한다. */
export function Today() {
  const { plan, done, stamps } = useProgress();
  const today = useToday();
  // 다른 탭에서 기록을 바꾸면 계획이 사라지거나 다른 날 것이 될 수 있다.
  useEffect(() => { progressStore.planFor(today); }, [today, plan?.day]);
  // 문제에서 '다음'을 두 번 누르면 둘째 누름이 같은 자리의 이 단추에 닿는다.
  const [openedAt] = useState(() => performance.now());
  if (plan?.day !== today) return null;

  const next = plan.items.find(id => !plan.done.includes(id));
  /** 기록을 바꿔 끼워서, 몇 개를 풀었든 뒤로 가기 한 번에 홈으로 간다. */
  const go = (event: MouseEvent, href: string) => { event.preventDefault(); if (performance.now() - openedAt >= 600) replaceRoute(href); };
  const nextHref = next && fromToday(next === SURPRISE_ITEM ? SURPRISE : hrefFor(next));
  const left = plan.items.length - plan.done.length;
  return (
    <Scene world="pond">
      <TopBar title="오늘의 놀이" />
      <ol className="daily">
        {plan.items.map(id => {
          const level = LEVELS.find((item): item is Level & { stage: Stage } => item.id === id);
          const solved = plan.done.includes(id);
          const Icon = id === SURPRISE_ITEM ? GiftIcon : done.includes(id) && !solved ? ArrowsClockwiseIcon : SparkleIcon;
          return (
            <li key={id} className={`world-${level ? WORLD_OF[level.stage] : 'tree'} ${id === next ? 'daily-next' : ''}`}>
              <span className="daily-mark">{solved ? <StarShape /> : <Icon weight="fill" aria-hidden="true" />}</span>
              <b>{level ? levelName(level) : '깜짝 문제'}</b>
              <span className="sr-only">{solved ? '풀었어요' : id === next ? '이번에 할 것' : ''}</span>
              {id === next && <Character className="daily-here" />}
            </li>
          );
        })}
      </ol>
      <section className="desk">
        <SayBar text={!next ? '오늘의 놀이 끝! 내일 또 만나.' : left === plan.items.length ? '오늘은 이 세 가지를 해 보자!' : `잘했어! 이제 ${left}개 남았어.`} />
        {nextHref
          ? <a href={nextHref} className="big-button next-button" onClick={event => go(event, nextHref)}><PlayIcon weight="fill" aria-hidden="true" />{left === plan.items.length ? '시작!' : '다음'}</a>
          : <div className="flex items-center gap-3">{stamps.includes(today) && <StampShape className="size-14 shrink-0" />}<a href={HOME} className="big-button next-button" onClick={event => go(event, HOME)}><HouseIcon weight="fill" aria-hidden="true" />지도로</a></div>}
      </section>
    </Scene>
  );
}
