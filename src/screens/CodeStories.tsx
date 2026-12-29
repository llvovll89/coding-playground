import { useState } from 'react';
import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/icons/ArrowFatRight';
import { playSound } from '../audio/sound';
import { Board } from '../components/Board';
import { SayBar, TopBar } from '../components/Chrome';
import { CodeStory } from '../components/CodeStory';
import { Scene } from '../components/Scene';
import { STORY_IDS, type StoryPage } from '../core/code';
import { startOf, type Dir, type MapRows } from '../core/engine';
import { progressStore } from '../core/progress';
import { startAngle } from '../core/turns';
import type { World } from '../core/world';
import { ignorePresses } from '../ignorePresses';

/** 아직 못 본 설명. 순서에서 보고 왔으면 반복에서는 되풀이만 새로 알려 준다. */
export const unseenStory = (pages: readonly StoryPage[]) => pages.filter(({ id }) => !progressStore.get().codeStory.includes(id));

/** 코드가 무엇인지 한 장씩 풀어 준다. 부르는 쪽의 화면과 key가 달라야, 여기 단추에 있던 초점이 그 화면의 단추로 옮겨 가지 않는다. */
export function CodeStories({ pages, rows, face, world, onDone }: { pages: readonly StoryPage[]; rows: MapRows; /** 돌기 단계에서 지렁이가 처음에 보는 쪽. */ face?: Dir; world: World; onDone: () => void }) {
  const [story, setStory] = useState(pages);
  /** 설명을 left만 남긴다. 건너뛴 것도 본 것으로 쳐서 다시 막지 않는다. */
  function turn(left: readonly StoryPage[]) {
    playSound('tap');
    ignorePresses();
    const seen = [...progressStore.get().codeStory, ...story.filter(page => !left.includes(page)).map(({ id }) => id)];
    progressStore.set({ codeStory: STORY_IDS.filter(id => seen.includes(id)) });
    if (left.length) setStory(left); else onDone();
  }
  const [page] = story;
  return (
    <Scene world={world}>
      <TopBar title="이게 뭐야?" />
      <Board world={world} rows={rows} at={startOf(rows)} look={face} angle={face && startAngle(face)} won={false} star={undefined} />
      <section className="desk code-desk">
        <SayBar text={page.say} />
        <CodeStory key={page.id} page={page} />
        <div className="flex gap-2" onKeyDown={event => { if (event.repeat && event.key === 'Enter') event.preventDefault(); }}>
          {story.length > 1 && <button type="button" className="big-button remove-button" onClick={() => turn([])}>건너뛰기</button>}
          <button type="button" className="big-button next-button" onClick={() => turn(story.slice(1))}>{story.length > 1 ? '다음' : '코드 보기'}<ArrowFatRightIcon weight="fill" aria-hidden="true" /></button>
        </div>
      </section>
    </Scene>
  );
}
