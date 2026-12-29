import { useEffect, useRef } from 'react';

/**
 * 지렁이가 가는 동안 ms마다 onStep을 한 번 부른다. frame은 지금까지 간 걸음의 수다.
 * 걸음 도중에 빠르기를 바꾸면 이미 기다린 만큼은 빼고 기다린다. 처음부터 다시 기다리면 단추를 누를 때마다 지렁이가 멈칫한다.
 */
export function useStep(moving: boolean, frame: number, ms: number, onStep: () => void) {
  const began = useRef(0);
  useEffect(() => { began.current = performance.now(); }, [moving, frame]);
  useEffect(() => {
    if (!moving) return;
    const timer = setTimeout(onStep, Math.max(0, ms - (performance.now() - began.current)));
    return () => clearTimeout(timer);
    // onStep은 그릴 때마다 새로 생기지만 하는 일은 같다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moving, frame, ms]);
}
