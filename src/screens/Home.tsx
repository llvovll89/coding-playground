import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ChangeEvent, type CSSProperties, type ReactNode } from 'react';
import { ArrowsOutCardinalIcon } from '@phosphor-icons/react/dist/icons/ArrowsOutCardinal';
import { BookOpenIcon } from '@phosphor-icons/react/dist/icons/BookOpen';
import { CursorIcon } from '@phosphor-icons/react/dist/icons/Cursor';
import { HandGrabbingIcon } from '@phosphor-icons/react/dist/icons/HandGrabbing';
import { HandPointingIcon } from '@phosphor-icons/react/dist/icons/HandPointing';
import { HandTapIcon } from '@phosphor-icons/react/dist/icons/HandTap';
import { LockIcon } from '@phosphor-icons/react/dist/icons/Lock';
import { MouseIcon } from '@phosphor-icons/react/dist/icons/Mouse';
import { MouseLeftClickIcon } from '@phosphor-icons/react/dist/icons/MouseLeftClick';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { PuzzlePieceIcon } from '@phosphor-icons/react/dist/icons/PuzzlePiece';
import { ImageIcon } from '@phosphor-icons/react/dist/icons/Image';
import { useArrive } from '../arrive';
import { Character, KidFace, Worm } from '../components/Character';
import { FindWorm } from '../components/FindWorm';
import { HoldLink } from '../components/HoldLink';
import { Hat } from '../components/Hat';
import { useSkyBar } from '../components/Scene';
import { Hills, Landmarks } from '../components/Scenery';
import { MedalShape } from '../components/Medal';
import { StampShape } from '../components/Stamp';
import { StampBook } from '../components/StampBook';
import { StarCount, StarShape } from '../components/Stars';
import { LEVELS, levelName, levelsOf, stageOf, STAGES, type Level, type Stage } from '../core/levels';
import { COLORS } from '../core/colors';
import { HATS } from '../core/hats';
import { kidName, kidsStore, useKids, useKidTurn } from '../core/kids';
import { layoutMap, trailPath, type MapLayout, type Spot } from '../core/map';
import { practicesFor, type InputKind } from '../core/practice';
import { diplomaCount, isLevelOpen, isMakeOpen, isStageDone, isStageOpen, nextUp, progressStore, starsIn, useProgress } from '../core/progress';
import { WORLD_OF, type World } from '../core/world';
import { shrinkPhoto } from '../photo';
import { changePlayer } from '../rest';
import { awardHref, hrefFor, learnHref, PLAYS } from '../route';

const PRACTICE_ICON = { tap: HandTapIcon, drag: HandGrabbingIcon, hover: CursorIcon, click: MouseLeftClickIcon, keys: ArrowsOutCardinalIcon };
const WIDE = window.matchMedia('(min-width: 600px)');
const useWide = () => useSyncExternalStore(listener => { WIDE.addEventListener('change', listener); return () => WIDE.removeEventListener('change', listener); }, () => WIDE.matches);
/** 지렁이가 화면 왼쪽 밖에서 굴을 타고 들어온다. */
const ENTRY_X = -8;

/** 아래 줄부터 한 줄에 놓을 돌의 수. */
const ROWS: Record<Stage, { wide: number[]; narrow: number[] }> = {
  seq: { wide: [5, 5], narrow: [4, 3, 3] },
  guess: { wide: [4, 4], narrow: [3, 3, 2] },
  apple: { wide: [4, 4], narrow: [3, 3, 2] },
  fix: { wide: [6], narrow: [3, 3] },
  loop: { wide: [4, 4], narrow: [3, 3, 2] },
  draw: { wide: [4, 4], narrow: [3, 3, 2] },
  rule: { wide: [4, 4], narrow: [3, 3, 2] },
  card: { wide: [4, 4], narrow: [3, 3, 2] },
  turn: { wide: [4, 4], narrow: [3, 3, 2] },
  spin: { wide: [4, 4], narrow: [3, 3, 2] },
  until: { wide: [4, 4], narrow: [3, 3, 2] },
  sense: { wide: [4, 4], narrow: [3, 3, 2] },
};

export function Home() {
  const { input } = useProgress();
  // 다른 아이의 차례가 되면 지도를 새로 그려서 그 아이의 지렁이가 있는 곳부터 보여 준다.
  const turn = useKidTurn();
  return input ? <JourneyMap key={turn} input={input} /> : <ChooseInput />;
}

function JourneyMap({ input }: { input: InputKind }) {
  const progress = useProgress();
  const wide = useWide();
  const practices = practicesFor(input);
  const all = [...practices, ...LEVELS];
  const next = nextUp(progress);
  const other: InputKind = input === 'touch' ? 'mouse' : 'touch';

  const { height, spots, bands } = layoutMap([
    { ids: practices.map(item => item.id), rows: [practices.length], title: 1.1 },
    ...STAGES.map(({ id }) => ({
      ids: levelsOf(id).map(level => level.id),
      rows: ROWS[id][wide ? 'wide' : 'narrow'], // 잠긴 단계는 여는 조건이, 지렁이가 있는 단계는 머리가 제목 옆까지 올라온다.
      title: !isStageOpen(id, progress) || levelsOf(id).some(level => level.id === next) ? 1 : 0.65,
    })),
  ]);
  const road = [{ x: ENTRY_X, y: spots[0].y }, ...spots];
  // 다 풀었으면 맨 위 문제까지 몸을 뻗고 그 위에 앉는다.
  const here = next ?? spots[spots.length - 1].id;
  /** 넓은 화면에서는 길이 가운데에 모여 있어서, 화면이 아무리 넓어도 왼쪽 끝에서 곧게 들어오게 한다. */
  const enter = (path: string) => `M-400 ${road[0].y.toFixed(2)}L${path.slice(1)}`;
  const body = enter(trailPath(road, spots.findIndex(spot => spot.id === here) + 1));
  const worlds: World[] = ['soil', ...STAGES.map(({ id }) => WORLD_OF[id])];

  // 지도가 화면보다 길면 지렁이가 있는 곳부터 보여 준다.
  const map = useRef<HTMLElement>(null);
  useLayoutEffect(() => { map.current?.querySelector('.here')?.scrollIntoView({ block: 'center' }); }, [wide]);

  const playsOpen = isMakeOpen(progress);
  const nextPractice = practices.find(item => item.id === next);
  const nextLevel = LEVELS.find((item): item is Level & { stage: Stage } => item.id === next);
  useSkyBar(nextLevel ? WORLD_OF[nextLevel.stage] : nextPractice ? 'soil' : 'space');
  const heading = useArrive('꼬마 코딩');

  return (
    <main className="map" ref={map} style={{ '--rows': height } as CSSProperties}>
      {/* 위에 있는 것부터 그려야 아래 세상의 언덕이 그 위에 겹친다. */}
      {bands.map((band, i) => <Band key={worlds[i]} world={worlds[i]} band={band} />).reverse()}
      <header className="map-header">
        <h1 ref={heading} tabIndex={-1} className="logo">꼬마 코딩</h1>
        <StarCount value={all.filter(item => progress.done.includes(item.id)).length} max={all.length} />
        <StampBook />
        <CharacterButton />
      </header>
      <div className="trail">
      <svg className="road" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="road-hole" d={enter(trailPath(road))} />
        <path className="road-body" d={body} />
        <path className="road-rings" d={body} />
      </svg>

      <Sign world="soil" name="친해지기" band={bands[0]} />
      {STAGES.map(({ id, name, opens }, i) => (
        <Sign key={id} world={WORLD_OF[id]} name={name} band={bands[i + 1]}>
          {opens && !isStageOpen(id, progress) && <Gate name={stageOf(opens.after).name} need={opens.stars} have={starsIn(opens.after, progress)} />}
          {isStageOpen(id, progress) && !isStageDone(id, progress) && <a href={learnHref(id)} className="round-button help-button" aria-label={`${name} 그림 설명`}><BookOpenIcon weight="fill" /></a>}
          {isStageDone(id, progress) && <a href={awardHref(id)} className="medal" aria-label={`${name} 박사 상장 보기`}><MedalShape className="size-full" /></a>}
          {i === STAGES.length - 1 && diplomaCount(progress) > 0 && <a href={awardHref('all')} className="chip">졸업장</a>}
        </Sign>
      ))}

      {spots.map(({ id, x, y }) => {
        const practice = practices.find(item => item.id === id);
        const level = LEVELS.find((item): item is Level & { stage: Stage } => item.id === id);
        const number = level ? levelsOf(level.stage).indexOf(level) + 1 : 0;
        const Icon = practice && PRACTICE_ICON[practice.kind === 'tap' && input === 'mouse' ? 'click' : practice.kind];
        return (
          <Stone
            key={id} href={hrefFor(id)} world={level ? WORLD_OF[level.stage] : 'soil'} spot={{ x, y }} here={id === here} next={id === next} done={progress.done.includes(id)}
            open={!level || isLevelOpen(level, progress)} caption={practice?.name}
            name={practice?.name ?? levelName(level!)}
          >{Icon ? <Icon weight="fill" aria-hidden="true" /> : number}</Stone>
        );
      })}
      </div>
      <FindWorm map={map} here={`${here}-${wide}`} />
      {/* 아이가 고를 것은 둘뿐이다. 이어서 배우거나, 놀이방에 가거나. */}
      <nav className="dock" aria-label="무엇을 할까">
        {playsOpen && <a href={PLAYS} className="big-button plays-button"><PuzzlePieceIcon weight="fill" aria-hidden="true" />놀이방</a>}
        {next && <a href={hrefFor(next)} className="big-button go-button"><PlayIcon weight="fill" aria-hidden="true" />{nextPractice?.name ?? levelName(nextLevel!)}<span className="dock-more">{' '}하러 가자!</span></a>}
      </nav>
      <footer className="map-footer world-soil">
        <button type="button" className="chip" onClick={() => progressStore.set({ input: other })}>
          {other === 'mouse' ? <MouseIcon weight="fill" aria-hidden="true" /> : <HandTapIcon weight="fill" aria-hidden="true" />}{other === 'mouse' ? '마우스로' : '손가락으로'}
        </button>
        <HoldLink href="#/grownup">어른 화면 (꾹 누르기)</HoldLink>
      </footer>
    </main>
  );
}

function ChooseInput() {
  const pick = (input: InputKind) => progressStore.set({ input });
  const heading = useArrive('무엇으로 할까?');
  useSkyBar('sky');
  return (
    <main className="choose">
      <div className="choose-sky world-sky" aria-hidden="true">
        <StarShape className="choose-star" />
        <div className="choose-worm"><i /><Worm look="up" /></div>
        <Hills world="garden" />
      </div>
      <div className="choose-ground world-garden">
        <h1 ref={heading} tabIndex={-1} className="title">무엇으로 할까?</h1>
        <div className="flex w-full max-w-xl gap-4">
          <button type="button" className="choice card-right" onClick={() => pick('touch')}><HandPointingIcon weight="fill" aria-hidden="true" />손가락</button>
          <button type="button" className="choice card-left" onClick={() => pick('mouse')}><MouseIcon weight="fill" aria-hidden="true" />마우스</button>
        </div>
      </div>
    </main>
  );
}

function Band({ world, band }: { world: World; band: MapLayout['bands'][number] }) {
  return (
    <div className={`band world-${world}`} style={{ top: `${band.top}%`, height: `${band.bottom - band.top}%` }}>
      {/* 길은 제목 반대쪽으로 올라가므로, 큰 것은 제목 쪽 언덕에 세운다. */}
      <Landmarks world={world} from={band.titleSide} />
      {world !== 'space' && <Hills world={world} />}
    </div>
  );
}

function Sign({ world, name, band, children }: { world: World; name: string; band: MapLayout['bands'][number]; children?: ReactNode }) {
  return <div className={`sign sign-${band.titleSide} world-${world}`} style={{ top: `${band.titleY}%` }}><h2 className="title">{name}</h2>{children}</div>;
}

/** 다음 단계로 가는 문. 앞 단계의 별이 하나씩 채워진다. */
function Gate({ name, need, have }: { name: string; need: number; have: number }) {
  return (
    <div className="gate">
      <span className="flex items-center" aria-hidden="true"><LockIcon weight="fill" />{Array.from({ length: need }, (_, i) => <StarShape key={i} className={i < have ? '' : 'empty'} />)}</span>
      <p>{name} 별을 {need}개 모으면 열려!</p>
    </div>
  );
}

interface StoneProps { href: string; world: World; spot: Spot; name: string; caption?: string; open: boolean; done: boolean; next: boolean; here: boolean; children: ReactNode }

function Stone({ href, world, spot, name, caption, open, done, next, here, children }: StoneProps) {
  const style = { left: `${spot.x}%`, top: `${spot.y}%` };
  if (!open) return <span className={`stone locked world-${world}`} style={style} role="img" aria-label={`${name}, 아직 잠겨 있어요`}>{children}</span>;
  return (
    <a href={href} className={`stone world-${world} ${done ? 'done' : ''} ${next ? 'next' : ''}`} style={style} aria-label={`${name}${done ? ', 별을 모았어요' : ''}`}>
      {done && <StarShape className="stone-star" />}
      {here && <Character className="here" />}
      <span className="stone-label">{children}</span>
      {caption && <span className="stone-caption">{caption}</span>}
    </a>
  );
}

function CharacterButton() {
  const progress = useProgress();
  const { photo, hat, color, done, stamps } = progress;
  const kids = useKids();
  const dialog = useRef<HTMLDialogElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState('');

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    try {
      const turn = kidsStore.turn();
      const small = await shrinkPhoto(picked);
      // 사진을 줄이는 사이에 차례가 바뀌었으면 다른 아이의 얼굴이 되므로 버린다.
      if (kidsStore.turn() !== turn) return;
      const saved = progressStore.set({ photo: small });
      // 저장 못 한 사진을 들고 있으면 그 뒤에 모은 별까지 저장되지 않는다.
      if (!saved) progressStore.set({ photo });
      setProblem(saved ? '' : '저장할 자리가 모자라서 사진을 넣지 못했어요.');
    } catch {
      setProblem('이 사진은 열 수 없어요. 다른 사진을 골라 주세요.');
    }
  }

  function swap(index: number) {
    changePlayer();
    if (!kidsStore.switchTo(index)) setProblem('저장할 자리가 모자라서 바꾸지 못했어요.');
  }

  return (
    <>
      <button type="button" className="round-button avatar" aria-label="캐릭터 바꾸기" onClick={() => { setProblem(''); dialog.current?.showModal(); }}>
        <Character className="size-full" />
        {/* 새로 만든 아이들은 얼굴이 모두 같아서, 여럿이 쓸 때는 지금 누구 차례인지 이름으로 보여 준다. */}
        {kids.length > 0 && <span className="avatar-name" aria-hidden="true">{kidName(progress)}</span>}
      </button>
      <dialog ref={dialog} className="picker" aria-labelledby="picker-title" onClick={event => { if (event.target === dialog.current) dialog.current?.close(); }}>
        <div className="grid gap-4 p-5">
          <h2 id="picker-title" className="title text-center">누구랑 할까?</h2>
          {kids.length > 0 && (
            <div className="kids" role="group" aria-label="누구 차례인지 고르기">
              <button type="button" className="kid" aria-pressed="true" aria-label={`${kidName(progress)}, 지금 차례`}><KidFace kid={progress} className="size-12" /><span aria-hidden="true">{kidName(progress)}</span></button>
              {kids.map((kid, i) => <button key={i} type="button" className="kid" aria-pressed="false" aria-label={`${kidName(kid)} 차례로 바꾸기`} onClick={() => swap(i)}><KidFace kid={kid} className="size-12" /><span aria-hidden="true">{kidName(kid)}</span></button>)}
            </div>
          )}
          <div className="flex gap-3">
            <button type="button" className="choice" aria-pressed={!photo} onClick={() => progressStore.set({ photo: null })}><Worm className="size-20" hat={hat} />지렁이</button>
            <button type="button" className="choice" aria-pressed={!!photo} onClick={() => file.current?.click()}>
              {photo ? <img src={photo} alt="" className="photo size-20" /> : <ImageIcon weight="fill" aria-hidden="true" />}{photo ? '다른 사진' : '내 사진'}
            </button>
          </div>
          <input ref={file} type="file" accept="image/*" hidden onChange={onFile} />
          <div className="hats" role="group" aria-label="모자 고르기">
            {HATS.map(({ id, name, stars }) => {
              const open = done.length >= stars;
              return (
                <button key={id} type="button" className="hat" disabled={!open} aria-pressed={hat === id} aria-label={open ? name : `${name}, 별 ${stars}개를 모으면 열려요`} onClick={() => progressStore.set({ hat: id })}>
                  <svg viewBox="10 -2 60 36" aria-hidden="true"><Hat id={id} /></svg>
                  {!open && <span aria-hidden="true"><StarShape className="size-5" />{stars}</span>}
                </button>
              );
            })}
          </div>
          <div className="colors" role="group" aria-label="몸 색 고르기">
            {COLORS.map(({ id, name, stamps: need }) => {
              const open = stamps.length >= need;
              return (
                <button key={id} type="button" className="hat" data-worm={id} disabled={!open} aria-pressed={color === id} aria-label={open ? name : `${name}, 도장 ${need}개를 모으면 열려요`} onClick={() => progressStore.set({ color: id })}>
                  <i className="color-dot" />
                  {!open && <span aria-hidden="true"><StampShape className="size-5" />{need}</span>}
                </button>
              );
            })}
          </div>
          {problem && <p role="alert" className="text-center">{problem}</p>}
          <button type="button" className="big-button go-button" onClick={() => dialog.current?.close()}>좋아!</button>
        </div>
      </dialog>
    </>
  );
}
