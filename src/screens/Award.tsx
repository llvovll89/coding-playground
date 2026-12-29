import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { HouseIcon } from '@phosphor-icons/react/dist/icons/House';
import { PrinterIcon } from '@phosphor-icons/react/dist/icons/Printer';
import { Character } from '../components/Character';
import { SayBar, TopBar } from '../components/Chrome';
import { useSkyBar } from '../components/Scene';
import { MedalShape } from '../components/Medal';
import { StampShape } from '../components/Stamp';
import { StarShape } from '../components/Stars';
import { CODING_WORD } from '../core/code';
import { levelsOf, stageOf } from '../core/levels';
import { canGraduate, diplomaCount, NAME_MAX, progressStore, useProgress, type AwardId } from '../core/progress';
import { WORLD_OF } from '../core/world';
import { awardHref, fromToday, HOME, replaceRoute, TODAY, useRoute } from '../route';

const dateWords = (day: string) => { const [y, m, d] = day.split('-').map(Number); return `${y}년 ${m}월 ${d}일`; };

/** 단계를 모두 풀면 받는 상장. 모든 문제를 풀면 졸업장(all)이 된다. 처음 연 날이 받은 날이 된다. */
export function Award({ stage }: { stage: AwardId }) {
  const progress = useProgress();
  const { name, awards } = progress;
  const all = stage === 'all';
  useSkyBar(all ? 'castle' : WORLD_OF[stage]);
  const title = `${all ? '꼬마 코딩' : stageOf(stage).name} 박사`;
  const word = all ? undefined : CODING_WORD[stage];
  const day = awards[stage];
  const { today } = useRoute();
  // 마지막 단계의 상장을 받고 나면 이어서 졸업장을 받는다.
  const graduate = !all && canGraduate(progress);
  const back = graduate ? (today ? fromToday(awardHref('all')) : awardHref('all')) : today ? TODAY : HOME;
  useEffect(() => { progressStore.receive(stage); }, [stage]);
  // 지도의 메달에서 들어오면 내려가 있던 자리가 남아서, 상장 윗부분이 화면 밖으로 벗어난다.
  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);
  // '상장 받기'를 두 번 누르면 둘째 누름이 같은 자리의 이 단추들에 닿는다.
  const [openedAt] = useState(() => performance.now());
  const ready = () => performance.now() - openedAt >= 600;

  return (
    <main className={`world world-${all ? 'castle' : WORLD_OF[stage]}`}>
    {all && <div className="star-rain" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <StarShape key={i} style={{ '--i': i } as CSSProperties} />)}</div>}
    <div className="award">
      <TopBar title={all ? '졸업장' : '상장'} />
      <article className="paper">
        <MedalShape className="paper-medal" />
        <h2>{title}</h2>
        <label className="paper-name">
          <span className="sr-only">상장에 쓸 이름</span>
          <input value={name} maxLength={NAME_MAX} placeholder="이름을 써 봐!" autoComplete="off" onChange={event => progressStore.set({ name: event.target.value })} />
        </label>
        <p>위 어린이는 {all ? '꼬마 코딩의' : stageOf(stage).name} 문제 {all ? diplomaCount(progress) : levelsOf(stage).length}개를<br />모두 풀었기에 이 {all ? '졸업장' : '상장'}을 줍니다.</p>
        {word && <p>코딩에서 배운 것: <b>{word.name}</b>({word.what})</p>}
        <p className="paper-day">{day && dateWords(day)}</p>
        <div className="paper-sign"><Character className="size-14" mood="yum" /><b>꼬마 코딩</b><StampShape className="size-14" /></div>
      </article>
      <div className="desk award-desk">
        <SayBar text={all ? `우아, 끝까지 해냈어! 이제 ${title}야!` : `축하해! ${title}가 됐어!${word ? ` ${word.say}` : ''}`} />
        <div className="flex gap-2">
          <button type="button" className="big-button quiet-button" onClick={() => { if (ready()) window.print(); }}><PrinterIcon weight="fill" aria-hidden="true" />종이로 뽑기</button>
          <a href={back} className="big-button next-button" onClick={event => { event.preventDefault(); if (ready()) replaceRoute(back); }}>{graduate ? '졸업장 받기' : today ? '다음' : <><HouseIcon weight="fill" aria-hidden="true" />지도로</>}</a>
        </div>
      </div>
    </div></main>
  );
}
