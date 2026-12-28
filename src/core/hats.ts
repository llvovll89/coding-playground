/** 별을 모으면 열리는 모자. 연습을 건너뛰어도 문제만으로 모두 모을 수 있다. */
export const HATS = [
  { id: 'sprout', name: '새싹', stars: 0 },
  { id: 'ribbon', name: '리본', stars: 4 },
  { id: 'party', name: '고깔', stars: 10 },
  { id: 'star', name: '별 머리띠', stars: 16 },
  { id: 'crown', name: '왕관', stars: 24 },
  { id: 'space', name: '우주 안테나', stars: 32 },
  { id: 'wizard', name: '마법사 모자', stars: 40 },
  { id: 'rainbow', name: '무지개', stars: 48 },
  { id: 'flower', name: '꽃관', stars: 56 },
  { id: 'cotton', name: '솜사탕', stars: 64 },
  { id: 'balloon', name: '풍선', stars: 72 },
  { id: 'carousel', name: '회전목마', stars: 80 },
  { id: 'cupcake', name: '컵케이크', stars: 88 },
  { id: 'saturn', name: '토성', stars: 96 },
] as const;
export type HatId = (typeof HATS)[number]['id'];
export const isHat = (value: unknown): value is HatId => HATS.some(hat => hat.id === value);
