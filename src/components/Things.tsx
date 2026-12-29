import type { ReactNode } from 'react';
import type { ThingId } from '../core/finds';

const INK = '#2b1b3d';

/** 색종이로 만든 세탁기. 물의 높이와 빨래가 도는 모습은 index.css의 .gadget-washer에 있다. */
const Washer = () => <>
  <path d="M20 184h280" stroke="#d9c596" strokeWidth="8" strokeLinecap="round" />
  <rect x="98" y="14" width="124" height="168" rx="14" fill="#fff" stroke="#c9bfdc" strokeWidth="4" /><path d="M100 48h120" stroke="#c9bfdc" strokeWidth="4" />
  <rect x="110" y="24" width="44" height="14" rx="7" fill="#ece6f5" /><circle className="washer-lamp" cx="206" cy="31" r="7" />
  <clipPath id="washer-drum"><circle cx="160" cy="115" r="46" /></clipPath>
  <circle cx="160" cy="115" r="54" fill="#b391ef" /><circle cx="160" cy="115" r="46" fill="#4a3f63" />
  <g clipPath="url(#washer-drum)">
    <rect className="washer-water" x="110" y="104" width="100" height="70" fill="#5bb8f7" />
    <g className="washer-clothes"><path d="M132 118l14-9 8 5 8-5 14 9-6 11-6-3v22h-20v-22l-6 3z" fill="#ff8262" /><path d="M170 92h13v18l12 8-4 8-21-8z" fill="#ffd23f" /></g>
    <g className="washer-foam" fill="#fff"><circle cx="134" cy="106" r="7" /><circle cx="150" cy="101" r="9" /><circle cx="170" cy="104" r="8" /><circle cx="188" cy="107" r="6" /></g>
  </g>
</>;

/** 초록불이면 차가 지나가고, 빨간불이면 다음 차가 와서 선다. */
const Light = () => <>
  <rect x="0" y="136" width="320" height="52" fill="#6b6480" /><path d="M10 162h300" stroke="#fff" strokeWidth="5" strokeDasharray="24 18" /><path d="M212 138v48" stroke="#fff" strokeWidth="8" />
  <path d="M254 136V88" stroke={INK} strokeWidth="9" /><rect x="188" y="28" width="122" height="54" rx="20" fill={INK} />
  <circle className="lamp lamp-red" cx="215" cy="55" r="15" /><circle className="lamp lamp-yellow" cx="249" cy="55" r="15" /><circle className="lamp lamp-green" cx="283" cy="55" r="15" />
  <g className="light-car"><path d="M8 152v-16q0-8 9-8h9l11-16h30l13 16h8q9 0 9 9v15z" fill="#ff6f8d" /><path d="M34 128l7-10h11v10zM57 128v-10h8l8 10z" fill="#e4f6ff" /><circle cx="28" cy="153" r="10" fill={INK} /><circle cx="76" cy="153" r="10" fill={INK} /><circle cx="28" cy="153" r="4" fill="#fff" /><circle cx="76" cy="153" r="4" fill="#fff" /></g>
</>;

const Door = () => <>
  <path d="M10 184h300" stroke="#d9c596" strokeWidth="8" strokeLinecap="round" />
  <rect x="112" y="18" width="180" height="164" rx="8" fill="#ffd9a0" /><rect x="138" y="44" width="128" height="138" fill="#7a5a9c" /><path d="M150 182v-44h104v44z" fill="#9ed98f" />
  <g className="door-left"><rect x="138" y="44" width="64" height="138" fill="#bfe8ff" stroke="#5a9fd6" strokeWidth="5" /><path d="M152 70l20-14M152 92l34-26" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></g>
  <g className="door-right"><rect x="202" y="44" width="64" height="138" fill="#bfe8ff" stroke="#5a9fd6" strokeWidth="5" /><path d="M216 70l20-14M216 92l34-26" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></g>
  <rect x="112" y="18" width="26" height="164" fill="#ffd9a0" /><rect x="266" y="18" width="26" height="164" fill="#ffd9a0" />
  <circle className="door-eye" cx="202" cy="31" r="8" />
  <g className="door-person"><circle cx="66" cy="84" r="20" fill="#ffd9b8" /><path d="M46 82q0-22 20-22t20 22q-10-10-22-9-10 0-18 9z" fill={INK} /><path d="M46 148l5-34q3-8 15-8t15 8l5 34z" fill="#45c463" /><path d="M58 148v30M74 148v30" stroke="#5b4aa0" strokeWidth="11" strokeLinecap="round" /><circle cx="60" cy="87" r="2.5" fill={INK} /><circle cx="74" cy="87" r="2.5" fill={INK} /></g>
</>;

const Oven = () => <>
  <path d="M10 184h300" stroke="#d9c596" strokeWidth="8" strokeLinecap="round" />
  <rect x="42" y="40" width="236" height="140" rx="16" fill="#f0567a" /><rect className="oven-window" x="58" y="56" width="142" height="108" rx="10" />
  <g className="oven-corn"><g fill="#fff3d0"><circle cx="112" cy="104" r="11" /><circle cx="129" cy="97" r="13" /><circle cx="147" cy="104" r="11" /></g><path d="M100 108h58l-6 50h-46z" fill="#fff" /><path d="M110 108h10l2 50h-9zM136 108h10l-3 50h-9z" fill="#e8383f" /></g>
  <g className="oven-button"><rect x="212" y="62" width="54" height="34" rx="10" /><text x="239" y="85" textAnchor="middle" fontSize="17" fontWeight="800" fill={INK}>팝콘</text></g>
  <g className="oven-lock"><rect x="227" y="126" width="24" height="20" rx="4" fill="#ffd23f" /><path d="M232 126v-6a7 7 0 0 1 14 0v6" fill="none" stroke="#ffd23f" strokeWidth="5" /></g>
  <g className="oven-beep" fill="none" stroke="#ffb01f" strokeWidth="6" strokeLinecap="round"><path d="M146 30q14-14 28 0M134 20q26-26 52 0" /></g>
</>;

const DUST = [[125, 56], [200, 56], [200, 108], [200, 158]];
const Robot = () => <>
  <rect x="8" y="16" width="304" height="172" rx="12" fill="#f3dfb8" /><path d="M8 72h304M8 130h304M90 16v56M200 72v58M120 130v58" stroke="#e2c791" strokeWidth="3" />
  <rect x="244" y="24" width="60" height="70" rx="12" fill="#5b8bd9" /><rect x="254" y="34" width="50" height="50" rx="8" fill="#7ba6ea" />
  {DUST.map(([x, y], i) => <g key={i} className={`dust dust-${i + 1}`} fill="#8a7a99"><circle cx={x - 7} cy={y + 3} r="7" /><circle cx={x + 5} cy={y - 4} r="8" /><circle cx={x + 8} cy={y + 7} r="6" /></g>)}
  <g className="robot-place"><g className="robot-turn"><circle r="25" fill="#fff" stroke={INK} strokeWidth="5" /><path d="M8-12L20 0 8 12z" fill="#45c463" /><circle cx="-7" r="6" fill="#b391ef" /></g></g>
</>;

const DRAW: Record<ThingId, () => ReactNode> = { washer: Washer, light: Light, door: Door, oven: Oven, robot: Robot };

/** look은 지금의 모습이고, moving은 단추를 눌러 움직이는 중이다. 멈추면 돌던 것도 선다. */
export function Thing({ id, look, moving, label }: { id: ThingId; look: string; moving: boolean; label: string }) {
  const Draw = DRAW[id];
  return <svg viewBox="0 0 320 200" className={`gadget gadget-${id} look-${look} ${moving ? 'moving' : ''}`} role="img" aria-label={label}><Draw /></svg>;
}
