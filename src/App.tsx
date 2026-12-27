import { useLayoutEffect } from 'react';
import { getLevel, STAGES } from './core/levels';
import { PRACTICES } from './core/practice';
import { isAllDone, isLevelOpen, isMakeOpen, isStageDone, useProgress } from './core/progress';
import { useResting } from './rest';
import { useRoute } from './route';
import { Award } from './screens/Award';
import { Grownup } from './screens/Grownup';
import { Guess } from './screens/Guess';
import { Home } from './screens/Home';
import { Make } from './screens/Make';
import { Practice } from './screens/Practice';
import { Rest } from './screens/Rest';
import { Today } from './screens/Today';
import { Surprise } from './screens/Surprise';
import { Puzzle } from './screens/Puzzle';

export default function App() {
  const { page, id } = useRoute();
  const progress = useProgress();
  const { color } = progress;
  useLayoutEffect(() => { document.documentElement.dataset.worm = color; }, [color]);

  const resting = useResting();

  if (page === 'grownup') return <Grownup />;
  // 상장은 막지 않는다. 깜짝 문제와 둘이서는 몇 번째인지 잃지 않도록 그 화면 안에서 쉰다.
  if (resting && page !== 'award' && page !== 'surprise' && page !== 'pair') return <Rest />;
  if (page === 'make' && isMakeOpen(progress)) return <Make key={id} id={id} />;
  if (page === 'today' && isMakeOpen(progress)) return <Today />;
  if (page === 'surprise' && isMakeOpen(progress)) return <Surprise key="alone" />;
  if (page === 'pair' && isMakeOpen(progress)) return <Surprise key="pair" pair />;
  if (page === 'award') {
    if (id === 'all' && isAllDone(progress)) return <Award key="all" stage="all" />;
    const stage = STAGES.find(item => item.id === id)?.id;
    if (stage && isStageDone(stage, progress)) return <Award key={stage} stage={stage} />;
  }
  if (page === 'practice') {
    const item = PRACTICES.find(practice => practice.id === id);
    if (item) return <Practice key={item.id} item={item} />;
  }
  if (page === 'play') {
    const level = getLevel(id);
    if (level && isLevelOpen(level, progress)) return level.stage === 'guess' ? <Guess key={level.id} level={level} /> : <Puzzle key={level.id} level={level} />;
  }
  return <Home />;
}
