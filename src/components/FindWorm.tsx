import { useEffect, useState, type RefObject } from 'react';
import { ArrowFatUpIcon } from '@phosphor-icons/react/dist/icons/ArrowFatUp';
import { Character } from './Character';

/** 지도가 길어서 지렁이가 안 보일 만큼 멀리 가면, 지렁이가 있는 돌로 돌아가는 단추를 띄운다. */
export function FindWorm({ map, here }: { map: RefObject<HTMLElement | null>; here: string }) {
  const [away, setAway] = useState<'up' | 'down' | null>(null);
  const stone = () => map.current?.querySelector('.here')?.parentElement ?? null;
  useEffect(() => {
    let watch: IntersectionObserver | undefined;
    function start() {
      watch?.disconnect();
      const target = map.current?.querySelector('.here')?.parentElement;
      if (!target) return;
      // 화면 위아래에 떠 있는 줄 뒤에 숨은 것도 안 보이는 것이다. 눕힌 휴대폰에서는 위쪽 줄이 떠 있지 않다.
      const header = map.current?.querySelector('.map-header');
      const top = header && getComputedStyle(header).position === 'fixed' ? header.getBoundingClientRect().bottom : 0;
      const bottom = map.current?.querySelector('.plays')?.getBoundingClientRect().height ?? 0;
      watch = new IntersectionObserver(entries => {
        const { isIntersecting, boundingClientRect } = entries[entries.length - 1];
        setAway(isIntersecting ? null : boundingClientRect.top < top ? 'up' : 'down');
      }, { rootMargin: `-${Math.round(top)}px 0px -${Math.round(bottom)}px 0px` });
      watch.observe(target);
    }
    start();
    window.addEventListener('resize', start);
    return () => { window.removeEventListener('resize', start); watch?.disconnect(); };
  }, [map, here]);

  function go() {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    stone()?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
    // 단추가 사라지므로 키보드로 쓰는 아이도 이어서 갈 수 있게 돌로 옮긴다.
    stone()?.focus({ preventScroll: true });
  }
  return away && (
    <button type="button" className={`find-worm find-${away}`} aria-label="지렁이에게 가기" onClick={go}>
      <Character className="size-11" /><ArrowFatUpIcon weight="fill" aria-hidden="true" style={{ rotate: away === 'up' ? '0deg' : '180deg' }} />
    </button>
  );
}
