import { useState } from 'react';
import { COLORS } from '../core/colors';
import { HATS } from '../core/hats';
import { useProgress } from '../core/progress';
import { Worm } from './Character';
import { Hat } from './Hat';

/** 이 화면에서 별을 새로 모아 모자가, 도장을 받아 몸 색이 열렸으면 알린다. 처음부터 그려 두어야 들어올 때의 별 수를 안다. */
export function NewHat({ show }: { show: boolean }) {
  const { done, stamps } = useProgress();
  const [before] = useState({ done: done.length, stamps: stamps.length });
  const hat = show && done.length > before.done ? HATS.find(({ stars }) => stars === done.length) : undefined;
  const color = show && stamps.length > before.stamps ? COLORS.find(item => item.stamps === stamps.length) : undefined;
  if (!hat && !color) return null;
  return (
    <p className="new-hat">
      {hat && <svg viewBox="10 -2 60 36" aria-hidden="true"><Hat id={hat.id} /></svg>}
      {color && <span data-worm={color.id}><Worm /></span>}
      {hat && color ? '새 모자랑 새 색이 생겼어!' : hat ? `새 모자가 생겼어! ${hat.name}` : `새 색이 생겼어! ${color!.name}`}
    </p>
  );
}
