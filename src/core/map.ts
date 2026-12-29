/** 홈 지도의 자리 계산. 뱀주사위놀이처럼 맨 아래에서 시작해 좌우로 오가며 위로 올라간다. */
export interface MapSection {
  ids: readonly string[];
  /** 아래 줄부터 한 줄에 놓을 개수. 합이 ids의 길이와 같아야 한다. */
  rows: readonly number[];
  /** 제목이 들어갈 높이. 한 줄의 높이가 1이다. */
  title: number;
}
export interface Spot { x: number; y: number }
export interface MapLayout {
  /** 전체 높이(줄 단위). */
  height: number;
  /** x, y는 왼쪽 위에서 잰 퍼센트. */
  spots: (Spot & { id: string })[];
  bands: { top: number; bottom: number; titleY: number; titleSide: 'left' | 'right' }[];
}

const HEADER = 1.2;
const FOOTER = 1;
/** 제목과 다음 세상 사이. 언덕이 돌을 가리지 않고, 언덕 위의 나무나 성이 보일 만큼 비워 둔다. */
const HORIZON = 0.75;

export function layoutMap(sections: readonly MapSection[]): MapLayout {
  const height = HEADER + FOOTER + sections.reduce((sum, { rows, title }) => sum + rows.length + title, 0) + HORIZON * (sections.length - 1);
  const fromTop = (up: number) => 100 - (up / height) * 100;
  const spots: MapLayout['spots'] = [];
  const bands: MapLayout['bands'] = [];
  let up = FOOTER;
  let rightward = true;
  for (const { ids, rows, title } of sections) {
    const bottom = bands.at(-1)?.top ?? 100;
    let used = 0;
    for (const count of rows) {
      ids.slice(used, used + count).forEach((id, i) => {
        const x = ((i + 0.5) / count) * 100;
        // 길이 자로 그은 듯 보이지 않게 번갈아 조금씩 올리고 내린다.
        spots.push({ id, x: rightward ? x : 100 - x, y: fromTop(up + 0.5 + (i % 2 ? 0.07 : -0.07)) });
      });
      used += count;
      up += 1;
      rightward = !rightward;
    }
    // 길은 마지막 줄이 끝난 쪽으로 올라가므로 제목은 반대쪽에 둔다.
    bands.push({ bottom, titleY: fromTop(up + title * 0.7), titleSide: rightward ? 'right' : 'left', top: fromTop(up + title) });
    up += title + HORIZON;
  }
  bands[bands.length - 1].top = 0;
  return { height, spots, bands };
}

/** 점들을 부드럽게 잇는 SVG 길. until까지만 그리면 지렁이 몸이 된다. */
export function trailPath(points: readonly Spot[], until = points.length - 1): string {
  const at = (i: number) => points[Math.min(Math.max(i, 0), points.length - 1)];
  const n = (value: number) => value.toFixed(2);
  let path = `M${n(points[0].x)} ${n(points[0].y)}`;
  for (let i = 0; i < until; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    path += `C${n(b.x + (c.x - a.x) / 6)} ${n(b.y + (c.y - a.y) / 6)} ${n(c.x - (d.x - b.x) / 6)} ${n(c.y - (d.y - b.y) / 6)} ${n(c.x)} ${n(c.y)}`;
  }
  return path;
}
