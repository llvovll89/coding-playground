import { useState, type CSSProperties, type ReactNode } from 'react';
import { ArrowFatLeftIcon } from '@phosphor-icons/react/dist/icons/ArrowFatLeft';
import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/icons/ArrowFatRight';
import { LightbulbIcon } from '@phosphor-icons/react/dist/icons/Lightbulb';
import { playSound } from '../audio/sound';
import { Character } from '../components/Character';
import { SayBar, TopBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { bitsOf, IDEAS, PLACES, type Idea, type IdeaChoice, type IdeaRow, type SizeLook } from '../core/ideas';
import { ignorePresses } from '../ignorePresses';
import { backTo, PLAYS } from '../route';

/** 컴퓨터 말. 비트에서 코딩 언어까지 눌러 보며 안다. 맞고 틀리는 것이 없어 기록하지 않는다. */
export function Ideas() {
  const [index, setIndex] = useState(0);
  function turn(to: number) {
    playSound('tap');
    ignorePresses();
    if (to < IDEAS.length) setIndex(to); else backTo(PLAYS);
  }
  return <Page key={index} idea={IDEAS[index]} index={index} onTurn={turn} />;
}

function Page({ idea, index, onTurn }: { idea: Idea; index: number; onTurn: (to: number) => void }) {
  /** 고른 것. 고르기 전에도 첫째 것을 보여 주고, 말만 다르다. */
  const [picked, setPicked] = useState<number | null>(null);
  const [byte, setByte] = useState(0);
  const choice = idea.choices?.[picked ?? 0];
  const rows = choice?.rows ?? idea.rows ?? [
    { code: bitsOf(byte), what: `켜진 전구의 수를 모두 더하면 ${byte}!` },
    { code: '11111111', what: '모두 켜면 255. 바이트 하나로 가장 큰 수야!' },
  ];
  const flip = (place: number) => { playSound('tap'); setByte(now => now ^ place); };
  const last = index === IDEAS.length - 1;
  return (
    <Scene world="space" layout="ideas">
      <TopBar title={idea.name}>
        <span className="pages" role="img" aria-label={`이야기 ${IDEAS.length}개 가운데 ${index + 1}번째`}>{IDEAS.map(({ id }, i) => <i key={id} className={i === index ? 'on' : ''} />)}</span>
      </TopBar>
      <div className={`idea-box idea-${idea.id}`}>
        {idea.id === 'bit' && <Bulb on={byte === 1} label="전구" onPress={() => flip(1)} />}
        {idea.id === 'byte' && <>
          <div className="idea-bulbs">{PLACES.map(place => <Bulb key={place} on={(byte & place) > 0} label={`${place} 전구`} place={place} onPress={() => flip(place)} />)}</div>
          <output className="idea-sum" aria-label="만든 수">{byte}</output>
        </>}
        {choice && <div className="idea-art"><Art id={idea.id} choice={choice} /></div>}
        {idea.choices && <div className="idea-choices" role="group" aria-label="골라 보기">
          {idea.choices.map(({ name }, i) => <button key={name} type="button" className="chip" aria-pressed={(picked ?? 0) === i} onClick={() => { playSound('tap'); setPicked(i); }}>{name}</button>)}
        </div>}
      </div>
      <section className="desk code-desk">
        <SayBar text={picked === null || !choice ? idea.say : choice.say} />
        {idea.id === 'language' ? <Code key={picked} rows={rows} label={`${choice?.name} 코드`} />
          : <ol className="story row-story idea-rows">{rows.map(({ code, what }, i) => <li key={i}><code>{code}</code><span>{what}</span></li>)}</ol>}
        <div className="flex gap-2" onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
          {index > 0 && <button type="button" className="big-button remove-button" aria-label="앞 이야기 보기" onClick={() => onTurn(index - 1)}><ArrowFatLeftIcon weight="fill" aria-hidden="true" /></button>}
          <button type="button" className="big-button next-button" onClick={() => onTurn(index + 1)}>{last ? '놀이방으로' : '다음'}<ArrowFatRightIcon weight="fill" aria-hidden="true" /></button>
        </div>
      </section>
    </Scene>
  );
}

function Bulb({ on, label, place, onPress }: { on: boolean; label: string; /** 켜면 더해지는 수. */ place?: number; onPress: () => void }) {
  return (
    <button type="button" className="idea-bulb" aria-pressed={on} aria-label={label} onClick={onPress}>
      <LightbulbIcon weight="fill" aria-hidden="true" /><b>{on ? 1 : 0}</b>{place && <small>{place}</small>}
    </button>
  );
}

/** 언어마다 길이는 달라도 ‘안녕!’을 쓰는 줄이 하나씩 있다. 그 줄을 밝혀 견주어 보게 한다. */
function Code({ rows, label }: { rows: readonly IdeaRow[]; label: string }) {
  return (
    <ol className="code idea-code" aria-label={label}>
      {rows.map(({ depth = 0, code, what }, i) => <li key={i} className={code.includes('안녕!') ? 'now' : ''} style={{ '--depth': depth } as CSSProperties}><code>{code}</code><span className="code-mean">{what}</span></li>)}
    </ol>
  );
}

function Art({ id, choice }: { id: Idea['id']; choice: IdeaChoice }) {
  const { name, bytes = [], look } = choice;
  if (id === 'language') return <div className="idea-screen"><p>안녕!</p><Character className="size-full" /></div>;
  if (look) return <svg viewBox="0 0 200 140" role="img" aria-label={name}>{SIZE_ART[look]}</svg>;
  const cells = bytes.flatMap(byte => [...bitsOf(byte)]);
  return (
    <svg viewBox={id === 'picture' ? '0 0 160 160' : `0 0 260 ${Math.max(bytes.length * 22, 60)}`} role="img" aria-label={name}>
      {id === 'letter' && <text x="38" y={Math.max(bytes.length * 11, 30)} textAnchor="middle" dominantBaseline="central" fontSize="54" fontWeight="800" fill="#ffd23f">{name}</text>}
      {cells.map((bit, i) => {
        const x = i % 8, y = Math.floor(i / 8), on = bit === '1';
        if (id === 'letter') return <circle key={i} cx={90 + x * 22} cy={(bytes.length === 1 ? 30 : 11) + y * 22} r="9" fill={on ? '#ffd23f' : '#1b2c4d'} stroke={on ? '#fff3c0' : '#6f86b3'} strokeWidth="2" />;
        return <g key={i}><rect x={x * 20 + 1} y={y * 20 + 1} width="18" height="18" rx="4" fill={on ? '#ff8fa8' : '#e9f0fb'} /><text x={x * 20 + 10} y={y * 20 + 10.5} textAnchor="middle" dominantBaseline="central" fontSize="10" fontWeight="800" fill={on ? '#2b1b3d' : '#6b7a99'}>{bit}</text></g>;
      })}
    </svg>
  );
}

const SIZE_ART: Record<SizeLook, ReactNode> = {
  letter: <><rect x="86" y="56" width="28" height="28" rx="7" fill="#fff" /><text x="100" y="71" textAnchor="middle" dominantBaseline="central" fontSize="20" fontWeight="800" fill="#2b1b3d">A</text></>,
  story: <><rect x="70" y="32" width="60" height="76" rx="6" fill="#fff" /><path d="M80 48h40M80 60h40M80 72h40M80 84h40M80 96h24" stroke="#9db1d1" strokeWidth="5" strokeLinecap="round" /></>,
  photo: <><rect x="42" y="22" width="116" height="96" rx="8" fill="#fff" /><rect x="51" y="31" width="98" height="78" rx="4" fill="#a5e2f3" /><circle cx="128" cy="50" r="10" fill="#ffd23f" /><path d="M51 109V92l26-30 22 24 14-13 36 30v2a4 4 0 0 1-4 4z" fill="#45c463" /></>,
  movie: <><rect x="6" y="6" width="188" height="128" rx="12" fill="#2b1b3d" /><path d="M14 20h172M14 120h172" stroke="#fff" strokeWidth="12" strokeDasharray="14 12" /><rect x="22" y="34" width="156" height="72" rx="6" fill="#b391ef" /><path d="M84 48l38 22-38 22z" fill="#ffd23f" stroke="#ffd23f" strokeWidth="6" strokeLinejoin="round" /></>,
};
