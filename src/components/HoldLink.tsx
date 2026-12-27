import { useEffect, useRef, useState, type ReactNode } from 'react';

const HOLD_MS = 3000;

/** 3초 꾹 눌러야 열린다. 아이가 실수로 어른 화면에 들어가지 않게 한다. */
export function HoldLink({ href, children }: { href: string; children: ReactNode }) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  function start() {
    if (holding) return;
    setHolding(true);
    timer.current = setTimeout(() => { window.location.hash = href; }, HOLD_MS);
  }
  function cancel() {
    clearTimeout(timer.current);
    setHolding(false);
  }
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <button
      type="button" className={`hold ${holding ? 'holding' : ''}`}
      onPointerDown={start} onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={cancel} onBlur={cancel}
      onKeyDown={event => { if ((event.key === 'Enter' || event.key === ' ') && !event.repeat) start(); }} onKeyUp={cancel}
      onContextMenu={event => event.preventDefault()}
    ><span>{children}</span></button>
  );
}
