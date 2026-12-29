import { useEffect, useReducer, useState } from 'react';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { StopIcon } from '@phosphor-icons/react/dist/icons/Stop';
import { useAfterGo } from '../afterGo';
import { useAfterSteps } from '../afterSteps';
import { playNote, playSound } from '../audio/sound';
import { Board } from '../components/Board';
import { NextButton, SayBar, TopBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { NewHat } from '../components/NewHat';
import { ProgramRow } from '../components/ProgramRow';
import { SpeedButton } from '../components/SpeedButton';
import { StepButton } from '../components/StepButton';
import { TodayDots } from '../components/Stamp';
import { guessReducer, initGuess } from '../core/guess';
import { levelName, type Level } from '../core/levels';
import { firstPace, pace, STEP_MS } from '../core/pace';
import { progressStore, useProgress } from '../core/progress';
import { useStep } from '../step';
import { useWinWords } from '../today';
import { WORLD_OF } from '../core/world';
import { Lesson } from './Lesson';

/** 카드를 읽고 지렁이가 도착할 칸에 별을 놓는다. 부르는 쪽에서 key={level.id}로 새로 시작시킨다. */
export function Guess({ level }: { level: Level }) {
  const [{ path, star, phase, frame, manual, say }, dispatch] = useReducer(guessReducer, level, initGuess);
  const [help, setHelp] = useState(false);
  const program = level.given ?? [];
  const { speed } = useProgress();
  const winWords = useWinWords(say);
  const running = phase === 'running';
  const won = phase === 'won';
  const afterSteps = useAfterSteps(running, manual);
  const { went, tooSoon } = useAfterGo();

  useEffect(() => {
    if (!running) return;
    const card = level.given?.[frame - 1];
    if (card) playNote(card);
  }, [running, frame, level.given]);
  // 한 칸씩 볼 때는 누를 때만 간다. 마지막 칸에서는 결과를 알려 준다.
  const waiting = manual && frame < path.length - 1;
  useStep(running && !waiting, frame, frame === 0 ? firstPace(speed) : pace(STEP_MS, speed), () => dispatch({ type: 'tick' }));

  useEffect(() => {
    if (!won) return;
    playSound('win');
    progressStore.finish(level.id);
    progressStore.countToday(level.id);
  }, [won, level.id]);

  const missed = phase === 'missed';
  useEffect(() => { if (missed) progressStore.miss(level.id); }, [missed, level.id]);

  if (help) return <Lesson stage="guess" onDone={() => setHelp(false)} />;
  return (
    <Scene world={WORLD_OF[level.stage]}>
      <TopBar title={levelName({ id: level.id, stage: 'guess' })} stage="guess" onHelp={running || won ? undefined : () => setHelp(true)}>{won && <TodayDots />}</TopBar>
      <Board
        world={WORLD_OF[level.stage]} rows={level.rows} at={path[frame]} trail={path.slice(0, frame).map((at, i) => ({ at, dir: program[i]! }))}
        star={star} look={running ? program[frame] : null} won={won}
        onPick={at => { if (running || won) return; playSound('pop'); dispatch({ type: 'star', at }); }}
      />
      <section className="desk" onClickCapture={afterSteps}>
        <SayBar text={won ? winWords : say} cards>{running && !manual && <SpeedButton />}</SayBar>
        <ProgramRow
          plan={{ program, times: program.map(() => 1), loops: 1 }} slots={level.slots} selected={null} disabled
          active={running && frame > 0 ? { card: frame - 1, nth: 1, loop: 1 } : null} stopped={null} hinted={null}
          mood={won ? 'yum' : 'happy'} onSlot={() => {}} onUnloop={() => {}}
        />
        <NewHat show={won} />
        {won ? <NextButton id={level.id} />
          : running ? <div className="flex gap-2"><StepButton manual={manual} onStep={() => dispatch({ type: 'step' })} /><button type="button" className="big-button stop-button" onClick={event => { if (!tooSoon(event)) dispatch({ type: 'stop' }); }}><StopIcon weight="fill" aria-hidden="true" />멈춤</button></div>
            : <button type="button" className="big-button go-button" onClick={event => { went(event); dispatch({ type: 'go' }); }}><PlayIcon weight="fill" aria-hidden="true" />출발</button>}
      </section>
    </Scene>
  );
}
