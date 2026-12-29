import { colorAt, PAPER_COLS } from '../core/picture';

/** 색칠한 종이를 작게 그린 그림. 그림책과 본보기, 어른 화면에서 쓴다. */
export function MiniPicture({ cells }: { cells: string }) {
  return (
    <svg viewBox="0 0 70 50" aria-hidden="true">
      {[...cells].map((_, i) => <rect key={i} x={(i % PAPER_COLS) * 10 + .5} y={Math.floor(i / PAPER_COLS) * 10 + .5} width="9" height="9" rx="2" fill={colorAt(cells, i)?.color ?? '#fff'} />)}
    </svg>
  );
}
