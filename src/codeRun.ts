import { useEffect } from 'react';
import { playNote, playSound } from './audio/sound';
import { runCode, type Code } from './core/code';
import type { Dir, MapRows } from './core/engine';
import { firstPace, lapPace, LOOP_STEP_MS, pace, STEP_MS } from './core/pace';
import { useProgress } from './core/progress';
import { facing, startAngle } from './core/turns';
import { useStep } from './step';

/**
 * 코드를 한 줄씩 실행하며 보여 준다. frame은 지금까지 한 일의 수이고, 마지막 일까지 보인 뒤에도 onTick을 한 번 더 불러 끝을 알린다.
 * onTick은 frame을 하나 늘리거나 끝내야 한다. face는 돌기 단계에서 지렁이가 처음에 보는 쪽이다.
 */
export function useCodeRun(rows: MapRows, code: Code, face: Dir | undefined, frame: number, running: boolean, onTick: () => void) {
  const { speed } = useProgress();
  const run = runCode(rows, code, face);
  const { path, dirs, steps, end } = run;
  const last = steps.length;
  const bumped = end === 'bump' && frame === last;
  const now = frame > 0 ? steps[frame - 1] : null;
  const next = steps[frame];
  const at = now?.at ?? 0;
  const { dir, moves } = now ?? {};
  /** 걸음이 많은 코드는 조금 빨리 간다. 돌기 단계에서 별까지 되풀이할 때는 문제에서처럼 몇 바퀴 뒤에 더 빨라진다. */
  const stepMs = lapPace(last > 10 ? LOOP_STEP_MS : STEP_MS, face && now?.lap);
  /** 지금 하는 줄이 돌기 단계의 명령이면 그 카드. 카드로 풀 때와 같은 음을 낸다. */
  const line = now && code[now.line], card = line?.kind === 'act' ? line.card : null;

  useStep(running, frame, frame === 0 ? firstPace(speed) : pace(stepMs, speed), onTick);
  useEffect(() => { if (running && dir) { if (bumped) playSound('bump'); else if (card) playNote(card); else if (moves) playNote(dir); else playSound('tap'); } }, [running, frame, dir, moves, bumped, card]);

  const angle = face && (now?.angle ?? startAngle(face));
  const look: Dir | null = angle !== undefined ? facing(angle) : !running ? null : now?.moves === false ? now.dir : next?.moves ? next.dir : dir ?? null;
  return { run, last, now, bumped, board: { at: path[at], bump: bumped && dir ? dir : null, trail: path.slice(0, at).map((from, i) => ({ at: from, dir: dirs[i], card: face && ('go' as const) })), look, angle } };
}
