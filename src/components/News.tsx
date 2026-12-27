import { useRef, useState } from 'react';
import { lastWeek, minutes } from '../core/log';
import { newsWords } from '../core/news';
import { useProgress } from '../core/progress';
import { useToday } from '../today';

/** 어른 화면의 최근 이레 기록과, 떨어져 있는 가족에게 보낼 소식. */
export function News() {
  const progress = useProgress();
  useToday(); // 날이 바뀌면 다시 그린다.
  const box = useRef<HTMLTextAreaElement>(null);
  const [message, setMessage] = useState('');
  const week = lastWeek(progress.log);
  const most = Math.max(...week.map(({ ms }) => ms), 1);
  const words = newsWords(progress);

  async function copy() {
    try {
      await navigator.clipboard.writeText(words);
      setMessage('복사했습니다. 메신저에 붙여 넣으세요.');
    } catch {
      // https가 아니면 바로 복사할 수 없어서, 글을 골라 두고 직접 복사하게 한다.
      box.current?.focus();
      box.current?.select();
      setMessage('글을 골라 두었습니다. 길게 누르거나 Ctrl+C로 복사하세요.');
    }
  }
  async function share() {
    setMessage('');
    try { await navigator.share({ text: words }); } catch (error) {
      // 보내기 창을 그냥 닫았거나(Abort), 창이 뜨는 사이에 한 번 더 누른 것(InvalidState)은 실패가 아니다.
      if (!['AbortError', 'InvalidStateError'].includes((error as Error).name)) await copy();
    }
  }

  return (
    <section>
      <h2>최근 7일</h2>
      <ul className="week">{week.map(({ day, weekday, ms, solved }) => (
        <li key={day}><b>{weekday}</b><span className="week-bar" aria-hidden="true"><i style={{ width: `${(ms / most) * 100}%` }} /></span><span>{[ms && `${minutes(ms)}분`, solved && `${solved}개`].filter(Boolean).join(', ') || '쉼'}</span></li>
      ))}</ul>
      <p>화면을 누르며 논 시간만 셉니다. 옆에 적힌 수는 그날 푼 횟수입니다.</p>
      <h2>소식 보내기</h2>
      <p>떨어져 있는 가족에게 어디까지 했는지 알려 줄 때 쓰세요. 아래 글만 보내고, 누르기 전에는 아무것도 보내지 않습니다.</p>
      <textarea ref={box} className="news" aria-label="보낼 소식" readOnly value={words} rows={words.split('\n').length + 4} />
      <div className="flex flex-wrap gap-2">
        {'share' in navigator && <button type="button" className="plain-button" onClick={share}>보내기</button>}
        <button type="button" className="plain-button" onClick={copy}>글 복사</button>
      </div>
      <p role="status">{message}</p>
    </section>
  );
}
