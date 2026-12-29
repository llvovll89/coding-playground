import { useState } from 'react';
import { useProgress } from '../core/progress';
import { download } from '../download';
import { pictureFile } from '../pictureFile';
import { MiniPicture } from './MiniPicture';

/** 어른 화면에서 아이가 색칠한 그림을 사진으로 보내거나 저장한다. */
export function SendPictures() {
  const { pictures } = useProgress();
  const [picked, setPicked] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  if (!pictures.length) return null;
  // 다른 탭에서 기록을 지웠으면 고른 그림도 없어진다.
  const picture = picked !== null && pictures.includes(picked) ? picked : pictures[0];

  async function save() {
    try {
      const file = await pictureFile(picture);
      download(file, file.name);
      setMessage('사진으로 저장했습니다.');
    } catch { setMessage('사진으로 만들지 못했습니다.'); }
  }
  async function send() {
    setMessage('');
    try {
      const files = [await pictureFile(picture)];
      if (!navigator.canShare({ files })) { await save(); return; }
      await navigator.share({ files });
    } catch (error) {
      // 보내기 창을 그냥 닫았거나(Abort), 창이 뜨는 사이에 한 번 더 누른 것(InvalidState)은 실패가 아니다.
      if (!['AbortError', 'InvalidStateError'].includes((error as Error).name)) await save();
    }
  }

  return (
    <section>
      <h2>색칠한 그림 보내기</h2>
      <p>아이가 그림책에 넣은 그림을 사진으로 만들어 보내거나 저장합니다. 고른 그림만 나가고, 이름은 들어가지 않습니다.</p>
      <div className="pictures w-full" role="group" aria-label="보낼 그림 고르기">
        {pictures.map((cells, i) => <button key={cells} type="button" aria-label={`그림 ${pictures.length - i}`} aria-pressed={cells === picture} onClick={() => { setPicked(cells); setMessage(''); }}><MiniPicture cells={cells} /></button>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {'canShare' in navigator && <button type="button" className="plain-button" onClick={send}>그림 보내기</button>}
        <button type="button" className="plain-button" onClick={save}>사진으로 저장</button>
      </div>
      <p role="status">{message}</p>
    </section>
  );
}
