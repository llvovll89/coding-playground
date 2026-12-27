import { FootprintsIcon } from '@phosphor-icons/react/dist/icons/Footprints';

/** 실행 중에 누르면 멈춰 서고, 누를 때마다 한 칸만 간다. 어느 카드에서 틀렸는지 찾을 때 쓴다. */
export const StepButton = ({ manual, onStep }: { manual: boolean; onStep: () => void }) => (
  <button type="button" className={`big-button step-button ${manual ? 'glow' : ''}`} onClick={onStep}><FootprintsIcon weight="fill" aria-hidden="true" />{manual ? '한 칸 더' : '한 칸씩'}</button>
);
