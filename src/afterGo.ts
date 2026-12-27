import { useRef, type MouseEvent } from 'react';

/**
 * '출발'을 두 번 누르면 둘째 누름이 같은 자리에 생긴 '멈춤'에 닿는다. 첫걸음 전의 멈춤은 받지 않게 되어 있지만,
 * 기기가 바쁘면 둘째 누름이 첫걸음 뒤에야 처리되어 지렁이가 가다 만다. 그래서 처리한 때가 아니라 누른 때로 가린다.
 */
export function useAfterGo() {
  const goAt = useRef(-Infinity);
  return {
    went(event: MouseEvent) { goAt.current = event.nativeEvent.timeStamp; },
    tooSoon: (event: MouseEvent) => event.nativeEvent.timeStamp - goAt.current < 600,
  };
}
