export type InputKind = 'touch' | 'mouse';
export interface Practice { id: string; input: InputKind; kind: 'tap' | 'drag' | 'hover' | 'keys'; name: string; say: string }

/** 끌기는 문제 풀이에 쓰지 않지만, 나중에 스크래치로 넘어갈 때 꼭 필요하다. */
export const PRACTICES: readonly Practice[] = [
  { id: 'touch-tap', input: 'touch', kind: 'tap', name: '누르기', say: '사과를 손가락으로 톡 눌러 봐!' },
  { id: 'touch-drag', input: 'touch', kind: 'drag', name: '끌기', say: '사과를 누른 채로 지렁이에게 끌고 가 봐!' },
  { id: 'mouse-hover', input: 'mouse', kind: 'hover', name: '움직이기', say: '마우스를 움직여서 나뭇잎을 모두 쓸어 봐!' },
  { id: 'mouse-tap', input: 'mouse', kind: 'tap', name: '클릭', say: '사과 위에서 왼쪽 단추를 딸깍 눌러 봐!' },
  { id: 'mouse-drag', input: 'mouse', kind: 'drag', name: '끌기', say: '왼쪽 단추를 누른 채로 사과를 지렁이에게 끌고 가 봐!' },
  { id: 'mouse-keys', input: 'mouse', kind: 'keys', name: '화살표 키', say: '키보드의 화살표를 눌러서 별까지 가 봐!' },
];
export const practicesFor = (input: InputKind) => PRACTICES.filter(item => item.input === input);
