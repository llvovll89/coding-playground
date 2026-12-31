import { useEffect, useRef, useState } from 'react';
import { MusicNoteIcon } from '@phosphor-icons/react/dist/icons/MusicNote';
import { pressGame, SIZES, STAGE, startGame, stepGame, WORM, type Game, type GamePlay } from '../core/game';
import { useProgress } from '../core/progress';
import { Apple, Character } from './Character';
import { Rock } from './Rock';
import { StarShape } from './Stars';

/** 별이나 음표가 지렁이 위로 떠오르는 시간(ms). */
const POP_MS = 700;

interface Props { game: Game; /** 규칙이 있든 없든 일이 하나 생겼다. */ onEvent: (play: GamePlay) => void; onEnd: (play: GamePlay) => void }

/** 게임이 움직이는 무대. 매 순간 새로 그리는 것은 여기뿐이다. 다시 시작하려면 부르는 쪽에서 key를 바꾼다. */
export function GameStage({ game, onEvent, onEnd }: Props) {
  const [play, setPlay] = useState(startGame);
  const now = useRef(play);
  const calls = useRef({ game, onEvent, onEnd });
  useEffect(() => { calls.current = { game, onEvent, onEnd }; });
  const { speed } = useProgress();
  const stage = useRef<HTMLButtonElement>(null);

  /** 새 모습으로 바꾸고, 그 사이에 생긴 일을 알린다. */
  function show(next: GamePlay) {
    const before = now.current;
    now.current = next;
    setPlay(next);
    if (next.last && next.last.nth !== before.last?.nth) calls.current.onEvent(next);
    if (next.end && !before.end) calls.current.onEnd(next);
  }
  const press = () => show(pressGame(calls.current.game, now.current));

  // ‘해 보기’를 마우스로 두 번 누르면 초점이 멈춤 단추로 가 있다. 그래도 스페이스와 위쪽 화살표는 언제나 게임을 누른다. 멈춤은 Enter로 누른다.
  useEffect(() => {
    /** 노는 중에 누른 키를 아직 떼지 않았다. 그대로 게임이 끝나면, 떼는 순간에 초점이 옮겨 간 ‘또 하기’가 눌린다. */
    let held = false;
    function onKey(event: KeyboardEvent) {
      if ((event.key !== ' ' && event.key !== 'ArrowUp') || event.ctrlKey || event.altKey || event.metaKey) return;
      const down = event.type === 'keydown';
      if (now.current.end && !(held && (event.repeat || !down))) return;
      event.preventDefault();
      if (down && !event.repeat) show(pressGame(calls.current.game, now.current));
      held = down;
    }
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKey);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); };
  }, []);

  useEffect(() => {
    stage.current?.focus({ preventScroll: true });
    let frame = 0, before: number | null = null;
    function tick(time: number) {
      // 천천히(0.5배)는 게임도 느려진다. 빠르게는 지렁이 걸음에만 쓴다.
      show(stepGame(calls.current.game, now.current, before === null ? 0 : (time - before) * Math.min(speed, 1)));
      before = time;
      if (!now.current.end) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [speed]);

  const { things, y, stars, last, time, end } = play;
  const size = SIZES[play.size] * WORM * 1.15;
  const age = last ? time - last.at : Infinity;
  const pop = age < POP_MS && (last?.act === 'star' || last?.act === 'sing') ? last.act : null;
  const mood = end === 'all' ? 'yum' : age < POP_MS && last?.event === 'rock' && last.act ? 'oops' : age < POP_MS && last?.event === 'apple' && last.act ? 'yum' : 'happy';
  return (
    // 손을 떼는 때가 아니라 대는 때에 받아야 바로 뛴다. detail이 0인 click은 화면 읽기 기능이 누른 것이다.
    <button
      type="button" ref={stage} className="game-stage" aria-label="게임 화면 누르기" disabled={end !== null}
      onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}
      onPointerDown={press} onClick={event => { if (event.detail === 0) press(); }}
    >
      <svg viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} aria-hidden="true">
        <clipPath id="game-frame"><rect width={STAGE.width} height={STAGE.height} rx="9" /></clipPath>
        <g clipPath="url(#game-frame)">
          <rect width={STAGE.width} height={STAGE.height} fill="#a5e2f3" />
          <path d="M20 30a8 8 0 0 1 1-16 11 11 0 0 1 21-2 9 9 0 0 1 4 18zM98 26a6 6 0 0 1 1-12 8 8 0 0 1 16-2 7 7 0 0 1 3 14z" fill="#fff" />
          <path d={`M0 ${STAGE.ground}V92q34-26 74-6 44-34 126 2v24z`} fill="#7fcf8c" />
          <rect y={STAGE.ground} width={STAGE.width} height="20" fill="#b87a3c" /><rect y={STAGE.ground} width={STAGE.width} height="5" fill="#45a860" />
          <path d={`M0 ${STAGE.ground + 11}H240`} transform={`translate(${-((time * .06) % 24)} 0)`} stroke="#8f5a28" strokeWidth="3" strokeDasharray="8 16" strokeLinecap="round" />
          {things.map(({ kind, x, y: up, eaten }, i) => !eaten && x < STAGE.width + 20 && x > -20 && (
            <svg key={i} x={x - 11} y={STAGE.ground - (kind === 'rock' ? 19 : up + 11)} width="22" height="22">{kind === 'rock' ? <Rock className="size-full" /> : <Apple className="size-full" />}</svg>
          ))}
          <svg x={STAGE.worm - size / 2} y={STAGE.ground - y - size * .96} width={size} height={size}><Character className="size-full" mood={mood} /></svg>
          {pop && <g transform={`translate(${STAGE.worm + size * .4} ${Math.max(12, STAGE.ground - y - size - age * .02)})`} opacity={1 - age / POP_MS}>
            {pop === 'star' ? <svg x="-9" y="-9" width="18" height="18"><StarShape className="size-full" /></svg> : <MusicNoteIcon x="-9" y="-9" width="18" height="18" color="#2b1b3d" weight="fill" />}
          </g>}
          {(stars > 0 || Object.values(game).includes('star')) && <g><rect x="150" y="6" width="44" height="20" rx="10" fill="#fffdf6" /><svg x="154" y="8" width="16" height="16"><StarShape className="size-full" /></svg><text x="181" y="16.5" textAnchor="middle" dominantBaseline="central" fontSize="13" fontWeight="800" fill="#2b1b3d">{stars}</text></g>}
        </g>
      </svg>
    </button>
  );
}
