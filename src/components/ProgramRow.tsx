import type { CSSProperties, ReactNode } from 'react';
import { RepeatIcon } from '@phosphor-icons/react/dist/icons/Repeat';
import { DIR_NAME } from '../core/engine';
import { crayonOf, type Crayon } from '../core/picture';
import { FLOWER_NAME, type Flower } from '../core/rules';
import type { Plan, Use } from '../core/repeat';
import { Character, type Mood } from './Character';
import { FlowerShape } from './Scenery';
import { StarShape } from './Stars';
import { CardFace, type Inside } from './CommandCard';

interface Props {
  plan: Plan;
  /** 무엇을 되풀이하는 문제인지. 없으면 되풀이 수를 보여 주지 않는다. */
  repeat?: 'card' | 'all';
  /** 별에 닿을 때까지 되풀이하는 문제. 횟수 대신 별을 단 꼬리를 붙인다. */
  until?: boolean;
  /** 있으면 첫 칸은 처음 방향, 그다음 칸은 이 꽃을 만났을 때의 방향이다. */
  rules?: readonly Flower[];
  /** 색칠 놀이에서 카드마다 든 크레용. */
  crayons?: readonly Crayon[];
  /** 내 카드 속에 든 것. 놓은 카드 가운데 내 카드를 이 그림으로 보여 준다. */
  inside?: Inside;
  /** 지렁이 머리 대신 앞에 둘 것. 내 카드 속을 채우는 줄에 쓴다. */
  head?: ReactNode;
  label?: string;
  className?: string;
  slots: number;
  selected: number | null;
  /** 지금 실행 중인 걸음. */
  active: Use | null;
  /** 이 걸음에서 멈췄다. */
  stopped: Use | null;
  hinted: number | 'loop' | null;
  disabled: boolean;
  mood: Mood;
  onSlot: (index: number) => void;
  onUnloop: () => void;
}

/** 놓은 카드가 지렁이의 몸통 마디가 된다. 머리에서 가까운 카드부터 실행한다. */
export function ProgramRow({ plan: { program, times, loops }, repeat, until, rules, crayons, inside, head, label = '내가 놓은 카드', className = '', slots, selected, active, stopped, hinted, disabled, mood, onSlot, onUnloop }: Props) {
  return (
    <div className={`worm ${repeat === 'all' || until ? 'looped' : ''} ${className}`}>
      {head ?? <Character className="worm-head" mood={mood} />}
      <ol className={`program ${slots > 4 ? 'long' : ''} ${repeat === 'card' && slots > 4 ? 'crowded' : ''} ${mood === 'yum' ? 'wave' : ''}`} aria-label={label}>
        {Array.from({ length: slots }, (_, i) => {
          const dir = program[i];
          const state = `${active?.card === i ? 'active' : ''} ${stopped?.card === i ? 'stopped' : ''} ${hinted === i ? 'glow' : ''}`;
          const flower = rules?.[i - 1];
          const place = !rules ? `${i + 1}번째` : flower ? `${FLOWER_NAME[flower]}을 만나면` : '처음에';
          if (dir === undefined) return <li key={i} className={`slot ${state}`} aria-label={`${place} 빈칸`}>{flower ? <FlowerShape kind={flower} className="slot-flower" /> : rules ? <span className="slot-word">처음</span> : i + 1}</li>;
          const crayon = crayons?.[i] && crayonOf(crayons[i]);
          const name = `${place} ${crayon ? `${crayon.name} ` : ''}${dir ? DIR_NAME[dir] : '없어진 카드'}${repeat === 'card' ? ` ${times[i]}번` : ''}${stopped?.card === i ? ', 여기서 멈췄어요' : ''}`;
          return (
            <li key={i} className="segment" style={{ '--i': i } as CSSProperties}>
              <button type="button" className={`card ${dir ? `card-${dir}` : 'card-hole'} ${selected === i ? 'selected' : ''} ${state}`} aria-label={name} aria-pressed={selected === i} disabled={disabled} onClick={() => onSlot(i)}>
                {dir ? <CardFace card={dir} inside={inside} active={active?.card === i ? active.inside : undefined} /> : <span className="card-arrow hole-mark">?</span>}
                {flower && <span className="flower-tag"><FlowerShape kind={flower} /></span>}
                {crayon && <i className="crayon-dot crayon-tag" style={{ '--crayon': crayon.color } as CSSProperties} />}
                {repeat === 'card' && <span className="times" aria-hidden="true">{active?.card === i ? `${active.nth}/${times[i]}` : `${times[i]}번`}</span>}
              </button>
            </li>
          );
        })}
      </ol>
      {until && (
        <span className="card loop-tail" role="img" aria-label={`별에 닿을 때까지 되풀이${active ? `, ${active.loop}바퀴째` : ''}`}>
          <RepeatIcon className="card-arrow" weight="bold" aria-hidden="true" />{active ? <span className="loop-count">{active.loop}</span> : <StarShape className="until-star" />}
        </span>
      )}
      {repeat === 'all' && (
        <button type="button" className={`card loop-tail ${hinted === 'loop' ? 'glow' : ''}`} disabled={disabled} aria-label={`모두 ${loops}번 되풀이, 누르면 한 번 줄이기`} onClick={onUnloop}>
          <RepeatIcon className="card-arrow" weight="bold" aria-hidden="true" /><span className="loop-count">{active ? `${active.loop}/${loops}` : `${loops}번`}</span>
        </button>
      )}
    </div>
  );
}
