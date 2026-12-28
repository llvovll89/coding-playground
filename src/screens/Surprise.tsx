import { useState } from 'react';
import { mapId, surpriseMap } from '../core/custom';
import { applesOf, MAX_SLOTS } from '../core/engine';
import type { Level } from '../core/levels';
import { mixedLevel, mixFor } from '../core/surprise';
import { progressStore } from '../core/progress';
import { WORLD_OF, type World } from '../core/world';
import { offerRest, useResting } from '../rest';
import { Puzzle } from './Puzzle';
import { Rest } from './Rest';

const SCENES: World[] = ['garden', 'pond', 'tree', 'sky', 'moon', 'bloom'];
const SAY = ['짜잔! 새로운 길이야.', '이번에는 어떤 길일까?', '손가락으로 길을 따라가 보자.', '카드가 남아도 괜찮아. 별까지 가 보자!'];

function draw(number: number, round = number): Level {
  const rows = surpriseMap(number);
  return { id: `new-${number}-${mapId(rows)}`, stage: 'new', rows, slots: MAX_SLOTS, say: applesOf(rows).length ? '사과를 먹고 별까지 가 보자!' : SAY[round % SAY.length] };
}

/** 둘이서 할 때는 여러 번 번갈아 놓도록 처음부터 네 칸 넘게 간다. */
const PAIR_HEAD_START = 3;

/** 혼자 할 때는 다 배운 카드로 푸는 문제도 섞는다. 그 카드를 배운 곳을 배경으로 써서 어떤 문제인지 알려 준다. */
function drawAlone(number: number): { level: Level; world: World } {
  const { mix, round } = mixFor(number, progressStore.get());
  const level = mix && mixedLevel(mix, number);
  return level ? { level, world: WORLD_OF[mix] } : { level: draw(number, round), world: SCENES[round % SCENES.length] };
}

/** 풀 때마다 새 길이 나온다. 혼자면 지금까지 푼 수에 이어서, 둘이면 그날 1번부터 번호를 매긴다. */
export function Surprise({ pair = false }: { pair?: boolean }) {
  const start = (number: number) => ({ number, ...(pair ? { level: draw(number + PAIR_HEAD_START), world: SCENES[number % SCENES.length] } : drawAlone(number)) });
  const [current, setCurrent] = useState(() => start(pair ? 1 : progressStore.get().surprises + 1));
  const resting = useResting();
  if (resting) return <Rest />;
  return <Puzzle key={current.level.id} level={current.level} surprise={{ number: current.number, pair, world: current.world, onNext: () => { setCurrent(start(current.number + 1)); offerRest(); } }} />;
}
