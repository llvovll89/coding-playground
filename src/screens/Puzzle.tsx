import { useEffect, useReducer, useState } from 'react';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/icons/ArrowCounterClockwise';
import { BackspaceIcon } from '@phosphor-icons/react/dist/icons/Backspace';
import { CodeIcon } from '@phosphor-icons/react/dist/icons/Code';
import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/icons/ArrowFatRight';
import { PencilSimpleIcon } from '@phosphor-icons/react/dist/icons/PencilSimple';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { RepeatIcon } from '@phosphor-icons/react/dist/icons/Repeat';
import { StopIcon } from '@phosphor-icons/react/dist/icons/Stop';
import { useAfterGo } from '../afterGo';
import { useAfterSteps } from '../afterSteps';
import { playNote, playSound } from '../audio/sound';
import { BlocksRow } from '../components/BlocksRow';
import { NewHat, useGathered } from '../components/NewHat';
import { Apple } from '../components/Character';
import { Board } from '../components/Board';
import { NextButton, SayBar, TopBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { CommandCard } from '../components/CommandCard';
import { Finger } from '../components/Finger';
import { ProgramRow } from '../components/ProgramRow';
import { useWinWords } from '../today';
import { StarShape } from '../components/Stars';
import { ShowButton } from '../components/ShowButton';
import { SpeedButton } from '../components/SpeedButton';
import { StepButton } from '../components/StepButton';
import { TodayDots } from '../components/Stamp';
import { calmPace, firstPace, LOOP_STEP_MS, pace, STEP_MS, untilStep } from '../core/pace';
import { DIRS, lastFrame, startOf, type Turn, type Card, type Dir, type Program } from '../core/engine';
import { hasCode } from '../core/code';
import { SURPRISE_ITEM } from '../core/daily';
import { levelName, type Level } from '../core/levels';
import { isMakeOpen, progressStore, useProgress } from '../core/progress';
import { WORLD_OF, type World } from '../core/world';
import { MAKE, useRoute } from '../route';
import { facing, startAngle, turnCards } from '../core/turns';
import { ignorePresses } from '../ignorePresses';
import { useStep } from '../step';
import { Lesson } from './Lesson';
import { RealCode } from './RealCode';
import { canShow, initPuzzle, puzzleReducer, TRY_AGAIN, YOUR_TURN } from '../core/puzzle';

const KEY_DIR: Record<string, Dir> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
const KEY_TURN: Record<string, Turn> = { ArrowUp: 'go', ArrowLeft: 'turnL', ArrowRight: 'turnR' };
const KEY_SENSE: Record<string, Turn> = { ArrowUp: 'go', ArrowLeft: 'ifL', ArrowRight: 'ifR' };

/** 둘이서 할 때의 두 편. 카드 한 장마다 번갈아 놓는다. */
const TEAMS = ['별', '사과'];

/** 부르는 쪽에서 key={level.id}로 문제마다 새로 시작시킨다. */
export function Puzzle({ level, surprise }: { level: Level; surprise?: { number: number; pair: boolean; world: World; onNext: () => void } }) {
  const [state, dispatch] = useReducer(puzzleReducer, level, initPuzzle);
  const [help, setHelp] = useState(false);
  const [coding, setCoding] = useState(false);
  const since = useGathered();
  const progress = useProgress();
  const { speed } = progress;
  const winWords = useWinWords(surprise?.pair ? '둘이서 해냈어! 별을 먹었어!' : state.say);
  const world = surprise?.world ?? WORLD_OF[level.stage];
  const { today } = useRoute();
  const number = surprise?.number ?? 0;
  const pair = surprise?.pair ?? false;
  const { phase, run, program, hint, selected } = state;
  const frame = run?.frame ?? 0;
  const running = phase === 'running';
  const fast = !!(level.repeat || level.rules || level.mine);
  const won = phase === 'won';

  /** 이 걸음에 간 방향. 내 카드는 펼쳐서 실행하므로 걸음에 적어 둔 방향을 쓴다. */
  const dirAt = (index: number) => { const use = run?.uses[index]; return use ? use.dir ?? program[use.card] as Dir | null : null; };
  const stopIndex = run && (run.result.end.kind === 'bump' || run.result.end.kind === 'hole') ? run.result.end.index : null;
  const afterSteps = useAfterSteps(running, state.manual);
  const { went, tooSoon } = useAfterGo();
  const atStop = stopIndex !== null && frame === stopIndex + 1;
  const bumping = atStop && run?.result.end.kind === 'bump';
  const path = run?.result.path ?? [startOf(level.rows)];
  const step = Math.min(frame, path.length - 1);
  const { face, until, sense } = level;
  /** 돌기 문제에서 지금 보는 각도. */
  const angle = face && (run?.uses[step - 1]?.angle ?? startAngle(face));

  // 한 칸씩 볼 때는 누를 때만 간다. 마지막 걸음 뒤에는 저절로 결과를 알려 준다.
  const waiting = state.manual && run !== null && frame < lastFrame(run.result);
  // 전구로 보여 줄 때는 보고 따라 하는 것이라 빨라지지 않는다.
  const stepMs = until ? untilStep(run?.uses[frame - 1]) : fast ? LOOP_STEP_MS : STEP_MS;
  useStep(running && !waiting, frame, frame === 0 ? firstPace(speed) : (state.demo ? calmPace : pace)(stepMs, speed), () => dispatch({ type: 'tick' }));

  /** 이 걸음에 쓴 카드. 내 카드는 펼친 방향, 돌기는 돌기 카드의 음을 낸다. */
  const passed = frame > 0 && !!run?.uses[frame - 1]?.passed;
  const used = frame > 0 ? (level.face ? program[run!.uses[frame - 1].card] : dirAt(frame - 1)) : null;
  useEffect(() => {
    if (!running || frame === 0) return;
    // 저절로 갈 때는 지나간 카드가 너무 많아 소리를 내지 않는다.
    if (passed) { if (state.manual) playSound('tap'); return; }
    if (atStop || !used) playSound('bump'); else playNote(used);
  }, [running, frame, atStop, used, passed, state.manual]);

  useEffect(() => {
    if (!won) return;
    playSound('win');
    if (level.stage === 'my') progressStore.keepMap(level.id);
    else if (level.stage === 'new') { if (!pair) progressStore.set({ surprises: Math.max(progressStore.get().surprises, number) }); }
    else progressStore.finish(level.id);
    progressStore.countToday(level.stage === 'new' && !pair ? SURPRISE_ITEM : level.id);
  }, [won, level.id, level.stage, number, pair]);

  // 틀릴 때마다 한 번. 다시 출발하면 running을 거치므로 같은 실패를 두 번 세지 않는다.
  const failed = phase === 'failed';
  useEffect(() => { if (failed) progressStore.miss(level.id); }, [failed, level.id]);

  function pick(dir: Card) {
    playNote(dir);
    dispatch({ type: 'card', dir });
  }

  // 키보드가 있으면 화살표 키로도 카드를 놓고 Enter로 출발한다. 단추에 초점이 있을 때의 Enter는 그 단추를 누르는 것이다.
  useEffect(() => {
    if (running || won || help) return;
    // 문제가 막 열렸거나 실행이 막 끝났을 때의 Enter는 '다음'이나 '한 칸 더'를 빠르게 누르던 것이라 버린다.
    const ready = performance.now() + 600;
    function onKey(event: KeyboardEvent) {
      if (event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.key === 'Enter' && !(event.target as Element).closest('a, button')) {
        event.preventDefault();
        if (!event.repeat && event.timeStamp >= ready) dispatch({ type: 'go' });
        return;
      }
      const dir = (sense ? KEY_SENSE : face ? KEY_TURN : KEY_DIR)[event.key];
      if (!dir && event.key !== 'Backspace') return;
      event.preventDefault();
      if (event.repeat) return;
      if (dir) playNote(dir); else playSound('remove');
      dispatch(dir ? { type: 'card', dir } : { type: 'remove' });
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [running, won, help, face, sense]);

  // 컴퓨터를 처음 만지는 아이는 '누른다'는 말을 모를 수 있어서, 맨 첫 문제에서만 누를 곳을 짚어 준다.
  const guide = level.id === 'seq-1' && phase === 'edit' && !progress.done.includes(level.id) ? (!program.length ? 'card' : program[0] === 'right' ? 'go' : null) : null;

  const mood = won ? 'yum' : failed ? 'oops' : 'happy';
  const activeUse = running && frame > 0 ? run?.uses[frame - 1] ?? null : null;
  const stoppedUse = failed && stopIndex !== null ? run?.uses[stopIndex] ?? null : null;
  const { mine } = level;
  const inside = mine && (mine.kind === 'use' ? { cards: mine.cards, slots: mine.cards.length } : { cards: program as Program, slots: level.slots });
  const showCard = state.fails >= 3 && hint !== null;
  const locked = running || won;
  const canRedraw = level.stage === 'my' && isMakeOpen(progress);
  const title = level.stage === 'my' ? '내 길' : pair ? '둘이서' : level.stage === 'new' ? `깜짝 문제 ${number}` : levelName({ id: level.id, stage: level.stage });

  // 놓던 카드를 잃지 않도록 화면만 바꾼다.
  if (help && level.stage !== 'my' && level.stage !== 'new') return <Lesson stage={level.stage} onDone={() => setHelp(false)} />;
  if (coding) return <RealCode level={level} plan={state} world={world} onDone={() => setCoding(false)} />;
  const nextButton = surprise && !today ? <button type="button" className="big-button next-button" autoFocus onClick={surprise.onNext}>또 다른 길<ArrowFatRightIcon weight="fill" aria-hidden="true" /></button> : <NextButton id={level.id} />;
  return (
    <Scene world={world} calm={!!state.demo}>
      <TopBar title={title} stage={level.stage === 'my' || level.stage === 'new' ? undefined : level.stage} onHelp={level.stage === 'my' || level.stage === 'new' || running || won ? undefined : () => setHelp(true)}>
        {canRedraw && <a href={`${MAKE}/${level.id}`} className="round-button" aria-label="길 고치기"><PencilSimpleIcon weight="fill" /></a>}
        {pair && !won && <span className="turns" role="img" aria-label={`${TEAMS[state.turn]} 차례`}><StarShape className={state.turn === 0 ? 'my-turn' : ''} /><Apple className={state.turn === 1 ? 'my-turn' : ''} /></span>}
        {won && <TodayDots />}
        {/* 보여 주는 동안에는 비워 둔다. 전구를 두 번 누르면 둘째 누름이 이 자리의 단추에 닿아 바로 끝난다. */}
        {canShow(state) ? <ShowButton onShow={() => { playSound('pop'); dispatch({ type: 'show' }); }} />
          : !won && !state.demo && <button type="button" className="round-button" aria-label="카드 처음부터 다시" onClick={() => { playSound('remove'); dispatch({ type: 'reset' }); }}><ArrowCounterClockwiseIcon weight="bold" /></button>}
      </TopBar>
      <Board
        world={world} rows={level.rows} at={path[step]} trail={path.slice(0, step).map((at, i) => ({ at, dir: dirAt(i)!, card: face && ('go' as const) })).filter((_, i) => !run?.uses[i].turned)}
        look={angle !== undefined ? facing(angle) : running ? dirAt(step) : null} angle={angle} stuck={phase === 'failed'} bump={bumping && stopIndex !== null ? dirAt(stopIndex) : null} won={won}
      />
      <section className="desk" onClickCapture={afterSteps}>
        <SayBar text={won ? winWords : pair && phase === 'edit' && [level.say, TRY_AGAIN, YOUR_TURN].includes(state.say) ? `${TEAMS[state.turn]} 차례야! 카드를 놓거나 출발!` : state.say} cards={!face}>{running && !state.manual && !state.demo && <SpeedButton />}</SayBar>
        {mine?.kind === 'make' && (
          <ProgramRow
            className="fixed-row" label="지렁이가 갈 순서" inside={inside} disabled
            plan={{ program: mine.cards, times: mine.cards.map(() => 1), loops: 1 }} slots={mine.cards.length} selected={null} hinted={null}
            active={activeUse && { ...activeUse, card: activeUse.main! }} stopped={stoppedUse && { ...stoppedUse, card: stoppedUse.main! }}
            mood={mood} onSlot={() => {}} onUnloop={() => {}}
          />
        )}
        <ProgramRow
          className={mine?.kind === 'make' ? 'inside-row' : ''} head={mine?.kind === 'make' ? <span className="me-head"><StarShape />속</span> : undefined}
          label={mine?.kind === 'make' ? '내 카드 속' : undefined} inside={inside}
          plan={state} repeat={level.repeat} until={until} rules={level.rules} slots={level.slots} selected={selected} disabled={locked}
          active={activeUse} stopped={stoppedUse}
          hinted={hint && (hint.index ?? 'loop')}
          mood={mood}
          onSlot={index => { playSound('tap'); dispatch({ type: 'slot', index }); }}
          onUnloop={() => { playSound('remove'); dispatch({ type: 'unloop' }); }}
        />
        <NewHat show={won} since={since} />
        {won ? (hasCode(level) ? (
          <div className="flex gap-2">
            <button type="button" className="big-button blocks-button" onClick={() => { playSound('pop'); ignorePresses(); setCoding(true); }}><CodeIcon weight="bold" aria-hidden="true" />진짜 코드</button>
            {nextButton}
          </div>
        ) : <BlocksRow level={level} plan={state}>{nextButton}</BlocksRow>) : (
          <>
            <div className={`commands ${mine?.kind === 'use' ? 'with-me' : face ? 'with-turns' : ''}`}>
              {(mine?.kind === 'use' ? [...DIRS, 'me' as const] : face ? turnCards(level) : DIRS).map(card => <CommandCard key={card} card={card} inside={inside} disabled={running} glow={showCard && 'need' in hint && hint.need === card} pointed={guide === 'card' && card === 'right'} onPick={pick} />)}
            </div>
            <div className="flex gap-2" onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
              {running ? <StepButton manual={state.manual} onStep={() => dispatch({ type: 'step' })} /> : <button type="button" className={`big-button remove-button ${showCard && (hint.kind === 'remove' || hint.kind === 'less') ? 'glow' : ''}`} disabled={!program.length} onClick={() => { playSound('remove'); dispatch({ type: 'remove' }); }}>
                {!level.repeat && <BackspaceIcon weight="fill" aria-hidden="true" />}빼기
              </button>}
              {level.repeat && !running && (
                <button type="button" className={`big-button again-button ${showCard && hint.kind === 'more' ? 'glow' : ''}`} onClick={() => { playSound('tap'); dispatch({ type: 'again' }); }}>
                  <RepeatIcon weight="bold" aria-hidden="true" />또!
                </button>
              )}
              {running
                ? <button type="button" className="big-button stop-button" onClick={event => { if (!tooSoon(event)) dispatch({ type: 'stop' }); }}><StopIcon weight="fill" aria-hidden="true" />멈춤</button>
                : <button type="button" className="big-button go-button" onClick={event => { went(event); dispatch({ type: 'go' }); }}><PlayIcon weight="fill" aria-hidden="true" />출발{guide === 'go' && <Finger />}</button>}
            </div>
          </>
        )}
      </section>
    </Scene>
  );
}
