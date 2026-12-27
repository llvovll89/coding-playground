/** 도장을 모으면 열리는 몸 색. 실제 색은 index.css의 [data-worm]에 있다. */
export const COLORS = [
  { id: 'pink', name: '분홍', stamps: 0 },
  { id: 'mint', name: '민트', stamps: 1 },
  { id: 'sky', name: '하늘', stamps: 3 },
  { id: 'lemon', name: '레몬', stamps: 5 },
  { id: 'lilac', name: '보라', stamps: 8 },
  { id: 'snow', name: '하양', stamps: 12 },
] as const;
export type ColorId = (typeof COLORS)[number]['id'];
export const isColor = (value: unknown): value is ColorId => COLORS.some(color => color.id === value);
