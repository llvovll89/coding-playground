import type { Level } from './levels';

/** 단계마다 사는 곳이 다르다. 땅속에서 시작해 풀밭, 연못, 나무 위, 밤하늘, 달, 공책, 꽃별, 별의 성, 눈나라, 놀이공원, 과자 나라를 지나 우주 정거장까지 올라간다. */
export type World = 'soil' | 'garden' | 'pond' | 'tree' | 'sky' | 'moon' | 'note' | 'bloom' | 'castle' | 'snow' | 'fair' | 'candy' | 'space';
export const WORLD_OF: Record<Level['stage'], World> = { seq: 'garden', guess: 'pond', apple: 'tree', fix: 'sky', loop: 'moon', draw: 'note', rule: 'bloom', card: 'castle', turn: 'snow', spin: 'fair', until: 'candy', sense: 'space', my: 'garden', new: 'garden' };
/** 언덕 너머로 보이는 하늘. 땅속은 하늘이 없어 흙색이다. 휴대폰 브라우저의 주소창 색도 여기에 맞춘다. 그 위에 바로 글자를 쓰므로 index.css의 --on과 또렷이 구별되어야 한다. */
export const SKY: Record<World, string> = { soil: '#7a4b3a', garden: '#a5e2f3', pond: '#b4e8f5', tree: '#ffdda6', sky: '#1f2868', moon: '#4a3196', note: '#f8edd2', bloom: '#0a4f57', castle: '#7d1f4d', snow: '#a5d2ec', fair: '#e6dcff', candy: '#ffe6d3', space: '#1b2c4d' };
