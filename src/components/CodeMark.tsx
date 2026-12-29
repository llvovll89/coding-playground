import { ArrowBendUpLeftIcon } from '@phosphor-icons/react/dist/icons/ArrowBendUpLeft';
import { ArrowBendUpRightIcon } from '@phosphor-icons/react/dist/icons/ArrowBendUpRight';
import { ArrowFatUpIcon } from '@phosphor-icons/react/dist/icons/ArrowFatUp';
import { RepeatIcon } from '@phosphor-icons/react/dist/icons/Repeat';
import type { CodeLine } from '../core/code';
import { TURN, Wall } from './CommandCard';
import { FlowerShape } from './Scenery';
import { StarShape } from './Stars';

/** 코드 한 줄이 어느 카드를 쓴 것인지 알려 주는 작은 카드. */
export function CodeMark({ line }: { line: CodeLine }) {
  const { kind } = line;
  if (kind === 'go' || kind === 'look') return <i className={`code-card card-${line.dir}`} aria-hidden="true"><ArrowFatUpIcon weight="fill" style={{ transform: `rotate(${TURN[line.dir]}deg)` }} /></i>;
  if (kind === 'act' && line.card !== 'go') return <i className={`code-card card-${line.card}`} aria-hidden="true">{line.card === 'turnL' ? <ArrowBendUpLeftIcon weight="bold" /> : <ArrowBendUpRightIcon weight="bold" />}</i>;
  if (kind === 'wall') return <i className="code-card code-wall" aria-hidden="true"><Wall /></i>;
  if (kind === 'ahead' || kind === 'act') return <i className="code-card card-go" aria-hidden="true"><ArrowFatUpIcon weight="fill" /></i>;
  if (kind === 'if') return <i className="code-card code-flower" aria-hidden="true"><FlowerShape kind={line.flower} /></i>;
  if (kind === 'loop' || kind === 'until') return <i className="code-card card-times" aria-hidden="true"><RepeatIcon weight="bold" /></i>;
  return <i className="code-card card-me" aria-hidden="true"><StarShape /></i>;
}
