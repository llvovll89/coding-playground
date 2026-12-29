import { notesOf, type Code } from '../core/code';
import { usePopup } from '../popup';

/** 코딩을 모르는 어른이 옆에서 설명할 수 있게, 지금 보이는 코드를 풀어 준다. */
export function CodeNotes({ code, disabled }: { code: Code; disabled: boolean }) {
  const { dialog, open, close } = usePopup();
  const loop = code.some(({ times }) => times !== null);
  return <>
    <button type="button" className="chip" disabled={disabled} onClick={open}>어른 설명</button>
    <dialog ref={dialog} className="picker code-notes" aria-labelledby="notes-title" onClick={event => { if (event.target === dialog.current) close(); }}>
      <div className="grid gap-3 p-5">
        <h2 id="notes-title" className="blocks-title">어른께: 이렇게 말해 주세요</h2>
        <p>코드는 컴퓨터에게 시킬 일을 적은 글입니다. 코드 옆의 우리말을 그대로 읽어 주시면 됩니다.</p>
        <dl>{notesOf(code).map(note => <div key={note.code}><dt>{note.code}</dt><dd>{note.what}</dd></div>)}</dl>
        <p><b>이렇게 물어보세요</b><br />{loop ? '“숫자를 바꾸면 지렁이가 어디까지 갈까?”' : '“이 글자를 바꾸면 지렁이가 어디로 갈까?”'} 먼저 맞혀 보고 나서 실행을 누르면 더 재미있습니다. 마음껏 바꿔도 모은 별은 그대로입니다.</p>
        <p><b>진짜 코드인가요?</b><br />네. 어른들이 실제로 쓰는 ‘파이썬’이라는 언어입니다. ‘오른쪽’ 같은 명령의 이름만 이 앱에서 우리말로 붙였습니다. 외우거나 따라 칠 필요는 없습니다.</p>
        <button type="button" className="big-button go-button blocks-close" onClick={close}>알겠어요</button>
      </div>
    </dialog>
  </>;
}
