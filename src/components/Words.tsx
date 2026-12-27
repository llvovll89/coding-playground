import { Fragment } from 'react';
import { ArrowFatUpIcon } from '@phosphor-icons/react/dist/icons/ArrowFatUp';
import { BackspaceIcon } from '@phosphor-icons/react/dist/icons/Backspace';
import { PlayIcon } from '@phosphor-icons/react/dist/icons/Play';
import { RepeatIcon } from '@phosphor-icons/react/dist/icons/Repeat';
import type { Dir } from '../core/engine';
import { TURN } from './CommandCard';

const DIR_WORD: Record<string, Dir> = { 위: 'up', 아래: 'down', 왼쪽: 'left', 오른쪽: 'right' };
const BUTTON_WORD = {
  출발: { look: 'word-go', Icon: PlayIcon },
  빼기: { look: 'word-remove', Icon: BackspaceIcon },
  '또!': { look: 'word-again', Icon: RepeatIcon },
};
/** 낱말의 첫머리에서만 찾는다. '바위'의 '위'를 카드로 보면 안 된다. */
const FIND = /(^|\s)(오른쪽|왼쪽|아래|위|출발|빼기|또!)/g;

/** 글이 서툴러도 무엇을 누를지 보이도록, 안내 속의 단추 이름을 그 단추와 같은 색과 그림으로 쓴다. 글자는 그대로라 읽어 주는 말도 같다. */
export function Words({ text }: { text: string }) {
  const parts: { before: string; word: string }[] = [];
  let from = 0;
  for (const found of text.matchAll(FIND)) {
    const at = found.index + found[1].length;
    parts.push({ before: text.slice(from, at), word: found[2] });
    from = at + found[2].length;
  }
  return <>{parts.map(({ before, word }, i) => <Fragment key={i}>{before}<Word word={word} /></Fragment>)}{text.slice(from)}</>;
}

function Word({ word }: { word: string }) {
  const dir = DIR_WORD[word];
  if (dir) return <b className={`word card-${dir}`}><ArrowFatUpIcon weight="fill" style={{ transform: `rotate(${TURN[dir]}deg)` }} aria-hidden="true" />{word}</b>;
  const { look, Icon } = BUTTON_WORD[word as keyof typeof BUTTON_WORD];
  return <b className={`word ${look}`}><Icon weight="fill" aria-hidden="true" />{word}</b>;
}
