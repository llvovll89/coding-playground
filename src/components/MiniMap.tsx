import type { MapRows } from '../core/engine';

const MINI_COLOR: Record<string, string> = { S: '#ff7a98', '*': '#ffd23f', '#': '#2a8445', a: '#e8383f', '.': '#ffeab0' };

/** 만든 길을 손톱만 하게 그린 그림. */
export function MiniMap({ rows }: { rows: MapRows }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      {rows.flatMap((row, r) => [...row].map((cell, c) => <rect key={`${r},${c}`} x={c * 10 + .6} y={r * 10 + .6} width="8.8" height="8.8" rx={cell !== '#' && cell !== '.' ? 4.4 : 2} fill={MINI_COLOR[cell]} />))}
    </svg>
  );
}
