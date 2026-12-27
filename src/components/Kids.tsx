import { useState, type FormEvent } from 'react';
import { kidName, kidsStore, MAX_KIDS, nameProblem, useKids } from '../core/kids';
import { NAME_MAX, progressStore, useProgress, type Progress } from '../core/progress';
import { changePlayer } from '../rest';
import { KidFace } from './Character';

/** 어른 화면에서 한 기기를 같이 쓰는 아이를 더하고 지운다. 차례를 바꾸는 것은 아이가 홈의 캐릭터 단추에서 한다. */
export function Kids() {
  const progress = useProgress();
  const kids = useKids();
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  // 자리(번호)로 기억하면 다른 탭에서 한 명을 지웠을 때 엉뚱한 아이를 가리킨다. 목록이 바뀌면 묻던 것을 거둔다.
  const [asked, setAsked] = useState<Progress | null>(null);
  const removing = asked ? kids.indexOf(asked) : -1;
  const twins = kids.some(kid => kid.name.trim() === progress.name.trim());
  const full = kids.length + 1 >= MAX_KIDS;

  function add(event: FormEvent) {
    event.preventDefault();
    const next = name.trim();
    const problem = nameProblem(next, [progress, ...kids]);
    if (problem) { setMessage(problem === 'empty' ? '새 아이의 이름을 적어 주세요.' : '같은 이름의 아이가 이미 있습니다.'); return; }
    changePlayer();
    const saved = kidsStore.add(next);
    if (saved) setName('');
    setMessage(saved ? `${next}의 기록을 새로 만들었습니다. 지금부터 ${next}의 차례입니다.` : '이 기기에 저장할 자리가 모자라서 만들지 못했습니다.');
  }

  function remove(index: number) {
    const gone = kidName(kids[index]);
    setMessage(kidsStore.remove(index) ? `${gone}의 기록을 지웠습니다.` : '지우지 못했습니다. 다시 해 보세요.');
    setAsked(null);
  }

  return (
    <section>
      <h2>함께 쓰는 아이</h2>
      <p>형제나 친구가 한 기기를 같이 쓰면 아이마다 별과 도장을 따로 모읍니다. {MAX_KIDS}명까지 만들 수 있고, 차례는 홈 화면의 캐릭터 단추에서 아이가 바꿉니다. 위의 설정은 모든 아이에게 같고, “모든 문제 열기”만 아이마다 따로입니다.</p>
      <label className="setting">지금 노는 아이
        <input className="name-box" value={progress.name} maxLength={NAME_MAX} placeholder="이름" autoComplete="off" onChange={event => progressStore.set({ name: event.target.value })} />
      </label>
      {twins && <p>이름이 같거나 없는 아이가 있습니다. 차례를 고를 때 헷갈리지 않게 서로 다르게 적어 주세요.</p>}
      {kids.length > 0 && (
        <ul className="kid-list">{kids.map((kid, i) => (
          <li key={i}>
            <KidFace kid={kid} className="size-11" />
            <span className="mr-auto"><b>{kidName(kid)}</b> 별 {kid.done.length}개</span>
            {removing === i ? <>
              <button type="button" className="plain-button danger" onClick={() => remove(i)}>지우기</button>
              <button type="button" className="plain-button" onClick={() => setAsked(null)}>그대로 두기</button>
            </> : <button type="button" className="plain-button" aria-label={`${kidName(kid)} 기록 지우기`} onClick={() => setAsked(kid)}>지우기</button>}
          </li>
        ))}</ul>
      )}
      {removing >= 0 && <p>{kidName(kids[removing])}의 별과 도장, 사진, 만든 길이 모두 지워집니다. 되돌릴 수 없습니다.</p>}
      {full ? <p>{MAX_KIDS}명이 모두 찼습니다.</p> : (
        <form className="flex flex-wrap items-center gap-2" onSubmit={add}>
          <input className="name-box" aria-label="새 아이 이름" value={name} maxLength={NAME_MAX} placeholder="새 아이 이름" autoComplete="off" onChange={event => setName(event.target.value)} />
          <button type="submit" className="plain-button">아이 더하기</button>
        </form>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
