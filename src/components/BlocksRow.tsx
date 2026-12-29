import type { ReactNode } from 'react';
import { TextAlignLeftIcon } from '@phosphor-icons/react/dist/icons/TextAlignLeft';
import { playSound } from '../audio/sound';
import { toBlocks, type Block } from '../core/blocks';
import type { Level } from '../core/levels';
import type { Plan } from '../core/repeat';
import { usePopup } from '../popup';

const Blocks = ({ blocks }: { blocks: readonly Block[] }) => (
  <ul>{blocks.map(({ kind, text, inside }, i) => <li key={i} className={`block block-${kind}`}><span>{text}</span>{inside && <Blocks blocks={inside} />}</li>)}</ul>
);

/** 푼 뒤에 놓은 카드를 엔트리·스크래치 같은 글로 보여 준다. 옆에 둘 '다음' 단추를 children으로 받는다. */
export function BlocksRow({ level, plan, children }: { level: Level; plan: Plan; children: ReactNode }) {
  const { dialog, open, close } = usePopup();
  return (
    <div className="flex gap-2">
      <button type="button" className="big-button blocks-button" onClick={() => { playSound('pop'); open(); }}><TextAlignLeftIcon weight="bold" aria-hidden="true" />글로 보기</button>
      <dialog ref={dialog} className="picker" aria-labelledby="blocks-title" onClick={event => { if (event.target === dialog.current) close(); }}>
        <div className="grid gap-3 p-5">
          <h2 id="blocks-title" className="blocks-title">카드를 글로 쓰면</h2>
          <div className="blocks"><Blocks blocks={toBlocks(level, plan)} /></div>
          <button type="button" className="big-button go-button blocks-close" onClick={close}>좋아!</button>
        </div>
      </dialog>
      {children}
    </div>
  );
}
