import { useEffect, useReducer, useState, type ReactNode } from 'react';
import { ArrowLineLeftIcon } from '@phosphor-icons/react/dist/icons/ArrowLineLeft';
import { BackspaceIcon } from '@phosphor-icons/react/dist/icons/Backspace';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { StopIcon } from '@phosphor-icons/react/dist/icons/Stop';
import { useAfterGo } from '../afterGo';
import { useAfterSteps } from '../afterSteps';
import { playNote, playSound } from '../audio/sound';
import { useCodeRun } from '../codeRun';
import { Board } from '../components/Board';
import { SayBar, TopBar } from '../components/Chrome';
import { CodeLines } from '../components/CodeLines';
import { NewHat } from '../components/NewHat';
import { Scene } from '../components/Scene';
import { SpeedButton } from '../components/SpeedButton';
import { TodayDots } from '../components/Stamp';
import type { StoryPage } from '../core/code';
import { DIR_NAME, DIRS, type Dir } from '../core/engine';
import { nextWrite, progressStore, useProgress } from '../core/progress';
import { quizStory } from '../core/quiz';
import { WORLD_OF } from '../core/world';
import { initWrite, isFull, lineInView, whyNot, writeHint, writeReducer, WRITES, type Press, type Write, type WriteAction } from '../core/write';
import { CodeStories, unseenStory } from './CodeStories';
import { QuizNext } from './Quiz';

export const writeName = ({ id }: Write) => `코드 만들기 ${WRITES.findIndex(write => write.id === id) + 1}`;
const KEY_DIR: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

/** 빈 화면에 코드를 한 줄씩 놓아 푸는 문제 하나. 부르는 쪽에서 key={write.id}로 새로 시작시킨다. */
export function WritePlay({ write }: { write: Write }) {
  const [state, dispatch] = useReducer(writeReducer, write, initWrite);
  const { code, depth, phase, frame, say } = state;
  const stage = write.loops ? 'loop' : 'seq', world = WORLD_OF[stage];
  const [story, setStory] = useState<readonly StoryPage[]>(() => unseenStory(quizStory({ stage })));
  const progress = useProgress();
  const { went, tooSoon } = useAfterGo();
  const running = phase === 'running', won = phase === 'won', missed = phase === 'missed', telling = story.length > 0;
  const { now, bumped, board } = useCodeRun(write.rows, code, undefined, frame, running, () => dispatch({ type: 'tick' }));
  const afterRun = useAfterSteps(running, true);
  const hint = writeHint(state);

  useEffect(() => {
    if (!won) return;
    playSound('win');
    progressStore.finishWrite(write.id);
    progressStore.countToday(write.id);
  }, [won, write.id]);

  // 카드 문제처럼 화살표 키로 놓고 Backspace로 빼고 Enter로 실행한다. 단추에 초점이 있을 때의 Enter는 그 단추를 누르는 것이다.
  useEffect(() => {
    if (running || won || telling) return;
    // 문제가 막 열렸거나 실행이 막 끝났을 때의 Enter는 앞 화면의 단추를 빠르게 누르던 것이라 버린다.
    const ready = performance.now() + 600;
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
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
      dispatch(dir ? { type: 'put', piece: dir } : { type: 'remove' });
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, won, telling]);

  if (telling) return <CodeStories key="story" pages={story} rows={write.rows} world={world} onDone={() => setStory([])} />;

  /** 지금 누를 수 없는 단추는 흐리게 보이되, 누르면 까닭을 말한다. */
  const press = (what: Press, action: WriteAction, name: string, look: string, face: ReactNode, sound: () => void) => (
    <button key={what} type="button" className={`${look} ${hint.press === what ? 'glow' : ''}`} aria-label={name} aria-disabled={whyNot(state, what) !== null} disabled={running} onClick={() => { sound(); dispatch(action); }}>{face}</button>
  );
  return (
    <Scene key="write" world={world}>
      <TopBar title={writeName(write)} onHelp={running || won ? undefined : () => { playSound('pop'); setStory(quizStory({ stage })); }}>{won && <TodayDots />}</TopBar>
      <Board world={world} rows={write.rows} won={won} stuck={missed} {...board} />
      <section className="desk code-desk write-desk" onClickCapture={afterRun}>
        <SayBar text={say}>{running && <SpeedButton />}</SayBar>
        <CodeLines
          code={code} now={now} running={running} crashed={missed && bumped} hinted={hint.line} writing={running || won ? undefined : { depth: isFull(state) ? null : depth, line: lineInView(state) }}
          onChange={won ? undefined : line => { playSound('tap'); dispatch({ type: 'change', line }); }}
        />
        <NewHat show={won} />
        {!won && (
          <div className="flex gap-2 write-pieces">
            {DIRS.map(dir => press(dir, { type: 'put', piece: dir }, `${DIR_NAME[dir]} 놓기`, `code-choice card-${dir}`, DIR_NAME[dir], () => playNote(dir)))}
            {write.loops && press('loop', { type: 'put', piece: 'loop' }, 'for 놓기', 'code-choice card-times', 'for', () => playSound('tap'))}
          </div>
        )}
        <div className="flex gap-2 quiz-buttons" onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
          {won ? <QuizNext next={nextWrite(write.id, progress)} />
            : running ? <button type="button" className="big-button stop-button" onClick={event => { if (!tooSoon(event)) dispatch({ type: 'stop' }); }}><StopIcon weight="fill" aria-hidden="true" />멈춤</button>
              : <>
                {write.loops && press('out', { type: 'out' }, '밖으로', 'big-button remove-button', <><ArrowLineLeftIcon weight="bold" aria-hidden="true" />밖으로</>, () => playSound('tap'))}
                {press('remove', { type: 'remove' }, '빼기', 'big-button remove-button', <>{!write.loops && <BackspaceIcon weight="fill" aria-hidden="true" />}빼기</>, () => playSound('remove'))}
                <button type="button" className={`big-button go-button ${hint.press === 'go' ? 'glow' : ''}`} onClick={event => { went(event); dispatch({ type: 'go' }); }}><PlayIcon weight="fill" aria-hidden="true" />실행</button>
              </>}
        </div>
      </section>
    </Scene>
  );
}
