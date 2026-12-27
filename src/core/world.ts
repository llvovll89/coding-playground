import type { Level } from './levels';

/** 단계마다 사는 곳이 다르다. 땅속에서 시작해 풀밭, 연못, 나무 위, 밤하늘, 달, 공책, 꽃별, 별의 성을 지나 눈나라까지 올라간다. */
export type World = 'soil' | 'garden' | 'pond' | 'tree' | 'sky' | 'moon' | 'note' | 'bloom' | 'castle' | 'snow';
export const WORLD_OF: Record<Level['stage'], World> = { seq: 'garden', guess: 'pond', apple: 'tree', fix: 'sky', loop: 'moon', draw: 'note', rule: 'bloom', card: 'castle', turn: 'snow', my: 'garden', new: 'garden' };
