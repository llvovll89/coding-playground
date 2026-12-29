import type { CSSProperties } from 'react';
import { ArrowFatUpIcon } from '@phosphor-icons/react/dist/icons/ArrowFatUp';
import type { Card, Dir, MapRows, Pos } from '../core/engine';
import { applesLeft, DIR_NAME, same, startOf } from '../core/engine';
import { facing } from '../core/turns';
import { isFlower } from '../core/rules';
import type { World } from '../core/world';
import { BoardFit } from './BoardFit';
import { Apple, Character } from './Character';
import { TURN } from './CommandCard';
import { Burrow, FlowerShape, Obstacle } from './Scenery';
import { StarShape } from './Stars';

/** 지나간 한 칸: 여기서 이 카드를 썼다. */
export interface Step { at: Pos; dir: Dir; /** 카드 색이 방향마다 다르지 않은 문제에서만. */ card?: Card }
interface Props {
  world: World;
  rows: MapRows;
  at: Pos;
  /** 지나온 길. 카드와 같은 색·화살표의 몸통을 남겨, 카드 한 장이 한 칸이라는 것을 보여 준다. */
  trail?: readonly Step[];
  look?: Dir | null;
  /** 보는 쪽이 중요한 문제에서 머리 옆에 세모로 알려 준다. */
  angle?: number;
  /** 이 방향으로 부딪히는 중. */
  bump?: Dir | null;
  /** 틀려서 멈춰 있다. */
  stuck?: boolean;
  won: boolean;
  /** 아이가 놓은 별. 이 값을 주면 지도의 별은 답이므로 그리지 않는다. */
  star?: Pos | null;
  /** 칸을 눌러 고르는 문제에서만 준다. */
  onPick?: (at: Pos) => void;
}

/** 성공하면 카드 색 그대로의 색종이 조각이 튄다. */
const CONFETTI = Array.from({ length: 16 }, (_, i) => (['up', 'down', 'left', 'right'] as const)[i % 4]);
const cellAt = ({ r, c }: Pos) => ({ '--r': r, '--c': c }) as CSSProperties;

export function Board({ world, rows, at, trail = [], look, angle, bump, stuck, won, star, onPick }: Props) {
  const start = startOf(rows);
  const passed = (cell: Pos) => trail.some(step => same(step.at, cell));
  /** 세모는 보이기만 하므로, 보는 쪽을 알아야 풀 수 있는 문제에서는 말로도 알려 준다. */
  const faces = angle === undefined ? '' : `, 지렁이는 ${DIR_NAME[facing(angle)]}쪽을 봐요`.replace('쪽쪽', '쪽');
  const apples = applesLeft(rows, [...trail.map(step => step.at), at]);
  return (
    <BoardFit>
      <div className="board" role={onPick ? 'group' : 'img'} aria-label={`${onPick ? '지렁이가 도착할 칸 고르기' : '지렁이가 별까지 가는 길'}${faces}`} style={{ '--cols': rows[0].length, '--rows': rows.length } as CSSProperties}>
        {rows.flatMap((row, r) => [...row].map((cell, c) => {
          const here = { r, c };
          const goal = star === undefined ? cell === '*' : star !== null && same(star, here);
          const inside = <>
            {cell === '#' && <Obstacle world={world} pick={r * 5 + c * 3} />}
            {same(start, here) && <Burrow />}
            {isFlower(cell) && <FlowerShape kind={cell} className={`flower ${passed(here) ? 'met' : ''}`} />}
            {apples.some(apple => same(apple, here)) && <Apple className="apple" />}
            {goal && !won && <StarShape className={`goal ${apples.length ? 'asleep' : ''} ${passed(here) ? 'met' : ''}`} />}
          </>;
          return onPick
            ? <button key={`${r},${c}`} type="button" className="cell path" aria-label={`${r + 1}째 줄 ${c + 1}째 칸${same(start, here) ? ', 지렁이' : goal ? ', 별' : ''}`} onClick={() => onPick(here)}>{inside}</button>
            : <div key={`${r},${c}`} className={cell === '#' ? 'cell' : 'cell path'}>{inside}</div>;
        }))}
        {trail.map(({ at: from, dir, card = dir }, i) => (
          <div key={i} className={`on-board trace card-${card}`} style={cellAt(from)}>
            <div className="trace-turn" style={{ transform: `rotate(${TURN[dir]}deg)` }}><i /><ArrowFatUpIcon weight="fill" aria-hidden="true" /></div>
          </div>
        ))}
        <div className="on-board walker" style={cellAt(at)}>
          <div className={`walker-body ${bump ? `bump-${bump}` : ''} ${won ? 'cheer' : ''}`}><Character className="size-full" look={look} mood={won ? 'yum' : bump || stuck ? 'oops' : 'happy'} /></div>
          {angle !== undefined && !won && <span className="nose" style={{ transform: `rotate(${angle}deg)` }} aria-hidden="true"><i /></span>}
          {won && <span className="burst" aria-hidden="true">{[0, 1, 2, 3, 4, 5].map(i => <StarShape key={i} />)}{CONFETTI.map((face, i) => <i key={i} className={`card-${face}`} style={{ '--i': i } as CSSProperties} />)}</span>}
        </div>
      </div>
    </BoardFit>
  );
}
