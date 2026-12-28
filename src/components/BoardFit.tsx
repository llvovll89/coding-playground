import { useLayoutEffect, useRef, type ReactNode } from 'react';

/** Safari 15와 Chrome 104까지는 칸 크기를 재는 단위(cqw)가 없다. */
const CAN_MEASURE = CSS.supports('width: 1cqw');

/** 남은 자리에 꼭 맞게 판을 넣는다. 크기는 index.css의 --cell이 정하고, 그 단위를 모르는 기기에서만 직접 재서 알려 준다. */
export function BoardFit({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (CAN_MEASURE || !el) return;
    const measure = () => { el.style.setProperty('--fit-w', `${el.clientWidth}px`); el.style.setProperty('--fit-h', `${el.clientHeight}px`); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <div ref={box} className="board-fit">{children}</div>;
}
