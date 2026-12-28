import type { Level } from './levels';

/** 단계마다 사는 곳이 다르다. 땅속에서 시작해 풀밭, 연못, 나무 위, 밤하늘, 달, 공책, 꽃별, 별의 성, 눈나라, 놀이공원, 과자 나라를 지나 우주 정거장까지 올라간다. */
export type World = 'soil' | 'garden' | 'pond' | 'tree' | 'sky' | 'moon' | 'note' | 'bloom' | 'castle' | 'snow' | 'fair' | 'candy' | 'space';
export const WORLD_OF: Record<Level['stage'], World> = { seq: 'garden', guess: 'pond', apple: 'tree', fix: 'sky', loop: 'moon', draw: 'note', rule: 'bloom', card: 'castle', turn: 'snow', spin: 'fair', until: 'candy', sense: 'space', my: 'garden', new: 'garden' };
