import { useLayoutEffect, useState } from 'react';
import { ArrowsClockwiseIcon } from '@phosphor-icons/react/dist/icons/ArrowsClockwise';
import { PrinterIcon } from '@phosphor-icons/react/dist/icons/Printer';
import { Character } from '../components/Character';
import { TopBar } from '../components/Chrome';
import { useSkyBar } from '../components/Scene';
import { CardFace } from '../components/CommandCard';
import { Obstacle } from '../components/Scenery';
import { StarShape } from '../components/Stars';
import { surpriseMap } from '../core/custom';
import { DIRS } from '../core/engine';

/** 네댓 칸짜리 길이 나오는 깜짝 문제의 번호. 사과는 규칙이 하나 더 늘어서 뺀다. */
const EASY = 4;
const SLOTS = 6;
/** 방향마다 오려 쓸 카드 수. 돌아가는 길로 놓아도 모자라지 않는다. */
const EACH = 4;

/** 화면 없이 노는 종이 한 장. 카드를 오려 차례로 놓고, 지렁이를 손으로 옮겨 본다. */
export function Paper() {
  useSkyBar('soil');
  const [rows, setRows] = useState(() => surpriseMap(EASY));
  // '활동지 보기'를 두 번 누르면 둘째 누름이 '종이로 뽑기'에 닿을 수 있다.
  const [openedAt] = useState(() => performance.now());
  // 어른 화면을 내려 보다가 들어오면 그 자리가 남는다.
  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);
  return (
    <main className="world world-soil"><div className="paper-page">
      <TopBar title="종이로 놀기" />
      <div className="desk paper-desk">
        <button type="button" className="big-button quiet-button" onClick={() => setRows(surpriseMap(EASY))}><ArrowsClockwiseIcon weight="bold" aria-hidden="true" />다른 길</button>
        <button type="button" className="big-button next-button" onClick={() => { if (performance.now() - openedAt >= 600) window.print(); }}><PrinterIcon weight="fill" aria-hidden="true" />종이로 뽑기</button>
      </div>
      <article className="sheet">
        <header><h2>지렁이를 별까지 데려가요</h2><span>이름</span></header>
        <ol>
          <li>아래의 카드와 지렁이를 오려요.</li>
          <li>별까지 갈 카드를 1번부터 차례로 놓아요. 아직 지렁이는 움직이지 않아요.</li>
          <li>지렁이를 출발에 두고, 카드를 하나씩 읽으며 한 칸씩 옮겨요. 틀리면 카드를 고쳐서 다시 해요.</li>
        </ol>
        <div className="sheet-play">
          <div className="sheet-map" role="img" aria-label="지렁이가 별까지 가는 길">
            {rows.flatMap((row, r) => [...row].map((cell, c) => (
              <div key={`${r},${c}`} className={cell === '#' ? '' : 'sheet-path'}>
                {cell === '#' && <Obstacle world="garden" pick={r * 5 + c * 3} />}
                {cell === '*' && <StarShape />}
                {cell === 'S' && <b>출발</b>}
              </div>
            )))}
          </div>
          <div className="sheet-slots" role="img" aria-label={`카드 놓는 칸 ${SLOTS}개`}>{Array.from({ length: SLOTS }, (_, i) => <span key={i}>{i + 1}</span>)}</div>
        </div>
        <p className="sheet-cut">여기부터 오려요</p>
        <div className="sheet-cards" role="img" aria-label={`오려 쓰는 화살표 카드 ${DIRS.length * EACH}장과 지렁이`}>
          {DIRS.flatMap(dir => Array.from({ length: EACH }, (_, i) => <div key={`${dir}${i}`} className={`card-${dir}`}><CardFace card={dir} /></div>))}
          <div className="sheet-worm"><Character className="size-full" mood="happy" /></div>
        </div>
      </article>
    </div></main>
  );
}
