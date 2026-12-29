import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowFatLeftIcon } from '@phosphor-icons/react/dist/icons/ArrowFatLeft';
import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/icons/ArrowFatRight';
import { playSound } from '../audio/sound';
import { SayBar, TopBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { Thing } from '../components/Things';
import { aroundOf, FINDS, type Find as FindPage } from '../core/finds';
import { calmPace } from '../core/pace';
import { useProgress } from '../core/progress';
import { ignorePresses } from '../ignorePresses';
import { backTo, PLAYS } from '../route';

/** 물건이 움직이는 것과 빛나는 줄을 번갈아 볼 수 있을 만큼 느리다. */
const THING_MS = 1100;

/** 생활 속에서 코딩 찾기. 배운 것이 집과 길에서 어떻게 쓰이는지 눌러 본다. */
export function Find() {
  const [index, setIndex] = useState(0);
  function turn(to: number) {
    playSound('tap');
    ignorePresses();
    if (to < FINDS.length) setIndex(to); else backTo(PLAYS);
  }
  return <Page key={index} find={FINDS[index]} index={index} onTurn={turn} />;
}

function Page({ find, index, onTurn }: { find: FindPage; index: number; onTurn: (to: number) => void }) {
  const [{ run, frame }, setAt] = useState<{ run: number | null; frame: number }>({ run: null, frame: 0 });
  const { speed } = useProgress();
  const { steps = [], end } = run === null ? {} : find.runs[run];
  const moving = run !== null && frame < steps.length;
  const step = steps[Math.min(frame, steps.length - 1)];
  const around = moving ? aroundOf(find, step.line) : [];

  useEffect(() => {
    if (!moving) return;
    playSound('step');
    const timer = setTimeout(() => setAt(at => ({ ...at, frame: frame + 1 })), calmPace(THING_MS, speed));
    return () => clearTimeout(timer);
  }, [moving, run, frame, speed]);

  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { if (moving) list.current?.querySelector('.now')?.scrollIntoView({ block: 'nearest' }); }, [moving, frame]);

  const last = index === FINDS.length - 1;
  return (
    <Scene world="garden">
      <TopBar title={find.name}>
        <span className="pages" role="img" aria-label={`물건 ${FINDS.length}개 가운데 ${index + 1}번째`}>{FINDS.map(({ id }, i) => <i key={id} className={i === index ? 'on' : ''} />)}</span>
      </TopBar>
      <div className="gadget-box"><Thing id={find.id} look={step?.look ?? find.rest} moving={moving} label={find.name} /></div>
      <section className="desk code-desk">
        <SayBar text={run !== null && !moving ? end! : find.say} />
        <ol className="code" ref={list} aria-label={`${find.name} 속의 코드`}>
          {find.lines.map(({ depth, code, what }, i) => (
            <li key={i} className={moving && step.line === i ? 'now' : around.includes(i) ? 'around' : ''} style={{ '--depth': depth } as CSSProperties}><code>{code}</code><span className="code-mean">{what}</span></li>
          ))}
        </ol>
        <div className={`flex gap-2 find-buttons ${find.runs.length > 1 ? 'two' : ''}`} onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
          {index > 0 && <button type="button" className="big-button remove-button" aria-label="앞 물건 보기" onClick={() => onTurn(index - 1)}><ArrowFatLeftIcon weight="fill" aria-hidden="true" /></button>}
          {find.runs.map(({ button }, i) => <button key={button} type="button" className="big-button go-button" onClick={() => setAt({ run: i, frame: 0 })}>{button}</button>)}
          <button type="button" className="big-button remove-button" aria-label={last ? '놀이방으로' : '다음 물건 보기'} onClick={() => onTurn(index + 1)}><ArrowFatRightIcon weight="fill" aria-hidden="true" /></button>
        </div>
      </section>
    </Scene>
  );
}
