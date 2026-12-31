import { useLayoutEffect, useState } from 'react';
import { Backup } from '../components/Backup';
import { Kids } from '../components/Kids';
import { News } from '../components/News';
import { SendMaps } from '../components/SendMaps';
import { SendPictures } from '../components/SendPictures';
import { TopBar } from '../components/Chrome';
import { useSkyBar } from '../components/Scene';
import { levelName, levelsOf, STAGES, stageOf, type Level, type Stage } from '../core/levels';
import { SPEEDS, type Speed } from '../core/pace';
import { MAX_PICTURES } from '../core/picture';
import { QUIZ_OPENS_AFTER, QUIZZES } from '../core/quiz';
import { WRITES } from '../core/write';
import { REST_CHOICES } from '../core/rest';
import { DAILY_GOAL } from '../core/stamps';
import { kidName, useKids } from '../core/kids';
import { useInstall } from '../pwa';
import { PAPER } from '../route';
import { EMPTY, MAKE_OPENS_AFTER, STUCK, progressStore, starsIn, stuckLevels, useProgress } from '../core/progress';

const GUIDE = [
  { name: '친해지기', what: '누르기와 끌기를 익힙니다. 마우스를 고르면 움직이기, 클릭, 화살표 키도 연습합니다.', ask: '이미 익숙하면 건너뛰어도 됩니다.' },
  { name: '그림 설명', what: '새 단계를 처음 열면 지렁이가 무엇을 배우는지 두세 장으로 먼저 보여 줍니다. 지도나 문제 화면의 책 단추를 누르면 다시 볼 수 있습니다.', ask: '넘기기 전에 “지렁이가 왜 저리로 갔을까?” 하고 물어보세요.' },
  { name: '순서', what: '명령을 차례로 놓으면 그대로 실행된다는 것을 배웁니다.', ask: '출발을 누르기 전에 “어디로 갈 것 같아?” 하고 물어보세요.' },
  { name: '맞혀 보기', what: `놓인 카드를 읽고 지렁이가 도착할 칸에 별을 놓습니다. 순서 문제를 ${stageOf('guess').opens?.stars}개 풀면 열립니다.`, ask: '손가락으로 한 칸씩 짚으며 카드를 소리 내어 읽게 하세요. 틀리면 지렁이가 지나간 길을 같이 되짚어 보세요.' },
  { name: '사과 모으기', what: `사과를 모두 먹어야 별을 먹을 수 있습니다. 어느 것부터 갈지 순서를 궁리합니다. 맞혀 보기를 ${stageOf('apple').opens?.stars}개 풀면 열립니다.`, ask: '“어느 사과부터 먹을까?” 하고 먼저 계획을 말하게 하세요.' },
  { name: '고치기', what: `틀린 곳을 찾아 고칩니다. 순서 문제를 ${stageOf('fix').opens?.stars}개 풀면 열립니다.`, ask: '답을 알려 주기보다 “어디까지는 맞았어?” 하고 물어보세요.' },
  { name: '반복', what: `같은 움직임을 묶어서 짧게 줄입니다. 앞의 네 문제는 카드 한 장을, 뒤의 네 문제는 카드 묶음을 되풀이합니다. 고치기 문제를 ${stageOf('loop').opens?.stars}개 풀면 열립니다.`, ask: '“어떤 게 자꾸 나와?” 하고 규칙을 말로 해 보게 하세요.' },
  { name: '그리기', what: `반복 카드로 ㄱ, ㄴ, ㄷ 같은 글자와 그림을 그립니다. 반복 문제를 ${stageOf('draw').opens?.stars}개 풀면 열립니다.`, ask: '먼저 손가락으로 글자를 쓰면서 몇 칸씩 가는지 같이 세어 보세요.' },
  { name: '만약에', what: `꽃을 만날 때마다 정해 둔 대로 방향을 바꿉니다. 코딩의 “만약 ~라면”에 해당합니다. 반복 문제를 ${stageOf('rule').opens?.stars}개 풀면 열립니다.`, ask: '“빨간 꽃을 만나면 어떻게 하기로 했지?” 하고 약속을 말로 해 보게 하세요. 어려워하면 몇 달 뒤에 다시 해도 됩니다.' },
  { name: '내 카드', what: `카드 여러 장을 묶어 나만의 카드로 만들고 여러 번 씁니다. 코딩의 ‘함수’입니다. 앞의 네 문제는 정해진 내 카드를 쓰고, 뒤의 네 문제는 속을 직접 채웁니다. 반복 문제를 ${stageOf('card').opens?.stars}개 풀면 열립니다.`, ask: '“양치하기”처럼 여러 동작에 이름 하나를 붙인 말을 같이 찾아보세요.' },
  { name: '돌기', what: `“앞으로, 왼쪽 돌기, 오른쪽 돌기”로 갑니다. 화면이 아니라 지렁이가 보는 쪽이 기준이라 엔트리나 스크래치로 넘어갈 때 도움이 됩니다. 내 카드 문제를 ${stageOf('turn').opens?.stars}개 풀면 열립니다.`, ask: '지렁이가 아래를 보면 왼쪽과 오른쪽이 바뀌어 보입니다. 헷갈려하면 아이가 일어서서 지렁이처럼 직접 돌아 보게 하세요.' },
  { name: '빙글빙글', what: `앞으로와 돌기를 묶어 여러 번 되풀이합니다. “두 칸 가고 돌기”를 네 번 하면 네모가 됩니다. 엔트리나 스크래치에서 도형을 그릴 때 쓰는 방법과 같습니다. 돌기 문제를 ${stageOf('spin').opens?.stars}개 풀면 열립니다.`, ask: '방 안에서 “두 걸음 가고 돌기”를 네 번 해 보게 하세요. 제자리로 돌아오면 네모를 그린 것입니다.' },
  { name: '끝까지', what: `횟수를 정하지 않고 별에 닿을 때까지 카드 묶음을 되풀이합니다. 엔트리와 스크래치의 “~까지 반복하기”에 해당합니다. 별에 못 닿고 같은 길만 돌면 지렁이가 알려 줍니다. 빙글빙글 문제를 ${stageOf('until').opens?.stars}개 풀면 열립니다.`, ask: '“계단 한 칸만 카드로 만들어 볼까?” 하고 되풀이되는 한 조각을 찾게 하세요.' },
  { name: '길 찾기', what: `“막히면 왼쪽, 막히면 오른쪽” 카드를 씁니다. 앞이 막혔을 때만 돌고, 길이 있으면 그냥 지나갑니다. 로봇 청소기가 길을 찾는 방법과 같습니다. 끝까지 문제를 ${stageOf('sense').opens?.stars}개 풀면 열립니다.`, ask: '눈을 가리고 벽에 닿으면 도는 놀이를 같이 해 보세요. “지금 앞이 막혔어?” 하고 물어보면 카드가 언제 움직이는지 알게 됩니다.' },
  { name: '한 칸씩', what: '출발한 뒤 노란 “한 칸씩” 단추를 누르면 지렁이가 멈춰 서고, 누를 때마다 한 걸음만 갑니다.', ask: '틀렸을 때 “어느 카드까지 맞았는지 한 칸씩 보자” 하고 써 보세요.' },
  { name: '보여 줘', what: '같은 문제를 네 번 틀리면 오른쪽 위에 전구가 나옵니다. 누르면 지렁이가 푸는 모습을 한 번 보여 주고 카드를 비웁니다. 직접 풀어야 별을 받습니다.', ask: '보고 난 뒤 “지렁이가 어떻게 했지?” 하고 말로 먼저 해 보게 하세요.' },
  { name: '진짜 코드', what: '맞혀 보기를 뺀 모든 단계에서 문제를 풀고 나서 “진짜 코드”를 누르면, 놓은 카드가 어른들이 실제로 쓰는 ‘파이썬’ 코드로 나옵니다. 처음 열면 카드가 어떻게 코드가 되는지 그림으로 먼저 보여 줍니다. 줄마다 옆에 우리말 뜻이 있고, 실행을 누르면 지금 하는 줄이 빛납니다. 색깔 글자를 누르면 숫자나 방향, 명령이 바뀝니다. 별이나 기록은 그대로입니다.', ask: '코딩을 몰라도 됩니다. 옆에 적힌 우리말을 읽어 주고 “숫자를 바꾸면 어디까지 갈까?” 하고 물어보세요. 설명은 그 화면의 “이게 뭐야?”를 누르면 다시 볼 수 있습니다.' },
  { name: '코드 풀기', what: `카드 없이 코드를 읽고 푸는 문제입니다. 빈칸에 들어갈 것을 고르고, 틀린 줄을 찾아 고치고, 지렁이가 어디까지 갈지 맞힙니다. 놀이방에 있고, 순서, 반복, 만약에, 내 카드와 돌기부터 길 찾기까지의 별을 저마다 ${QUIZ_OPENS_AFTER}개 모으면 그 단계의 코드 문제가 열립니다.`, ask: '실행을 누르기 전에 코드를 한 줄씩 소리 내어 읽으며 손가락으로 길을 따라가 보게 하세요.' },
  { name: '코드 만들기', what: `빈 화면에 코드를 한 줄씩 놓아 처음부터 쓰는 문제입니다. for를 놓으면 다음 줄이 안으로 들어가고, “밖으로”를 누르면 되풀이 밖에 놓입니다. 예시 답과 달라도 별까지 가면 맞습니다. “코드 풀기” 목록 맨 아래에 있고, 반복 별을 ${QUIZ_OPENS_AFTER}개 모으면 열립니다.`, ask: '“이 줄은 몇 번 할까?”, “한 번만 할 일은 안에 놓을까, 밖에 놓을까?” 하고 물어봐 주세요.' },
  { name: '코딩 찾기', what: `세탁기, 신호등, 자동문, 전자레인지, 로봇 청소기를 눌러 움직이면 그 속의 코드가 한 줄씩 빛납니다. 진짜 물건 속의 코드는 훨씬 길지만 생각하는 방법은 같습니다. 순서 문제를 ${MAKE_OPENS_AFTER}개 풀면 “놀이방”에서 열 수 있습니다.`, ask: '집에 있는 물건을 가리키며 “이건 언제 움직일까? 무엇을 되풀이할까?” 하고 물어보세요. 엘리베이터나 밥솥도 좋습니다.' },
  { name: '컴퓨터 말', what: `컴퓨터가 쓰는 0과 1(비트)부터 바이트, 글자와 그림이 저장되는 방법, KB·MB·GB, 코딩 언어까지 여섯 장으로 보여 줍니다. 파이썬, 자바스크립트, 자바, C, C++로 똑같이 “안녕!”을 쓰는 코드를 견주어 볼 수 있고, 줄마다 우리말 뜻이 있습니다. 문제가 아니라서 별이나 기록은 없습니다. 순서 문제를 ${MAKE_OPENS_AFTER}개 풀면 “놀이방”에서 열 수 있습니다.`, ask: '외우게 하지 않아도 됩니다. 방의 불을 켜고 끄며 “지금은 1일까, 0일까?” 하고 물어보세요. 한글이 세 바이트인 것은 요즘 가장 많이 쓰는 저장 방법(UTF-8)을 따른 것입니다. 킬로바이트를 1,000이 아니라 1,024바이트로 세는 곳도 있습니다.' },
  { name: '내 게임', what: `“화면을 누르면”, “사과에 닿으면”, “돌에 닿으면” 할 일을 점프, 커지기, 작아지기, 노래, 별 받기, 끝내기에서 골라 게임을 만들고 바로 놉니다. 노는 동안 규칙이 한 줄씩 코드로 보이고, 일이 생긴 줄이 빛납니다. 무슨 일이 생기면 시작하는 것을 코딩에서는 ‘이벤트’라고 하며, 거의 모든 앱과 게임이 이렇게 움직입니다. 정답이 없고, 고른 규칙은 저장됩니다. 순서 문제를 ${MAKE_OPENS_AFTER}개 풀면 “놀이방”에서 열 수 있습니다.`, ask: '“돌에 닿으면 별을 받게 하면 어떤 게임이 될까?” 하고 엉뚱한 규칙도 넣어 보게 하세요. 아이가 만든 게임을 어른이 한 판 해 주면 가장 좋아합니다.' },
  { name: '글로 보기', what: '내 길과 깜짝 문제에서는 문제를 풀고 나서 “글로 보기”를 누르면, 놓은 카드가 “별에 닿을 때까지 되풀이하기”처럼 글로 나옵니다. 엔트리와 스크래치의 블록이 이렇게 생겼습니다.', ask: '한 줄씩 소리 내어 읽으면서 어느 카드인지 짚어 보게 하세요. 아직 글이 어려우면 건너뛰어도 됩니다.' },
  { name: '노래하는 카드', what: '방향마다 음이 달라서, 출발하면 놓은 순서가 멜로디로 들립니다.', ask: '눈을 감고 듣고 “방금 어느 카드였을까?” 하고 맞혀 봐도 재미있습니다.' },
  { name: '쉬는 시간', what: '정한 시간만큼 놀면 문제와 문제 사이에 쉬는 화면이 나옵니다. 20초 동안 별 열 개가 다 뜨면 다시 놀 수 있습니다. 5분 넘게 손대지 않았으면 쉰 것으로 보고 처음부터 셉니다. 위의 설정에서 시간을 바꾸거나 끌 수 있습니다.', ask: '같이 창밖을 보면서 무엇이 보이는지 말해 보세요. 그만하기로 했다면 이때가 멈추기 좋습니다.' },
  { name: '오늘의 놀이', what: `전에 푼 문제, 새 문제, 깜짝 문제를 날마다 하나씩 골라 줍니다. 여러 번 틀렸던 문제가 하루걸러 다시 나옵니다. 순서 문제를 ${MAKE_OPENS_AFTER}개 풀면 홈 아래에 “놀이방” 단추가 생기고, 그 안에 “오늘 놀이”가 있습니다.`, ask: '무엇을 할지 고르기 어려워하면 이것만 해도 충분합니다.' },
  { name: '깜짝 문제', what: `풀 때마다 새 길이 나오고 조금씩 멀어지며, 여섯 번째부터 사과도 나옵니다. 반복, 돌기, 빙글빙글, 끝까지, 길 찾기 단계를 다 풀면 그 카드를 쓰는 문제도 섞여 나옵니다. 순서 문제를 ${MAKE_OPENS_AFTER}개 풀면 열립니다.`, ask: '끝이 없으니 “도장 받을 때까지만 하자”처럼 미리 정하고 시작하세요.' },
  { name: '둘이서', what: `한 사람은 별, 한 사람은 사과가 되어 카드를 한 장씩 번갈아 놓습니다. 순서 문제를 ${MAKE_OPENS_AFTER}개 풀면 열립니다.`, ask: '“왜 그 카드를 놓았어?” 하고 서로 물어보세요. 어른이 가끔 틀려 주면 아이가 고치며 배웁니다.' },
  { name: '내 길 만들기', what: `직접 길을 그려 문제를 냅니다. 순서 문제를 ${MAKE_OPENS_AFTER}개 풀면 열리고, 스스로 풀어 낸 길만 저장됩니다. 길 찾기 단계를 다 풀면 “막히면” 카드로 푸는 길도 만들 수 있습니다.`, ask: '아이가 낸 문제를 어른이 풀어 주세요. 일부러 틀리고 고쳐 달라고 해도 좋습니다.' },
  { name: '색칠 놀이', what: `크레용을 고르고 화살표 카드를 놓으면 지렁이가 지나간 칸에 색이 남습니다. 정답이 없어서 틀리는 일도 없습니다. 본보기를 골라 따라 그릴 수도 있고, 그림책에는 최근 그림 ${MAX_PICTURES}장까지 모입니다. 순서 문제를 ${MAKE_OPENS_AFTER}개 풀면 열립니다.`, ask: '“같은 카드로 또 출발하면 어떻게 될까?” 하고 물어보세요. 되풀이하면 무늬가 되는 것을 스스로 찾게 됩니다.' },
];

export function Grownup() {
  useSkyBar('soil');
  const progress = useProgress();
  const stuck = stuckLevels(progress).slice(0, 5);
  // 홈 지도의 맨 아래에서 들어오므로, 그대로 두면 제목과 홈 단추가 화면 위로 벗어난다.
  useLayoutEffect(() => { window.scrollTo(0, 0); }, []);
  const [asking, setAsking] = useState(false);
  const install = useInstall();
  const kids = useKids();
  return (
    <main className="world world-soil"><div className="grownup">
      <TopBar title="어른 화면" />
      <section>
        <h2>어디까지 왔나요</h2>
        <ul className="stage-list">{STAGES.map(({ id, name }) => <li key={id}><span>{name}</span><span>{starsIn(id, progress)} / {levelsOf(id).length}</span></li>)}<li><span>코드 풀기</span><span>{progress.quizzes.length} / {QUIZZES.length}</span></li><li><span>코드 만들기</span><span>{progress.writes.length} / {WRITES.length}</span></li></ul>
        {stuck.length ? <>
          <p>여러 번 틀렸던 문제입니다. 같은 단계에 몰려 있으면 옆에서 한 문제를 같이 풀어 주세요.</p>
          <ul className="stuck-list">{stuck.map(level => <li key={level.id}><b>{levelName(level as Level & { stage: Stage })}</b>: {progress.fails[level.id]}번 틀리고 {progress.done.includes(level.id) ? '풀었어요' : '아직 푸는 중이에요'}</li>)}</ul>
        </> : <p>{STUCK}번 이상 틀린 문제는 아직 없습니다. 생기면 여기에 보여 드립니다.</p>}
      </section>
      <section>
        <h2>설정</h2>
        <label className="setting"><input type="checkbox" checked={!progress.muted} onChange={event => progressStore.set({ muted: !event.target.checked })} />효과음</label>
        <label className="setting"><input type="checkbox" checked={!progress.noRead} onChange={event => progressStore.set({ noRead: !event.target.checked })} />안내를 저절로 읽어 주기</label>
        <label className="setting">지렁이 빠르기
          <select value={progress.speed} onChange={event => progressStore.set({ speed: Number(event.target.value) as Speed })}>
            {SPEEDS.map(speed => <option key={speed} value={speed}>{speed}배{speed === 1 ? ' (보통)' : speed < 1 ? ' (천천히)' : ''}</option>)}
          </select>
        </label>
        <label className="setting">쉬는 시간 알리기
          <select value={progress.restAfter} onChange={event => progressStore.set({ restAfter: Number(event.target.value) })}>
            {REST_CHOICES.map(minutes => <option key={minutes} value={minutes}>{minutes ? `${minutes}분마다` : '끄기'}</option>)}
          </select>
        </label>
        <label className="setting"><input type="checkbox" checked={progress.unlockAll} onChange={event => progressStore.set({ unlockAll: event.target.checked })} />모든 문제 열기</label>
      </section>
      <Kids />
      <News />
      <SendMaps />
      <SendPictures />
      <section>
        <h2>종이로 놀기</h2>
        <p>화면 없이 할 수 있는 활동지입니다. A4 한 장에 길과 오려 쓰는 카드가 들어 있고, 누를 때마다 새 길을 뽑을 수 있습니다.</p>
        <a href={PAPER} className="plain-button">활동지 보기</a>
      </section>
      <section>
        <h2>앱처럼 쓰기</h2>
        <p>홈 화면에 두면 아이콘을 눌러 바로 열 수 있고, 인터넷이 없어도 됩니다.</p>
        {install && <button type="button" className="plain-button" onClick={install}>이 기기에 설치</button>}
        <p><b>아이패드·아이폰</b>: Safari의 공유 단추에서 “홈 화면에 추가”를 누릅니다. 별은 Safari와 따로 저장되니, 먼저 추가하고 그 아이콘으로 시작하세요.</p>
        <p><b>안드로이드·컴퓨터</b>: Chrome 메뉴에서 “홈 화면에 추가”나 “설치”를 누릅니다.</p>
      </section>
      <section>
        <h2>기록</h2>
        <p>별, 도장, 논 시간, 이름, 사진, 만든 길과 게임, 색칠한 그림은 이 기기의 브라우저에만 저장되고 밖으로 보내지 않습니다.</p>
        {kids.length > 0 && <p>파일에는 모든 아이의 기록이 들어가고, “기록 지우기”는 지금 노는 아이({kidName(progress)})의 기록만 지웁니다.</p>}
        <Backup />
        {asking ? (
          <div className="flex flex-wrap items-center gap-2">
            <p className="basis-full">모은 별과 모자, 도장, 논 시간, 상장과 이름, 사진, 만든 길과 게임, 색칠한 그림, 설정이 모두 지워집니다. 되돌릴 수 없습니다.</p>
            <button type="button" className="plain-button danger" onClick={() => { progressStore.set(EMPTY); setAsking(false); }}>모두 지우기</button>
            <button type="button" className="plain-button" onClick={() => setAsking(false)}>그대로 두기</button>
          </div>
        ) : <button type="button" className="plain-button" onClick={() => setAsking(true)}>기록 지우기</button>}
      </section>
      <section>
        <h2>이렇게 해 보세요</h2>
        <p>하루 10~15분, 2~3문제면 충분합니다. 처음 몇 번은 옆에서 같이 해 주세요. 틀려도 점수가 깎이지 않고, 두 번째부터 힌트가 나옵니다.</p>
        {/* 스무 가지를 다 펼치면 휴대폰에서 화면 여덟 장이 넘는다. 궁금한 것만 펼쳐 본다. */}
        <div className="guide">{GUIDE.map(item => <details key={item.name}><summary>{item.name}</summary><p>{item.what} {item.ask}</p></details>)}</div>
        <p>하루에 {DAILY_GOAL}개를 풀면 오늘의 도장을 받습니다. 이미 푼 문제를 다시 풀어도 셉니다. 빠진 날이 있어도 잃는 것은 없으니, 도장을 받으면 쉬게 해 주세요. 도장이 모이면 지렁이 몸 색을 하나씩 고를 수 있습니다.</p>
        <p>한 단계를 모두 풀면 상장을 받습니다. 이름을 써서 종이로 뽑을 수 있고, 지도의 메달을 누르면 다시 볼 수 있습니다. 모든 문제를 풀면 졸업장이 나옵니다.</p>
        <p>모두 풀었다면 ScratchJr나 엔트리로 넘어가기 좋습니다.</p>
      </section>
      <p className="version">꼬마 코딩 {import.meta.env.VITE_VERSION}</p>
    </div></main>
  );
}
