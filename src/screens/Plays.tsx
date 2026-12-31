import type { CSSProperties, ReactNode } from 'react';
import { Apple, Character, Worm } from '../components/Character';
import { Rock } from '../components/Rock';
import { TopBar } from '../components/Chrome';
import { useSkyBar } from '../components/Scene';
import { Hills, Landmarks } from '../components/Scenery';
import { StarShape } from '../components/Stars';
import { SKY } from '../core/world';
import { FIND, GAME, IDEA, MAKE, PAINT, PAIR, QUIZ, SURPRISE, TODAY } from '../route';

/** 배우는 문제와 따로 하는 놀이. 지렁이 굴의 방마다 하나씩 있다. */
const ROOMS: { id: string; name: string; href: string; scene: ReactNode }[] = [
  { id: 'today', name: '오늘 놀이', href: TODAY, scene: <TodayScene /> },
  { id: 'make', name: '내 길', href: MAKE, scene: <MakeScene /> },
  { id: 'game', name: '내 게임', href: GAME, scene: <GameScene /> },
  { id: 'paint', name: '색칠', href: PAINT, scene: <PaintScene /> },
  { id: 'surprise', name: '깜짝 문제', href: SURPRISE, scene: <SurpriseScene /> },
  { id: 'pair', name: '둘이서', href: PAIR, scene: <PairScene /> },
  { id: 'quiz', name: '코드 풀기', href: QUIZ, scene: <QuizScene /> },
  { id: 'find', name: '코딩 찾기', href: FIND, scene: <FindScene /> },
  { id: 'idea', name: '컴퓨터 말', href: IDEA, scene: <IdeaScene /> },
];

/** 놀이방. 풀밭 아래 지렁이 굴을 반으로 자른 모습이다. */
export function Plays() {
  useSkyBar('garden');
  return (
    <main className="world scene burrow-home world-soil" style={{ '--sky': SKY.garden } as CSSProperties}>
      <div className="backdrop world-garden" aria-hidden="true"><div className="backdrop-ground world-soil"><Landmarks world="garden" /><Hills world="garden" /></div></div>
      <div className="play">
        <TopBar title="놀이방" />
        <nav className="rooms" aria-label="놀이">
          {ROOMS.map(({ id, name, href, scene }) => (
            <a key={id} href={href} className={`room room-${id}`}>
              {scene}
              {id === 'today' && <Character className="room-worm" />}
              <span className="room-name">{name}</span>
            </a>
          ))}
        </nav>
      </div>
    </main>
  );
}

/** 방의 모양은 화면마다 달라서 가장자리가 잘린다. 중요한 것은 가운데 80쯤에 두고, 한쪽에 치우친 그림은 side로 그쪽을 남긴다. */
const Art = ({ children, side = 'xMid' }: { children: ReactNode; side?: 'xMid' | 'xMax' }) => <svg className="room-art" viewBox="0 0 160 100" preserveAspectRatio={`${side}YMid slice`} aria-hidden="true">{children}</svg>;
const at = (x: number, y: number, size: number) => ({ x, y, width: size, height: size });

/** 달력과 오늘 건너갈 징검다리 셋. */
function TodayScene() {
  return (
    <Art side="xMax">
      <g transform="translate(0 6)"><rect x="102" y="10" width="40" height="42" rx="6" fill="#fff" /><path d="M102 24V16a6 6 0 0 1 6-6h28a6 6 0 0 1 6 6v8z" fill="#e8383f" /><path d="M112 6v9M132 6v9" stroke="#2b1b3d" strokeWidth="4" strokeLinecap="round" />
      <Star {...at(110, 26, 24)} /></g>
      <path d="M0 78q80-14 160 0v22H0z" fill="#e2a43c" />
      {[[70, 72], [100, 70], [130, 72]].map(([x, y]) => <g key={x}><ellipse cx={x} cy={y + 4} rx="13" ry="7" fill="#b87a1f" /><ellipse cx={x} cy={y} rx="13" ry="7" fill="#fff3d0" /></g>)}
    </Art>
  );
}

/** 연필로 그리는 길. */
function MakeScene() {
  return (
    <Art>
      <path d="M0 84q80-10 160 0v16H0z" fill="#2f8a4a" />
      {[[42, 50], [66, 50], [66, 26], [90, 26]].map(([x, y], i) => <g key={i}><rect x={x} y={y + 3} width="22" height="22" rx="5" fill="#c79a45" /><rect x={x} y={y} width="22" height="22" rx="5" fill="#ffeab0" /></g>)}
      <Star {...at(92, 28, 18)} />
      <g transform="translate(106 58) rotate(38) scale(.85)"><path d="M-7-34H7V12L0 26-7 12z" fill="#ffcb3d" /><path d="M-7 12H7L0 26z" fill="#ffe9c7" /><path d="M-2.500 21L0 26l2.500-5z" fill="#2b1b3d" /><path d="M-7-34a7 7 0 0 1 14 0v5H-7z" fill="#ff6f8d" /></g>
    </Art>
  );
}

/** 사과를 먹으려고 돌을 뛰어넘는 지렁이. */
function GameScene() {
  return (
    <Art>
      <path d="M0 66q80-6 160 0v34H0z" fill="#45a860" />
      <path d="M46 62Q70 2 106 40" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 9" />
      <svg {...at(66, 40, 30)}><Rock className="size-full" /></svg><svg {...at(94, 27, 22)}><Apple className="size-full" /></svg>
      <svg {...at(46, 8, 36)}><Worm className="size-full" /></svg>
    </Art>
  );
}

const HEART = ['.r.r.', 'rrrrr', 'rrrrr', '.rrr.', '..r..'];
/** 이젤에 놓인 그림과 크레용. */
function PaintScene() {
  return (
    <Art>
      <path d="M0 84q80-10 160 0v16H0z" fill="#cdb98a" /><path d="M58 88L70 60M102 88L90 60" stroke="#7a4b3a" strokeWidth="6" strokeLinecap="round" />
      <rect x="48" y="8" width="64" height="58" rx="5" fill="#7a4b3a" /><rect x="53" y="12" width="54" height="50" rx="3" fill="#fff" />
      {HEART.flatMap((row, r) => [...row].map((cell, c) => cell === 'r' && <rect key={`${r}${c}`} x={60 + c * 8} y={17 + r * 8} width="7.500" height="7.500" rx="1.500" fill="#e8383f" />))}
      {[['#5bb8f7', 26, -14], ['#45c463', 126, 10], ['#ffcb3d', 142, 20]].map(([fill, x, turn]) => <g key={x} transform={`translate(${x} 78) rotate(${turn})`}><path d="M-6 10V-18H6V10z" fill={`${fill}`} /><path d="M-5-18l3-9h4l3 9z" fill={`${fill}`} /><path d="M-6-11H6v4H-6zM-6 2H6v4H-6z" fill="#2b1b3d" opacity=".25" /></g>)}
    </Art>
  );
}

/** 뚜껑이 들썩이는 선물 상자. */
function SurpriseScene() {
  return (
    <Art>
      <path d="M0 84q80-10 160 0v16H0z" fill="#56399c" />
      <Star {...at(67, 6, 26)} /><Star {...at(45, 18, 14)} /><Star {...at(100, 16, 15)} />
      <path d="M54 50h52v34H54z" fill="#ff8262" /><path d="M75 50h10v34H75z" fill="#ffd23f" /><g transform="rotate(-9 80 42)"><path d="M49 37h62v13H49z" fill="#f0567a" /><path d="M75 37h10v13H75z" fill="#ffd23f" /></g>
    </Art>
  );
}

/** 별 편과 사과 편. */
function PairScene() {
  return (
    <Art>
      <path d="M0 84q80-10 160 0v16H0z" fill="#2f8ab3" />
      <g data-worm="lemon"><svg {...at(39, 34, 42)}><Worm className="size-full" /></svg></g><g data-worm="mint"><svg {...at(80, 34, 42)}><Worm className="size-full" /></svg></g>
      <Star {...at(50, 13, 20)} /><svg {...at(92, 13, 19)}><Apple className="size-full" /></svg>
    </Art>
  );
}

/** 한 줄이 비어 있는 코드. */
function QuizScene() {
  return (
    <Art>
      <path d="M0 84q80-10 160 0v16H0z" fill="#b87a1f" />
      <rect x="40" y="12" width="80" height="56" rx="10" fill="#2b1b3d" /><path d="M50 25h20" stroke="#ff9db3" strokeWidth="7" strokeLinecap="round" /><path d="M76 25h16" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
      <path d="M61 55h16" stroke="#b993f7" strokeWidth="7" strokeLinecap="round" /><path d="M83 55h22" stroke="#5bb8f7" strokeWidth="7" strokeLinecap="round" /><rect x="58" y="33" width="24" height="14" rx="5" fill="none" stroke="#ffd23f" strokeWidth="3" strokeDasharray="5 3" /><path d="M89 40h12" stroke="#fff" strokeWidth="7" strokeLinecap="round" />
    </Art>
  );
}

/** 신호등과, 그 속의 코드를 들여다보는 돋보기. 세운 휴대폰에서는 방이 낮고 넓어서 옆으로 늘어놓는다. */
function FindScene() {
  return (
    <Art>
      <path d="M0 76q80-10 160 0v24H0z" fill="#6b6480" /><path d="M10 84h140" stroke="#fff" strokeWidth="3" strokeDasharray="14 10" />
      <g transform="translate(7)"><path d="M49 76V48" stroke="#2b1b3d" strokeWidth="5" /><rect x="24" y="31" width="50" height="19" rx="9" fill="#2b1b3d" /><circle cx="34" cy="40.5" r="6" fill="#e8383f" /><circle cx="49" cy="40.5" r="6" fill="#ffd23f" /><circle cx="64" cy="40.5" r="6" fill="#45c463" /></g>
      <path d="M119 53l12 13" stroke="#7a4b3a" strokeWidth="7" strokeLinecap="round" /><circle cx="110" cy="43" r="14" fill="#e4f6ff" stroke="#2b1b3d" strokeWidth="5" /><path d="M106 38l-5 5 5 5M114 38l5 5-5 5" fill="none" stroke="#b05a00" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </Art>
  );
}

/** 켜진 전구와 꺼진 전구. 컴퓨터가 아는 1과 0이다. */
function IdeaScene() {
  return (
    <Art>
      <path d="M0 84q80-10 160 0v16H0z" fill="#1b2c4d" />
      {[[56, '#ffd23f', '1'], [104, '#8fa3c9', '0']].map(([x, fill, bit]) => <g key={x} transform={`translate(${x} 0)`}><path d="M-9 52h18v10a4 4 0 0 1-4 4H-5a4 4 0 0 1-4-4z" fill="#e9f0fb" /><path d="M0 10a21 21 0 0 1 11 39q-2 2-2 5H-9q0-3-2-5A21 21 0 0 1 0 10z" fill={`${fill}`} /><text y="32" textAnchor="middle" dominantBaseline="central" fontSize="24" fontWeight="800" fill="#2b1b3d">{bit}</text></g>)}
    </Art>
  );
}

function Star(place: ReturnType<typeof at>) {
  return <svg {...place}><StarShape className="size-full" /></svg>;
}
