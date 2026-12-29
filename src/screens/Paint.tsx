import { useEffect, useReducer, useRef, useState, type CSSProperties } from 'react';
import { ArrowUUpLeftIcon } from '@phosphor-icons/react/dist/icons/ArrowUUpLeft';
import { EraserIcon } from '@phosphor-icons/react/dist/icons/Eraser';
import { ImagesIcon } from '@phosphor-icons/react/dist/icons/Images';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { RepeatIcon } from '@phosphor-icons/react/dist/icons/Repeat';
import { StopIcon } from '@phosphor-icons/react/dist/icons/Stop';
import { useAfterGo } from '../afterGo';
import { useAfterSteps } from '../afterSteps';
import { playNote, playSound } from '../audio/sound';
import { BoardFit } from '../components/BoardFit';
import { Character } from '../components/Character';
import { SayBar, TopBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { CommandCard } from '../components/CommandCard';
import { MiniPicture } from '../components/MiniPicture';
import { ProgramRow } from '../components/ProgramRow';
import { SpeedButton } from '../components/SpeedButton';
import { DIRS, MAX_SLOTS, same, type Dir } from '../core/engine';
import { firstPace, LOOP_STEP_MS, pace } from '../core/pace';
import { BLANK, colorAt, crayonOf, CRAYONS, initPicture, MODELS, PAPER_COLS, PAPER_ROWS, pictureReducer, strokeNow, type Paper, type PictureAction } from '../core/picture';
import { progressStore, useProgress } from '../core/progress';
import { ignorePresses } from '../ignorePresses';
import { useStep } from '../step';
import { offerRest, useResting } from '../rest';
import { Rest } from './Rest';

const KEY_DIR: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const inkStyle = (color: string) => ({ '--crayon': color }) as CSSProperties;

/** 다른 탭에서 아이가 바뀌었으면 그 아이의 종이이므로 덮어쓰지 않는다. */
function savePaper({ cells, model }: Paper, mySwaps: number) {
  const { paper } = progressStore.get();
  if (progressStore.swaps() === mySwaps && (paper.cells !== cells || paper.model !== model)) progressStore.set({ paper: { cells, model } });
}

/** 정답 없이 카드로 그림을 그린다. 부르는 쪽에서 key={progressStore.swaps()}로, 다른 탭에서 아이가 바뀌면 새로 시작시킨다. */
export function Paint() {
  const { pictures, speed } = useProgress();
  const [state, dispatch] = useReducer(pictureReducer, progressStore.get().paper, initPicture);
  const { program, crayons, times, crayon, selected, run, drawn } = state;
  const running = run !== null;
  const frame = run?.frame ?? 0;
  const stroke = strokeNow(state);
  const cells = stroke?.cells ?? state.cells;
  const at = stroke?.at ?? state.at;
  const model = MODELS.find(({ id }) => id === state.model);
  /** 지금 칠하는 색. 그리는 동안에는 카드의 색을 따라간다. */
  const holding = crayonOf(stroke ? crayons[stroke.use.card] : crayon);
  const afterSteps = useAfterSteps(running, true);
  const { went, tooSoon } = useAfterGo();
  const album = useRef<HTMLDialogElement>(null);
  const resting = useResting();

  useStep(running, frame, frame === 0 ? firstPace(speed) : pace(LOOP_STEP_MS, speed), () => dispatch({ type: 'tick' }));

  const bump = stroke?.bump ?? false;
  const dir = stroke ? program[stroke.use.card] : null;
  useEffect(() => {
    if (!running || !dir) return;
    if (bump) playSound('bump'); else playNote(dir);
  }, [running, frame, dir, bump]);

  const { cheer } = state;
  useEffect(() => { if (cheer) playSound('win'); }, [cheer]);

  const [mySwaps] = useState(progressStore.swaps);
  const latest = useRef(state);
  // 화면을 떠나도 이어서 그릴 수 있게, 종이가 바뀔 때마다 적어 둔다. 그리는 도중에 떠나면 거기까지 적는다.
  useEffect(() => {
    latest.current = state;
    savePaper(state, mySwaps);
  }, [state, mySwaps]);
  useEffect(() => {
    const leave = () => savePaper(pictureReducer(latest.current, { type: 'stop' }), mySwaps);
    window.addEventListener('pagehide', leave);
    return () => { window.removeEventListener('pagehide', leave); leave(); };
  }, [mySwaps]);

  function pick(dir: Dir) {
    playNote(dir);
    dispatch({ type: 'card', dir });
  }

  // 문제 화면처럼 화살표 키로 카드를 놓고 Enter로 출발한다.
  useEffect(() => {
    if (running || resting) return;
    const ready = performance.now() + 600;
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.altKey || event.metaKey || album.current?.open) return;
      if (event.key === 'Enter' && !(event.target as Element).closest('a, button')) {
        event.preventDefault();
        if (!event.repeat && event.timeStamp >= ready) dispatch({ type: 'go' });
        return;
      }
      const dir = KEY_DIR[event.key];
      if (!dir && event.key !== 'Backspace') return;
      event.preventDefault();
      if (event.repeat) return;
      if (dir) playNote(dir); else playSound('remove');
      dispatch(dir ? { type: 'card', dir } : { type: 'remove' });
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, resting]);

  /** 창을 여닫을 때 두 번 누르면, 둘째 누름이 창 바깥이나 창 뒤의 단추에 닿는다. */
  function openAlbum() {
    playSound('tap');
    album.current?.showModal();
    ignorePresses();
  }
  function closeAlbum() {
    album.current?.close();
    ignorePresses();
  }

  /** 종이를 바꾸는 틈에 쉬는 시간을 알린다. */
  function changePaper(action: PictureAction) {
    playSound('pop');
    dispatch(action);
    closeAlbum();
    offerRest();
  }

  function keep() {
    const saved = progressStore.keepPicture(state.cells);
    playSound(saved ? 'win' : 'bump');
    dispatch({ type: saved ? 'kept' : 'unkept' });
    closeAlbum();
  }

  if (resting) return <Rest />;
  const kept = pictures.includes(state.cells);
  const clearing = drawn && selected === null && program.length > 0;

  return (
    <Scene world="note">
      <TopBar title="색칠 놀이">
        <button type="button" className="round-button" aria-label="되돌리기" disabled={running || !state.past.length} onClick={() => { playSound('remove'); dispatch({ type: 'undo' }); }}><ArrowUUpLeftIcon weight="bold" /></button>
        <button type="button" className={`round-button ${cheer ? 'glow' : ''}`} aria-label="그림책" disabled={running} onClick={openAlbum}><ImagesIcon weight="fill" /></button>
      </TopBar>
      <BoardFit>
        <div className="board painting" role="group" aria-label="그림 종이" style={{ '--cols': PAPER_COLS, '--rows': PAPER_ROWS } as CSSProperties}>
          {[...cells].map((_, i) => {
            const here = { r: Math.floor(i / PAPER_COLS), c: i % PAPER_COLS };
            const color = colorAt(cells, i);
            const dot = model && colorAt(model.cells, i);
            return (
              <button
                key={i} type="button" className={`cell path ${color ? 'painted' : ''}`} style={color && inkStyle(color.color)} disabled={running}
                aria-label={`${here.r + 1}째 줄 ${here.c + 1}째 칸, ${color?.name ?? '빈칸'}${dot && dot !== color ? `, ${dot.name} 점` : ''}${same(here, at) ? ', 지렁이' : ''}`}
                onClick={() => { playSound('pop'); dispatch({ type: 'place', at: here }); }}
              >{dot && dot !== color && <i className="model-dot" style={inkStyle(dot.color)} />}</button>
            );
          })}
          <div className="on-board walker" style={{ '--r': at.r, '--c': at.c } as CSSProperties}>
            <div className={`walker-body ${bump ? `bump-${dir}` : ''} ${cheer ? 'cheer' : ''}`}><Character className="size-full" look={dir} mood={cheer ? 'yum' : bump ? 'oops' : 'happy'} /></div>
            <i className="crayon-dot walker-crayon" style={inkStyle(holding.color)} />
          </div>
        </div>
      </BoardFit>
      <section className="desk" onClickCapture={afterSteps}>
        <SayBar text={state.say} cards>{running && <SpeedButton />}</SayBar>
        <div className="crayons" role="group" aria-label="크레용 고르기">
          {CRAYONS.map(({ id, name, color }) => (
            <button key={id} type="button" className="crayon" aria-label={name} aria-pressed={(selected === null ? crayon : crayons[selected]) === id} disabled={running} style={inkStyle(color)} onClick={() => { playSound('tap'); dispatch({ type: 'crayon', crayon: id }); }}>
              {id === 'eraser' ? <EraserIcon weight="fill" aria-hidden="true" /> : <i className="crayon-dot" />}
            </button>
          ))}
        </div>
        <ProgramRow
          plan={{ program, times, loops: 1 }} repeat="card" crayons={crayons} slots={MAX_SLOTS} selected={selected} disabled={running}
          active={stroke?.use ?? null} stopped={null} hinted={null} mood={cheer ? 'yum' : 'happy'}
          onSlot={index => { playSound('tap'); dispatch({ type: 'slot', index }); }} onUnloop={() => {}}
        />
        <div className="commands">{DIRS.map(card => <CommandCard key={card} card={card} disabled={running} glow={false} onPick={() => pick(card)} />)}</div>
        <div className="flex gap-2" onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
          {!running && <>
            <button type="button" className="big-button remove-button" disabled={!program.length} onClick={() => { playSound('remove'); dispatch({ type: 'remove' }); }}>{clearing ? '모두 빼기' : '빼기'}</button>
            <button type="button" className="big-button again-button" onClick={() => { playSound('tap'); dispatch({ type: 'again' }); }}><RepeatIcon weight="bold" aria-hidden="true" />또!</button>
          </>}
          {/* 멈춤과 출발은 같은 자리에 둔다. 나누면 멈춤에 있던 초점이 '모두 빼기'로 가서, 다시 출발하려고 누른 Enter가 카드를 지운다. */}
          {running
            ? <button type="button" className="big-button stop-button" onClick={event => { if (!tooSoon(event)) dispatch({ type: 'stop' }); }}><StopIcon weight="fill" aria-hidden="true" />멈춤</button>
            : <button type="button" className="big-button go-button" onClick={event => { went(event); dispatch({ type: 'go' }); }}><PlayIcon weight="fill" aria-hidden="true" />출발</button>}
        </div>
      </section>
      <dialog ref={album} className="picker album" aria-labelledby="album-title" onClick={event => { if (event.target === album.current) closeAlbum(); }}>
        <div className="grid gap-4 p-5">
          <h2 id="album-title" className="blocks-title text-center">내 그림책</h2>
          <div className="flex gap-2">
            <button type="button" className="big-button go-button" disabled={kept || state.cells === BLANK} onClick={keep}>{kept ? '넣었어!' : '이 그림 넣기'}</button>
            <button type="button" className="big-button quiet-button" onClick={() => changePaper({ type: 'blank' })}>새 종이</button>
          </div>
          {pictures.length > 0 && <div className="pictures" role="group" aria-label="내가 그린 그림">
            {pictures.map((picture, i) => <button key={picture} type="button" aria-label={`내 그림 ${pictures.length - i}`} onClick={() => changePaper({ type: 'open', cells: picture })}><MiniPicture cells={picture} /></button>)}
          </div>}
          <h3 className="album-part">따라 그려 볼까?</h3>
          <div className="pictures" role="group" aria-label="따라 그릴 그림">
            {MODELS.map(({ id, name, cells }) => <button key={id} type="button" aria-label={`${name} 따라 그리기`} onClick={() => changePaper({ type: 'model', id })}><MiniPicture cells={cells} /></button>)}
          </div>
          <button type="button" className="big-button quiet-button album-close" onClick={closeAlbum}>닫기</button>
        </div>
      </dialog>
    </Scene>
  );
}
