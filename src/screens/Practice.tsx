import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { ArrowFatUpIcon } from '@phosphor-icons/react/dist/icons/ArrowFatUp';
import { playSound } from '../audio/sound';
import { Board, type Step } from '../components/Board';
import { Apple, Character, Leaf } from '../components/Character';
import { Burrow } from '../components/Scenery';
import { TodayDots } from '../components/Stamp';
import { NewHat } from '../components/NewHat';
import { NextButton, SayBar, TopBar } from '../components/Chrome';
import { useSkyBar } from '../components/Scene';
import { move, same, starOf, startOf, type Dir } from '../core/engine';
import type { Practice as PracticeItem } from '../core/practice';
import { progressStore, stepAfter, useProgress } from '../core/progress';
import { HOME, hrefFor, replaceRoute } from '../route';

type Spot = [x: number, y: number];
const APPLES: Spot[] = [[22, 28], [74, 22], [50, 62], [18, 78], [80, 74]];
const DRAG_APPLES: Spot[] = [[20, 24], [22, 76], [42, 50]];
const LEAVES: Spot[] = [[15, 20], [40, 16], [68, 22], [86, 45], [62, 55], [36, 50], [14, 62], [32, 82], [58, 84], [84, 80]];

const place = ([x, y]: Spot): CSSProperties => ({ left: `${x}%`, top: `${y}%` });

/** 부르는 쪽에서 key={item.id}로 연습마다 새로 시작시킨다. */
export function Practice({ item }: { item: PracticeItem }) {
  useSkyBar('soil');
  const [done, setDone] = useState(false);
  const next = stepAfter(item.id, useProgress());
  const [openedAt] = useState(() => performance.now());

  function finish() {
    setDone(true);
    playSound('win');
    progressStore.finish(item.id);
    progressStore.countToday(item.id);
  }

  function skip() {
    // 앞 화면의 '다음'을 두 번 누르면 둘째 누름이 여기에 닿는다.
    if (performance.now() - openedAt < 600) return;
    replaceRoute(next ? hrefFor(next) : HOME);
  }

  return (
    <main className="world world-soil"><div className="play">
      <TopBar title={item.name}>{done && <TodayDots />}</TopBar>
      {item.kind === 'keys' ? <KeysField done={done} onDone={finish} />
        : item.kind === 'drag' ? <DragField onDone={finish} />
          : <PickField kind={item.kind} onDone={finish} />}
      <section className="desk">
        <SayBar text={done ? '참 잘했어!' : item.say} />
        <NewHat show={done} />
        <div className="worm">
          <Character className="worm-head" mood={done ? 'yum' : 'happy'} />
          {done ? <NextButton id={item.id} /> : <button type="button" className="big-button quiet-button" onClick={skip}>건너뛰기</button>}
        </div>
      </section>
    </div></main>
  );
}

/** 남은 물건의 번호를 들고 있다가, 다 없어지면 onDone을 한 번 부른다. */
function useLeft(count: number, onDone: () => void) {
  const [left, setLeft] = useState(() => Array.from({ length: count }, (_, i) => i));
  // 마우스로 빨리 쓸면 다시 그리기 전에 두 개가 한꺼번에 잡힌다. 최신 목록을 따로 들고 있어야 되살아나지 않는다.
  const latest = useRef(left);
  function take(index: number) {
    if (!latest.current.includes(index)) return;
    playSound('pop');
    latest.current = latest.current.filter(i => i !== index);
    setLeft(latest.current);
    if (!latest.current.length) onDone();
  }
  return { left, take };
}

function PickField({ kind, onDone }: { kind: 'tap' | 'hover'; onDone: () => void }) {
  const spots = kind === 'tap' ? APPLES : LEAVES;
  const { left, take } = useLeft(spots.length, onDone);
  return (
    <div className="field">
      {!left.length && <div className="thing big" style={place([50, 50])}><Character className="cheer size-full" mood="yum" /></div>}
      {left.map(i => kind === 'tap'
        ? <button key={i} type="button" className="thing" style={place(spots[i])} aria-label="사과" onClick={() => take(i)}><Apple className="size-full" /></button>
        : <div key={i} className="thing" style={place(spots[i])} onPointerEnter={() => take(i)}><Leaf className="size-full" /></div>)}
    </div>
  );
}

/** 이만큼은 움직여야 끈 것으로 본다. 제자리에서 누르기만 한 것과 구별한다. */
const MIN_DRAG = 24;

function DragField({ onDone }: { onDone: () => void }) {
  const { left, take } = useLeft(DRAG_APPLES.length, onDone);
  const eater = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<{ index: number; pointer: number; fromX: number; fromY: number; x: number; y: number } | null>(null);
  const near = drag !== null && Math.hypot(drag.x, drag.y) > MIN_DRAG;

  function start(event: PointerEvent, index: number) {
    if (drag || event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    playSound('tap');
    setDrag({ index, pointer: event.pointerId, fromX: event.clientX, fromY: event.clientY, x: 0, y: 0 });
  }
  function follow(event: PointerEvent) {
    if (drag?.pointer === event.pointerId) setDrag({ ...drag, x: event.clientX - drag.fromX, y: event.clientY - drag.fromY });
  }
  function drop(event: PointerEvent) {
    if (drag?.pointer !== event.pointerId) return;
    const mouth = eater.current?.getBoundingClientRect();
    // 손이 서툴러도 되도록 지렁이 둘레까지 넉넉하게 받아 준다.
    const slack = 28;
    const dragged = Math.hypot(event.clientX - drag.fromX, event.clientY - drag.fromY) > MIN_DRAG;
    if (dragged && mouth && event.clientX > mouth.left - slack && event.clientX < mouth.right + slack && event.clientY > mouth.top - slack && event.clientY < mouth.bottom + slack) take(drag.index);
    setDrag(null);
  }

  return (
    <div className="field">
      <div ref={eater} className={`thing big ${near ? 'waiting' : ''}`} style={place([80, 50])}><Burrow /><Character className={`relative size-full ${left.length ? '' : 'cheer'}`} mood={near || !left.length ? 'yum' : 'happy'} /></div>
      {left.map(i => {
        const held = drag?.index === i;
        return (
          <div
            key={i} className={`thing draggable ${held ? 'held' : ''}`}
            style={{ ...place(DRAG_APPLES[i]), '--dx': `${held ? drag.x : 0}px`, '--dy': `${held ? drag.y : 0}px` } as CSSProperties}
            onPointerDown={event => start(event, i)} onPointerMove={follow} onPointerUp={drop} onPointerCancel={() => setDrag(null)}
          ><Apple className="size-full" /></div>
        );
      })}
    </div>
  );
}

const KEYS_MAP = ['..*', '...', 'S..'];
const KEYS: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

function KeysField({ done, onDone }: { done: boolean; onDone: () => void }) {
  const [at, setAt] = useState(() => startOf(KEYS_MAP));
  const [trail, setTrail] = useState<Step[]>([]);
  const [pressed, setPressed] = useState<Dir | null>(null);

  useEffect(() => {
    if (done) return;
    function down(event: KeyboardEvent) {
      const dir = KEYS[event.key];
      if (!dir || event.ctrlKey || event.altKey || event.metaKey) return;
      event.preventDefault();
      if (event.repeat) return;
      setPressed(dir);
      const to = move(KEYS_MAP, at, dir);
      playSound(to ? 'step' : 'bump');
      if (!to) return;
      setAt(to);
      setTrail(steps => [...steps, { at, dir }].slice(-8));
      if (same(to, starOf(KEYS_MAP))) onDone();
    }
    const up = () => setPressed(null);
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); };
  }, [at, done, onDone]);

  return (
    <div className="keys-field">
      <Board world="soil" rows={KEYS_MAP} at={at} trail={trail} look={pressed} won={done} />
      <div className="keycaps" aria-hidden="true">
        {(['up', 'left', 'down', 'right'] as const).map(dir => <kbd key={dir} className={`key-${dir} card-${dir} ${pressed === dir ? 'pressed' : ''}`}><ArrowFatUpIcon weight="fill" /></kbd>)}
      </div>
    </div>
  );
}
