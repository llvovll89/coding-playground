import { useRef } from 'react';
import { ignorePresses } from './ignorePresses';

/** 창을 열고 닫는다. 두 번 누르면 둘째 누름이 창 바깥이나 창 뒤의 단추에 닿으므로, 바뀐 직후의 누름은 버린다. */
export function usePopup() {
  const dialog = useRef<HTMLDialogElement>(null);
  const openedAt = useRef(-Infinity);
  return {
    dialog,
    open() {
      openedAt.current = performance.now();
      dialog.current?.showModal();
      // 창을 열면 아래의 단추로 초점이 가면서 내려가 있다. 첫 줄부터 읽도록 맨 위로 올린다.
      dialog.current?.scrollTo(0, 0);
    },
    close() {
      if (performance.now() - openedAt.current < 600) return;
      dialog.current?.close();
      ignorePresses();
    },
  };
}
