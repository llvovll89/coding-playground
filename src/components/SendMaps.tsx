import { useState } from 'react';
import { readFace, readMap } from '../core/custom';
import { useProgress } from '../core/progress';
import { hrefFor } from '../route';
import { MiniMap } from './MiniMap';

/** 어른 화면에서 아이가 만든 길을 보낸다. 길이 주소에 다 들어 있어서 주소만 보내면 받는 쪽에서 바로 열린다. */
export function SendMaps() {
  const { maps } = useProgress();
  const [message, setMessage] = useState('');
  if (!maps.length) return null;

  async function send(id: string) {
    const url = new URL(hrefFor(id), window.location.href).href;
    setMessage('');
    if ('share' in navigator) {
      try { await navigator.share({ title: '꼬마 코딩', text: '아이가 만든 길이에요. 풀어 보세요!', url }); return; } catch (error) {
        // 보내기 창을 그냥 닫았거나(Abort), 창이 뜨는 사이에 한 번 더 누른 것(InvalidState)은 실패가 아니다.
        if (['AbortError', 'InvalidStateError'].includes((error as Error).name)) return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage('주소를 복사했습니다. 메신저에 붙여 넣으세요.');
    } catch {
      // https가 아니면 바로 복사할 수 없어서, 주소를 보여 주고 직접 복사하게 한다.
      setMessage(`이 주소를 복사해서 보내세요. ${url}`);
    }
  }

  return (
    <section>
      <h2>만든 길 보내기</h2>
      <p>아이가 만든 길을 가족이나 친구에게 보내 풀어 보게 할 수 있습니다. 보낼 길을 누르세요. 길의 모양이 담긴 주소만 나가고, 이름이나 사진은 들어가지 않습니다.</p>
      <div className="my-maps">
        {maps.map((map, i) => <button key={map} type="button" aria-label={`내가 만든 길 ${maps.length - i} 보내기`} onClick={() => send(map)}><MiniMap rows={readMap(map)!} face={readFace(map)} /></button>)}
      </div>
      <p role="status" className="break-all">{message}</p>
    </section>
  );
}
