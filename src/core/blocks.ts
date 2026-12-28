import { applesOf, type Card, type Dir } from './engine';
import type { Level } from './levels';
import { mineRows } from './mine';
import type { Plan } from './repeat';
import { FLOWER_NAME } from './rules';

/** 놓은 카드를 엔트리·스크래치의 블록처럼 글로 쓴 한 줄. inside는 그 안에 들어가는 블록이다. */
export interface Block { kind: 'start' | 'go' | 'turn' | 'loop' | 'if' | 'mine'; text: string; inside?: readonly Block[] }

const TOWARD: Record<Dir, string> = { up: '위로', down: '아래로', left: '왼쪽으로', right: '오른쪽으로' };
const LOOK: Record<Dir, string> = { up: '위쪽', down: '아래쪽', left: '왼쪽', right: '오른쪽' };
const turn = (side: 'left' | 'right'): Block => ({ kind: 'turn', text: `${TOWARD[side]} 돌기` });
const blocked = (side: 'left' | 'right'): Block => ({ kind: 'if', text: '만약 앞이 막혔다면', inside: [turn(side)] });
const look = (dir: Dir): Block => ({ kind: 'turn', text: `${LOOK[dir]} 보기` });
const GO: Block = { kind: 'go', text: '앞으로 한 칸 가기' };

function blockOf(card: Card): Block {
  switch (card) {
    case 'go': return GO;
    case 'turnL': return turn('left');
    case 'turnR': return turn('right');
    case 'ifL': return blocked('left');
    case 'ifR': return blocked('right');
    case 'me': return { kind: 'mine', text: '내 카드 하기' };
    default: return { kind: 'go', text: `${TOWARD[card]} 한 칸 가기` };
  }
}
const isCard = <T extends Card>(card: T | null): card is T => card !== null;
const times = (count: number, inside: readonly Block[]): readonly Block[] => (count > 1 ? [{ kind: 'loop', text: `${count}번 되풀이하기`, inside }] : inside);
const untilStar = ({ rows }: Level, inside: readonly Block[]): Block => ({ kind: 'loop', text: `${applesOf(rows).length ? '사과를 다 먹고 ' : ''}별에 닿을 때까지 되풀이하기`, inside });

/** 놓은 카드가 하는 일을 그대로 글로 쓴다. 맨 앞은 언제나 출발이고, 내 카드 문제에서는 내 카드의 속이 그다음에 온다. */
export function toBlocks(level: Level, { program, times: counts, loops }: Plan): Block[] {
  const start = (inside: readonly Block[]): Block => ({ kind: 'start', text: '출발을 눌렀을 때', inside });
  if (level.mine) {
    const { main, inside } = mineRows(level.mine, program as readonly (Dir | 'me' | null)[]);
    return [start(main.filter(isCard).map(blockOf)), { kind: 'mine', text: '내 카드가 하는 일', inside: inside.filter(isCard).map(blockOf) }];
  }
  if (level.rules) {
    // 첫 카드는 처음에 볼 쪽, 그다음은 꽃마다 바꿀 쪽이다. 꽃을 만난 칸에서는 먼저 돌고 나서 간다.
    const [first, ...turns] = program as readonly (Dir | null)[];
    const ifs = level.rules.flatMap((flower, i): Block[] => { const dir = turns[i]; return dir ? [{ kind: 'if', text: `만약 ${FLOWER_NAME[flower]}을 만났다면`, inside: [look(dir)] }] : []; });
    return [start([...(first ? [look(first)] : []), untilStar(level, [...ifs, GO])])];
  }
  const cards = program.flatMap((card, i) => (card ? times(counts[i], [blockOf(card)]) : []));
  return [start(level.until ? [untilStar(level, cards)] : times(loops, cards))];
}
