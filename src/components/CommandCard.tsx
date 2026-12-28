import { ArrowBendUpLeftIcon } from '@phosphor-icons/react/dist/icons/ArrowBendUpLeft';
import { ArrowBendUpRightIcon } from '@phosphor-icons/react/dist/icons/ArrowBendUpRight';
import { ArrowFatUpIcon } from '@phosphor-icons/react/dist/icons/ArrowFatUp';
import { DIR_NAME, type Card, type Dir, type Program } from '../core/engine';
import { Finger } from './Finger';
import { StarShape } from './Stars';

export const TURN: Record<Dir, number> = { up: 0, right: 90, down: 180, left: 270 };

/** 내 카드 속. 겉에서도 무엇이 들었는지 보이게 작은 카드로 그린다. slots보다 적게 채웠으면 물음표로 남긴다. */
export interface Inside { cards: Program; slots: number }

/** 앞을 막은 벽돌담. */
export const Wall = () => <svg viewBox="0 0 36 14" className="wall" aria-hidden="true"><rect width="36" height="14" rx="3" fill="#d5333c" /><path d="M0 7h36M12 0v7M25 0v7M6 7v7M18 7v7M31 7v7" stroke="#fff" strokeWidth="1.8" /></svg>;

/** 카드 그림. 색을 구별하기 어려워도 화살표와 글자로 알 수 있다. active는 내 카드 속에서 지금 실행 중인 자리다. */
export function CardFace({ card, inside, active, wide }: { card: Card; inside?: Inside; active?: number; /** 자리가 넉넉해서 이름을 다 쓴다. */ wide?: boolean }) {
  if (card === 'me') return (
    <>
      <StarShape className="me-star" />
      <span className="me-inside" aria-hidden="true">
        {Array.from({ length: inside?.slots ?? 0 }, (_, i) => {
          const dir = inside?.cards[i];
          return <i key={i} className={`${dir ? `card-${dir}` : 'me-empty'} ${active === i ? 'me-now' : ''}`}>{dir ? <ArrowFatUpIcon weight="fill" style={{ transform: `rotate(${TURN[dir]}deg)` }} /> : '?'}</i>;
        })}
      </span>
    </>
  );
  if (card === 'ifL' || card === 'ifR') {
    const Icon = card === 'ifL' ? ArrowBendUpLeftIcon : ArrowBendUpRightIcon;
    return <><span className="if-mark"><Wall /><Icon className="card-arrow" weight="bold" aria-hidden="true" /></span><span className="card-name">{wide ? DIR_NAME[card] : '막히면'}</span></>;
  }
  if (card === 'turnL' || card === 'turnR') {
    const Icon = card === 'turnL' ? ArrowBendUpLeftIcon : ArrowBendUpRightIcon;
    return <><Icon className="card-arrow" weight="bold" aria-hidden="true" /><span className="card-name">{wide ? DIR_NAME[card] : card === 'turnL' ? '왼쪽' : '오른쪽'}</span></>;
  }
  return (
    <>
      <ArrowFatUpIcon className="card-arrow" weight="fill" style={{ transform: `rotate(${card === 'go' ? 0 : TURN[card]}deg)` }} aria-hidden="true" />
      <span className="card-name">{DIR_NAME[card]}</span>
    </>
  );
}

export function CommandCard({ card, inside, glow, pointed, disabled, onPick }: { card: Card; inside?: Inside; glow: boolean; /** 손가락으로 짚어 준다. */ pointed?: boolean; disabled: boolean; onPick: (card: Card) => void }) {
  const what = card === 'me' && inside ? ` (${inside.cards.map(dir => dir && DIR_NAME[dir]).join(', ')})` : '';
  return (
    <button type="button" className={`card card-${card} ${glow ? 'glow' : ''}`} aria-label={card === 'me' ? `내 카드${what} 놓기` : `${DIR_NAME[card]} 카드 놓기`} disabled={disabled} onClick={() => onPick(card)}>
      <CardFace card={card} inside={inside} wide />{pointed && <Finger />}
    </button>
  );
}
