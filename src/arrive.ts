import { useEffect, useRef } from 'react';

const APP = '꼬마 코딩';
/** 앱을 연 뒤의 첫 화면에서는 초점을 옮기지 않는다. 브라우저가 처음부터 읽어 주기 때문이다. */
let opened = false;

/**
 * 화면이 바뀌면 탭 제목을 바꾸고 초점을 화면 제목으로 옮긴다. 누른 단추가 사라지면 초점도 사라져,
 * 화면 읽기 프로그램을 쓰는 사람은 새 화면이 열린 것을 알 수 없기 때문이다. '다음'처럼 이미 초점을 받은 것이 있으면 그대로 둔다.
 * 돌려주는 ref는 tabIndex={-1}인 h1에 붙인다.
 */
export function useArrive(title: string) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    document.title = title === APP ? APP : `${title} - ${APP}`;
    if (opened && document.activeElement === document.body) heading.current?.focus({ preventScroll: true });
    opened = true;
  }, [title]);
  return heading;
}
