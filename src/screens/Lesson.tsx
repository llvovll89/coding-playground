import { useEffect, useRef, useState } from 'react';
import { ArrowFatLeftIcon } from '@phosphor-icons/react/dist/icons/ArrowFatLeft';
import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/icons/ArrowFatRight';
import { playSound } from '../audio/sound';
import { Board } from '../components/Board';
import { SayBar, TopBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { ProgramRow } from '../components/ProgramRow';
import { lastFrame, type Dir, type Program } from '../core/engine';
import { LESSONS } from '../core/lessons';
import { stageOf, type Stage } from '../core/levels';
import { calmPace, FIRST_STEP_MS, PASS_MS, STEP_MS } from '../core/pace';
import { useProgress } from '../core/progress';
import { execute } from '../core/puzzle';
import { facing, startAngle } from '../core/turns';
import { WORLD_OF } from '../core/world';
import { ignorePresses } from '../ignorePresses';

/** 시연이 끝난 모습을 이만큼 보여 준 뒤 처음부터 다시 한다. */
const HOLD_MS = 1900;
const CALM = window.matchMedia('(prefers-reduced-motion: reduce)');

/** 새 단계에서 배우는 것을 지렁이가 몸으로 보여 준다. 문제와 같은 판, 같은 카드를 쓴다. */
export function Lesson({ stage, onDone }: { stage: Stage; onDone: () => void }) {
  const pages = LESSONS[stage];
  const [{ index, frame }, setAt] = useState({ index: 0, frame: 0 });
  const { speed } = useProgress();
  const { say, level, plan, hideStar } = pages[index];
  const { result, uses } = execute({ level, ...plan });
  const { path, end } = result;
  const last = lastFrame(result);
  const passed = frame > 0 && !!uses[frame - 1]?.passed;

  useEffect(() => {
    if (frame === last && CALM.matches) return;
    const timer = setTimeout(() => setAt(at => ({ ...at, frame: frame === last ? 0 : frame + 1 })), calmPace(frame === last ? HOLD_MS : frame === 0 ? FIRST_STEP_MS * 2 : passed ? PASS_MS : STEP_MS, speed));
    return () => clearTimeout(timer);
  }, [index, frame, last, passed, speed]);

  // 앞 문제의 '다음'을 두 번 누르면 둘째 누름이 여기에 닿는다.
  const [openedAt] = useState(() => performance.now());
  function turn(to: number) {
    if (performance.now() - openedAt < 600) return;
    playSound('tap');
    ignorePresses();
    if (to < pages.length) setAt({ index: to, frame: 0 }); else onDone();
  }
  const nextButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { nextButton.current?.focus({ preventScroll: true }); }, []);

  const { face } = level;
  const dirAt = (i: number) => { const use = uses[i]; return use ? use.dir ?? (plan.program as Program)[use.card] as Dir : null; };
  const step = Math.min(frame, path.length - 1);
  const angle = face && (uses[step - 1]?.angle ?? startAngle(face));
  const finished = frame === last;
  const won = finished && end.kind === 'win' && !hideStar;
  const bumped = finished && end.kind === 'bump';
  const mood = won ? 'yum' : bumped ? 'oops' : 'happy';
  const use = frame > 0 ? uses[frame - 1] : null;

  return (
    <Scene world={WORLD_OF[stage]} layout="lesson">
      <TopBar title={stageOf(stage).name}>
        <span className="pages" role="img" aria-label={`그림 설명 ${pages.length}장 가운데 ${index + 1}장`}>{pages.map((_, i) => <i key={i} className={i === index ? 'on' : ''} />)}</span>
      </TopBar>
      <Board
        key={index} world={WORLD_OF[stage]} rows={level.rows} at={path[step]} won={won} stuck={bumped} star={hideStar ? null : undefined}
        trail={path.slice(0, step).map((at, i) => ({ at, dir: dirAt(i)!, card: face && ('go' as const) })).filter((_, i) => !uses[i].turned)}
        look={angle !== undefined ? facing(angle) : dirAt(step)} angle={angle} bump={bumped ? dirAt(last - 1) : null}
      />
      <section className="desk">
        <SayBar text={say} cards={!face} />
        <ProgramRow
          plan={plan} repeat={level.repeat} until={level.until} rules={level.rules} slots={level.slots} label="지렁이가 보여 주는 카드" disabled selected={null} hinted={null}
          inside={level.mine && { cards: level.mine.cards as Program, slots: level.mine.cards.length }}
          active={bumped || won ? null : use} stopped={bumped ? use : null} mood={mood} onSlot={() => {}} onUnloop={() => {}}
        />
        <div className="flex gap-2" onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
          {index > 0 && <button type="button" className="big-button remove-button" aria-label="앞 장 보기" onClick={() => turn(index - 1)}><ArrowFatLeftIcon weight="fill" aria-hidden="true" /></button>}
          <button type="button" className="big-button next-button" ref={nextButton} onClick={() => turn(index + 1)}>{index + 1 < pages.length ? '다음' : '해 보기!'}<ArrowFatRightIcon weight="fill" aria-hidden="true" /></button>
        </div>
      </section>
    </Scene>
  );
}
