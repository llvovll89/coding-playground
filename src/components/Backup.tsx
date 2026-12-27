import { useRef, useState, type ChangeEvent } from 'react';
import { readBackup, writeBackup, type BackupFile } from '../core/backup';
import { kidName, kidsStore, useKids } from '../core/kids';
import { progressStore, useProgress } from '../core/progress';
import { dayKey } from '../core/stamps';

/** 어른 화면의 기록 옮기기. 서버가 없어서 파일로 주고받는다. */
export function Backup() {
  const progress = useProgress();
  const file = useRef<HTMLInputElement>(null);
  const kids = useKids();
  const [found, setFound] = useState<BackupFile | null>(null);
  const [message, setMessage] = useState('');

  function save() {
    const url = URL.createObjectURL(new Blob([writeBackup(progress, kids)], { type: 'application/json' }));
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

  function replace(file: BackupFile) {
    const before = progress;
    // 손가락인지 마우스인지는 기기마다 다르므로 이 기기의 것을 그대로 쓴다.
    const next = { ...file.progress, input: before.input ?? file.progress.input };
    // 여러 아이가 든 파일이면 이 기기의 아이들을 모두 바꾸고, 한 아이만 든 파일이면 지금 노는 아이만 바꾼다.
    const saved = file.kids.length ? kidsStore.restore(next, file.kids) : progressStore.set(next);
    if (!saved && !file.kids.length) progressStore.set(before);
    setFound(null);
    setMessage(saved ? '기록을 불러왔습니다.' : '이 기기에 저장할 자리가 모자라서 불러오지 못했습니다. 지금 기록은 그대로입니다.');
  }

  return (
    <>
      <p>다른 기기로 옮기려면 파일로 저장한 뒤 그 기기의 어른 화면에서 불러오세요. {kids.length > 0 && '함께 쓰는 아이들의 기록이 모두 한 파일에 들어갑니다. '}이름과 사진도 들어 있으니 가족끼리만 주고받으세요.</p>
      <input ref={file} type="file" accept=".json,application/json" hidden onChange={pick} />
      {found ? (
        <div className="flex flex-wrap items-center gap-2">
          {found.kids.length ? (
            <p className="basis-full">아이 {found.kids.length + 1}명({[found.progress, ...found.kids].map(kid => `${kidName(kid)} 별 ${kid.done.length}개`).join(', ')})의 기록이 든 파일입니다. 이 기기에 있는 {kids.length ? `아이 ${kids.length + 1}명의 기록은 모두` : `지금 기록(별 ${progress.done.length}개, 도장 ${progress.stamps.length}개)은`} 지워지고 바뀝니다.</p>
          ) : (
            <p className="basis-full">별 {found.progress.done.length}개, 도장 {found.progress.stamps.length}개가 든 기록입니다. 이 기기의 지금 기록(별 {progress.done.length}개, 도장 {progress.stamps.length}개)은 지워지고 바뀝니다.{kids.length > 0 && ` 한 아이(${kidName(found.progress)})만 든 파일이라, 지금 노는 아이(${kidName(progress)})의 자리에 들어가고 다른 아이의 기록은 그대로 둡니다.`}{kids.some(kid => kid.name.trim() === found.progress.name.trim()) && ' 이름이 같은 아이가 이미 있으니, 그 아이의 차례로 바꾼 뒤에 불러오는지 확인하세요.'}</p>
          )}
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
