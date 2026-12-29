import { ArrowFatRightIcon } from '@phosphor-icons/react/dist/icons/ArrowFatRight';
import type { CardPage, StoryPage } from '../core/code';
import { CardFace } from './CommandCard';

/** 카드 한 장이 코드 한 줄이 되는 모습. 이름과 괄호가 저마다 무슨 뜻인지 바로 아래에 적는다. */
function CardToCode({ card, parts }: CardPage) {
  return (
    <div className="story card-story">
      <span className={`card card-${card}`}><CardFace card={card} wide /></span>
      <ArrowFatRightIcon className="story-arrow" weight="fill" aria-hidden="true" />
      <dl>
        {parts.map(({ code, what, plain }) => <div key={code} className={plain ? undefined : `card-${card}`}><dt>{code}</dt><dd>{what}</dd></div>)}
      </dl>
    </div>
  );
}

/** 코드를 처음 보는 아이와, 옆에서 읽어 줄 어른에게 코드가 무엇인지 그림으로 풀어 준다. */
export function CodeStory({ page }: { page: StoryPage }) {
  if ('parts' in page) return <CardToCode {...page} />;
  if ('ask' in page) return (
    <div className="story adult-story">
      <p><b>외울 것은 없습니다.</b> 코드 옆에 적힌 말을 그대로 읽어 주시면 됩니다.</p>
      <p><b>이렇게 물어보세요.</b> {page.ask} 먼저 맞혀 보고 나서 실행을 누르면 더 재미있습니다. 마음껏 바꿔도 모은 별은 그대로입니다.</p>
      <p><b>‘파이썬’이라는 진짜 언어입니다.</b> ‘오른쪽’ 같은 명령은 이 앱에서 이름을 지었습니다. 앱 속의 실제 코드는 더 길지만 하는 일은 같습니다.</p>
    </div>
  );
  return <ol className="story row-story">{page.rows.map(({ code, what }) => <li key={code} className={code.startsWith(' ') ? 'inside' : undefined}><code>{code}</code><span>{what}</span></li>)}</ol>;
}
