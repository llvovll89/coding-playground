import { startOf, type Dir, type MapRows } from '../core/engine';
import { TURN } from './CommandCard';

const MINI_COLOR: Record<string, string> = { S: '#ff7a98', '*': '#ffd23f', '#': '#2a8445', a: '#e8383f', '.': '#ffeab0' };

/** 만든 길을 손톱만 하게 그린 그림. '막히면' 카드로 푸는 길은 지렁이가 보는 쪽을 세모로 보여 준다. */
export function MiniMap({ rows, face }: { rows: MapRows; face?: Dir }) {
  const { r: top, c: left } = startOf(rows);
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      {rows.flatMap((row, r) => [...row].map((cell, c) => <rect key={`${r},${c}`} x={c * 10 + .6} y={r * 10 + .6} width="8.8" height="8.8" rx={cell !== '#' && cell !== '.' ? 4.4 : 2} fill={MINI_COLOR[cell]} />))}
      {face && <path d="M0-3.4L3.2 2.4H-3.2z" fill="#2b1b3d" transform={`translate(${left * 10 + 5} ${top * 10 + 5}) rotate(${TURN[face]})`} />}
    </svg>
  );
}
