import type { Card, Cards, Dir } from './engine';
import type { Level, Stage } from './levels';
import { starsIn, type Progress } from './progress';
import type { Plan } from './repeat';

/** 그림 설명 한 장. 말 한마디에 시연 하나다. 문제와 같은 판과 카드로 보여 줘야, 본 대로 따라 할 수 있다. */
export interface LessonPage {
  say: string;
  level: Level;
  plan: Plan;
  /** 별이 어디인지 아직 알려 주지 않는다. 맞혀 보기에서만 쓴다. */
  hideStar?: boolean;
}

const U: Dir = 'up', D: Dir = 'down', R: Dir = 'right', L: Dir = 'left';
const ME: Card = 'me';

type Extra = Partial<Pick<Level, 'repeat' | 'rules' | 'mine' | 'face' | 'until' | 'sense'>> & { times?: number[]; loops?: number; hideStar?: boolean };
function page(stage: Stage, say: string, rows: string[], program: Cards, { times, loops = 1, hideStar, ...level }: Extra = {}): LessonPage {
  return { say, hideStar, level: { id: `${stage}-lesson`, stage, rows, slots: program.length, say, ...level }, plan: { program, times: times ?? program.map(() => 1), loops } };
}

/** 단계마다 새로 나오는 생각 하나를 두세 장으로 나눈다. 7세가 소리 내어 읽을 수 있게 짧게 쓴다. */
export const LESSONS: Record<Stage, readonly LessonPage[]> = {
  seq: [
    page('seq', '카드 한 장에 한 칸! 화살표 쪽으로 가.', ['S*'], [R]),
    page('seq', '앞에 놓은 카드부터 차례차례 움직여.', ['S.', '#*'], [R, D]),
  ],
  guess: [
    page('guess', '카드가 먼저 놓여 있어. 눈으로 길을 따라가 봐.', ['...', 'S.*'], [R, R], { hideStar: true }),
    page('guess', '지렁이가 멈출 칸에 별을 놓으면 돼!', ['..*', 'S..'], [R, R, U]),
  ],
  apple: [
    page('apple', '사과를 다 먹으면 자던 별이 깨어나.', ['Sa*'], [R, R]),
    page('apple', '어느 사과부터 먹을까? 먼저 생각하고 놓아 봐.', ['a#*', 'S.a'], [U, D, R, R, U]),
  ],
  fix: [
    page('fix', '카드 하나가 틀렸어. 어디서 쿵 하는지 잘 봐!', ['S.', '#*'], [R, R]),
    page('fix', '틀린 카드만 바꾸면 별까지 갈 수 있어.', ['S.', '#*'], [R, D]),
  ],
  loop: [
    page('loop', '똑같은 카드가 세 장이나 있네? 줄여 볼까?', ['S..*'], [R, R, R]),
    page('loop', '또!를 누르면 카드 한 장으로 세 번 갈 수 있어.', ['S..*'], [R], { repeat: 'card', times: [3] }),
    page('loop', '카드 묶음을 통째로 되풀이할 수도 있어.', ['S.#', '#..', '##*'], [R, D], { repeat: 'all', loops: 2 }),
  ],
  draw: [
    page('draw', '지렁이가 지나간 길이 그림이 돼. 니은이야!', ['S##', '.##', '..*'], [D, R], { repeat: 'card', times: [2, 2] }),
    page('draw', '몇 칸씩 갈까? 손가락으로 먼저 그려 봐.', ['S..', '##.', '##*'], [R, D], { repeat: 'card', times: [2, 2] }),
  ],
  rule: [
    page('rule', '꽃은 약속이야. 빨간 꽃을 만나면 아래로 가!', ['S.r', '##.', '##*'], [R, D], { rules: ['r'] }),
    page('rule', '꽃마다 약속이 달라. 파란 꽃을 만나면 왼쪽!', ['S.r', '##.', '*.b'], [R, D, L], { rules: ['r', 'b'] }),
  ],
  card: [
    page('card', '카드 두 장을 묶어서 내 카드 한 장으로 만들었어.', ['S.', '#*'], [ME], { mine: { kind: 'use', cards: [R, D] } }),
    page('card', '내 카드를 또 놓으면 속에 든 카드를 또 해!', ['S.#', '#..', '##*'], [ME, ME], { mine: { kind: 'use', cards: [R, D] } }),
  ],
  turn: [
    page('turn', '앞으로 카드는 지렁이가 보는 쪽으로 가.', ['S.*'], ['go', 'go'], { face: 'right' }),
    page('turn', '돌기 카드는 제자리에서 보는 쪽만 바꿔.', ['S.', '#*'], ['go', 'turnR', 'go'], { face: 'right' }),
  ],
  spin: [
    page('spin', '앞으로 가고 돌고, 또 가고 돌고. 똑같지?', ['S.', '*.'], ['go', 'turnR', 'go', 'turnR', 'go'], { face: 'right' }),
    page('spin', '두 장을 되풀이하면 빙글빙글 돌아!', ['S.', '*.'], ['go', 'turnR'], { face: 'right', repeat: 'all', loops: 3 }),
  ],
  until: [
    page('until', '몇 번인지 안 세어도 돼. 별에 닿으면 저절로 멈춰!', ['S....*'], ['go'], { face: 'right', until: true }),
    page('until', '묶음을 놓으면 별에 닿을 때까지 또 하고 또 해.', ['S.#', '#..', '##*'], ['go', 'turnR', 'go', 'turnL'], { face: 'right', until: true }),
  ],
  sense: [
    page('sense', '길이 있으면 쭉 가고, 앞이 막히면 그때 돌아!', ['S..', '##.', '##*'], ['go', 'ifR'], { face: 'right', until: true, sense: true }),
    page('sense', '카드 한 장을 안 바꿔도 긴 길을 갈 수 있어.', ['S...', '###.', '*...'], ['go', 'ifR'], { face: 'right', until: true, sense: true }),
  ],
};

/** 처음 만나는 단계인지. 별이 하나라도 있으면 이미 아는 아이라 막지 않는다. */
export const needsLesson = (stage: Stage, progress: Progress) => !progress.lessons.includes(stage) && starsIn(stage, progress) === 0;
