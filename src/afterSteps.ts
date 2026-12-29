import { useLayoutEffect, useRef, type MouseEvent } from 'react';

/**
 * '한 칸씩'을 누르려는 순간 실행이 끝나면, 같은 자리에 생긴 '빼기'나 '다음'이 눌린다.
 * 끝난 직후의 '빼기'와 '글로 보기', '진짜 코드'는 늘 버리고, 한 칸씩 보며 빠르게 누르던 중이었으면 '다음'까지 버린다.
 * 조작판의 onClickCapture에 넣는다.
 */
export function useAfterSteps(running: boolean, manual: boolean) {
  const ended = useRef({ at: -Infinity, manual: false });
  // useEffect는 화면이 바뀐 뒤에 돌아서, 바뀌자마자 들어온 누름을 놓친다.
  useLayoutEffect(() => {
    if (!running) return;
    return () => { ended.current = { at: performance.now(), manual }; };
  }, [running, manual]);
  return (event: MouseEvent) => {
    if (running || performance.now() - ended.current.at >= 600) return;
    if (!ended.current.manual && !(event.target as Element).closest('.remove-button, .blocks-button')) {
      // 고칠 카드를 먼저 눌렀으면, 이어서 누르는 '빼기'는 일부러 누른 것이다.
      ended.current.at = -Infinity;
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  };
}
