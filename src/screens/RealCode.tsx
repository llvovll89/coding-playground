import { useEffect, useState } from 'react';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/icons/ArrowCounterClockwise';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { StopIcon } from '@phosphor-icons/react/dist/icons/Stop';
import { useAfterGo } from '../afterGo';
import { useAfterSteps } from '../afterSteps';
import { playNote, playSound } from '../audio/sound';
import { useCodeRun } from '../codeRun';
import { Board } from '../components/Board';
import { SayBar, TopBar } from '../components/Chrome';
import { CodeLines } from '../components/CodeLines';
import { Scene } from '../components/Scene';
import { SpeedButton } from '../components/SpeedButton';
import { changeLine, CODE_WORDS, codeEndWords, storyOf, toCode, type StoryPage } from '../core/code';
import type { Level } from '../core/levels';
import type { Plan } from '../core/repeat';
import type { World } from '../core/world';
import { ignorePresses } from '../ignorePresses';
import { CodeStories, unseenStory } from './CodeStories';

/** 푼 카드를 진짜 코드로 보여 주고, 눌러서 고쳐 보게 한다. 여기서 무엇을 해도 별이나 틀린 횟수는 바뀌지 않는다. */
export function RealCode({ level, plan, world, onDone }: { level: Level; plan: Plan; world: World; onDone: () => void }) {
  const [first] = useState(() => toCode(level, plan));
  const [{ code, phase, frame }, setState] = useState({ code: first, phase: 'edit' as 'edit' | 'running' | 'done', frame: 0 });
  const [story, setStory] = useState<readonly StoryPage[]>(() => unseenStory(storyOf(first)));
  const { went, tooSoon } = useAfterGo();
  const running = phase === 'running';
  const { run, last, now, bumped, board } = useCodeRun(level.rows, code, level.face, frame, running, () => setState(state => (frame < last ? { ...state, frame: frame + 1 } : { ...state, phase: 'done' })));
  // '멈춤'을 누르려는 순간 끝나거나 '멈춤'을 두 번 누르면, 같은 자리에 생긴 '처음 코드로'나 '실행'이 눌린다.
  const afterRun = useAfterSteps(running, true);
  const done = phase === 'done';
  const won = done && run.end === 'win';
  useEffect(() => { if (won) playSound('win'); }, [won]);

  function change(index: number) {
    const changed = changeLine(code, index), line = changed[index];
    if (line.kind === 'go') playNote(line.dir); else if (line.kind === 'act') playNote(line.card); else playSound('tap');
    setState({ code: changed, phase: 'edit', frame: 0 });
  }

  // key가 없으면 두 화면이 같은 단추를 돌려써서, '코드 보기'에 있던 초점이 '처음 코드로'에 남는다.
  if (story.length) return <CodeStories key="story" pages={story} rows={level.rows} face={level.face} world={world} onDone={() => setStory([])} />;

  return (
    <Scene key="code" world={world}>
      <TopBar title="진짜 코드"><button type="button" className="chip" disabled={running} onClick={() => { playSound('pop'); ignorePresses(); setState({ code, phase: 'edit', frame: 0 }); setStory(storyOf(code)); }}>이게 뭐야?</button></TopBar>
      <Board world={world} rows={level.rows} won={won} stuck={done && !won} {...board} />
      <section className="desk code-desk" onClickCapture={afterRun}>
        <SayBar text={running ? CODE_WORDS.running : done ? codeEndWords(run) : code === first ? CODE_WORDS.first : CODE_WORDS.changed}>{running && <SpeedButton />}</SayBar>
        <CodeLines code={code} now={now} running={running} crashed={done && bumped} onChange={change} />
        <div className="flex gap-2" onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
          <button type="button" className="big-button remove-button" onClick={() => { playSound('pop'); ignorePresses(); onDone(); }}>돌아가기</button>
          {code !== first && !running && <button type="button" className="big-button remove-button" aria-label="처음 코드로" onClick={() => { playSound('remove'); ignorePresses(); setState({ code: first, phase: 'edit', frame: 0 }); }}><ArrowCounterClockwiseIcon weight="bold" /></button>}
          {running
            ? <button type="button" className="big-button stop-button" onClick={event => { if (frame && !tooSoon(event)) setState({ code, phase: 'edit', frame: 0 }); }}><StopIcon weight="fill" aria-hidden="true" />멈춤</button>
            : <button type="button" className="big-button go-button" onClick={event => { went(event); setState({ code, phase: 'running', frame: 0 }); }}><PlayIcon weight="fill" aria-hidden="true" />실행</button>}
        </div>
      </section>
    </Scene>
  );
}
