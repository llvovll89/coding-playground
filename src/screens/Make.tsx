import { useState, type CSSProperties } from 'react';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { playSound } from '../audio/sound';
import { BoardFit } from '../components/BoardFit';
import { Apple, Character } from '../components/Character';
import { SayBar, TopBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { Burrow, Obstacle } from '../components/Scenery';
import { StarShape } from '../components/Stars';
import { Wall } from '../components/CommandCard';
import { MiniMap } from '../components/MiniMap';
import { BLANK_MAP, goodFace, mapId, mapProblem, MAX_APPLES, paint, readFace, readMap, type Tool } from '../core/custom';
import { applesOf, DIR_NAME, type MapRows } from '../core/engine';
import { isStageDone, useProgress } from '../core/progress';
import { facing, startAngle } from '../core/turns';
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
  sense: '‘막히면’ 카드로 푸는 길이야. 지렁이를 누르면 돌아!',
  arrows: '화살표 카드로 푸는 길이야.',
  face: '지렁이가 다른 쪽을 보면 갈 수 있어. 눌러서 돌려 봐!',
  lostApples: '지렁이가 사과를 다 못 찾아. 사과를 옮겨 볼까?',
  lost: '지렁이가 길을 못 찾아. 풀숲을 더 심어 볼까?',
};

/** 고치기 시작하면 거둘 말. */
const PROBLEMS = [SAY.blocked, SAY.far, SAY.farApples, SAY.full, SAY.face, SAY.lostApples, SAY.lost];

/** 부르는 쪽에서 key={id}로 새로 시작시킨다. id가 있으면 그 길을 고친다. */
export function Make({ id }: { id: string }) {
  const progress = useProgress();
  const { maps } = progress;
  const [rows, setRows] = useState<MapRows>(() => readMap(id) ?? BLANK_MAP);
  /** '막히면' 카드로 푸는 길에서 지렁이가 보는 각도. 화살표로 푸는 길이면 null. */
  const [angle, setAngle] = useState(() => { const face = readFace(id); return face ? startAngle(face) : null; });
  const face = angle === null ? undefined : facing(angle);
  // 배우기 전에는 보이지 않는다. 받은 길을 고칠 때는 어떤 카드로 푸는지 알아야 하므로 보여 준다.
  const canSense = isStageDone('sense', progress) || !!readFace(id);
  const [tool, setTool] = useState<Tool>('bush');
  const [say, setSay] = useState(SAY.start);
  const [openedAt] = useState(() => performance.now());
  const toolWords = (kind: Tool) => (kind === 'bush' || kind === 'apple' ? SAY[kind] : SAY.move);

  function change(r: number, c: number) {
    // 무엇을 놓는 중이든 돈다. 안내가 늘 지렁이를 누르면 돈다고 말한다.
    if (angle !== null && rows[r][c] === 'S') { playSound('pop'); setAngle(angle + 90); setSay(SAY.sense); return; }
    const painted = paint(rows, tool, { r, c });
    if (painted === rows && tool === 'apple' && (rows[r][c] === '.' || rows[r][c] === '#')) { playSound('bump'); setSay(SAY.full); return; }
    playSound('pop');
    setRows(painted);
    // 고치기 시작하면 막혔다는 말을 거둔다. 그래야 또 막혔을 때 다시 읽어 준다.
    if (PROBLEMS.includes(say)) setSay(toolWords(tool));
  }

  /** '또 만들기'를 두 번 누르면 둘째 누름이 같은 자리의 아래 단추에 닿는다. */
  const tooSoon = () => performance.now() - openedAt < 600;

  function switchCards() {
    if (tooSoon()) return;
    playSound('tap');
    setAngle(angle === null ? startAngle(goodFace(rows) ?? 'up') : null);
    setSay(angle === null ? SAY.sense : SAY.arrows);
  }

  /** 뒤로 가면 그리던 길로 돌아오도록, 떠나기 전에 지금 주소를 바꿔 둔다. */
  const keepDraft = () => window.history.replaceState(null, '', `${MAKE}/${mapId(rows, face)}`);

  function go() {
    if (tooSoon()) return;
    const problem = mapProblem(rows, face);
    if (problem) { playSound('bump'); setSay(problem === 'far' && applesOf(rows).length ? SAY.farApples : SAY[problem]); return; }
    keepDraft();
    window.location.hash = hrefFor(mapId(rows, face));
  }

  return (
    <Scene world="garden" onClickCapture={event => { if ((event.target as Element).closest('a')) keepDraft(); }}>
      <TopBar title="내 길 만들기" />
      <BoardFit>
        <div className="board making" style={{ '--cols': rows[0].length, '--rows': rows.length } as CSSProperties}>
          {rows.flatMap((row, r) => [...row].map((cell, c) => (
            <button
              key={`${r},${c}`} type="button" className="cell path" aria-label={`${r + 1}째 줄 ${c + 1}째 칸, ${CELL_NAME[cell]}${cell === 'S' && face ? `, ${DIR_NAME[face]}${face === 'up' || face === 'down' ? '쪽' : ''}을 봐요` : ''}`}
              onClick={() => change(r, c)}
            >
              {cell === '#' && <Obstacle world="garden" pick={r * 5 + c * 3} />}
              {cell === 'S' && <><Burrow /><Character className="relative size-[84%]" look={face} />{angle !== null && <span className="nose" style={{ transform: `rotate(${angle}deg)` }} aria-hidden="true"><i /></span>}</>}
              {cell === 'a' && <Apple className="apple" />}
              {cell === '*' && <StarShape className="relative w-[74%]" />}
            </button>
          )))}
        </div>
      </BoardFit>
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
            {maps.map((map, i) => <a key={map} href={hrefFor(map)} aria-label={`내가 만든 길 ${maps.length - i}`}><MiniMap rows={readMap(map)!} face={readFace(map)} /></a>)}
          </nav>
        )}
        <div className="worm">
          <Character className="worm-head" />
          {canSense && <button type="button" className="card tool sense-tool" aria-label="‘막히면’ 카드로 풀기" aria-pressed={angle !== null} onClick={switchCards}><Wall /><span className="card-name">막히면</span></button>}
          <button type="button" className="big-button go-button" onClick={go}><PlayIcon weight="fill" aria-hidden="true" />풀어 보기</button>
        </div>
      </section>
    </Scene>
  );
}
