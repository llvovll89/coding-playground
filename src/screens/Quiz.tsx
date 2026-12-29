import { useEffect, useReducer, useRef, useState } from 'react';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/icons/ArrowCounterClockwise';
import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/icons/ArrowFatRight';
import { LockIcon } from '@phosphor-icons/react/dist/icons/Lock';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { StopIcon } from '@phosphor-icons/react/dist/icons/Stop';
import { useAfterGo } from '../afterGo';
import { useAfterSteps } from '../afterSteps';
import { playNote, playSound } from '../audio/sound';
import { useCodeRun } from '../codeRun';
import { Board } from '../components/Board';
import { SayBar, TopBar } from '../components/Chrome';
import { CodeLines } from '../components/CodeLines';
import { CardFace } from '../components/CommandCard';
import { NewHat } from '../components/NewHat';
import { Scene } from '../components/Scene';
import { SpeedButton } from '../components/SpeedButton';
import { FlowerShape } from '../components/Scenery';
import { TodayDots } from '../components/Stamp';
import { StarShape } from '../components/Stars';
import { isAct, type CodeValue, type StoryPage } from '../core/code';
import type { Card } from '../core/engine';
import { stageOf } from '../core/levels';
import { isQuizOpen, isWriteOpen, nextQuiz, nextWrite, progressStore, starsIn, useProgress } from '../core/progress';
import { blankLine, choiceText, initQuiz, QUIZ_OPENS_AFTER, QUIZ_STAGES, quizHint, quizReducer, quizStory, QUIZZES, quizzesOf, type Quiz } from '../core/quiz';
import { isFlower } from '../core/rules';
import { WORLD_OF } from '../core/world';
import { WRITES } from '../core/write';
import { ignorePresses } from '../ignorePresses';
import { backTo, QUIZ, quizHref, replaceRoute } from '../route';
import { CodeStories, unseenStory } from './CodeStories';

const quizName = ({ id, stage }: Quiz) => `${stageOf(stage).name} 코드 ${quizzesOf(stage).findIndex(quiz => quiz.id === id) + 1}`;

/** 코드 풀기의 문제 고르기. 카드로 배운 단계만큼 열린다. */
export function QuizList() {
  const progress = useProgress();
  const next = nextQuiz(null, progress), nextWriting = nextWrite(null, progress);
  const solved = QUIZZES.filter(({ id }) => progress.quizzes.includes(id)).length;
  return (
    <Scene world="note">
      <TopBar title="코드 풀기" />
      <div className="quiz-list">
        <SayBar text={solved === QUIZZES.length ? '코드 문제를 다 풀었어! 또 풀어 봐도 좋아.' : solved ? '다음 코드 문제를 골라 봐!' : '카드 대신 코드를 읽고 푸는 문제야!'} />
        <ul>
          {QUIZ_STAGES.map(stage => {
            const { name } = stageOf(stage), open = isQuizOpen(stage, progress);
            return (
              <li key={stage} className={`world-${WORLD_OF[stage]}`}>
                <b>{name}</b>
                {open
                  ? <span className="quiz-row">{quizzesOf(stage).map((quiz, i) => {
                    const done = progress.quizzes.includes(quiz.id);
                    return <a key={quiz.id} href={quizHref(quiz.id)} className={`${done ? 'done' : ''} ${quiz === next ? 'next' : ''}`} aria-label={`${quizName(quiz)}${done ? ', 풀었어요' : ''}`}>{done && <StarShape />}<span>{i + 1}</span></a>;
                  })}</span>
                  : <span className="quiz-lock"><LockIcon weight="fill" aria-hidden="true" />{name} 별 {QUIZ_OPENS_AFTER - starsIn(stage, progress)}개 더!</span>}
              </li>
            );
          })}
          <li className="world-tree write-list">
            <b>코드 만들기</b>
            {isWriteOpen(progress)
              ? <span className="quiz-row">{WRITES.map((write, i) => {
                const done = progress.writes.includes(write.id);
                return <a key={write.id} href={quizHref(write.id)} className={`${done ? 'done' : ''} ${write === nextWriting ? 'next' : ''}`} aria-label={`코드 만들기 ${i + 1}${done ? ', 풀었어요' : ''}`}>{done && <StarShape />}<span>{i + 1}</span></a>;
              })}</span>
              : <span className="quiz-lock"><LockIcon weight="fill" aria-hidden="true" />{stageOf('loop').name} 별 {QUIZ_OPENS_AFTER - starsIn('loop', progress)}개 더!</span>}
          </li>
        </ul>
      </div>
    </Scene>
  );
}

function Choice({ value, picked, hinted, onPick }: { value: CodeValue; picked: boolean; hinted: boolean; onPick: () => void }) {
  const text = choiceText(value);
  const flower = typeof value === 'string' && isFlower(value) ? value : null;
  return (
    <button type="button" className={`code-choice ${typeof value === 'number' ? 'card-times' : flower ? 'flower-choice' : `card-${value} ${isAct(value) ? 'act-choice' : ''}`} ${hinted ? 'glow' : ''}`} aria-pressed={picked} aria-label={`${text} 고르기`} onClick={onPick}>
      {flower ? <FlowerShape kind={flower} /> : isAct(value) ? <CardFace card={value} /> : text}
    </button>
  );
}

/** 코드를 읽고 푸는 문제 하나. 부르는 쪽에서 key={quiz.id}로 새로 시작시킨다. */
export function QuizPlay({ quiz }: { quiz: Quiz }) {
  const [state, dispatch] = useReducer(quizReducer, quiz, initQuiz);
  const { code, picked, star, phase, frame, say } = state;
  const [story, setStory] = useState<readonly StoryPage[]>(() => unseenStory(quizStory(quiz)));
  const progress = useProgress();
  const { went, tooSoon } = useAfterGo();
  const running = phase === 'running', won = phase === 'won', missed = phase === 'missed';
  const { now, bumped, board } = useCodeRun(quiz.rows, code, quiz.face, frame, running, () => dispatch({ type: 'tick' }));
  const afterRun = useAfterSteps(running, true);
  const world = WORLD_OF[quiz.stage];
  const hint = quizHint(state);

  useEffect(() => {
    if (!won) return;
    playSound('win');
    progressStore.finishQuiz(quiz.id);
    progressStore.countToday(quiz.id);
  }, [won, quiz.id]);

  if (story.length) return <CodeStories key="story" pages={story} rows={quiz.kind === 'guess' ? quiz.rows.map(row => row.replace('*', '.')) : quiz.rows} face={quiz.face} world={world} onDone={() => setStory([])} />;

  function pick(value: CodeValue) {
    if (typeof value === 'string' && !isFlower(value)) playNote(value as Card); else playSound('tap');
    dispatch({ type: 'pick', value });
  }
  const next = won ? nextQuiz(quiz.id, progress) : null;
  return (
    <Scene key="quiz" world={world}>
      <TopBar title={quizName(quiz)} onHelp={running || won ? undefined : () => { playSound('pop'); setStory(quizStory(quiz)); }}>{won && <TodayDots />}</TopBar>
      <Board
        world={world} rows={quiz.rows} won={won} stuck={missed && quiz.kind !== 'guess'} {...board}
        {...(quiz.kind === 'guess' && { star, onPick: at => { if (running || won) return; playSound('pop'); dispatch({ type: 'star', at }); } })}
      />
      <section className="desk code-desk" onClickCapture={afterRun}>
        <SayBar text={say}>{running && <SpeedButton />}</SayBar>
        <CodeLines
          code={code} now={now} running={running} crashed={missed && bumped} blank={blankLine(state)} filled={picked === null || quiz.kind !== 'fill' ? null : quiz.line} hinted={hint.line}
          onChange={quiz.kind === 'fix' && !won ? line => { playSound('tap'); dispatch({ type: 'change', line }); } : undefined}
        />
        <NewHat show={won} />
        <div className="flex gap-2 quiz-buttons" onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
          {won ? <QuizNext next={next} />
            : running ? <button type="button" className="big-button stop-button" onClick={event => { if (!tooSoon(event)) dispatch({ type: 'stop' }); }}><StopIcon weight="fill" aria-hidden="true" />멈춤</button>
              : <>
                {quiz.kind === 'fill' && quiz.choices.map(value => <Choice key={value} value={value} picked={picked === value} hinted={hint.choice === value} onPick={() => pick(value)} />)}
                {quiz.kind === 'fix' && state.misses > 0 && <button type="button" className="big-button remove-button" aria-label="처음 코드로" onClick={() => { playSound('remove'); dispatch({ type: 'reset' }); }}><ArrowCounterClockwiseIcon weight="bold" /></button>}
                <button type="button" className="big-button go-button" onClick={event => { went(event); dispatch({ type: 'go' }); }}><PlayIcon weight="fill" aria-hidden="true" />실행</button>
              </>}
        </div>
      </section>
    </Scene>
  );
}

/** 두 번 누르면 둘째 누름이 다음 문제의 '실행'이나 설명의 '코드 보기'에 닿으므로 잠깐 버린다. */
export function QuizNext({ next }: { next: { id: string } | null }) {
  const list = () => { ignorePresses(); backTo(QUIZ); };
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => { button.current?.focus({ preventScroll: true }); }, []);
  return <>
    {next && <button type="button" className="big-button quiet-button quiz-back" onClick={list}>목록</button>}
    <button type="button" className="big-button next-button" ref={button} onClick={() => { if (!next) return list(); ignorePresses(); replaceRoute(quizHref(next.id)); }}>{next ? '다음' : '목록으로'}<ArrowFatRightIcon weight="fill" aria-hidden="true" /></button>
  </>;
}
