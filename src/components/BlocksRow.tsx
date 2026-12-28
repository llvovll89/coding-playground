import { useRef, type ReactNode } from 'react';
import { TextAlignLeftIcon } from '@phosphor-icons/react/dist/icons/TextAlignLeft';
import { playSound } from '../audio/sound';
import { toBlocks, type Block } from '../core/blocks';
import type { Level } from '../core/levels';
import type { Plan } from '../core/repeat';

const Blocks = ({ blocks }: { blocks: readonly Block[] }) => (
  <ul>{blocks.map(({ kind, text, inside }, i) => <li key={i} className={`block block-${kind}`}><span>{text}</span>{inside && <Blocks blocks={inside} />}</li>)}</ul>
);

/** Safari 15.3까지는 창(dialog)이 없어서, 닫아 둔 글이 화면에 그대로 나온다. */
const CAN_OPEN = 'HTMLDialogElement' in window;

/** 푼 뒤에 놓은 카드를 엔트리·스크래치 같은 글로 보여 준다. 옆에 둘 '다음' 단추를 children으로 받는다. */
export function BlocksRow({ level, plan, children }: { level: Level; plan: Plan; children: ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  /** 창을 열거나 닫은 때. 두 번 누르면 둘째 누름이 창 바깥이나 창 뒤의 '다음'에 닿는다. */
  const changedAt = useRef(-Infinity);
  const tooSoon = () => performance.now() - changedAt.current < 600;
  function close() {
    if (tooSoon()) return;
    changedAt.current = performance.now();
    dialog.current?.close();
  }
  if (!CAN_OPEN) return <div className="flex">{children}</div>;
  return (
    <div className="flex gap-2" onClickCapture={event => { if (!dialog.current?.open && tooSoon()) { event.preventDefault(); event.stopPropagation(); } }}>
      {/* 창을 열면 아래의 단추로 초점이 가면서 내려가 있다. 첫 줄부터 읽도록 맨 위로 올린다. */}
      <button type="button" className="big-button blocks-button" onClick={() => { playSound('pop'); changedAt.current = performance.now(); dialog.current?.showModal(); dialog.current?.scrollTo(0, 0); }}><TextAlignLeftIcon weight="bold" aria-hidden="true" />글로 보기</button>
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
