import { useState, type CSSProperties } from 'react';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { playSound } from '../audio/sound';
import { Apple, Character } from '../components/Character';
import { SayBar, TopBar } from '../components/Chrome';
import { Burrow, Obstacle } from '../components/Scenery';
import { StarShape } from '../components/Stars';
import { BLANK_MAP, mapId, mapProblem, MAX_APPLES, paint, readMap, type Tool } from '../core/custom';
import { applesOf, type MapRows } from '../core/engine';
import { useProgress } from '../core/progress';
import { hrefFor, MAKE } from '../route';

const TOOLS: { id: Tool; name: string }[] = [{ id: 'bush', name: '풀숲' }, { id: 'apple', name: '사과' }, { id: 'start', name: '지렁이' }, { id: 'star', name: '별' }];
const CELL_NAME: Record<string, string> = { S: '지렁이', '*': '별', '#': '풀숲', a: '사과', '.': '길' };
const SAY = {
  start: '칸을 눌러서 길을 꾸며 봐!',
  bush: '풀숲을 심을 칸을 눌러 봐. 한 번 더 누르면 뽑혀.',
  apple: '사과를 놓을 칸을 눌러 봐. 별보다 먼저 먹어야 해.',
  full: `사과는 ${MAX_APPLES}개까지 놓을 수 있어.`,
  move: '어디로 옮길까? 칸을 눌러 봐.',
  blocked: '길이 막혔어. 풀숲을 뽑아 볼까?',
  far: '별이 너무 멀어. 여섯 칸 안으로 옮겨 보자.',
  farApples: '너무 멀리 돌아가야 해. 사과를 하나 치워 볼까?',
};

/** 부르는 쪽에서 key={id}로 새로 시작시킨다. id가 있으면 그 길을 고친다. */
export function Make({ id }: { id: string }) {
  const { maps } = useProgress();
  const [rows, setRows] = useState<MapRows>(() => readMap(id) ?? BLANK_MAP);
  const [tool, setTool] = useState<Tool>('bush');
  const [say, setSay] = useState(SAY.start);
  const [openedAt] = useState(() => performance.now());
  const toolWords = (kind: Tool) => (kind === 'bush' || kind === 'apple' ? SAY[kind] : SAY.move);

  function change(r: number, c: number) {
    const painted = paint(rows, tool, { r, c });
    if (painted === rows && tool === 'apple' && (rows[r][c] === '.' || rows[r][c] === '#')) { playSound('bump'); setSay(SAY.full); return; }
    playSound('pop');
    setRows(painted);
    // 고치기 시작하면 막혔다는 말을 거둔다. 그래야 또 막혔을 때 다시 읽어 준다.
    if ([SAY.blocked, SAY.far, SAY.farApples, SAY.full].includes(say)) setSay(toolWords(tool));
  }

  /** 뒤로 가면 그리던 길로 돌아오도록, 떠나기 전에 지금 주소를 바꿔 둔다. */
  const keepDraft = () => window.history.replaceState(null, '', `${MAKE}/${mapId(rows)}`);

  function go() {
    // '또 만들기'를 두 번 누르면 둘째 누름이 같은 자리의 이 단추에 닿는다.
    if (performance.now() - openedAt < 600) return;
    const problem = mapProblem(rows);
    if (problem) { playSound('bump'); setSay(problem === 'far' && applesOf(rows).length ? SAY.farApples : SAY[problem]); return; }
    keepDraft();
    window.location.hash = hrefFor(mapId(rows));
  }

  return (
    <main className="world world-garden" onClickCapture={event => { if ((event.target as Element).closest('a')) keepDraft(); }}><div className="play">
      <TopBar title="내 길 만들기" />
      <div className="board-fit">
        <div className="board making" style={{ '--cols': rows[0].length, '--rows': rows.length } as CSSProperties}>
          {rows.flatMap((row, r) => [...row].map((cell, c) => (
            <button
              key={`${r},${c}`} type="button" className="cell path" aria-label={`${r + 1}째 줄 ${c + 1}째 칸, ${CELL_NAME[cell]}`}
              onClick={() => change(r, c)}
            >
              {cell === '#' && <Obstacle world="garden" pick={r * 5 + c * 3} />}
              {cell === 'S' && <><Burrow /><Character className="relative size-[84%]" /></>}
              {cell === 'a' && <Apple className="apple" />}
              {cell === '*' && <StarShape className="relative w-[74%]" />}
            </button>
          )))}
        </div>
      </div>
      <section className="desk">
        <SayBar text={say} />
        <div className="tools" role="group" aria-label="무엇을 놓을까">
          {TOOLS.map(({ id: kind, name }) => (
            <button key={kind} type="button" className="card tool" aria-label={name} aria-pressed={tool === kind} onClick={() => { playSound('tap'); setTool(kind); setSay(toolWords(kind)); }}>
              {kind === 'bush' ? <Obstacle world="garden" pick={0} /> : kind === 'apple' ? <Apple className="tool-art" /> : kind === 'start' ? <Character className="tool-art" /> : <StarShape className="tool-art" />}
              <span className="card-name">{name}</span>
            </button>
          ))}
        </div>
        {maps.length > 0 && (
          <nav className="my-maps" aria-label="내가 만든 길">
            {maps.map((map, i) => <a key={map} href={hrefFor(map)} aria-label={`내가 만든 길 ${maps.length - i}`}><MiniMap rows={readMap(map)!} /></a>)}
          </nav>
        )}
        <div className="worm">
          <Character className="worm-head" />
          <button type="button" className="big-button go-button" onClick={go}><PlayIcon weight="fill" aria-hidden="true" />풀어 보기</button>
        </div>
      </section>
    </div></main>
  );
}

const MINI_COLOR: Record<string, string> = { S: '#ff7a98', '*': '#ffd23f', '#': '#2a8445', a: '#e8383f', '.': '#ffeab0' };
function MiniMap({ rows }: { rows: MapRows }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true">
      {rows.flatMap((row, r) => [...row].map((cell, c) => <rect key={`${r},${c}`} x={c * 10 + .6} y={r * 10 + .6} width="8.8" height="8.8" rx={cell !== '#' && cell !== '.' ? 4.4 : 2} fill={MINI_COLOR[cell]} />))}
    </svg>
  );
}
