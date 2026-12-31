import { useInsertionEffect } from 'react';
import { needsLesson } from './core/lessons';
import { getLevel, levelsOf, STAGES } from './core/levels';
import { PRACTICES } from './core/practice';
import { diplomaCount, isLevelOpen, isMakeOpen, isQuizOpen, isStageDone, isStageOpen, isWriteOpen, progressStore, useProgress } from './core/progress';
import { QUIZZES } from './core/quiz';
import { WRITES } from './core/write';
import { useResting } from './rest';
import { hrefFor, replaceRoute, useRoute } from './route';
import { Award } from './screens/Award';
import { Find } from './screens/Find';
import { Grownup } from './screens/Grownup';
import { Guess } from './screens/Guess';
import { Home } from './screens/Home';
import { Ideas } from './screens/Ideas';
import { Lesson } from './screens/Lesson';
import { Make } from './screens/Make';
import { MyGame } from './screens/MyGame';
import { Paint } from './screens/Paint';
import { Paper } from './screens/Paper';
import { Plays } from './screens/Plays';
import { Practice } from './screens/Practice';
import { QuizList, QuizPlay } from './screens/Quiz';
import { Rest } from './screens/Rest';
import { Today } from './screens/Today';
import { Surprise } from './screens/Surprise';
import { Puzzle } from './screens/Puzzle';
import { WritePlay } from './screens/Write';

export default function App() {
  const { page, id } = useRoute();
  const progress = useProgress();
  const { color } = progress;
  // 홈이 지렁이 자리로 스크롤하며 스타일을 계산하기 전에 붙인다. 뒤에 붙이면 화면 전체를 두 번 계산해 옛 기기에서 늦게 뜬다.
  useInsertionEffect(() => { document.documentElement.dataset.worm = color; }, [color]);

  const resting = useResting();

  if (page === 'grownup') return <Grownup />;
  if (page === 'paper') return <Paper />;
  // 상장은 막지 않는다. 깜짝 문제와 둘이서는 몇 번째인지, 색칠 놀이는 되돌릴 그림을 잃지 않도록 그 화면 안에서 쉰다.
  if (resting && page !== 'award' && page !== 'surprise' && page !== 'pair' && page !== 'paint') return <Rest />;
  if (page === 'make' && isMakeOpen(progress)) return <Make key={id} id={id} />;
  if (page === 'paint' && isMakeOpen(progress)) return <Paint key={progressStore.swaps()} />;
  if (page === 'plays' && isMakeOpen(progress)) return <Plays />;
  if (page === 'find' && isMakeOpen(progress)) return <Find />;
  if (page === 'idea' && isMakeOpen(progress)) return <Ideas />;
  if (page === 'game' && isMakeOpen(progress)) return <MyGame />;
  if (page === 'quiz' && isMakeOpen(progress)) {
    const write = WRITES.find(item => item.id === id);
    if (write && isWriteOpen(progress)) return <WritePlay key={write.id} write={write} />;
    const quiz = QUIZZES.find(item => item.id === id);
    return quiz && isQuizOpen(quiz.stage, progress) ? <QuizPlay key={quiz.id} quiz={quiz} /> : <QuizList />;
  }
  if (page === 'today' && isMakeOpen(progress)) return <Today />;
  if (page === 'surprise' && isMakeOpen(progress)) return <Surprise key="alone" />;
  if (page === 'pair' && isMakeOpen(progress)) return <Surprise key="pair" pair />;
  if (page === 'award') {
    if (id === 'all' && diplomaCount(progress) > 0) return <Award key="all" stage="all" />;
    const stage = STAGES.find(item => item.id === id)?.id;
    if (stage && isStageDone(stage, progress)) return <Award key={stage} stage={stage} />;
  }
  if (page === 'practice') {
    const item = PRACTICES.find(practice => practice.id === id);
    if (item) return <Practice key={item.id} item={item} />;
  }
  if (page === 'learn') {
    const stage = STAGES.find(item => item.id === id)?.id;
    // 설명을 다 보면 그 단계에서 아직 안 푼 첫 문제로 간다.
    if (stage && isStageOpen(stage, progress)) return <Lesson key={stage} stage={stage} onDone={() => { progressStore.learn(stage); replaceRoute(hrefFor((levelsOf(stage).find(level => !progress.done.includes(level.id)) ?? levelsOf(stage)[0]).id)); }} />;
  }
  if (page === 'play') {
    const level = getLevel(id);
    const stage = STAGES.find(item => item.id === level?.stage)?.id;
    if (level && stage && isLevelOpen(level, progress) && needsLesson(stage, progress)) return <Lesson key={stage} stage={stage} onDone={() => progressStore.learn(stage)} />;
    if (level && isLevelOpen(level, progress)) return level.stage === 'guess' ? <Guess key={level.id} level={level} /> : <Puzzle key={level.id} level={level} />;
  }
  return <Home />;
}
