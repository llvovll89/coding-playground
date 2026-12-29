import type { ReactNode } from 'react';
import type { Flower } from '../core/rules';
import type { World } from '../core/world';

/** 지나갈 수 없는 칸. 풀밭에는 덤불·꽃·버섯, 연못에는 연꽃·부들, 나무에는 가지·둥지, 하늘에는 구름·행성, 달에는 바위·수정, 꽃별에는 버섯·덤불, 별의 성에는 탑·보석, 눈나라에는 전나무·눈사람, 놀이공원에는 천막·대관람차, 과자 나라에는 사탕·컵케이크, 우주 정거장에는 벽·안테나를 섞는다. 공책에는 그리는 글자가 잘 보이게 점만 찍는다. */
export function Obstacle({ world, pick }: { world: World; pick: number }) {
  const kinds = world === 'note' ? [Dot] : world === 'snow' ? [Pine, Snowman, Pine] : world === 'fair' ? [Tent, Wheel, Tent] : world === 'candy' ? [Lollipop, Cupcake, Lollipop] : world === 'space' ? [Panel, Panel, Dish] : world === 'castle' ? [Tower, Gem, Tower] : world === 'bloom' ? [Sprig, Dome, Sprig] : world === 'pond' ? [Reeds, Lotus, Reeds] : world === 'tree' ? [Twig, Twig, Nest] : world === 'moon' ? [Rock, Rock, Crystal] : world === 'sky' ? [Cloud, Planet, Cloud] : [Bush, Flowers, Bush, Mushroom];
  const Shape = kinds[pick % kinds.length];
  return <svg viewBox="0 0 80 80" className="obstacle" style={pick % 2 ? { transform: 'scaleX(-1)' } : undefined} aria-hidden="true"><Shape /></svg>;
}

const Bush = () => <>
  <path d="M8 66q-7-18 11-22 0-20 20-18 15-11 24 6 19 2 14 20 6 8-1 14z" fill="#2a8445" />
  <path d="M22 50q3-10 13-10M46 38q10-2 13 7" fill="none" stroke="#7bd36c" strokeWidth="5" strokeLinecap="round" />
</>;
const Flowers = () => <>
  <path d="M26 70V40M55 70V48" stroke="#2a8445" strokeWidth="5" strokeLinecap="round" /><path d="M26 62q-13 0-14-12 14 0 14 12zM55 66q12 0 14-11-14-1-14 11z" fill="#2a8445" />
  <path d="M12 18l8 6 6-10 6 10 8-6v16q0 11-14 11T12 34z" fill="#ff6f8d" /><path d="M44 31l7 5 4-9 5 9 7-5v13q0 9-12 9t-11-9z" fill="#fff" />
</>;
const Mushroom = () => <>
  <path d="M30 44h20l4 22q-14 7-28 0z" fill="#fff3dc" /><path d="M8 46q2-32 32-32t32 32q-32 9-64 0z" fill="#e8383f" />
  <circle cx="28" cy="30" r="5.5" fill="#fff" /><circle cx="48" cy="25" r="4.5" fill="#fff" /><circle cx="57" cy="39" r="4.5" fill="#fff" />
</>;
const Cloud = () => <>
  <path d="M18 60a14 14 0 0 1 1-28 19 19 0 0 1 36-4 16 16 0 0 1 7 32z" fill="#8d97e6" />
  <path d="M24 44q2-8 10-8" fill="none" stroke="#c4c9ff" strokeWidth="5" strokeLinecap="round" />
</>;
const Planet = () => <>
  <circle cx="40" cy="40" r="21" fill="#ff8f6b" /><path d="M21 31q18 9 38 0M20 47q20 9 40 0" fill="none" stroke="#d9603f" strokeWidth="5" />
  <path d="M20 45Q2 58 9 62t33-13 30-26-15 2" fill="none" stroke="#ffd9a0" strokeWidth="5" strokeLinecap="round" />
</>;

const Rock = () => <>
  <path d="M8 64l6-27 19-17 25 5 14 23-3 16z" fill="#4d3891" /><path d="M14 37l19-17 25 5-15 17z" fill="#6d55ba" />
  <circle cx="34" cy="53" r="4.5" fill="#3c2a78" /><circle cx="54" cy="49" r="3" fill="#3c2a78" />
</>;
const Crystal = () => <>
  <path d="M22 64l-9-20 10-13 9 13-2 20z" fill="#5fd3d6" /><path d="M34 64l-5-32 13-19 12 19-4 32z" fill="#8ff0e8" /><path d="M42 13l12 19-4 32h-8z" fill="#5fd3d6" />
  <path d="M53 64l1-17 9-10 7 11-6 16z" fill="#8ff0e8" />
</>;

const Reeds = () => <>
  <path d="M28 70V30M44 70V20M58 70V38M44 70Q22 60 16 40M46 70q16-6 24-20" fill="none" stroke="#1d7a55" strokeWidth="5" strokeLinecap="round" />
  <path d="M28 20v16M44 10v18M58 28v14" stroke="#7a4b3a" strokeWidth="11" strokeLinecap="round" />
</>;
const Lotus = () => <>
  <ellipse cx="40" cy="58" rx="33" ry="11" fill="#1d7a55" /><path d="M12 38q14 0 22 20-22 0-22-20zM68 38q-14 0-22 20 22 0 22-20z" fill="#ff9ec4" />
  <path d="M22 24q16 6 18 34-20-8-18-34zM58 24q-16 6-18 34 20-8 18-34z" fill="#ffc4da" /><path d="M40 16q14 20 0 42-14-22 0-42z" fill="#fff" />
</>;
const Twig = () => <>
  <path d="M10 66Q34 60 66 26M34 57Q30 44 34 32" fill="none" stroke="#7a4b3a" strokeWidth="7" strokeLinecap="round" />
  <path d="M34 34Q16 30 20 10q18 6 14 24zM50 42q-6-18 8-30 12 16-8 30zM56 38q6 20 18 14 2-16-18-14zM24 62q-2-16-14-14-2 14 14 14z" fill="#3f9a4f" />
</>;
const Nest = () => <>
  <ellipse cx="28" cy="36" rx="10" ry="13" fill="#bfe8ff" /><ellipse cx="50" cy="35" rx="10" ry="13" fill="#bfe8ff" /><ellipse cx="39" cy="31" rx="10" ry="13" fill="#e4f6ff" />
  <path d="M8 40q32 10 64 0-2 28-32 28T8 40z" fill="#7a4b3a" /><path d="M16 50q24 8 48 0M22 59q18 6 36 0" fill="none" stroke="#a87355" strokeWidth="4" strokeLinecap="round" />
</>;

/** 꽃별의 풀. 길 위의 꽃과 헷갈리지 않게 꽃잎이 없다. */
const Sprig = () => <>
  <path d="M40 68V26" stroke="#0a4f57" strokeWidth="6" strokeLinecap="round" />
  <path d="M40 60Q14 60 10 36q26 0 30 24zM40 52q26 0 30-26-26 2-30 26zM40 34Q28 26 32 10q14 8 8 24z" fill="#4fc79b" />
</>;
const Dome = () => <>
  <path d="M32 46h16l3 22H29z" fill="#d6f3ea" /><path d="M10 48q3-32 30-32t30 32q-30 9-60 0z" fill="#ffa552" />
  <path d="M20 40q4-12 13-15" fill="none" stroke="#ffd0a0" strokeWidth="5" strokeLinecap="round" />
</>;

const Dot = () => <circle cx="40" cy="40" r="6" fill="#cdb98a" />;

/** 별의 성에 있는 탑과 보석. */
const Tower = () => <>
  <path d="M22 70V34h36v36z" fill="#ffe3ee" /><path d="M16 34V22h9v6h10v-6h10v6h10v-6h9v12z" fill="#fff6fa" /><path d="M34 70V56a6 6 0 0 1 12 0v14z" fill="#7d1f4d" />
  <path d="M40 22V6" stroke="#ffe3ee" strokeWidth="4" strokeLinecap="round" /><path d="M42 5l16 5-16 6z" fill="#5fd3d6" />
</>;
const Gem = () => <>
  <path d="M20 26h40l12 16-32 30L8 42z" fill="#8f7bf0" /><path d="M20 26h40l12 16H8z" fill="#c4b8ff" /><path d="M28 42l12-16 12 16-12 30z" fill="#e6e0ff" />
</>;

const Pine = () => <>
  <path d="M35 60h10v13H35z" fill="#7a4b3a" /><path d="M40 6l17 21h-8l13 17h-9l13 18H14l13-18h-9l13-17h-8z" fill="#2a8445" />
  <path d="M40 6l9 11q-9 6-18 0zM29 34q11 7 22 0l4 6q-15 8-30 0zM22 52q18 8 36 0l4 6q-22 9-44 0z" fill="#fff" />
</>;
const Snowman = () => <>
  <circle cx="40" cy="54" r="21" fill="#fff" stroke="#9fc3da" strokeWidth="3" /><circle cx="40" cy="26" r="15" fill="#fff" stroke="#9fc3da" strokeWidth="3" />
  <circle cx="35" cy="23" r="2.5" fill="#2b1b3d" /><circle cx="46" cy="23" r="2.5" fill="#2b1b3d" /><path d="M40 27l13 3-13 3z" fill="#f0862e" />
  <path d="M27 37q13 7 26 0v6q-13 7-26 0z" fill="#e8383f" /><circle cx="40" cy="53" r="2.5" fill="#2b1b3d" /><circle cx="40" cy="63" r="2.5" fill="#2b1b3d" />
</>;

/** 놀이공원의 천막과 대관람차. */
const Tent = () => <>
  <path d="M14 38h52v32H14z" fill="#fff6fa" /><path d="M14 38h11v32H14zM36 38h8v32h-8zM55 38h11v32H55z" fill="#f0567a" />
  <path d="M40 10l32 28H8z" fill="#f0567a" /><path d="M40 10l11 28H29z" fill="#fff6fa" /><path d="M32 70q0-17 8-22 8 5 8 22z" fill="#5a3f99" />
  <path d="M40 12V2" stroke="#5a3f99" strokeWidth="4" strokeLinecap="round" /><path d="M41 1l13 4-13 5z" fill="#ffd23f" />
</>;
const CABINS = ['#f0567a', '#ffd23f', '#2f8ab3', '#ff8f6b', '#45c463', '#f0567a'];
const Wheel = () => <>
  <path d="M40 38L25 74M40 38l15 36M18 74h44" stroke="#5a3f99" strokeWidth="5" strokeLinecap="round" />
  <circle cx="40" cy="36" r="24" fill="none" stroke="#fff" strokeWidth="5" />
  {CABINS.map((fill, i) => <g key={i} transform={`rotate(${i * 60} 40 36)`}><path d="M40 36V12" stroke="#fff" strokeWidth="3" /><circle cx="40" cy="12" r="7.5" fill={fill} /></g>)}
  <circle cx="40" cy="36" r="6" fill="#5a3f99" />
</>;

/** 과자 나라의 막대 사탕과 컵케이크. */
const Lollipop = () => <>
  <path d="M40 48v26" stroke="#fff" strokeWidth="6" strokeLinecap="round" /><circle cx="40" cy="30" r="24" fill="#f0567a" />
  <path d="M40 30a6 6 0 0 1 6 6 12 12 0 0 1-18-6 13 13 0 0 1 24-6 18 18 0 0 1 4 12" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
</>;
const Cupcake = () => <>
  <path d="M17 44h46l-6 28H23z" fill="#c9824a" /><path d="M29 46l3 25M40 46v25M51 46l-3 25" stroke="#8f5528" strokeWidth="3" strokeLinecap="round" />
  <path d="M14 46a10 10 0 0 1 5-17 14 14 0 0 1 14-13 13 13 0 0 1 22 5 12 12 0 0 1 8 11 9 9 0 0 1 3 14q-26 6-52 0z" fill="#ffd1e8" />
  <path d="M28 32l5 4M46 26l5-3M54 38l4 3M39 40h6" stroke="#7657c2" strokeWidth="3.500" strokeLinecap="round" /><circle cx="41" cy="14" r="7" fill="#e8383f" />
</>;
/** 우주 정거장의 벽과 접시 안테나. */
const Panel = () => <>
  <rect x="9" y="12" width="62" height="58" rx="9" fill="#5d7398" /><rect x="15" y="18" width="50" height="46" rx="5" fill="#8ba2c7" />
  <path d="M15 41h50M40 18v23" stroke="#5d7398" strokeWidth="4" /><circle cx="27" cy="30" r="5" fill="#ffd23f" /><circle cx="53" cy="30" r="5" fill="#45c463" /><path d="M23 53h34" stroke="#dbe6f7" strokeWidth="5" strokeLinecap="round" />
</>;
const Dish = () => <>
  <path d="M40 46L26 72h28z" fill="#5d7398" /><path d="M14 18q0 34 40 34z" fill="#dbe6f7" /><path d="M14 18q26 8 40 34" fill="none" stroke="#8ba2c7" strokeWidth="4" />
  <path d="M34 34L52 16" stroke="#dbe6f7" strokeWidth="4" strokeLinecap="round" /><circle cx="54" cy="14" r="6" fill="#ff8f6b" />
</>;

/** 방향을 바꾸는 꽃. 색과 모양이 모두 다르다. */
export function FlowerShape({ kind, className }: { kind: Flower; className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      {kind === 'r' && <><path d="M40 74V46" stroke="#2a8445" strokeWidth="7" strokeLinecap="round" /><path d="M12 10l15 11L40 5l13 16 15-11v26q0 22-28 22T12 36z" fill="#e8383f" /><path d="M27 21l13 14 13-14" fill="none" stroke="#a81f2c" strokeWidth="4" strokeLinejoin="round" /></>}
      {kind === 'b' && <>{[0, 72, 144, 216, 288].map(a => <circle key={a} cx="40" cy="21" r="15" fill="#2f6fe0" transform={`rotate(${a} 40 40)`} />)}<circle cx="40" cy="40" r="11" fill="#ffd23f" /></>}
      {kind === 'w' && <>{[0, 45, 90, 135].map(a => <ellipse key={a} cx="40" cy="40" rx="8.5" ry="35" fill="#fff" stroke="#8a7da0" strokeWidth="2.5" transform={`rotate(${a} 40 40)`} />)}<circle cx="40" cy="40" r="12" fill="#f0862e" /></>}
    </svg>
  );
}

/** 지렁이가 나오는 구멍. */
export const Burrow = () => (
  <svg viewBox="0 0 80 80" className="burrow" aria-hidden="true">
    <ellipse cx="40" cy="46" rx="37" ry="25" fill="var(--tile-edge)" /><ellipse cx="40" cy="43" rx="29" ry="18" fill="#2b1b3d" />
  </svg>
);

/** 세상마다 다른 언덕 모양. 색종이를 가위로 오린 선이다. */
const RIDGE: Partial<Record<World, string>> = {
  garden: 'M0 21v-5Q20 4 45 14t55-3v10z',
  sky: 'M0 21V12q3-9 9-6 5-9 12-1 7-7 12 2 8-6 13 1 6-8 13-1 7-7 13 1 6-6 12 0 8-6 16 4v9z',
  pond: 'M0 21V10q5 7 10 0 5 7 10 0 5 7 10 0 5 7 10 0 5 7 10 0 5 7 10 0 5 7 10 0 5 7 10 0 5 7 10 0 5 7 10 0v11z',
  tree: 'M0 21V8q8-9 14 1 8-10 17-2 7-7 14 2 9-9 17-1 8-8 15 1 9-8 16 0 5-3 7-2v14z',
  note: 'M0 21V9l6 5 5-7 7 6 6-8 7 7 5-5 7 6 6-7 7 6 6-6 6 7 7-7 6 6 6-6 7 7 6-4v17z',
  bloom: 'M0 21V8q6-8 12 0 6-8 12 0 6-8 13 0 6-8 13 0 6-8 12 0 7-8 13 0 6-8 13 0 6-8 12 0v13z',
  castle: 'M0 21V7h6v5h6V7h6v5h6V7h6v5h6V7h6v5h6V7h6v5h6V7h6v5h6V7h6v5h6V7h6v5h6V7h4v14z',
  moon: 'M0 21V10q14-10 30-3t28 1 24-3 18 6v10z',
};
const EASY_RIDGE = 'M0 21V9q6-8 13 0t14-1 12 1 14-1 13 1 12-1 12 1 10-2v14z';

/** 땅과 하늘이 만나는 선. 색종이를 오려 겹친 것처럼 앞뒤 두 겹이다. */
export function Hills({ world }: { world: World }) {
  const ridge = RIDGE[world] ?? EASY_RIDGE;
  return (
    <svg className={`hills world-${world}`} viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
      <path d={ridge} fill="var(--far)" transform="translate(100 -8.6) scale(-1 1.4)" />
      <path d={ridge} fill="var(--ground)" />
    </svg>
  );
}

/** 언덕 위에 큼직하게 서 있는 것. 어느 세상인지 글을 읽지 않아도 알 수 있게 한다. */
const BigTree = () => <>
  <path d="M35 44h11l4 32H31z" fill="#7a4b3a" /><path d="M8 40a15 15 0 0 1 9-24 21 21 0 0 1 41-4 17 17 0 0 1 14 28q-8 13-23 8-10 9-21 0-14 4-20-8z" fill="#3f9a4f" />
  <path d="M20 26q3-8 12-9" fill="none" stroke="#8fd46f" strokeWidth="5" strokeLinecap="round" /><circle cx="28" cy="38" r="5" fill="#e8383f" /><circle cx="50" cy="26" r="5" fill="#e8383f" /><circle cx="56" cy="41" r="5" fill="#e8383f" />
</>;
const Pencil = () => <>
  <path d="M28 76V24l12-20 12 20v52z" fill="#ffcb3d" /><path d="M36 76V24h8v52z" fill="#f0a72c" /><path d="M28 24L40 4l12 20q-6 5-12 0-6 5-12 0z" fill="#ffe9c7" /><path d="M36 11l4-7 4 7q-4 3-8 0z" fill="#2b1b3d" />
</>;
const Crayon = () => <>
  <path d="M27 76V32h26v44z" fill="#5bb8f7" /><path d="M32 32l4-18h8l4 18z" fill="#2f8ab3" /><path d="M27 40h26v7H27zM27 64h26v7H27z" fill="#2f8ab3" />
</>;
const Rocket = () => <>
  <path d="M22 50L8 66l16-2zM58 50l14 16-16-2z" fill="#e8383f" /><path d="M40 2q20 18 18 44l-4 16H26l-4-16Q20 20 40 2z" fill="#f4f7ff" /><path d="M40 2q9 8 13 19H27Q31 10 40 2z" fill="#e8383f" />
  <circle cx="40" cy="34" r="9" fill="#5bb8f7" stroke="#5d7398" strokeWidth="4" /><path d="M31 62h18l-9 17z" fill="#ffcb3d" />
</>;
const LANDMARKS: Record<World, [() => ReactNode, () => ReactNode, () => ReactNode] | null> = {
  soil: null, garden: [Bush, Mushroom, Flowers], pond: [Reeds, Lotus, Reeds], tree: [BigTree, BigTree, BigTree], sky: [Planet, Cloud, Cloud], moon: [Crystal, Rock, Crystal], note: [Pencil, Crayon, Pencil],
  bloom: [Dome, Sprig, Dome], castle: [Tower, Gem, Tower], snow: [Pine, Snowman, Pine], fair: [Wheel, Tent, Tent], candy: [Lollipop, Cupcake, Lollipop], space: [Rocket, Dish, Planet],
};

/** 언덕 위의 세 가지. from은 가장 큰 것이 서는 쪽이다. */
export function Landmarks({ world, from = 'right' }: { world: World; from?: 'left' | 'right' }) {
  return <>{LANDMARKS[world]?.map((Shape, i) => <svg key={i} className={`landmark landmark-${i} from-${from} on-${world}`} viewBox="0 0 80 80" aria-hidden="true"><Shape /></svg>)}</>;
}
