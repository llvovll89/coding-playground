import { customLevel } from './custom';
import type { Dir, MapRows, Program } from './engine';
import type { Mine } from './mine';
import type { Flower } from './rules';

export type Stage = 'seq' | 'guess' | 'apple' | 'fix' | 'loop' | 'draw' | 'rule' | 'card' | 'turn' | 'spin' | 'until' | 'sense';
/** 배우는 순서. 새 단계는 언제나 맨 뒤에 더한다(progress.ts의 total). opens는 앞 단계의 별을 몇 개 모아야 열리는지다. */
export const STAGES: readonly { id: Stage; name: string; opens: { after: Stage; stars: number } | null }[] = [
  { id: 'seq', name: '순서', opens: null },
  { id: 'guess', name: '맞혀 보기', opens: { after: 'seq', stars: 3 } },
  { id: 'apple', name: '사과 모으기', opens: { after: 'guess', stars: 3 } },
  { id: 'fix', name: '고치기', opens: { after: 'seq', stars: 5 } },
  { id: 'loop', name: '반복', opens: { after: 'fix', stars: 3 } },
  { id: 'draw', name: '그리기', opens: { after: 'loop', stars: 4 } },
  { id: 'rule', name: '만약에', opens: { after: 'loop', stars: 4 } },
  { id: 'card', name: '내 카드', opens: { after: 'loop', stars: 6 } },
  { id: 'turn', name: '돌기', opens: { after: 'card', stars: 4 } },
  { id: 'spin', name: '빙글빙글', opens: { after: 'turn', stars: 4 } },
  { id: 'until', name: '끝까지', opens: { after: 'spin', stars: 4 } },
  { id: 'sense', name: '길 찾기', opens: { after: 'until', stars: 4 } },
];
export const stageOf = (id: Stage) => STAGES.find(stage => stage.id === id)!;

export interface Level {
  id: string;
  /** my는 아이가 만든 길, new는 그때그때 새로 나오는 깜짝 문제다. */
  stage: Stage | 'my' | 'new';
  /** S 출발, * 별, . 길, # 막힌 칸(풀숲이나 구름), r·b·w 꽃, a 사과. 맞혀 보기에서는 *가 정답 자리이고 화면에는 숨긴다. */
  rows: MapRows;
  /** 놓을 수 있는 카드 수. MAX_SLOTS까지. 반복 문제에서 3장보다 많으면 길이 한 갈래여야 한다(repeat.ts의 solutions). */
  slots: number;
  /** 반복 문제에서 무엇을 되풀이하는지. 카드 한 장씩(card) 또는 놓은 카드 전체(all). */
  repeat?: 'card' | 'all';
  /** '만약에' 문제에 나오는 꽃. 첫 카드는 처음 방향이고, 그다음부터 이 순서대로 꽃의 카드다. */
  rules?: readonly Flower[];
  /** 내 카드 문제에서 미리 정해 둔 줄. 나머지 한 줄을 아이가 채운다. */
  mine?: Mine;
  /** 돌기 문제에서 지렁이가 처음에 보는 쪽. 빙글빙글 문제에는 repeat: 'all'도 함께 적는다. */
  face?: Dir;
  /** 놓은 카드를 별에 닿을 때까지 되풀이한다. face도 함께 적는다. */
  until?: boolean;
  /** 돌기 카드 대신 '막히면' 카드를 쓴다. */
  sense?: boolean;
  /** 고치기와 맞혀 보기 문제에서 미리 놓아 둔 카드. */
  given?: Program;
  /** 고치기 문제에서 무엇이 잘못됐는지. 테스트가 힌트와 맞는지 확인한다. */
  bug?: 'replace' | 'fill' | 'remove';
  /** 풀었을 때의 말. 없으면 별을 먹었다고 한다. */
  cheer?: string;
  /** 시작할 때 읽어 주는 말. 7세가 읽을 수 있게 짧게 쓴다. */
  say: string;
}

const U: Dir = 'up', D: Dir = 'down', L: Dir = 'left', R: Dir = 'right';
const ME = 'me';

export const LEVELS: readonly Level[] = [
  { id: 'seq-1', stage: 'seq', slots: 1, rows: ['###', 'S*#', '###'], say: '오른쪽 카드를 누르고 출발을 눌러 봐!' },
  { id: 'seq-2', stage: 'seq', slots: 2, rows: ['###', 'S.*', '###'], say: '별까지 두 칸이야. 카드도 두 장!' },
  { id: 'seq-3', stage: 'seq', slots: 2, rows: ['#*#', '#.#', '#S#'], say: '이번에는 별이 위에 있어.' },
  { id: 'seq-4', stage: 'seq', slots: 3, rows: ['S.#', '#.#', '#*#'], say: '길이 꺾여 있어. 어디로 먼저 갈까?' },
  { id: 'seq-5', stage: 'seq', slots: 4, rows: ['*..', '##.', '##S'], say: '손가락으로 길을 따라가 보자.' },
  { id: 'seq-6', stage: 'seq', slots: 5, rows: ['S###', '..##', '#..#', '##*#'], say: '계단처럼 내려가 보자.' },
  { id: 'seq-7', stage: 'seq', slots: 6, rows: ['..*', '...', 'S..'], say: '길이 여러 개야. 마음대로 골라 봐!' },
  { id: 'seq-8', stage: 'seq', slots: 5, rows: ['#..*', '#.##', 'S.##'], say: '꼬불꼬불한 길이야.' },
  { id: 'seq-9', stage: 'seq', slots: 6, rows: ['S#*', '.#.', '...'], say: '풀숲이 막고 있어. 돌아서 가 보자.' },
  { id: 'seq-10', stage: 'seq', slots: 6, rows: ['S..#', '#.#*', '#...'], say: '막힌 길이 있어. 잘 보고 가자!' },

  { id: 'guess-1', stage: 'guess', slots: 2, rows: ['....', 'S.*.', '....'], given: [R, R], say: '지렁이가 어디까지 갈까? 그 칸을 눌러 봐!' },
  { id: 'guess-2', stage: 'guess', slots: 2, rows: ['.*.', '...', '.S.'], given: [U, U], say: '카드를 보고 도착할 칸을 눌러 봐.' },
  { id: 'guess-3', stage: 'guess', slots: 3, rows: ['S...', '..*.', '....'], given: [R, R, D], say: '손가락으로 카드대로 따라가 보자.' },
  { id: 'guess-4', stage: 'guess', slots: 3, rows: ['..S.', '....', '.*..'], given: [D, D, L], say: '이번에는 아래로 내려가네. 어디까지 갈까?' },
  { id: 'guess-5', stage: 'guess', slots: 4, rows: ['..*.', '....', 'S...'], given: [R, U, R, U], say: '계단처럼 올라가. 어디에 도착할까?' },
  { id: 'guess-6', stage: 'guess', slots: 4, rows: ['...S', '..*.', '....'], given: [L, L, D, R], say: '갔다가 돌아오기도 해. 잘 따라가 봐!' },
  { id: 'guess-7', stage: 'guess', slots: 5, rows: ['....', '....', '..*.', 'S...'], given: [U, U, R, D, R], say: '카드가 다섯 장이야. 천천히 세어 보자.' },
  { id: 'guess-8', stage: 'guess', slots: 6, rows: ['....', '..*.', '....', 'S...'], given: [R, R, U, L, U, R], say: '마지막이야! 꼬불꼬불, 어디까지 갈까?' },

  { id: 'apple-1', stage: 'apple', slots: 3, rows: ['####', 'Sa.*', '####'], say: '사과를 먹고 별까지 가 보자!' },
  { id: 'apple-2', stage: 'apple', slots: 3, rows: ['###', 'a.*', 'S##'], say: '사과는 어디 있을까? 먼저 먹으러 가자.' },
  { id: 'apple-3', stage: 'apple', slots: 4, rows: ['###', 'a.a', 'S.*'], say: '사과가 두 개야. 모두 먹어야 해!' },
  { id: 'apple-4', stage: 'apple', slots: 4, rows: ['a.#', 'S.*', '###'], say: '바로 가면 사과를 못 먹어. 돌아서 가 보자.' },
  { id: 'apple-5', stage: 'apple', slots: 5, rows: ['####', 'S*.a', '####'], say: '별보다 사과가 먼저야. 지나갔다가 돌아오자!' },
  { id: 'apple-6', stage: 'apple', slots: 4, rows: ['#a#', 'S.*', '###'], say: '사과가 막다른 곳에 있어. 들어갔다가 나와 보자.' },
  { id: 'apple-7', stage: 'apple', slots: 5, rows: ['Sa#', 'a.*', '###'], say: '어느 사과부터 먹을까?' },
  { id: 'apple-8', stage: 'apple', slots: 6, rows: ['a.a', 'S#.', '#*a'], say: '사과가 세 개나 있어! 한 바퀴 돌아 보자.' },

  { id: 'fix-1', stage: 'fix', bug: 'replace', slots: 2, rows: ['###', 'S.*', '###'], given: [R, U], say: '카드 하나가 틀렸어. 출발을 눌러서 찾아보자!' },
  { id: 'fix-2', stage: 'fix', bug: 'fill', slots: 3, rows: ['S.#', '#.#', '#*#'], given: [R, null, D], say: '카드 하나가 없어졌어. 뭐가 들어갈까?' },
  { id: 'fix-3', stage: 'fix', bug: 'remove', slots: 4, rows: ['S..', '#.#', '#*#'], given: [R, R, D, D], say: '카드가 하나 더 들어갔어. 하나를 빼 보자.' },
  { id: 'fix-4', stage: 'fix', bug: 'replace', slots: 5, rows: ['#..*', '#.##', 'S.##'], given: [R, U, D, R, R], say: '어디서부터 이상할까? 틀린 카드를 찾아봐.' },
  { id: 'fix-5', stage: 'fix', bug: 'fill', slots: 5, rows: ['S###', '..##', '#..#', '##*#'], given: [D, R, null, R, D], say: '빈칸에 무슨 카드가 들어갈까?' },
  { id: 'fix-6', stage: 'fix', bug: 'remove', slots: 6, rows: ['*..', '##.', '##.', '##S'], given: [U, U, U, L, D, L], say: '필요 없는 카드가 숨어 있어. 찾아봐!' },

  { id: 'loop-1', stage: 'loop', repeat: 'card', slots: 1, rows: ['#####', 'S...*', '#####'], say: '카드는 한 장뿐이야. 또!를 눌러서 여러 번 가 보자.' },
  { id: 'loop-2', stage: 'loop', repeat: 'card', slots: 2, rows: ['S##', '.##', '.##', '..*'], say: '아래로 몇 번, 오른쪽으로 몇 번 갈까?' },
  { id: 'loop-3', stage: 'loop', repeat: 'card', slots: 3, rows: ['S...', '###.', '*...'], say: '칸을 하나, 둘, 세어 보자.' },
  { id: 'loop-4', stage: 'loop', repeat: 'card', slots: 3, rows: ['....', '.##.', '.##.', 'S##*'], say: '높은 산을 넘어가 보자!' },
  { id: 'loop-5', stage: 'loop', repeat: 'all', slots: 2, rows: ['S.##', '#..#', '##..', '###*'], say: '오른쪽, 아래, 오른쪽, 아래! 또!를 누르면 처음부터 되풀이해.' },
  { id: 'loop-6', stage: 'loop', repeat: 'all', slots: 2, rows: ['##.*', '#..#', '..##', 'S###'], say: '올라가는 계단이야. 되풀이되는 규칙을 찾아봐!' },
  { id: 'loop-7', stage: 'loop', repeat: 'all', slots: 3, rows: ['S..##', '##...', '####*'], say: '카드 세 장이 한 묶음이야. 어떤 규칙일까?' },
  { id: 'loop-8', stage: 'loop', repeat: 'all', slots: 3, rows: ['S.#', '#.#', '#..', '##.', '##*'], say: '마지막이야! 규칙을 찾아서 별까지 가 보자.' },

  { id: 'draw-1', stage: 'draw', repeat: 'card', slots: 2, rows: ['S...', '###.', '###.', '###*'], say: '지렁이로 글자를 그려 보자. 기역이야!', cheer: '우아, 기역을 그렸어!' },
  { id: 'draw-2', stage: 'draw', repeat: 'card', slots: 2, rows: ['S###', '.###', '.###', '...*'], say: '이번에는 니은이야. 어디로 먼저 갈까?', cheer: '우아, 니은을 그렸어!' },
  { id: 'draw-3', stage: 'draw', repeat: 'card', slots: 3, rows: ['...S', '.###', '.###', '...*'], say: '디귿을 그려 보자. 왼쪽부터 시작이야.', cheer: '우아, 디귿을 그렸어!' },
  { id: 'draw-4', stage: 'draw', repeat: 'card', slots: 4, rows: ['S..a', '*##.', '.##.', '...a'], say: '네모난 미음이야. 사과를 먹으면서 한 바퀴 돌아 보자!', cheer: '우아, 미음을 그렸어!' },
  { id: 'draw-5', stage: 'draw', repeat: 'card', slots: 5, rows: ['S..', '##.', '...', '.##', '..*'], say: '꼬불꼬불 리을이야. 칸을 세면서 가 보자.', cheer: '우아, 리을을 그렸어!' },
  { id: 'draw-6', stage: 'draw', repeat: 'card', slots: 5, rows: ['..S', '.##', '...', '##.', '*..'], say: '숫자 오를 그려 보자!', cheer: '우아, 숫자 오를 그렸어!' },
  { id: 'draw-7', stage: 'draw', repeat: 'card', slots: 5, rows: ['S....', '####.', '..*#.', '.###.', '.....'], say: '빙글빙글 달팽이 집이야. 안으로 들어가 보자.', cheer: '우아, 달팽이 집을 그렸어!' },
  { id: 'draw-8', stage: 'draw', repeat: 'card', slots: 6, rows: ['...#..*', '.#.#.##', 'S#...##'], say: '그리기 마지막! 출렁출렁 물결을 그려 보자.', cheer: '우아, 물결을 그렸어!' },

  { id: 'rule-1', stage: 'rule', rules: ['r'], slots: 2, rows: ['###*', '###.', 'S..r'], say: '쭉 가다가 빨간 꽃을 만나면 어디로 갈까?' },
  { id: 'rule-2', stage: 'rule', rules: ['r'], slots: 2, rows: ['r..S', '.###', '*###'], say: '처음에 갈 쪽, 꽃을 만나면 갈 쪽. 카드 두 장이야.' },
  { id: 'rule-3', stage: 'rule', rules: ['r', 'b'], slots: 3, rows: ['r..b', '.##.', '.##.', 'S##*'], say: '꽃이 두 가지야. 꽃마다 카드를 놓아 봐!' },
  { id: 'rule-4', stage: 'rule', rules: ['r', 'b'], slots: 3, rows: ['S..r', '###.', '*..b'], say: '빙 돌아가는 길이야. 꽃을 잘 봐!' },
  { id: 'rule-5', stage: 'rule', rules: ['r', 'b'], slots: 3, rows: ['S.r###', '##b.r#', '####b*'], say: '같은 꽃을 또 만나면 똑같이 움직여.' },
  { id: 'rule-6', stage: 'rule', rules: ['r', 'b'], slots: 3, rows: ['#*##', '#br#', '##.#', '##br', '###S'], say: '올라가는 길이야. 꽃마다 어디로 갈까?' },
  { id: 'rule-7', stage: 'rule', rules: ['r', 'b', 'w'], slots: 4, rows: ['S...r', '####.', '#*##.', '#.##.', '#w..b'], say: '이번에는 꽃이 세 가지야!' },
  { id: 'rule-8', stage: 'rule', rules: ['r', 'w', 'b'], slots: 4, rows: ['#w.b#*', '#.#.#.', 'Sr#w.r'], say: '만약에 마지막 문제야! 꽃을 보고 천천히 생각해 보자.' },

  { id: 'card-1', stage: 'card', mine: { kind: 'use', cards: [R, D] }, slots: 2, rows: ['S.#', '#..', '##*'], say: '별이 그려진 내 카드를 눌러 봐. 두 칸을 한 번에 가!' },
  { id: 'card-2', stage: 'card', mine: { kind: 'use', cards: [U, R] }, slots: 3, rows: ['#..*', '..##', 'S###'], say: '내 카드랑 화살표를 같이 써 보자.' },
  { id: 'card-3', stage: 'card', mine: { kind: 'use', cards: [R, R, D] }, slots: 3, rows: ['S..##', '##.##', '##...', '####*'], say: '내 카드가 세 칸을 가. 길에서 어디에 쓸까?' },
  { id: 'card-4', stage: 'card', mine: { kind: 'use', cards: [U, U, R] }, slots: 3, rows: ['##.*', '##.#', '#..#', '#.##', 'S.##'], say: '처음부터 내 카드를 쓰면 될까? 길을 잘 봐!' },
  { id: 'card-5', stage: 'card', mine: { kind: 'make', cards: [ME, ME] }, slots: 2, rows: ['##S', '#..', '*.#'], say: '이번에는 내 카드를 만들어 봐. 속에 무엇을 넣을까?' },
  { id: 'card-6', stage: 'card', mine: { kind: 'make', cards: [ME, D, ME] }, slots: 2, rows: ['#####', 'S..##', '##..*'], say: '내 카드 두 장 사이에 아래 카드가 있어.' },
  { id: 'card-7', stage: 'card', mine: { kind: 'make', cards: [ME, R, ME] }, slots: 3, rows: ['##.*', '##.#', '...#', '.###', 'S###'], say: '똑같이 생긴 길이 두 번 나와. 찾았니?' },
  { id: 'card-8', stage: 'card', mine: { kind: 'make', cards: [R, ME, ME, R] }, slots: 3, rows: ['S.###', '#.###', '#..##', '##.##', '##..*'], say: '내 카드 마지막! 내 카드를 만들어서 별까지 가 보자.' },

  { id: 'turn-1', stage: 'turn', face: 'right', slots: 2, rows: ['###', 'S.*', '###'], say: '앞으로 카드는 지렁이가 보는 쪽으로 가. 눌러 봐!' },
  { id: 'turn-2', stage: 'turn', face: 'up', slots: 3, rows: ['###', 'S.*', '###'], say: '지렁이가 위를 보고 있어. 먼저 별 쪽으로 돌아 보자!' },
  { id: 'turn-3', stage: 'turn', face: 'right', slots: 3, rows: ['###', 'S.#', '#*#'], say: '한 칸 가서 돌아야 해. 어느 쪽으로 돌까?' },
  { id: 'turn-4', stage: 'turn', face: 'up', slots: 4, rows: ['*.#', '#.#', '#S#'], say: '위로 가다가 왼쪽으로 돌아 보자.' },
  { id: 'turn-5', stage: 'turn', face: 'left', slots: 4, rows: ['####', '#S.*', '####'], say: '별이 등 뒤에 있어! 몇 번 돌면 될까?' },
  { id: 'turn-6', stage: 'turn', face: 'down', slots: 4, rows: ['##S', '*..', '###'], say: '지렁이가 아래를 봐. 지렁이의 왼쪽은 어디일까?' },
  { id: 'turn-7', stage: 'turn', face: 'left', slots: 5, rows: ['#.S', '*.#', '###'], say: '돌고 또 돌아! 지렁이가 어디를 보는지 잘 봐.' },
  { id: 'turn-8', stage: 'turn', face: 'up', slots: 6, rows: ['###', '#.*', 'S.#'], say: '돌기 마지막! 돌고, 가고, 또 돌고. 별까지 가 보자.' },

  { id: 'spin-1', stage: 'spin', repeat: 'all', face: 'right', slots: 1, rows: ['#####', 'S...*', '#####'], say: '앞으로 카드 한 장이면 돼. 또!를 눌러 봐!' },
  { id: 'spin-2', stage: 'spin', repeat: 'all', face: 'right', slots: 3, rows: ['S..', '##.', '##*'], say: '두 칸 가고 돌고, 또 두 칸! 카드 세 장을 되풀이해 봐.' },
  { id: 'spin-3', stage: 'spin', repeat: 'all', face: 'right', slots: 3, rows: ['S..', '##.', '*..'], say: '길이 더 길어졌어. 몇 번 되풀이할까?' },
  { id: 'spin-4', stage: 'spin', repeat: 'all', face: 'right', slots: 3, rows: ['*..', '##.', 'S..'], say: '이번에는 위로 올라가. 어느 쪽으로 돌까?' },
  { id: 'spin-5', stage: 'spin', repeat: 'all', face: 'right', slots: 3, rows: ['S.a', '*#.', 'a.a'], say: '사과를 먹으면서 네모를 한 바퀴 돌아 보자!', cheer: '우아, 네모를 한 바퀴 돌았어!' },
  { id: 'spin-6', stage: 'spin', repeat: 'all', face: 'up', slots: 3, rows: ['..S', '.##', '..*'], say: '지렁이가 위를 봐. 무엇부터 해야 할까?' },
  { id: 'spin-7', stage: 'spin', repeat: 'all', face: 'right', slots: 4, rows: ['S.##', '#..#', '##.*'], say: '계단이야. 이쪽으로 돌고, 저쪽으로 돌고!' },
  { id: 'spin-8', stage: 'spin', repeat: 'all', face: 'right', slots: 4, rows: ['S..a', '*##.', '.##.', 'a..a'], say: '마지막이야! 커다란 네모를 빙글 돌아 보자.', cheer: '우아, 커다란 네모를 한 바퀴 돌았어!' },

  { id: 'until-1', stage: 'until', until: true, face: 'right', slots: 1, rows: ['#######', 'S.....*', '#######'], say: '안 세어도 돼. 별에 닿을 때까지 저절로 되풀이해!' },
  { id: 'until-2', stage: 'until', until: true, face: 'right', slots: 4, rows: ['S.###', '#..##', '##..#', '###..', '####*'], say: '긴 계단이야. 계단 한 칸만 카드로 만들어 봐!' },
  { id: 'until-3', stage: 'until', until: true, face: 'up', slots: 4, rows: ['####*', '###..', '##..#', '#..##', 'S.###'], say: '지렁이가 위를 봐. 올라가는 계단은 무엇부터 할까?' },
  { id: 'until-4', stage: 'until', until: true, face: 'right', slots: 3, rows: ['.S.', '.#.', '*..'], say: '길 가운데에서 출발해. 어디에서 돌아야 할까?' },
  { id: 'until-5', stage: 'until', until: true, face: 'up', slots: 3, rows: ['S.a', '.#.', 'a.*'], say: '별이 자고 있으면 지나쳐서 한 바퀴 더! 사과를 모두 먹자.' },
  { id: 'until-6', stage: 'until', until: true, face: 'right', slots: 4, rows: ['..S.', '.##.', '.##.', '.*..'], say: '커다란 네모야. 모퉁이까지 몇 칸인지 잘 봐.' },
  { id: 'until-7', stage: 'until', until: true, face: 'left', slots: 4, rows: ['.S..', '.##*', '.##.', '....'], say: '이번에는 거꾸로 돌아. 어느 쪽으로 돌까?' },
  { id: 'until-8', stage: 'until', until: true, face: 'right', slots: 4, rows: ['aS.a', '.##.', '.##.', 'a.*a'], say: '마지막이야! 사과를 다 먹을 때까지 돌아 보자.', cheer: '우아, 끝까지 돌아서 별을 먹었어!' },

  { id: 'sense-1', stage: 'sense', until: true, sense: true, face: 'right', slots: 2, rows: ['S....', '####.', '####.', '####*'], say: '‘막히면’ 카드는 앞이 막혔을 때만 돌아!' },
  { id: 'sense-2', stage: 'sense', until: true, sense: true, face: 'up', slots: 2, rows: ['....', '*##.', '###.', '###S'], say: '이번에는 모퉁이에서 어느 쪽으로 돌까?' },
  { id: 'sense-3', stage: 'sense', until: true, sense: true, face: 'up', slots: 2, rows: ['S...', '###.', '*...'], say: '처음부터 앞이 막혔어! 무엇부터 해야 할까?' },
  { id: 'sense-4', stage: 'sense', until: true, sense: true, face: 'right', slots: 2, rows: ['S....', '####.', '..*#.', '.###.', '.....'], say: '긴 달팽이 길이야. 카드 두 장으로 끝까지 갈 수 있을까?', cheer: '우아, 두 장으로 달팽이 길을 다 갔어!' },
  { id: 'sense-5', stage: 'sense', until: true, sense: true, face: 'down', slots: 2, rows: ['.....', '.###.', '.#*..', '.####', '....S'], say: '달팽이 길이 뒤집혔어. 지렁이가 보는 쪽을 잘 봐!' },
  { id: 'sense-6', stage: 'sense', until: true, sense: true, face: 'right', slots: 3, rows: ['#####', '*.S.a', '#####'], say: '사과 뒤는 막다른 길! 몇 번 돌면 뒤로 갈까?' },
  { id: 'sense-7', stage: 'sense', until: true, sense: true, face: 'right', slots: 4, rows: ['S..##', '##.##', '##...', '####.', '*....'], say: '이쪽저쪽으로 꺾여. 한쪽이 막히면 다른 쪽도 보자!' },
  { id: 'sense-8', stage: 'sense', until: true, sense: true, face: 'down', slots: 4, rows: ['S#...', '.#.#.', '...#.', '####.', '*..a.'], say: '마지막 미로야! 길을 스스로 찾는 지렁이를 만들어 보자.', cheer: '우아, 지렁이가 스스로 길을 찾았어!' },
];

/** 화면에 보이는 이름. 예: 순서 3 */
export const levelName = ({ id, stage }: Pick<Level, 'id'> & { stage: Stage }) => `${stageOf(stage).name} ${levelsOf(stage).findIndex(level => level.id === id) + 1}`;

export const getLevel = (id: string) => LEVELS.find(level => level.id === id) ?? customLevel(id);
export const levelsOf = (stage: Level['stage']) => LEVELS.filter(level => level.stage === stage);
