import { useLayoutEffect, type ComponentProps, type CSSProperties } from 'react';
import { useProgress } from '../core/progress';
import { SKY, type World } from '../core/world';
import { Hills, Landmarks } from './Scenery';

/** 휴대폰 브라우저의 주소창을 하늘색에 맞춰, 화면이 끝까지 이어져 보이게 한다. */
export function useSkyBar(world: World) {
  useLayoutEffect(() => { document.querySelector('meta[name="theme-color"]')?.setAttribute('content', SKY[world]); }, [world]);
}

/** 놀이 화면의 틀. 하늘과 언덕 앞에 길과 조작판이 놓인다. 공책은 종이 한 장이라 언덕이 없다. */
export function Scene({ world, layout = '', calm = layout === 'lesson', children, ...rest }: ComponentProps<'main'> & { world: World; layout?: string; /** 배우는 화면. 빠르기를 올려도 지렁이가 그대로 움직인다. */ calm?: boolean }) {
  useSkyBar(world);
  const { speed } = useProgress();
  return (
    <main {...rest} className={`world scene world-${world}`} style={{ '--sky': SKY[world], '--speed': calm ? 1 : Math.max(speed, 1) } as CSSProperties}>
      <div className="backdrop" aria-hidden="true">
        {world === 'note' ? <i className="margin-line" /> : <div className="backdrop-ground"><Landmarks world={world} /><Hills world={world} /></div>}
      </div>
      <div className={`play ${layout}`}>{children}</div>
    </main>
  );
}
