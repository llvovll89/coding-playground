import { useEffect } from 'react';
import { playNote, playSound } from './audio/sound';
import { runCode, type Code } from './core/code';
import type { Dir, MapRows } from './core/engine';
import { FIRST_STEP_MS, LOOP_STEP_MS, pace, STEP_MS } from './core/pace';
import { useProgress } from './core/progress';

/**
 * 코드를 한 줄씩 실행하며 보여 준다. frame은 지금까지 한 일의 수이고, 마지막 일까지 보인 뒤에도 onTick을 한 번 더 불러 끝을 알린다.
 * onTick은 frame을 하나 늘리거나 끝내야 한다.
 */
export function useCodeRun(rows: MapRows, code: Code, frame: number, running: boolean, onTick: () => void) {
  const { slow } = useProgress();
  const run = runCode(rows, code);
  const { path, dirs, steps, end } = run;
  const last = steps.length;
  const bumped = end === 'bump' && frame === last;
  const now = frame > 0 ? steps[frame - 1] : null;
  const next = steps[frame];
  const at = now?.at ?? 0;
  const { dir, moves } = now ?? {};
  /** 걸음이 많은 코드는 조금 빨리 간다. */
  const stepMs = last > 10 ? LOOP_STEP_MS : STEP_MS;

  useEffect(() => {
    if (!running) return;
    const timer = setTimeout(onTick, pace(frame === 0 ? FIRST_STEP_MS : stepMs, slow));
    return () => clearTimeout(timer);
    // onTick은 그릴 때마다 새로 생기지만 하는 일은 같다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, frame, stepMs, slow]);
  useEffect(() => { if (running && dir) { if (bumped) playSound('bump'); else if (moves) playNote(dir); else playSound('tap'); } }, [running, frame, dir, moves, bumped]);

  const look: Dir | null = !running ? null : now?.moves === false ? now.dir : next?.moves ? next.dir : dir ?? null;
  return { run, last, now, bumped, board: { at: path[at], bump: bumped && dir ? dir : null, trail: path.slice(0, at).map((from, i) => ({ at: from, dir: dirs[i] })), look } };
}
