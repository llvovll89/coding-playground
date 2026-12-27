import { useRef, useState, type ChangeEvent } from 'react';
import { readBackup, writeBackup } from '../core/backup';
import { progressStore, useProgress, type Progress } from '../core/progress';
import { dayKey } from '../core/stamps';

/** 어른 화면의 기록 옮기기. 서버가 없어서 파일로 주고받는다. */
export function Backup() {
  const progress = useProgress();
  const file = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<Progress | null>(null);
  const [message, setMessage] = useState('');

  function save() {
    const url = URL.createObjectURL(new Blob([writeBackup(progress)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `꼬마코딩-기록-${dayKey()}.json`;
    link.click();
    // 바로 지우면 내려받기를 시작하지 못하는 브라우저가 있다.
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    setFound(null);
    setMessage('파일을 저장했습니다. 다른 기기에서 이 파일을 불러오세요.');
  }

  async function pick(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    const read = readBackup(await picked.text().catch(() => ''));
    setFound(read);
    setMessage(read ? '' : '꼬마 코딩에서 저장한 기록 파일이 아닙니다.');
  }

  function replace(next: Progress) {
    const before = progress;
    // 손가락인지 마우스인지는 기기마다 다르므로 이 기기의 것을 그대로 쓴다.
    const saved = progressStore.set({ ...next, input: before.input ?? next.input });
    if (!saved) progressStore.set(before);
    setFound(null);
    setMessage(saved ? '기록을 불러왔습니다.' : '이 기기에 저장할 자리가 모자라서 불러오지 못했습니다. 지금 기록은 그대로입니다.');
  }

  return (
    <>
      <p>다른 기기로 옮기려면 파일로 저장한 뒤 그 기기의 어른 화면에서 불러오세요. 이름과 사진도 들어 있으니 가족끼리만 주고받으세요.</p>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={pick} />
      {found ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="basis-full">별 {found.done.length}개, 도장 {found.stamps.length}개가 든 기록입니다. 이 기기의 지금 기록(별 {progress.done.length}개, 도장 {progress.stamps.length}개)은 지워지고 바뀝니다.</p>
          <button type="button" className="plain-button danger" onClick={() => replace(found)}>바꾸기</button>
          <button type="button" className="plain-button" onClick={() => setFound(null)}>그대로 두기</button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="plain-button" onClick={save}>파일로 저장</button>
          <button type="button" className="plain-button" onClick={() => file.current?.click()}>파일 불러오기</button>
        </div>
      )}
      <p role="status">{message}</p>
    </>
  );
}
