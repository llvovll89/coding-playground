import type { HatId } from '../core/hats';

/** 머리 위에 얹는 그림. 지렁이 머리와 같은 80×80 칸에 그린다. 머리 꼭대기는 (40, 16)이다. */
export function Hat({ id }: { id: HatId }) {
  switch (id) {
    case 'sprout': return <>
      <path d="M40 20q-1-7 1-12" fill="none" stroke="#2f8f4e" strokeWidth="4" strokeLinecap="round" />
      <path d="M41 10Q28 12 24 1q14-3 17 9z" fill="#8ede5f" /><path d="M41 10q2-11 17-8-2 11-17 8z" fill="#5cc451" />
    </>;
    case 'ribbon': return <>
      <path d="M40 15Q24-2 19 7t2 18q9 2 19-10zM40 15Q56-2 61 7t-2 18q-9 2-19-10z" fill="#e8383f" />
      <path d="M36 14l-12-2M44 14l12-2" stroke="#a81f2c" strokeWidth="3" strokeLinecap="round" /><circle cx="40" cy="15" r="6.5" fill="#bf2331" />
    </>;
    case 'party': return <>
      <path d="M40 0l15 24q-15 6-30 0z" fill="#5bb8f7" /><path d="M35 8l12 4 4 6-20-4zM27 20l28 4q-14 6-30 0z" fill="#ffd23f" />
      <circle cx="40" cy="3" r="5" fill="#fff" />
    </>;
    case 'star': return <>
      <path d="M13 31Q20 13 40 13t27 18" fill="none" stroke="#7657c2" strokeWidth="5" strokeLinecap="round" />
      <path d="M40 0l4.3 8 9 1.3-6.5 6.3 1.5 9L40 20.3l-8.3 4.3 1.5-9-6.5-6.3 9-1.3z" fill="#ffd23f" stroke="#d98a00" strokeWidth="2" strokeLinejoin="round" />
    </>;
    case 'crown': return <>
      <path d="M20 25L17 5l12 8L40 0l11 13 12-8-3 20q-20 6-40 0z" fill="#ffd23f" stroke="#d98a00" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="40" cy="19" r="4" fill="#e8383f" /><circle cx="28" cy="19" r="3" fill="#5bb8f7" /><circle cx="52" cy="19" r="3" fill="#5bb8f7" />
    </>;
    case 'wizard': return <>
      <path d="M24 24Q34 14 36-2q14 4 20 26z" fill="#4b3aa8" /><path d="M12 25q28-9 56 0-1 6-4 6-24-8-48 0-3 0-4-6z" fill="#7657c2" />
      <path d="M41 6l2 4 4 .6-3 3 .7 4-3.7-2-3.7 2 .7-4-3-3 4-.6z" fill="#ffd23f" />
    </>;
    case 'rainbow': return <>
      <path d="M14 27a26 26 0 0 1 52 0" fill="none" stroke="#e8383f" strokeWidth="5" /><path d="M19 27a21 21 0 0 1 42 0" fill="none" stroke="#ffd23f" strokeWidth="5" /><path d="M24 27a16 16 0 0 1 32 0" fill="none" stroke="#5bb8f7" strokeWidth="5" />
      <path d="M10 31a6 6 0 0 1 3-11 8 8 0 0 1 14 2 5 5 0 0 1 0 9zM53 31a5 5 0 0 1 0-9 8 8 0 0 1 14-2 6 6 0 0 1 3 11z" fill="#fff" stroke="#b9c2ff" strokeWidth="1.5" />
    </>;
    case 'flower': return <>
      <path d="M13 30Q22 15 40 15t27 15" fill="none" stroke="#2f8f4e" strokeWidth="5" strokeLinecap="round" />
      {[[17, 25, '#fff'], [28, 16, '#ff6f8d'], [40, 12, '#ffd23f'], [52, 16, '#5bb8f7'], [63, 25, '#fff']].map(([x, y, fill]) => <g key={x} fill={String(fill)} stroke="#2b1b3d33" strokeWidth="1">{[0, 72, 144, 216, 288].map(a => <circle key={a} cx={x} cy={Number(y) - 4} r="3.6" transform={`rotate(${a} ${x} ${y})`} />)}<circle cx={x} cy={y} r="2.8" fill="#d98a00" stroke="none" /></g>)}
    </>;
    case 'cotton': return <g transform="translate(40 26) scale(0.92) translate(-40 -26)">
      <path d="M22 26a8 8 0 0 1 1-15A11 11 0 0 1 42 2a10 10 0 0 1 15 9 8 8 0 0 1 1 15q-18 6-36 0z" fill="#ffb3dc" stroke="#e07fb5" strokeWidth="2" />
      <path d="M29 17q3-6 9-5M43 10q7 0 8 6M34 23q7 3 13-1" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </g>;
    case 'balloon': return <g transform="translate(40 26) scale(0.78) translate(-40 -26)">
      <path d="M26 12L40 25 54 12M40 10v15" fill="none" stroke="#6b5a80" strokeWidth="2" />
      <ellipse cx="25" cy="6" rx="8" ry="9.5" fill="#e8383f" /><ellipse cx="55" cy="6" rx="8" ry="9.5" fill="#5bb8f7" /><ellipse cx="40" cy="3" rx="8.5" ry="10" fill="#ffd23f" />
      <path d="M21 3q1-3 4-4M51 3q1-3 4-4M36 0q1-3 4-4" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" /><circle cx="40" cy="25" r="3.5" fill="#7657c2" />
    </g>;
    case 'carousel': return <g transform="translate(40 26) scale(0.85) translate(-40 -26)">
      <path d="M40-1L66 18H14z" fill="#fff6d6" /><path d="M40-1L31 18H14zM40-1l9 19H31z" fill="#e8383f" /><path d="M40-1l9 19H31z" fill="#fff6d6" /><path d="M40-1l26 19H49z" fill="#e8383f" />
      <path d="M12 17h56v5a7 7 0 0 1-14 0 7 7 0 0 1-14 0 7 7 0 0 1-14 0 7 7 0 0 1-14 0z" fill="#ffd23f" stroke="#d98a00" strokeWidth="1.5" /><circle cx="40" cy="0" r="4" fill="#5bb8f7" />
    </g>;
    case 'cupcake': return <>
      <path d="M24 16h32l-4 12q-12 4-24 0z" fill="#e8a04c" /><path d="M31 17l2 11M40 17v12M49 17l-2 11" stroke="#b8742a" strokeWidth="2" strokeLinecap="round" />
      <path d="M20 18a6 6 0 0 1 5-9 8 8 0 0 1 9-5 8 8 0 0 1 14 1 7 7 0 0 1 8 5 5.500 5.500 0 0 1 3 8q-19 5-39 0z" fill="#ffb3dc" stroke="#e07fb5" strokeWidth="1.5" />
      <path d="M30 12l3 2M42 10l3-2M50 14l2 2M37 16l3 0" stroke="#fff" strokeWidth="2.200" strokeLinecap="round" /><circle cx="40" cy="4" r="4" fill="#e8383f" />
    </>;
    case 'saturn': return <>
      <path d="M24 24a16 18 0 0 1 32 0q-16 5-32 0z" fill="#ffb84d" /><path d="M26 16q14 5 28 0M31 10q9 3 18 0" fill="none" stroke="#d98a2b" strokeWidth="3" strokeLinecap="round" />
      <ellipse cx="40" cy="23" rx="29" ry="6" fill="none" stroke="#7657c2" strokeWidth="4.500" /><path d="M25 17a16 18 0 0 1 30 0q-15 5-30 0z" fill="#ffb84d" /><path d="M31 11q9 3 18 0" fill="none" stroke="#d98a2b" strokeWidth="3" strokeLinecap="round" />
    </>;
    case 'space': return <>
      <path d="M29 20L22 7M51 20l7-13" stroke="#cfd6ff" strokeWidth="4" strokeLinecap="round" /><circle cx="21" cy="6" r="5.5" fill="#5fd3d6" /><circle cx="59" cy="6" r="5.5" fill="#5fd3d6" />
      <path d="M17 27q23-16 46 0l-2 5q-21-11-42 0z" fill="#8d97e6" />
    </>;
  }
}
