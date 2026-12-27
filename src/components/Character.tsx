import { useId } from 'react';
import type { Dir } from '../core/engine';
import type { HatId } from '../core/hats';
import { useProgress, type Progress } from '../core/progress';
import { Hat } from './Hat';

export type Mood = 'happy' | 'oops' | 'yum' | 'sleepy';
interface Props { className?: string; mood?: Mood; /** 이쪽을 바라본다. */ look?: Dir | null; hat?: HatId }

/** 조카의 사진이 있으면 사진, 없으면 지렁이. */
export function Character({ className = '', ...face }: Props) {
  const { photo, hat } = useProgress();
  return photo ? <PhotoFace className={className} photo={photo} hat={hat} /> : <Worm className={className} hat={hat} {...face} />;
}

/** 지금 놀지 않는 아이의 얼굴. 그 아이의 사진, 모자, 몸 색으로 그린다. */
export function KidFace({ kid, className = '' }: { kid: Pick<Progress, 'photo' | 'hat' | 'color'>; className?: string }) {
  return <span className={`block flex-none ${className}`} data-worm={kid.color}>{kid.photo ? <PhotoFace className="size-full" photo={kid.photo} hat={kid.hat} /> : <Worm className="size-full" hat={kid.hat} />}</span>;
}

/** 사진도 지렁이 머리와 같은 크기로 오려서 모자를 씌운다. */
function PhotoFace({ className, photo, hat }: { className: string; photo: string; hat: HatId }) {
  const clip = useId();
  return (
    <svg viewBox="0 0 80 80" className={`photo-face ${className}`} aria-hidden="true">
      <clipPath id={clip}><circle cx="40" cy="47" r="29" /></clipPath>
      <circle cx="40" cy="47" r="32" fill="var(--worm)" stroke="var(--worm-line)" strokeWidth="2.5" />
      <image href={photo} x="11" y="18" width="58" height="58" preserveAspectRatio="xMidYMid slice" clipPath={`url(#${clip})`} />
      <Hat id={hat} />
    </svg>
  );
}

const GAZE: Record<Dir, [number, number]> = { up: [0, -3.5], down: [0, 3.5], left: [-3.5, 0], right: [3.5, 0] };

/** 흙에서 막 나와 머리에 새싹이 얹힌 지렁이. 별을 모으면 새싹 대신 모자를 쓰고, 도장을 모으면 몸 색을 바꾼다. 몸은 카드와 길이 그려 주므로 머리만 있다. */
export function Worm({ className = '', mood = 'happy', look, hat = 'sprout' }: Props) {
  const [dx, dy] = look ? GAZE[look] : [0, 0];
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <path d="M40 16c20 0 32 13 32 31S59 77 40 77 8 65 8 47s12-31 32-31z" fill="var(--worm)" />
      <path d="M16 63q9 14 24 14t24-14q-10 7-24 7t-24-7z" fill="var(--worm-shade)" />
      <path d="M40 16c20 0 32 13 32 31S59 77 40 77 8 65 8 47s12-31 32-31z" fill="none" stroke="var(--worm-line)" strokeWidth="2.5" />
      <circle cx="18.5" cy="54" r="5" fill="var(--worm-cheek)" /><circle cx="61.5" cy="54" r="5" fill="var(--worm-cheek)" />
      <Hat id={hat} />
      {mood === 'happy' && <>
        <circle cx="29" cy="43" r="8.5" fill="#fff" /><circle cx="51" cy="43" r="8.5" fill="#fff" />
        <circle cx={29 + dx} cy={43 + dy} r="5" fill="#2b1b3d" /><circle cx={51 + dx} cy={43 + dy} r="5" fill="#2b1b3d" />
        <path d="M32 58q8 8 16 0" fill="none" stroke="#2b1b3d" strokeWidth="3.5" strokeLinecap="round" />
      </>}
      {mood === 'oops' && <>
        <path d="M23 37l10 6-10 6M57 37l-10 6 10 6" fill="none" stroke="#2b1b3d" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <ellipse cx="40" cy="60" rx="5" ry="6" fill="#2b1b3d" />
      </>}
      {mood === 'sleepy' && <>
        <path d="M21 42q8 9 16 0M43 42q8 9 16 0" fill="none" stroke="#2b1b3d" strokeWidth="4" strokeLinecap="round" />
        <ellipse cx="40" cy="61" rx="4.5" ry="3.5" fill="#2b1b3d" />
      </>}
      {mood === 'yum' && <>
        <path d="M21 45q8-10 16 0M43 45q8-10 16 0" fill="none" stroke="#2b1b3d" strokeWidth="4" strokeLinecap="round" />
        <path d="M29 54h22q0 15-11 15T29 54z" fill="#2b1b3d" /><path d="M34 65q6-5 12 0-2 4-6 4t-6-4z" fill="#ff5c7c" />
      </>}
    </svg>
  );
}

export function Apple({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <path d="M40 26c-9-9-31-5-31 18 0 19 14 31 23 31 4 0 5-2 8-2s4 2 8 2c9 0 23-12 23-31 0-23-22-27-31-18z" fill="#e8383f" />
      <path d="M56 71c10-6 15-16 15-27 0-14-8-20-16-21 9 14 9 34 1 48z" fill="#bf2331" />
      <path d="M40 27q0-12 5-19" fill="none" stroke="#6b3a2c" strokeWidth="5" strokeLinecap="round" />
      <path d="M45 18q8-13 21-9-4 14-21 9z" fill="#4cae4f" />
      <path d="M19 44q1-9 9-11" fill="none" stroke="#ffb3a8" strokeWidth="5" strokeLinecap="round" />
    </svg>
  );
}

export function Leaf({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <path d="M12 66Q6 20 68 12 66 70 12 66z" fill="#3da654" /><path d="M12 66Q66 70 68 12 48 44 12 66z" fill="#2a8445" />
      <path d="M8 71Q34 46 56 26" fill="none" stroke="#c6efaa" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  );
}
