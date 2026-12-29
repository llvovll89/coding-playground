import { useEffect, useLayoutEffect, useState } from 'react';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { useArrive } from '../arrive';
import { Character } from '../components/Character';
import { SayBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { StarShape } from '../components/Stars';
import { REST_MS, REST_STARS } from '../core/rest';
import { endRest, restedFor } from '../rest';

const litNow = () => Math.min(REST_STARS, Math.floor(restedFor() / (REST_MS / REST_STARS)));

/** 오래 놀면 나오는 쉬는 시간. 남은 시간을 숫자 대신 하나씩 뜨는 별로 보여 준다. */
export function Rest() {
  const [lit, setLit] = useState(litNow);
  const done = lit >= REST_STARS;
  const heading = useArrive('쉬는 시간');
  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);
  useEffect(() => {
    if (done) return;
    const timer = setInterval(() => setLit(litNow()), 250);
    return () => clearInterval(timer);
  }, [done]);
  return (
    <Scene world="moon">
      <header className="top-bar"><h1 ref={heading} tabIndex={-1} className="title rest-title">쉬는 시간</h1></header>
      <div className="night" role="img" aria-label={`별 ${REST_STARS}개 중 ${lit}개가 떴어요`}>
        <div className="night-stars">{Array.from({ length: REST_STARS }, (_, i) => <StarShape key={i} className={i < lit ? 'lit' : ''} />)}</div>
        <Character className="night-worm" mood={done ? 'yum' : 'sleepy'} />
      </div>
      <section className="desk">
        <SayBar text={done ? '별이 다 떴어! 이제 또 놀아도 좋아.' : '눈을 쉬는 시간이야! 창밖 먼 곳을 보자.'} />
        <button type="button" className="big-button next-button" disabled={!done} onClick={endRest}>{done ? <><PlayIcon weight="fill" aria-hidden="true" />다 쉬었어</> : '쉬는 중'}</button>
      </section>
    </Scene>
  );
}
