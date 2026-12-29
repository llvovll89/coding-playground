import { FastForwardIcon } from '@phosphor-icons/react/dist/icons/FastForward';
import { playSound } from '../audio/sound';
import { nextSpeed } from '../core/pace';
import { progressStore, useProgress } from '../core/progress';

/**
 * 지렁이가 가는 동안 누르면 1배, 2배, 3배로 바뀌고, 다음에도 그대로 간다.
 * 말풍선 끝에 둔다. 단추들 사이에 두면 실행이 끝나는 순간 같은 자리에 생긴 '출발'이나 '또!'가 눌리고, 제목 줄은 휴대폰에서 자리가 모자라 제목을 가린다.
 */
export function SpeedButton() {
  const { speed } = useProgress();
  return <button type="button" className="chip speed-button" aria-label={`빠르기 ${speed}배`} onKeyDown={event => { if (event.repeat) event.preventDefault(); }} onClick={() => { playSound('tap'); progressStore.set({ speed: nextSpeed(speed) }); }}><FastForwardIcon weight="fill" aria-hidden="true" />{speed}배</button>;
}
