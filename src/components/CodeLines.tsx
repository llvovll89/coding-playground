import { useEffect, useRef, type CSSProperties } from 'react';
import { countingLoop, isChangeable, meaningOf, partsOf, type Code, type CodeLine, type CodeStep } from '../core/code';
import { CodeMark } from './CodeMark';

interface Props {
  code: Code;
  /** 지금 하는 일. 실행하지 않았으면 null. */
  now: CodeStep | null;
  running: boolean;
  /** 지금 하는 줄에서 부딪혀 끝났다. */
  crashed: boolean;
  /** 있으면 색깔 글자를 눌러 고칠 수 있다. */
  onChange?: (line: number) => void;
  /** 채워야 하는 줄. 무엇이 들어갈지 드러나지 않게 가린다. */
  blank?: number | null;
  /** 채운 줄. 어디에 넣었는지 테두리로 알려 준다. */
  filled?: number | null;
  /** 여기를 고치라고 짚어 준다. */
  hinted?: number | null;
  /** 코드를 쓰는 중이면 다음 줄이 놓일 깊이(꽉 찼으면 null)와, 다 보이지 않을 때 보여 줄 줄. */
  writing?: { depth: number | null; line: number };
}

const colorOf = (line: CodeLine) => (line.kind === 'loop' ? 'card-times' : line.kind === 'act' ? `card-${line.card}` : line.kind === 'go' || line.kind === 'look' ? `card-${line.dir}` : '');

/** 빈칸이 있는 줄의 뜻 자리에 적는 말. */
const ASK: Partial<Record<CodeLine['kind'], string>> = { act: '무엇을 할까?', loop: '몇 번일까?', go: '어디로 갈까?', look: '어느 쪽일까?', if: '어느 꽃일까?' };

/** 코드 한 줄마다 어느 카드인지와 우리말 뜻을 붙여 보여 준다. 실행하면 지금 하는 줄이 빛난다. */
export function CodeLines({ code, now, running, crashed, onChange, blank = null, filled = null, hinted = null, writing }: Props) {
  // 낮은 화면에서는 코드가 다 보이지 않으므로, 지금 하는 줄이나 짚어 주는 줄, 채울 줄을 따라간다. 멈춘 뒤에는 끝난 줄보다 짚어 주는 줄이 먼저다.
  // 끝나면 안내 말이 길어져 코드 칸이 줄기도 하므로, 같은 줄이어도 다시 맞춘다.
  const list = useRef<HTMLOListElement>(null);
  const editing = writing && !now ? writing : null;
  const follow = running && now ? now.line : editing?.line ?? hinted ?? now?.line ?? blank ?? filled;
  // writing은 누를 때마다 새것이라, 안내 말이 길어져 코드 칸이 줄어도 다시 맞춘다.
  useEffect(() => {
    const show = (line: number) => list.current?.children[line]?.scrollIntoView({ block: 'nearest' });
    if (follow !== null) show(follow);
    // 반짝이는 값을 고치면 다음 줄이 반짝인다. 잇달아 누르던 손이 다른 줄에 닿지 않게, 멈춘 뒤에 보여 준다.
    if (!writing || hinted === null || hinted === follow) return;
    const later = setTimeout(() => show(hinted), 1200);
    return () => clearTimeout(later);
  }, [follow, running, writing, hinted]);
  const counting = running && now ? countingLoop(code, now) : null;
  return (
    <ol className="code" ref={list} aria-label="진짜 코드">
      {code.map((line, i) => {
        const { before, value, after } = partsOf(line);
        const around = !!now?.around.includes(i);
        const empty = blank === i;
        return (
          <li key={i} className={now?.line === i ? `now ${crashed ? 'crashed' : ''}` : around ? 'around' : ''} style={{ '--depth': line.depth } as CSSProperties}>
            {/* 줄 번호 대신 카드를 둔다. 어느 카드를 글로 쓴 줄인지가 먼저 보여야 한다. */}
            {empty ? <i className="code-card code-empty" aria-hidden="true">?</i> : <CodeMark line={line} />}
            <code>
              {before}
              {empty ? <b className="code-blank" role="img" aria-label="빈칸">?</b>
                : filled === i ? <b className={`code-filled ${colorOf(line)}`}>{value}</b>
                  : value && onChange && isChangeable(line) ? <button type="button" className={`code-part ${colorOf(line)} ${hinted === i ? 'hinted' : ''}`} aria-label={line.kind === 'loop' ? `${value}번, 눌러서 횟수 바꾸기` : `${value}, 눌러서 ${line.kind === 'act' ? '명령' : '방향'} 바꾸기`} disabled={running} onClick={() => onChange(i)}><b>{value}</b></button>
                    : value && isChangeable(line) ? <b className={`code-word ${colorOf(line)}`}>{value}</b> : value}
              {after}
            </code>
            <span className="code-mean">{empty ? ASK[line.kind] : counting === i ? `${value}번 중 ${now?.nth}번째` : meaningOf(line)}</span>
          </li>
        );
      })}
      {writing && writing.depth !== null && <li className="code-next" style={{ '--depth': writing.depth } as CSSProperties}><i className="code-card" aria-hidden="true" /><code><span>여기에 놓여요</span></code></li>}
    </ol>
  );
}
