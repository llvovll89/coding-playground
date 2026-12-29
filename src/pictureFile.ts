import { colorAt, PAPER_COLS, PAPER_ROWS } from './core/picture';

const CELL = 150, GAP = 8, EDGE = 60;

/** 색칠한 그림을 사진 파일로 만든다. 그림 말고는 아무것도 넣지 않는다. */
export async function pictureFile(cells: string): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = PAPER_COLS * CELL + EDGE * 2;
  canvas.height = PAPER_ROWS * CELL + EDGE * 2;
  const pen = canvas.getContext('2d')!;
  pen.fillStyle = '#f8edd2';
  pen.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < cells.length; i++) {
    pen.fillStyle = colorAt(cells, i)?.color ?? '#ffffff';
    pen.fillRect(EDGE + (i % PAPER_COLS) * CELL + GAP / 2, EDGE + Math.floor(i / PAPER_COLS) * CELL + GAP / 2, CELL - GAP, CELL - GAP);
  }
  const blob = await new Promise<Blob | null>(done => { canvas.toBlob(done, 'image/png'); });
  if (!blob) throw new Error('그림 파일을 만들지 못함');
  return new File([blob], '꼬마코딩-그림.png', { type: 'image/png' });
}
