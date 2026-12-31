import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/icons/ArrowFatRight';
import { ArrowFatUpIcon } from '@phosphor-icons/react/dist/icons/ArrowFatUp';
import { ArrowsInIcon } from '@phosphor-icons/react/dist/icons/ArrowsIn';
import { ArrowsOutIcon } from '@phosphor-icons/react/dist/icons/ArrowsOut';
import { FlagCheckeredIcon } from '@phosphor-icons/react/dist/icons/FlagCheckered';
import { HandTapIcon } from '@phosphor-icons/react/dist/icons/HandTap';
import { MusicNotesIcon } from '@phosphor-icons/react/dist/icons/MusicNotes';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { StopIcon } from '@phosphor-icons/react/dist/icons/Stop';
import { useAfterGo } from '../afterGo';
import { playSound, playTune } from '../audio/sound';
import { Apple } from '../components/Character';
import { GameStage } from '../components/GameStage';
import { Rock } from '../components/Rock';
import { SayBar, TopBar } from '../components/Chrome';
import { Scene } from '../components/Scene';
import { StarShape } from '../components/Stars';
import { actOf, ACTS, emptyRule, eventOf, EVENTS, GAME_WORDS, gameCode, gameEndWords, idleRule, ruleWords, setRule, type GameAct, type GameEvent, type GamePlay } from '../core/game';
import { progressStore, useProgress } from '../core/progress';
import { ignorePresses } from '../ignorePresses';
import { offerRest } from '../rest';

const EVENT_ART: Record<GameEvent, ReactNode> = { press: <HandTapIcon weight="fill" />, apple: <Apple />, rock: <Rock /> };
const ACT_ART: Record<GameAct, ReactNode> = {
  jump: <ArrowFatUpIcon weight="fill" />, grow: <ArrowsOutIcon weight="bold" />, shrink: <ArrowsInIcon weight="bold" />,
  sing: <MusicNotesIcon weight="fill" />, star: <StarShape />, end: <FlagCheckeredIcon weight="fill" />,
};

/** 내 게임. 세 가지 일이 생겼을 때 할 일을 골라 게임을 만들고, 그 규칙이 코드로 빛나는 것을 보며 논다. */
export function MyGame() {
  const { game } = useProgress();
  const [selected, setSelected] = useState<GameEvent>(() => emptyRule(game) ?? 'press');
  const [say, setSay] = useState<string>(() => { const next = emptyRule(game); return !next ? GAME_WORDS.full : next === 'press' ? GAME_WORDS.start : eventOf(next).ask; });
  const [phase, setPhase] = useState<'edit' | 'playing' | 'ended'>('edit');
  /** 몇 번째 판인지. 또 하면 무대를 새로 시작시킨다. */
  const [round, setRound] = useState(0);
  const [lit, setLit] = useState<{ event: GameEvent; nth: number } | null>(null);
  /** 끝난 뒤의 말에서 골라 보라고 한 규칙. */
  const [advised, setAdvised] = useState<GameEvent | null>(null);
  const chosen = useRef<{ act: GameAct; at: number } | null>(null);
  const primary = useRef<HTMLButtonElement>(null);
  const { went, tooSoon } = useAfterGo();

  // 일이 생긴 줄을 잠깐 밝힌다.
  useEffect(() => {
    if (!lit) return;
    const timer = setTimeout(() => setLit(null), 700);
    return () => clearTimeout(timer);
  }, [lit]);
  // 무대에 있던 초점이 끝난 뒤에 사라지지 않게 한다.
  useEffect(() => { if (phase === 'ended') primary.current?.focus({ preventScroll: true }); }, [phase]);

  function ask(event: GameEvent) {
    playSound('tap');
    setSelected(event);
    setSay(eventOf(event).ask);
  }
  function choose(act: GameAct, { nativeEvent: { timeStamp } }: MouseEvent) {
    // 고르면 다음 규칙으로 넘어가므로, 두 번 누르면 둘째 누름이 그 규칙까지 채우거나 방금 고른 것을 뺀다.
    if (chosen.current?.act === act && timeStamp - chosen.current.at < 600) return;
    chosen.current = { act, at: timeStamp };
    const next = setRule(game, selected, act);
    const empty = next[selected] ? emptyRule(next, selected) : null;
    playSound(next[selected] ? 'pop' : 'remove');
    progressStore.set({ game: next });
    setSay(ruleWords(next, selected, empty));
    if (empty) setSelected(empty);
  }
  function play() {
    if (EVENTS.every(({ id }) => !game[id])) { playSound('bump'); setSay(GAME_WORDS.none); return; }
    playSound('tap');
    setLit(null);
    setAdvised(null);
    setRound(round + 1);
    setPhase('playing');
    setSay(game.press ? GAME_WORDS.press : GAME_WORDS.watch);
  }
  /** 골라 보라고 한 규칙이나 비어 있는 규칙부터 고르게 한다. */
  function edit() {
    const event = advised ?? emptyRule(game) ?? selected;
    playSound('tap');
    ignorePresses();
    setPhase('edit');
    setSelected(event);
    setSay(eventOf(event).ask);
    offerRest();
  }
  function again() {
    ignorePresses();
    offerRest();
    play();
  }
  function happened({ last, notes }: GamePlay) {
    if (!last) return;
    setLit({ event: last.event, nth: last.nth });
    if (last.act === 'sing') playTune(notes - 1);
    else playSound(last.act === null ? 'tap' : last.act === 'jump' ? 'step' : last.act === 'end' ? 'bump' : last.act === 'shrink' ? 'remove' : 'pop');
  }
  function ended(result: GamePlay) {
    if (result.end === 'all') playSound('win');
    // 끝나는 순간에 누른 ‘멈춤’이 같은 자리에 생긴 ‘또 하기’에 닿지 않게 한다.
    ignorePresses();
    setPhase('ended');
    setAdvised(idleRule(result)?.id ?? null);
    setSay(gameEndWords(game, result));
  }

  const editing = phase === 'edit';
  return (
    <Scene world="fair" layout="game">
      <TopBar title="내 게임" />
      <div className="game-box">
        {editing ? (
          <div className="game-rules" role="group" aria-label="게임 규칙">
            {EVENTS.map(({ id, when }) => {
              const act = game[id] && actOf(game[id]);
              return (
                <button key={id} type="button" className="game-rule" aria-pressed={selected === id} aria-label={`${when}, ${act?.name ?? '아직 비어 있음'}`} onClick={() => ask(id)}>
                  <span className="game-art" aria-hidden="true">{EVENT_ART[id]}</span><b>{when}</b><ArrowFatRightIcon className="game-arrow" weight="fill" aria-hidden="true" />
                  {act ? <span className={`game-slot act-${act.id}`}><i aria-hidden="true">{ACT_ART[act.id]}</i>{act.name}</span> : <span className="game-slot game-empty">?</span>}
                </button>
              );
            })}
          </div>
        ) : <GameStage key={round} game={game} onEvent={happened} onEnd={ended} />}
      </div>
      <section className={`desk ${editing ? '' : 'code-desk'}`}>
        <SayBar text={say} />
        {editing ? (
          <div className="game-acts" role="group" aria-label={`${eventOf(selected).when} 할 일`} onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
            {ACTS.map(({ id, name }) => <button key={id} type="button" className={`card act-${id}`} aria-label={name} aria-pressed={game[selected] === id} onClick={event => choose(id, event)}><span className="game-act-art" aria-hidden="true">{ACT_ART[id]}</span><span className="card-name">{name}</span></button>)}
          </div>
        ) : (
          <ol className="code game-code" aria-label="내 게임의 코드">
            {gameCode(game).map(({ id, code, what }) => <li key={id} className={lit?.event === id ? 'now' : ''}><code>{code}</code><span className="code-mean">{what}</span></li>)}
          </ol>
        )}
        <div className="flex gap-2" onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
          {phase === 'ended' && <button type="button" className="big-button remove-button" onClick={edit}>고치기</button>}
          {phase === 'playing'
            ? <button type="button" className="big-button stop-button" ref={primary} onClick={event => { if (!tooSoon(event)) edit(); }}><StopIcon weight="fill" aria-hidden="true" />멈춤</button>
            : <button type="button" className="big-button go-button" ref={primary} onClick={event => { went(event); if (editing) play(); else again(); }}><PlayIcon weight="fill" aria-hidden="true" />{editing ? '해 보기' : '또 하기'}</button>}
        </div>
      </section>
    </Scene>
  );
}
