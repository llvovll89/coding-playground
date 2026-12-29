import { useEffect, useRef, useState } from 'react';
import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/icons/ArrowCounterClockwise';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { StopIcon } from '@phosphor-icons/react/dist/icons/Stop';
import { useAfterGo } from '../afterGo';
import { useAfterSteps } from '../afterSteps';
import { playNote, playSound } from '../audio/sound';
import { Board } from '../components/Board';
import { SayBar, TopBar } from '../components/Chrome';
import { CodeNotes } from '../components/CodeNotes';
import { Scene } from '../components/Scene';
import { changeLine, CODE_WORDS, codeEndWords, linesOf, meaningOf, runCode, toCode, type CodeLine } from '../core/code';
import { DIR_NAME, lastFrame } from '../core/engine';
import type { Level } from '../core/levels';
import { FIRST_STEP_MS, pace, STEP_MS } from '../core/pace';
import { useProgress } from '../core/progress';
import type { Plan } from '../core/repeat';
import type { World } from '../core/world';
import { ignorePresses } from '../ignorePresses';

/** 푼 카드를 진짜 코드로 보여 주고, 눌러서 고쳐 보게 한다. 여기서 무엇을 해도 별이나 틀린 횟수는 바뀌지 않는다. */
export function RealCode({ level, plan, world, onDone }: { level: Level; plan: Plan; world: World; onDone: () => void }) {
  const [first] = useState(() => toCode(plan));
  const [{ code, phase, frame }, setState] = useState({ code: first, phase: 'edit' as 'edit' | 'running' | 'done', frame: 0 });
  const { slow } = useProgress();
  const { went, tooSoon } = useAfterGo();
  const run = runCode(level.rows, code);
  const { result: { path, end }, steps } = run;
  const last = lastFrame(run.result);
  const running = phase === 'running';
  // '멈춤'을 누르려는 순간 끝나거나 '멈춤'을 두 번 누르면, 같은 자리에 생긴 '처음 코드로'나 '실행'이 눌린다.
  const afterRun = useAfterSteps(running, true);
  const done = phase === 'done';
  const bumped = end.kind === 'bump' && frame === last;
  const step = Math.min(frame, path.length - 1);
  const now = frame > 0 ? steps[frame - 1] : null;
  const dir = now?.dir;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(() => setState(state => (frame < last ? { ...state, frame: frame + 1 } : { ...state, phase: 'done' })), pace(frame === 0 ? FIRST_STEP_MS : STEP_MS, slow));
    return () => clearTimeout(timer);
  }, [running, frame, last, slow]);
  useEffect(() => { if (running && dir) { if (bumped) playSound('bump'); else playNote(dir); } }, [running, frame, dir, bumped]);
  const won = done && end.kind === 'win';
  useEffect(() => { if (won) playSound('win'); }, [won]);

  // 낮은 화면에서는 코드가 다 보이지 않으므로, 지금 하는 줄을 따라간다.
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => { if (now) list.current?.querySelector('.now')?.scrollIntoView({ block: 'nearest' }); }, [now]);

  function change(line: CodeLine) {
    const next = changeLine(code, line);
    if (line.at === null) playSound('tap'); else playNote(next[line.chunk].dirs[line.at]);
    setState({ code: next, phase: 'edit', frame: 0 });
  }

  return (
    <Scene world={world}>
      <TopBar title="진짜 코드"><CodeNotes code={code} disabled={running} /></TopBar>
      <Board
        world={world} rows={level.rows} at={path[step]} won={won} stuck={done && !won} bump={bumped ? dir : null}
        trail={path.slice(0, step).map((at, i) => ({ at, dir: steps[i].dir }))} look={running ? steps[step]?.dir ?? null : null}
      />
      <section className="desk code-desk" onClickCapture={afterRun}>
        <SayBar text={running ? CODE_WORDS.running : done ? codeEndWords(run) : code === first ? CODE_WORDS.first : CODE_WORDS.changed} />
        <ol className="code" ref={list} aria-label="진짜 코드">
          {linesOf(code).map(line => {
            const { chunk, at } = line;
            const { times, dirs } = code[chunk];
            const here = now?.chunk === chunk;
            const mark = !here ? '' : at === null ? 'around' : at === now.at ? `now ${done && bumped ? 'crashed' : ''}` : '';
            return (
              <li key={`${chunk},${at}`} className={mark}>
                {at === null
                  ? <code>for i in range(<button type="button" className="code-part card-times" aria-label={`${times}번, 눌러서 횟수 바꾸기`} disabled={running} onClick={() => change(line)}><b>{times}</b></button>):</code>
                  : <code className={times === null ? '' : 'inside'}><button type="button" className={`code-part card-${dirs[at]}`} aria-label={`${DIR_NAME[dirs[at]]}, 눌러서 방향 바꾸기`} disabled={running} onClick={() => change(line)}><b>{DIR_NAME[dirs[at]]}</b></button>()</code>}
                <span className="code-mean">{at === null && here && running ? `${times}번 중 ${now.nth}번째` : meaningOf(code, line)}</span>
              </li>
            );
          })}
        </ol>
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
