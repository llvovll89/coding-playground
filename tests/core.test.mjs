import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBundle } from './bundle.mjs';

const m = await loadBundle(`
  export * from './src/core/engine'; export * from './src/core/game'; export * from './src/core/picture'; export * from './src/core/hint'; export * from './src/core/levels';
  export * from './src/core/puzzle'; export * from './src/core/progress'; export * from './src/core/kids'; export * from './src/core/practice'; export * from './src/core/map'; export * from './src/core/repeat'; export * from './src/core/custom'; export * from './src/core/rules'; export * from './src/core/hats'; export * from './src/core/stamps'; export * from './src/core/guess'; export * from './src/core/mine'; export * from './src/core/daily'; export * from './src/core/backup'; export * from './src/core/turns'; export * from './src/core/blocks'; export * from './src/core/code'; export * from './src/core/finds'; export * from './src/core/ideas'; export * from './src/core/quiz'; export * from './src/core/write'; export * from './src/core/colors'; export * from './src/core/rest'; export * from './src/core/log'; export * from './src/core/news'; export * from './src/core/lessons'; export * from './src/core/surprise'; export * from './src/core/pace';
`);
const { LEVELS, DIRS } = m;
/** 화살표 카드를 하나씩 놓는 문제. */
const plain = LEVELS.filter(l => !l.repeat && !l.rules && !l.mine && !l.face && l.stage !== 'guess');

const applyHint = (program, hint) => hint.kind === 'remove' ? program.filter((_, i) => i !== hint.index)
  : hint.kind === 'add' ? [...program, hint.need] : program.map((card, i) => (i === hint.index ? hint.need : card));
const play = (state, ...actions) => actions.reduce(m.puzzleReducer, state);
function finish(state) {
  let next = m.puzzleReducer(state, { type: 'go' });
  for (let i = 0; next.phase === 'running'; i++) { assert.ok(i < 80, '실행이 끝나야 한다'); next = m.puzzleReducer(next, { type: 'tick' }); }
  return next;
}
const cards = (...dirs) => dirs.map(dir => ({ type: 'card', dir }));

test('지도는 반듯하고 출발과 별이 하나씩 있다', () => {
  assert.equal(new Set(LEVELS.map(l => l.id)).size, LEVELS.length);
  for (const { id, rows, slots } of LEVELS) {
    const all = rows.join('');
    assert.ok(rows.every(row => row.length === rows[0].length), id);
    assert.match(all, /^[S*.#rbwa]+$/, id);
    assert.equal(all.split('S').length, 2, id);
    assert.equal(all.split('*').length, 2, id);
    assert.ok(slots <= m.MAX_SLOTS, id);
  }
});

test('모든 문제는 주어진 칸 안에 풀린다', () => {
  for (const { id, rows, slots } of plain) {
    const way = m.shortest(rows, m.startOf(rows));
    assert.ok(way && way.length <= slots, id);
    assert.ok(m.wins(rows, way), id);
  }
});

test('고치기 문제는 처음엔 틀리고, 적어 둔 방법 하나로 풀린다', () => {
  for (const level of LEVELS.filter(l => l.stage === 'fix')) {
    assert.ok(level.given.length <= level.slots, level.id);
    assert.ok(!m.wins(level.rows, level.given), level.id);
    const hint = m.findHint(level.rows, level.slots, level.given);
    assert.equal(hint.kind, level.bug, level.id);
    assert.ok(m.wins(level.rows, applyHint(level.given, hint)), level.id);
  }
});

test('어떤 카드 목록에서도 힌트만 따라가면 풀린다', () => {
  for (const level of plain) {
    let lists = [[]];
    for (let n = 0; n <= level.slots; n++) {
      for (const list of lists) {
        let program = list;
        for (let i = 0; !m.wins(level.rows, program); i++) {
          assert.ok(i <= level.slots, `${level.id} ${list}`);
          program = applyHint(program, m.findHint(level.rows, level.slots, program));
          assert.ok(program.length <= level.slots, `${level.id} ${list}`);
        }
      }
      lists = lists.flatMap(list => DIRS.map(d => [...list, d]));
    }
  }
});

test('부딪힘, 빈칸, 모자람, 성공을 구별한다', () => {
  const rows = ['S.*'];
  assert.deepEqual(m.runProgram(rows, ['up']).end, { kind: 'bump', index: 0 });
  assert.deepEqual(m.runProgram(rows, ['right', null]).end, { kind: 'hole', index: 1 });
  assert.deepEqual(m.runProgram(rows, ['right']).end, { kind: 'short' });
  assert.deepEqual(m.runProgram(rows, ['right', 'right', 'up']).end, { kind: 'win' });
});

test('카드를 놓고 출발하면 별을 먹는다', () => {
  const won = finish(play(m.initPuzzle(m.getLevel('seq-4')), ...cards('right', 'down', 'down')));
  assert.equal(won.phase, 'won');
  assert.equal(m.puzzleReducer(won, { type: 'card', dir: 'up' }), won);
});

test('틀릴수록 힌트가 자세해지고, 고치면 사라진다', () => {
  const first = finish(play(m.initPuzzle(m.getLevel('seq-2')), ...cards('right', 'up')));
  assert.equal(first.phase, 'failed');
  assert.equal(first.hint, null);
  const second = finish(first);
  assert.deepEqual(second.hint, { kind: 'replace', index: 1, need: 'right' });
  assert.equal(second.selected, 1);
  const fixed = play(second, ...cards('right'));
  assert.deepEqual([fixed.program, fixed.hint, fixed.run], [['right', 'right'], null, null]);
  assert.equal(finish(fixed).phase, 'won');
});

test('빈칸을 먼저 채우고, 꽉 차면 더 넣지 않는다', () => {
  const state = play(m.initPuzzle(m.getLevel('fix-2')), ...cards('down'));
  assert.deepEqual(state.program, ['right', 'down', 'down']);
  const full = play(state, ...cards('up'));
  assert.deepEqual(full.program, state.program);
  assert.match(full.say, /꽉/);
});

test('고른 카드를 빼고, 안 골랐으면 마지막 카드를 뺀다', () => {
  const start = play(m.initPuzzle(m.getLevel('seq-5')), ...cards('up', 'left', 'down'));
  assert.deepEqual(play(start, { type: 'slot', index: 0 }, { type: 'remove' }).program, ['left', 'down']);
  assert.deepEqual(play(start, { type: 'remove' }).program, ['up', 'left']);
});

test('반짝이는 카드를 눌러도 고른 채로 있어서 그 카드가 고쳐진다', () => {
  let state = m.initPuzzle(m.getLevel('fix-3'));
  for (let i = 0; i < 3; i++) state = finish(state);
  assert.deepEqual(state.hint, { kind: 'remove', index: 1 });
  const fixed = play(state, { type: 'slot', index: 1 }, { type: 'remove' });
  assert.equal(finish(fixed).phase, 'won');
  // 힌트가 없을 때는 다시 누르면 풀린다.
  assert.equal(play(m.initPuzzle(m.getLevel('fix-3')), { type: 'slot', index: 1 }, { type: 'slot', index: 1 }).selected, null);
});

test('고치거나 멈추면 지난 안내가 남지 않는다', () => {
  let state = play(m.initPuzzle(m.getLevel('seq-2')), ...cards('right', 'up'));
  for (let i = 0; i < 3; i++) state = finish(state);
  assert.doesNotMatch(play(state, ...cards('right')).say, /반짝/);
  const full = play(m.initPuzzle(m.getLevel('seq-1')), ...cards('up', 'up'));
  assert.match(full.say, /꽉/);
  assert.equal(play(full, { type: 'remove' }).say, full.level.say);
  const going = play(m.initPuzzle(m.getLevel('seq-2')), ...cards('right'), { type: 'go' }, { type: 'tick' }, { type: 'stop' });
  assert.deepEqual([going.phase, going.say], ['edit', going.level.say]);
});

test('출발을 두 번 눌러도 멈추지 않는다', () => {
  const state = play(m.initPuzzle(m.getLevel('seq-2')), ...cards('right'), { type: 'go' }, { type: 'stop' });
  assert.equal(state.phase, 'running');
});

test('카드 없이 출발하면 틀린 것으로 세지 않는다', () => {
  const state = play(m.initPuzzle(m.getLevel('seq-1')), { type: 'go' });
  assert.deepEqual([state.phase, state.fails], ['edit', 0]);
});

test('기록이 깨져 있어도 살릴 수 있는 것은 살린다', () => {
  for (const raw of [null, '', '{', '3', 'null', '[]']) assert.deepEqual(m.parseProgress(raw), m.EMPTY);
  const saved = m.parseProgress(JSON.stringify({ input: 'pen', done: ['seq-1', 'seq-1', 7, 'gone'], muted: 'yes', photo: 'https://x/y.png', unlockAll: true }));
  assert.deepEqual(saved, { ...m.EMPTY, done: ['seq-1'], unlockAll: true });
  // 효과음과 읽어 주기를 한 번에 끄던 옛 기록은 둘 다 꺼진 채로 열리고, 그 뒤로는 따로 켜고 끈다
  const sound = record => { const { muted, noRead } = m.parseProgress(JSON.stringify(record)); return { muted, noRead }; };
  assert.deepEqual(sound({ muted: true }), { muted: true, noRead: true });
  assert.deepEqual(sound({ muted: true, noRead: false }), { muted: true, noRead: false });
  assert.deepEqual(sound({ noRead: true }), { muted: false, noRead: true });
});

test('문제는 차례로 열리고, 고치기는 순서 다섯 개 뒤에 열린다', () => {
  const at = (seq, more = []) => ({ ...m.EMPTY, input: 'touch', done: [...m.levelsOf('seq').slice(0, seq).map(l => l.id), ...more] });
  const open = (id, p) => m.isLevelOpen(m.getLevel(id), p);
  const first = (stage, n) => m.levelsOf(stage).slice(0, n).map(l => l.id);
  assert.ok(open('seq-1', at(0)) && !open('seq-2', at(0)) && open('seq-2', at(1)));
  assert.ok(!open('fix-1', at(4)) && open('fix-1', at(5)) && !open('fix-2', at(5)));
  assert.ok(open('fix-6', { ...m.EMPTY, unlockAll: true }));
  assert.ok(!open('guess-1', at(2)) && open('guess-1', at(3)));
  assert.ok(!open('apple-1', at(10, first('guess', 2))) && open('apple-1', at(3, first('guess', 3))));
  assert.ok(!open('loop-1', at(10, first('fix', 2))) && open('loop-1', at(10, first('fix', 3))), '반복은 고치기 세 개 뒤에 열린다');
  assert.equal(m.nextUp(at(0)), 'touch-tap');
  assert.equal(m.nextUp(at(1)), 'seq-2', '연습을 건너뛰었으면 문제를 이어 간다');
  assert.equal(m.nextUp({ ...at(0), done: LEVELS.map(l => l.id) }), null, '다 풀었으면 건너뛴 연습이 있어도 별 옆에 머문다');
  // 차례대로 풀면 다음 문제가 언제나 열려 있다.
  LEVELS.forEach((level, i) => assert.ok(open(level.id, { ...m.EMPTY, done: LEVELS.slice(0, i).map(l => l.id) }), level.id));
});

test('지도의 돌은 겹치지 않고, 아래에서 위로 올라간다', () => {
  const ids = (name, count) => Array.from({ length: count }, (_, i) => `${name}${i}`);
  const map = m.layoutMap([{ ids: ids('a', 4), rows: [4], title: 0.6 }, { ids: ids('b', 10), rows: [4, 3, 3], title: 0.6 }, { ids: ids('c', 6), rows: [3, 3], title: 1 }]);
  assert.equal(map.spots.length, 20);
  for (const [i, a] of map.spots.entries()) {
    assert.ok(a.x > 0 && a.x < 100 && a.y > 0 && a.y < 100, a.id);
    // 가장 좁은 화면(폭 360px, 한 줄 88px)에서도 돌끼리 64px은 떨어진다.
    for (const b of map.spots.slice(i + 1)) assert.ok(Math.hypot((a.x - b.x) * 3.6, (a.y - b.y) * map.height * 0.88) >= 64, `${a.id} ${b.id}`);
    if (i >= 4) assert.ok(map.spots[i - 4].y > a.y, a.id);
  }
  assert.deepEqual([map.bands[0].bottom, map.bands[1].bottom, map.bands[2].top], [100, map.bands[0].top, 0]);
  assert.equal(m.trailPath(map.spots, 3).split('C').length, 4);
});

const spinLevels = LEVELS.filter(l => l.stage === 'spin');

test('빙글빙글: 되풀이해야만 풀리고, 답이 하나뿐이다', () => {
  assert.equal(spinLevels.length, 8);
  for (const level of spinLevels) {
    const found = m.solutions(level);
    assert.deepEqual([found.length, found[0].program.length, found[0].loops > 1], [1, level.slots, true], level.id);
  }
  // 바퀴가 바뀌어도 보는 쪽이 이어지고, 걸음마다 몇 바퀴째 어느 카드인지 안다
  const ring = finish(play(m.initPuzzle(m.getLevel('spin-3')), ...cards('go', 'go', 'turnR'), { type: 'again' }, { type: 'again' }));
  assert.equal(ring.phase, 'won');
  assert.deepEqual(ring.run.uses.map(u => [u.card, u.loop, u.dir]), [[0, 1, 'right'], [1, 1, 'right'], [2, 1, 'down'], [0, 2, 'down'], [1, 2, 'down'], [2, 2, 'left'], [0, 3, 'left'], [1, 3, 'left']]);
});

test('빙글빙글: 어떤 카드에서든 힌트만 따라가면 풀린다', () => {
  for (const level of spinLevels) {
    let lists = [[]];
    for (let size = 0; size <= level.slots; size++) {
      for (const list of lists) for (const loops of [1, 3, 5]) {
        let state = { ...m.initPuzzle(level), program: list, times: list.map(() => 1), loops };
        for (let i = 0; !m.repeatWins(level, state); i++) {
          assert.ok(i < 12, `${level.id} ${list} ${loops}`);
          const hint = m.findRepeatHint(level, state);
          state = m.puzzleReducer({ ...state, selected: hint.kind === 'add' ? null : hint.index }, hint.need ? { type: 'card', dir: hint.need } : { type: hint.kind === 'more' ? 'again' : 'remove' });
        }
      }
      lists = lists.flatMap(list => m.TURNS.map(card => [...list, card]));
    }
  }
  // 네 번 틀리면 되풀이까지 넣어 보여 준다
  let state = play(m.initPuzzle(m.getLevel('spin-2')), ...cards('go'));
  for (let i = 0; i < 4; i++) state = finish(state);
  const shown = m.puzzleReducer(state, { type: 'show' });
  assert.deepEqual([shown.program, shown.loops, shown.run.result.end.kind], [['go', 'go', 'turnR'], 2, 'win']);
});

test('끝까지: 별까지 되풀이하고, 맴돌면 알려 준다', () => {
  assert.equal(m.levelsOf('until').length, 8);
  for (const level of m.levelsOf('until')) {
    const found = m.turnAnswers(level);
    assert.deepEqual([found.length, found[0].length], [1, level.slots], level.id);
    // 빙글빙글의 다섯 번으로 끝나거나, 묶음을 되풀이하지 않고 풀리면 새로 배울 것이 없다
    const { uses } = m.runTurns(level, found[0]);
    assert.ok(uses.at(-1).loop > 1, level.id);
  }
  const level = m.getLevel('until-4');
  const round = finish(play(m.initPuzzle(level), ...cards('turnR')));
  assert.deepEqual([round.phase, round.run.result.end.kind, round.run.uses.length], ['failed', 'round', 4]);
  assert.match(round.say, /제자리/, '돌기만 하면 길을 도는 것이 아니다');
  assert.match(finish(play(m.initPuzzle(m.getLevel('until-6')), ...cards('go', 'turnR', 'turnR'))).say, /빙빙/);
  // 별이 자고 있으면 지나쳐서 사과를 다 먹고 돌아온다
  const asleep = m.runTurns(m.getLevel('until-5'), ['turnR', 'go', 'go']);
  assert.deepEqual([asleep.result.end.kind, asleep.uses.at(-1).loop], ['win', 6]);
});

test('길 찾기: 막혔을 때만 돌고, 아니면 지나간다', () => {
  assert.equal(m.levelsOf('sense').length, 8);
  for (const level of m.levelsOf('sense')) {
    const found = m.turnAnswers(level);
    assert.ok(found.length > 0 && found.every(answer => answer.length === level.slots && answer.some(card => card !== 'go')), level.id);
  }
  const { uses, result } = m.runTurns(m.getLevel('sense-3'), ['ifR', 'go']);
  assert.deepEqual(uses.slice(0, 4).map(u => [u.dir, !!u.turned, !!u.passed]), [['right', true, false], ['right', false, false], ['right', true, true], ['right', false, false]]);
  assert.ok(result.path.length <= uses.length + 1);
  assert.match(finish(play(m.initPuzzle(m.getLevel('sense-1')), ...cards('ifR'))).say, /제자리/);
  // 별을 지나치고도 못 먹었으면 남은 사과를, 별까지 가 보지도 못했으면 길을 말해 준다
  const hungry = m.getLevel(m.mapId(['..#.', '.*..', '.S.#', '.#a.'], 'down'));
  const missed = finish(play(m.initPuzzle(hungry), ...cards('ifR', 'go')));
  assert.equal(missed.run.result.end.kind, 'round');
  assert.match(missed.say, /^사과가 아직 남아 있어/);
  assert.match(finish(play(m.initPuzzle(m.getLevel('until-5')), ...cards('turnL', 'turnL', 'go'))).say, /빙빙/);
  // 한 칸씩 볼 때는 카드가 왜 지나갔는지, 왜 돌았는지 말해 준다
  let slow = play(m.initPuzzle(m.getLevel('sense-1')), ...cards('go', 'ifR'), { type: 'go' }, { type: 'tick' });
  const heard = [];
  for (let i = 0; i < 7; i++) { slow = m.puzzleReducer(slow, { type: 'step' }); heard.push(slow.say); }
  assert.deepEqual(heard, [m.PASS_WORDS, m.STEP_WORDS, m.PASS_WORDS, m.STEP_WORDS, m.PASS_WORDS, m.STEP_WORDS, m.BLOCKED_WORDS]);
  // 많이 돈 바퀴와 지나간 카드는 빨리 보여 준다
  assert.ok(m.untilStep({ card: 0, nth: 1, loop: 1, passed: true }) < m.untilStep({ card: 0, nth: 1, loop: 1 }));
  assert.ok(m.untilStep({ card: 0, nth: 1, loop: 9 }) < m.untilStep({ card: 0, nth: 1, loop: 1 }));
});

test('끝까지·길 찾기: 어떤 카드에서든 힌트만 따라가면 풀린다', () => {
  for (const level of [...m.levelsOf('until'), ...m.levelsOf('sense')]) {
    let lists = [[]];
    for (let n = 0; n <= level.slots; n++) {
      for (const list of lists) {
        let program = list;
        for (let i = 0; !m.turnWins(level, program); i++) {
          assert.ok(i <= level.slots, `${level.id} ${list}`);
          program = applyHint(program, m.findTurnHint(level, program));
        }
      }
      lists = lists.flatMap(list => m.turnCards(level).map(card => [...list, card]));
    }
  }
  let stuck = play(m.initPuzzle(m.getLevel('sense-1')), ...cards('go'));
  for (let i = 0; i < 3; i++) stuck = finish(stuck);
  assert.match(stuck.say, /‘막히면’ 카드/);
});

const loopLevels = LEVELS.filter(l => l.stage === 'loop');

test('반복 문제는 되풀이해야만 풀린다', () => {
  assert.ok(loopLevels.every(l => l.repeat));
  for (const level of loopLevels) {
    assert.ok(level.slots <= 3, level.id);
    assert.ok(m.solutions(level).length > 0, level.id);
    assert.ok(m.shortest(level.rows, m.startOf(level.rows)).length > level.slots, `${level.id}: 되풀이 없이도 풀림`);
  }
  // 묶음 문제는 칸을 모두 써야 풀린다. 한 장만 되풀이해서는 안 된다.
  for (const level of loopLevels.filter(l => l.repeat === 'all')) assert.ok(m.solutions(level).every(plan => plan.program.length === level.slots), level.id);
});

test('반복 문제도 어떤 카드에서든 힌트만 따라가면 풀린다', () => {
  const press = { add: h => ({ type: 'card', dir: h.need }), replace: h => ({ type: 'card', dir: h.need }), more: () => ({ type: 'again' }), less: () => ({ type: 'remove' }), remove: () => ({ type: 'remove' }) };
  // 그리기는 카드가 많아 다 해 볼 수 없다. 짧은 목록은 모두, 긴 목록은 정해진 순서로 골라 본다.
  let seed = 7;
  const dice = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const some = (list, count) => (list.length <= count ? list : Array.from({ length: count }, () => list[dice(list.length)]));
  for (const level of LEVELS.filter(l => l.repeat && !l.face)) {
    const card = DIRS.flatMap(dir => (level.repeat === 'card' ? [1, 3, 5] : [1]).map(n => [dir, n]));
    let lists = [[]];
    for (let size = 0; size <= level.slots; size++) {
      for (const list of lists) for (const loops of level.repeat === 'all' ? [1, 3, 5] : [1]) {
        let state = { ...m.initPuzzle(level), program: list.map(c => c[0]), times: list.map(c => c[1]), loops };
        for (let i = 0; !m.wins(level.rows, m.flatten(state)); i++) {
          assert.ok(i < 40, `${level.id} ${list} ${loops}`);
          const hint = m.findRepeatHint(level, state);
          state = m.puzzleReducer({ ...state, selected: hint.kind === 'add' ? null : hint.index, counting: hint.kind === 'more' || hint.kind === 'less' }, press[hint.kind](hint));
          assert.equal(state.times.length, state.program.length);
        }
      }
      lists = some(lists, level.slots > 3 ? 150 : Infinity).flatMap(list => card.map(c => [...list, c]));
    }
  }
});

test('또!는 늘리고 빼기는 줄인다. 부딪힌 곳은 놓은 카드로 알려 준다', () => {
  const start = play(m.initPuzzle(m.getLevel('loop-3')), ...cards('right'), { type: 'again' }, { type: 'again' });
  assert.deepEqual([start.program, start.times], [['right'], [3]]);
  assert.deepEqual(play(start, { type: 'remove' }).times, [2]);
  assert.deepEqual(play(start, { type: 'remove' }, { type: 'remove' }, { type: 'remove' }).program, []);
  const max = play(start, { type: 'again' }, { type: 'again' }, { type: 'again' });
  assert.deepEqual([max.times, /다섯/.test(max.say)], [[5], true]);
  const failed = finish(max);
  assert.deepEqual([failed.phase, failed.run.uses[failed.run.result.end.index]], ['failed', { card: 0, nth: 4, loop: 1 }]);
  const stairs = play(m.initPuzzle(m.getLevel('loop-5')), ...cards('right', 'down'), { type: 'again' }, { type: 'again' });
  assert.equal(stairs.loops, 3);
  assert.equal(finish(stairs).phase, 'won');
  assert.equal(play(stairs, { type: 'unloop' }, { type: 'unloop' }, { type: 'unloop' }).loops, 1);
  // 반복 문제가 아니면 아무 일도 없다.
  assert.deepEqual(play(m.initPuzzle(m.getLevel('seq-2')), ...cards('right'), { type: 'again' }).times, [1]);
});

test('내가 만든 길은 주소로 되살아나고, 풀 수 없는 길은 열리지 않는다', () => {
  const id = m.mapId(m.BLANK_MAP);
  assert.deepEqual(m.readMap(id), m.BLANK_MAP);
  assert.equal(m.getLevel(id).stage, 'my');
  for (const bad of ['my-', 'my-sst', `${id}o`, id.replace('s', 'o'), id.replace('t', 's'), id.replace('o', 'z')]) assert.equal(m.getLevel(bad), undefined, bad);
  assert.equal(m.mapProblem(['##.*', '..#.', '....', 'S...']), null);
  assert.equal(m.mapProblem(['..#*', '..##', '....', 'S...']), 'blocked');
  assert.equal(m.mapProblem(['S#..', '.#.#', '.#.#', '...*']), null);
  assert.equal(m.mapProblem(['S#*.', '.##.', '.##.', '....']), 'far');
  assert.equal(m.stepAfter(id, m.EMPTY), null);
  assert.deepEqual(m.parseProgress(JSON.stringify({ maps: [id, id, 'my-x', 3] })).maps, [id]);
});

test('길을 그려도 지렁이와 별은 언제나 하나씩이다', () => {
  for (const tool of ['bush', 'apple', 'start', 'star']) for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    assert.ok(m.readMap(m.mapId(m.paint(m.BLANK_MAP, tool, { r, c }))), `${tool} ${r} ${c}`);
  }
  assert.deepEqual(m.paint(m.BLANK_MAP, 'start', { r: 0, c: 3 }), ['...S', '.#..', '....', '*...'], '별 자리를 고르면 맞바꾼다');
  assert.deepEqual(m.paint(m.paint(m.BLANK_MAP, 'bush', { r: 2, c: 2 }), 'bush', { r: 2, c: 2 }), m.BLANK_MAP);
});

test('횟수를 바꾼 다음 화살표를 누르면 새 카드가 붙는다', () => {
  let state = play(m.initPuzzle(m.getLevel('loop-3')), ...cards('right'));
  for (let i = 0; i < 3; i++) state = finish(state);
  assert.equal(state.hint.kind, 'more');
  const next = play(state, { type: 'again' }, { type: 'again' }, ...cards('down'));
  assert.deepEqual([next.program, next.times], [['right', 'down'], [3, 1]]);
  // 카드를 직접 누르면 전처럼 그 카드를 바꾼다.
  assert.deepEqual(play(next, { type: 'slot', index: 0 }, ...cards('up')).program, ['up', 'down']);
  assert.deepEqual(play(next, { type: 'slot', index: 0 }, { type: 'again' }, { type: 'slot', index: 0 }, ...cards('up')).program, ['up', 'down']);
});

const ruleLevels = LEVELS.filter(l => l.rules);

test('만약에 문제는 꽃마다 카드가 하나씩이고, 답이 하나뿐이다', () => {
  assert.equal(ruleLevels.length, LEVELS.filter(l => l.stage === 'rule').length);
  for (const level of ruleLevels) {
    assert.equal(level.slots, level.rules.length + 1, level.id);
    assert.deepEqual([...new Set(level.rows.join('').match(/[rbw]/g))].sort(), [...level.rules].sort(), level.id);
    assert.equal(m.ruleAnswers(level).length, 1, level.id);
  }
});

test('만약에 문제도 빈칸이 있든 없든 힌트만 따라가면 풀린다', () => {
  for (const level of ruleLevels) {
    let lists = [[]];
    for (let size = 0; size <= level.slots; size++) {
      for (const list of lists.filter(l => l.at(-1) !== null)) {
        let state = { ...m.initPuzzle(level), program: list, times: list.map(() => 1) };
        for (let i = 0; !m.rulesWin(level, state.program); i++) {
          assert.ok(i <= level.slots, `${level.id} ${list}`);
          const hint = m.findRuleHint(level, state.program);
          state = m.puzzleReducer({ ...state, selected: hint.kind === 'add' ? null : hint.index }, { type: 'card', dir: hint.need });
        }
      }
      lists = lists.flatMap(list => [...DIRS, null].map(d => [...list, d]));
    }
  }
});

test('꽃의 카드를 빼도 다른 꽃의 카드는 제자리에 있다', () => {
  const level = m.getLevel('rule-3');
  const full = play(m.initPuzzle(level), ...cards('up', 'left', 'down'));
  const gap = play(full, { type: 'slot', index: 1 }, { type: 'remove' });
  assert.deepEqual([gap.program, gap.times.length], [['up', null, 'down'], 3]);
  const failed = finish(gap);
  assert.deepEqual([failed.run.result.end.kind, failed.run.uses.at(-1).card], ['hole', 1]);
  assert.equal(finish(play(gap, ...cards('right'))).phase, 'won');
  assert.deepEqual(play(gap, { type: 'remove' }).program, ['up']);
});

test('끝없이 도는 규칙은 스스로 멈춘다', () => {
  const level = m.getLevel('rule-4');
  assert.equal(m.runRules({ ...level, rows: ['r..b', '.S..', '...*'] }, ['left', 'right', 'left']).result.end.kind, 'bump');
  assert.equal(m.runRules({ ...level, rows: ['Sr.b', '....', '...*'] }, ['right', 'right', 'left']).result.end.kind, 'short');
});

test('깜짝 문제는 언제나 풀 수 있고, 갈수록 멀어진다', () => {
  let seed = 7;
  const random = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  const seen = new Set();
  for (let number = 1; number <= 400; number++) {
    const rows = m.surpriseMap(number, random);
    const far = m.shortest(rows, m.startOf(rows)).length;
    assert.ok(far >= (number <= 3 ? 3 : number <= 8 ? 4 : 5) && far <= m.MAX_SLOTS, `${number} ${rows}`);
    seen.add(rows.join());
  }
  assert.ok(seen.size > 300, `${seen.size}`);
  assert.deepEqual(m.surpriseMap(1, () => 0), m.BLANK_MAP, '못 찾으면 기본 길');
});

test('깜짝 문제는 다 푼 단계의 카드만 섞는다', () => {
  const after = (...stages) => ({ ...m.EMPTY, unlockAll: true, done: LEVELS.filter(l => stages.includes(l.stage)).map(l => l.id) });
  const kinds = progress => [...new Set(Array.from({ length: 12 }, (_, i) => m.mixFor(i + 1, progress).mix))];
  assert.deepEqual(kinds(after()), [null], '모든 문제 열기만으로는 섞지 않는다');
  assert.deepEqual(kinds({ ...m.EMPTY, done: ['loop-1', 'turn-1'] }), [null]);
  assert.deepEqual(kinds(after('loop')), ['loop', null]);
  assert.deepEqual(kinds(after('loop', 'turn', 'spin')), ['loop', 'turn', 'spin', null]);
  assert.deepEqual(kinds(after('loop', 'turn', 'spin', 'until', 'sense')), ['loop', 'turn', 'spin', 'until', 'sense', null]);
  // 화살표 길끼리 한 바퀴씩 세어서, 배경 여섯 가지가 빠짐없이 돌아온다
  for (const progress of [after(), after('loop'), after('loop', 'turn', 'spin'), after(...m.MIXES)]) {
    const rounds = Array.from({ length: 60 }, (_, i) => m.mixFor(i + 1, progress)).filter(({ mix }) => !mix).map(({ round }) => round % 6);
    assert.equal(new Set(rounds).size, 6);
  }
});

test('섞인 깜짝 문제는 언제나 풀 수 있고, 배운 카드를 써야만 풀린다', () => {
  let seed = 11;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  for (const mix of m.MIXES) {
    const seen = new Set();
    for (let number = 1; number <= 60; number++) {
      const level = m.mixedLevel(mix, number, random);
      assert.ok(level, mix);
      const size = level.until ? 5 : m.MAP_SIZE;
      assert.ok(level.rows.length === size && level.rows.every(row => row.length === size), level.id);
      assert.equal(level.id.slice(level.id.indexOf('my-')), m.mapId(level.rows), '찾아 둔 답이 섞이지 않는다');
      seen.add(level.rows.join());
      // 보여 주는 답으로 정말 풀리고, 카드 한 장으로는 못 간다
      const answer = m.answerOf(level);
      assert.equal(m.execute({ level, ...answer }).result.end.kind, 'win', level.id);
      assert.ok(answer.program.length <= level.slots && level.slots <= m.MAX_SLOTS);
      if (level.repeat) assert.ok(m.solutions(level).every(plan => plan.loops > 1 || plan.times.some(n => n > 1)), level.id);
      if (mix !== 'loop') assert.ok((!level.repeat ? m.turnAnswers(level) : m.solutions(level).map(plan => plan.program)).every(program => program.some(card => card !== 'go')), level.id);
      // 저절로 되풀이하는 문제는 세 바퀴째나 그 뒤에 풀리고 칸 수가 답에 딱 맞는다. 길 찾기는 지름길이 없는 외길이다
      if (level.until) {
        for (const program of m.turnAnswers(level)) assert.ok(m.runTurns(level, program).uses.at(-1).loop > 2 && program.length <= level.slots, level.id);
        assert.equal(answer.program.length, level.slots, level.id);
        const { path } = m.runTurns(level, answer.program).result;
        const steps = path.filter((at, i) => i && !m.same(at, path[i - 1])).length;
        assert.ok(steps >= 5 && steps <= 15, `${level.id} ${steps}`);
        if (level.sense) assert.equal(steps, level.rows.join('').replaceAll('#', '').length - 1, level.id);
      }
      // 틀린 카드에서 시작해도 힌트만 따라가면 풀린다
      let state = finish(play(m.initPuzzle(level), ...cards(mix === 'loop' ? 'up' : 'go')));
      state = finish(state);
      for (let i = 0; state.phase !== 'won'; i++) {
        assert.ok(i < 30 && state.hint, level.id);
        const { kind, need } = state.hint;
        state = finish(m.puzzleReducer({ ...state, selected: kind === 'add' ? null : state.hint.index }, need ? { type: 'card', dir: need } : { type: kind === 'more' ? 'again' : 'remove' }));
      }
    }
    assert.ok(seen.size > 55, `${mix} ${seen.size}`);
    assert.equal(m.mixedLevel(mix, 1, () => 0), null, '못 만들면 화살표 길을 낸다');
  }
});

test('모자는 문제만 풀어도 모두 모인다', () => {
  assert.equal(m.HATS[0].stars, 0);
  assert.ok(m.HATS.every((hat, i) => !i || hat.stars > m.HATS[i - 1].stars));
  assert.ok(m.HATS.at(-1).stars <= LEVELS.length);
  assert.deepEqual([m.parseProgress('{"hat":"x","surprises":-3}').hat, m.parseProgress('{"surprises":-3}').surprises, m.parseProgress('{"hat":"crown","surprises":12}').surprises], ['sprout', 0, 12]);
});

test('맞혀 보기는 카드를 다 쓰는 순간 정답 자리에 선다', () => {
  assert.equal(m.levelsOf('guess').length, 8);
  for (const level of m.levelsOf('guess')) {
    const { path, end } = m.runProgram(level.rows, level.given);
    assert.equal(end.kind, 'win', level.id);
    assert.equal(path.length, level.given.length + 1, level.id);
    assert.ok(!level.rows.join('').includes('#'), `${level.id}: 막힌 칸은 정답을 좁혀 준다`);
  }
});

test('사과를 다 먹어야 별을 먹는다', () => {
  for (const level of m.levelsOf('apple')) assert.equal(m.shortest(level.rows, m.startOf(level.rows)).length, level.slots, level.id);
  const past = finish(play(m.initPuzzle(m.getLevel('apple-5')), ...cards('right')));
  assert.deepEqual([past.phase, /사과가 아직/.test(past.say)], ['failed', true]);
  assert.equal(finish(play(m.initPuzzle(m.getLevel('apple-5')), ...cards('right', 'right', 'right', 'left', 'left'))).phase, 'won');
  assert.deepEqual(m.applesLeft(['a.a', 'S.*'], [{ r: 1, c: 0 }, { r: 0, c: 0 }]), [{ r: 0, c: 2 }]);
});

test('‘막히면’ 카드로 푸는 길도 주소로 되살아나고, 못 푸는 까닭을 나눠 알려 준다', () => {
  for (const face of DIRS) {
    const id = m.mapId(m.BLANK_MAP, face);
    assert.deepEqual([m.readMap(id), m.readFace(id)], [m.BLANK_MAP, face]);
    const level = m.getLevel(id);
    assert.ok(level.sense && level.until && level.face === face && level.stage === 'my');
    assert.equal(m.execute({ level, ...m.answerOf(level) }).result.end.kind, 'win', '보여 줄 답이 있다');
  }
  assert.match(m.getLevel(m.mapId(m.paint(m.BLANK_MAP, 'apple', { r: 0, c: 0 }), 'up')).say, /사과를 먹고/);
  assert.doesNotMatch(m.getLevel(m.mapId(m.BLANK_MAP, 'up')).say, /사과/);
  // 화살표로 푸는 길의 주소는 그대로다
  const plainId = m.mapId(m.BLANK_MAP);
  assert.equal(plainId.length, 'my-'.length + 16);
  assert.equal(m.readFace(plainId), undefined);
  assert.equal(m.getLevel(plainId).sense, undefined);
  assert.equal(m.readMap(`my-x${plainId.slice(3)}`), null, '모르는 글자');
  assert.equal(m.readFace('until-1'), undefined);
  // 여섯 칸보다 멀어도 되풀이하므로 갈 수 있다
  assert.deepEqual([m.mapProblem(['S#*.', '.##.', '.##.', '....']), m.mapProblem(['S#*.', '.##.', '.##.', '....'], 'down')], ['far', null]);
  assert.equal(m.mapProblem(['..#*', '..##', '....', 'S...'], 'up'), 'blocked');
  // 까닭마다 정말 그런지, 모든 답을 해 본 결과와 견준다
  let seed = 5;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const seen = new Set();
  const solvable = (rows, face) => m.turnAnswers({ id: `t-${rows.join()}-${face}`, rows, face, slots: 4, until: true, sense: true }).length > 0;
  for (let i = 0; i < 300; i++) {
    const cells = Array.from({ length: 16 }, () => (random() < .35 ? '#' : random() < .15 ? 'a' : '.'));
    const from = Math.floor(random() * 16);
    cells[from] = 'S'; cells[(from + 1 + Math.floor(random() * 15)) % 16] = '*';
    const rows = [0, 4, 8, 12].map(at => cells.slice(at, at + 4).join(''));
    if (cells.filter(cell => cell === 'a').length > m.MAX_APPLES) continue;
    const face = DIRS[i % 4], problem = m.mapProblem(rows, face);
    seen.add(problem);
    if (problem === 'blocked') { assert.equal(m.shortest(rows, m.startOf(rows)), null); continue; }
    assert.equal(problem === null, solvable(rows, face), rows.join('/'));
    assert.equal(!!m.getLevel(m.mapId(rows, face)), problem === null);
    if (problem) assert.equal(problem === 'face', DIRS.some(dir => solvable(rows, dir)), rows.join('/'));
    if (problem === 'lostApples') assert.ok(DIRS.some(dir => solvable(rows.map(row => row.replaceAll('a', '.')), dir)));
  }
  assert.deepEqual([...seen].map(String).sort(), ['blocked', 'face', 'lost', 'lostApples', 'null']);
  assert.deepEqual(m.parseProgress(JSON.stringify({ maps: [m.mapId(m.BLANK_MAP, 'left'), plainId] })).maps.length, 2, '두 가지 길을 함께 저장한다');
});

test('만든 길에는 사과를 세 개까지 놓는다', () => {
  let rows = ['...*', '....', '....', 'S...'];
  for (let c = 0; c < 4; c++) rows = m.paint(rows, 'apple', { r: 1, c });
  assert.equal(rows[1], 'aaa.');
  assert.deepEqual(m.readMap(m.mapId(rows)), rows);
  assert.equal(m.paint(rows, 'apple', { r: 1, c: 0 })[1], '.aa.');
  assert.equal(m.paint(rows, 'bush', { r: 1, c: 0 })[1], '#aa.');
  assert.equal(m.readMap('my-stoaaaaooooooooo'.slice(0, 19)), null);
  assert.equal(m.mapProblem(['a..*', '#...', '....', 'S...']), 'far');
  assert.equal(m.mapProblem(['a#.*', '##..', '....', 'S...']), 'blocked');
});

test('하루 세 개를 풀면 도장을 한 번 받는다', () => {
  let state = m.EMPTY;
  for (const [solved, stamps] of [[1, 0], [2, 0], [3, 1], [4, 1]]) {
    state = m.addSolved(state, '2026-03-02');
    assert.deepEqual([state.solved, state.stamps.length], [solved, stamps]);
  }
  state = m.addSolved(state, '2026-03-03');
  assert.deepEqual([state.day, state.solved, state.stamps], ['2026-03-03', 1, ['2026-03-02']]);
  assert.equal(m.solvedOn(state, '2026-03-04'), 0);
  assert.equal(m.dayKey(new Date(2026, 2, 2, 0, 5)), '2026-03-02');
  const march = m.monthDays(new Date(2026, 2, 15));
  assert.deepEqual([march[0], march.at(-1), march.length], ['2026-03-01', '2026-03-31', 31]);
  assert.equal(m.monthDays(new Date(2028, 1, 1)).filter(Boolean).length, 29);
  assert.deepEqual(m.readStamps({ day: 'x', solved: 5, stamps: ['2026-03-02', '2026-03-02', 4] }), { day: '', solved: 0, stamps: ['2026-03-02'] });
});

test('맞혀 보기: 별을 놓아야 출발하고, 틀리면 옮겨서 다시 한다', () => {
  const act = (state, ...actions) => actions.reduce(m.guessReducer, state);
  const run = state => { let s = act(state, { type: 'go' }); for (let i = 0; i < 20 && s.phase === 'running'; i++) s = act(s, { type: 'tick' }); return s; };
  const start = m.initGuess(m.getLevel('guess-1'));
  assert.deepEqual([run(start).phase, /먼저 별/.test(run(start).say)], ['pick', true]);
  assert.equal(act(start, { type: 'star', at: { r: 1, c: 0 } }).star, null, '출발 자리에는 놓지 않는다');
  const near = run(act(start, { type: 'star', at: { r: 1, c: 1 } }));
  assert.deepEqual([near.phase, /지나쳤어/.test(near.say)], ['missed', true]);
  const moved = act(near, { type: 'star', at: { r: 1, c: 2 } });
  assert.deepEqual([moved.phase, moved.frame], ['pick', 0]);
  assert.equal(act(moved, { type: 'go' }, { type: 'stop' }).phase, 'running', '두 번 누름은 멈춤으로 세지 않는다');
  assert.equal(run(moved).phase, 'won');
  assert.equal(act(run(moved), { type: 'star', at: { r: 0, c: 0 } }).phase, 'won');
});

test('깜짝 문제는 뒤로 갈수록 사과가 나오고, 거의 언제나 새 길을 찾는다', () => {
  for (const [number, apples] of [[5, 0], [6, 1], [13, 2]]) {
    for (let i = 0; i < 40; i++) assert.equal(m.applesOf(m.surpriseMap(number)).length, apples, `${number}번`);
  }
});

test('내 카드 문제는 답이 하나뿐이고, 내 카드를 써야만 풀린다', () => {
  assert.equal(m.levelsOf('card').length, 8);
  for (const level of m.levelsOf('card')) {
    const answers = m.mineAnswers(level);
    assert.equal(answers.length, 1, `${level.id} ${JSON.stringify(answers)}`);
    assert.equal(answers[0].length, level.slots, level.id);
    if (level.mine.kind === 'use') assert.ok(answers[0].includes('me'), level.id);
    else assert.ok(level.mine.cards.filter(card => card === 'me').length >= 2, level.id);
  }
});

test('내 카드: 어떤 목록에서도 힌트만 따라가면 풀린다', () => {
  for (const level of m.levelsOf('card')) {
    const all = level.mine.kind === 'use' ? [...DIRS, 'me'] : DIRS;
    let lists = [[]];
    for (let n = 0; n <= level.slots; n++) {
      for (const list of lists) {
        let program = list;
        for (let i = 0; !m.mineWins(level, program); i++) {
          assert.ok(i <= level.slots, `${level.id} ${list}`);
          program = applyHint(program, m.findMineHint(level, program));
        }
      }
      lists = lists.flatMap(list => all.map(card => [...list, card]));
    }
  }
});

test('내 카드를 펼친 걸음마다 어느 카드인지 안다', () => {
  const use = finish(play(m.initPuzzle(m.getLevel('card-2')), ...cards('me', 'me', 'right')));
  assert.equal(use.phase, 'won');
  assert.deepEqual(use.run.uses.map(u => [u.card, u.dir]), [[0, 'up'], [0, 'right'], [1, 'up'], [1, 'right'], [2, 'right']]);
  const make = finish(play(m.initPuzzle(m.getLevel('card-6')), ...cards('right', 'right')));
  assert.equal(make.phase, 'won');
  assert.deepEqual(make.run.uses.map(u => [u.main, u.card]), [[0, 0], [0, 1], [1, -1], [2, 0], [2, 1]]);
  let stuck = play(m.initPuzzle(m.getLevel('card-1')), ...cards('right'));
  for (let i = 0; i < 3; i++) stuck = finish(stuck);
  assert.deepEqual([stuck.hint, /내 카드를 눌러/.test(stuck.say)], [{ kind: 'replace', index: 0, need: 'me' }, true]);
});

test('막혔던 문제는 처음 풀기 전에 틀린 횟수로 센다', () => {
  const read = fails => m.parseProgress(JSON.stringify({ fails })).fails;
  assert.deepEqual(read({ 'seq-7': 4, 'fix-1': -1, 'loop-1': 'x', nope: 3 }), { 'seq-7': 4 });
  assert.deepEqual([read(null), read('x')], [{}, {}]);
  assert.deepEqual(m.stuckLevels({ ...m.EMPTY, fails: { 'seq-7': 4, 'fix-1': 2, 'fix-2': 6 } }).map(l => l.id), ['fix-2', 'seq-7']);
  m.progressStore.set({ done: ['seq-1'], fails: {} });
  for (const id of ['seq-1', 'seq-2', 'seq-2', 'my-x', 'new-1']) m.progressStore.miss(id);
  assert.deepEqual(m.progressStore.get().fails, { 'seq-2': 2 });
});

test('그리기 문제는 갈래가 없어서 답이 하나이고, 카드 수가 꼭 맞는다', () => {
  assert.equal(m.levelsOf('draw').length, 8);
  for (const level of m.levelsOf('draw')) {
    // 가장 짧은 길이 모든 칸을 지난다. 지름길이 있으면 글자를 다 그리지 않고 끝난다.
    const way = m.shortest(level.rows, m.startOf(level.rows));
    const cells = level.rows.join('').replaceAll('#', '').length;
    const [program, times] = way.reduce(([p, t], dir) => (p.at(-1) === dir ? [p, [...t.slice(0, -1), t.at(-1) + 1]] : [[...p, dir], [...t, 1]]), [[], []]);
    assert.equal(way.length + 1, cells, level.id);
    const answer = m.solutions(level)[0];
    assert.ok(m.wins(level.rows, m.flatten(answer)), level.id);
    assert.equal(answer.program.length, level.slots, level.id);
    assert.deepEqual([answer.program, answer.times], [program, times], level.id);
    assert.ok(answer.times.every(n => n <= m.MAX_TIMES), level.id);
    assert.equal(m.runProgram(level.rows, m.flatten(answer)).path.length, cells, `${level.id}: 글자를 다 그려야 한다`);
    assert.match(level.cheer, /그렸어/);
  }
});

test('둘이서: 카드를 놓을 때만 차례가 바뀐다', () => {
  const at = (...actions) => play(m.initPuzzle(m.getLevel('seq-6')), ...actions).turn;
  assert.deepEqual([at(), at(...cards('down')), at(...cards('down', 'right'))], [0, 1, 0]);
  assert.equal(at(...cards('down'), { type: 'remove' }), 1);
  assert.equal(at(...cards('down'), { type: 'reset' }), 1);
  assert.equal(at(...cards('down', 'down', 'down', 'down', 'down', 'down')), 1, '꽉 차서 못 놓으면 그대로');
});

test('상장은 단계를 다 풀었을 때 한 번 권한다', () => {
  const seq = m.levelsOf('seq').map(l => l.id);
  assert.equal(m.newAward('seq-10', { ...m.EMPTY, done: seq.slice(1) }), null);
  assert.equal(m.newAward('seq-10', { ...m.EMPTY, done: seq }), 'seq');
  assert.equal(m.newAward('seq-10', { ...m.EMPTY, done: seq, awards: { seq: '2026-03-02' } }), null);
  for (const id of ['my-stoooooooooooooo', 'touch-tap']) assert.equal(m.newAward(id, { ...m.EMPTY, done: seq }), null);
  const read = m.parseProgress(JSON.stringify({ name: '가나다라마바사아자차카타', awards: { seq: '2026-03-02', fix: 'x', nope: '2026-03-02' } }));
  assert.deepEqual([read.name.length, read.awards], [m.NAME_MAX, { seq: '2026-03-02' }]);
});

test('한 칸씩: 누를 때마다 한 걸음 가고, 다시 출발하면 저절로 간다', () => {
  const run = play(m.initPuzzle(m.getLevel('seq-4')), ...cards('right', 'down', 'down'), { type: 'go' });
  assert.equal(play(run, { type: 'step' }), run, '출발을 두 번 누른 것은 받지 않는다');
  const first = play(run, { type: 'tick' }, { type: 'step' });
  assert.deepEqual([first.manual, first.run.frame, first.phase], [true, 2, 'running']);
  assert.equal(play(first, { type: 'step' }).run.frame, 3);
  assert.equal(play(first, { type: 'step' }, { type: 'step' }).phase, 'won');
  assert.equal(play(first, { type: 'stop' }, { type: 'go' }).manual, false);
  assert.equal(play(m.initPuzzle(m.getLevel('seq-4')), { type: 'step' }).phase, 'edit', '출발 전에는 아무 일도 없다');
  let guess = [{ type: 'star', at: { r: 1, c: 2 } }, { type: 'go' }, { type: 'step' }].reduce(m.guessReducer, m.initGuess(m.getLevel('guess-1')));
  assert.deepEqual([guess.manual, guess.frame], [false, 0]);
  guess = [{ type: 'tick' }, { type: 'step' }].reduce(m.guessReducer, guess);
  assert.deepEqual([guess.manual, guess.frame], [true, 2]);
  guess = [{ type: 'step' }].reduce(m.guessReducer, guess);
  assert.equal(guess.phase, 'won');
});

test('오늘의 놀이: 풀 수 있는 것만 고르고, 같은 날에는 같고, 틀렸던 문제가 하루걸러 나온다', () => {
  const ids = m.LEVELS.map(l => l.id);
  for (const count of [5, 9, 20, 40, ids.length]) {
    const progress = { ...m.EMPTY, input: 'touch', done: ids.slice(0, count) };
    for (let d = 1; d <= 28; d++) {
      const day = `2026-02-${String(d).padStart(2, '0')}`;
      const { items } = m.makePlan(progress, day);
      assert.deepEqual(m.makePlan(progress, day).items, items);
      assert.equal(new Set(items).size, 3, `${count} ${day}`);
      assert.equal(items[2], m.SURPRISE_ITEM);
      assert.ok(progress.done.includes(items[0]));
      if (count < ids.length) assert.ok(!progress.done.includes(items[1]) && m.isLevelOpen(m.getLevel(items[1]), progress));
    }
  }
  const hard = { ...m.EMPTY, done: ids.slice(0, 12), fails: { 'seq-7': 5, 'loop-1': 9 } };
  const again = [1, 2, 3, 4].map(d => m.makePlan(hard, `2026-02-0${d}`).items[0]);
  assert.ok(again.filter(id => id === 'seq-7').length >= 2, String(again));
  assert.ok(!again.includes('loop-1'), '아직 못 푼 문제는 다시 해 보기로 내지 않는다');
});

test('오늘의 놀이: 모든 문제가 돌아가며 나오고, 늘 세 개다', () => {
  const ids = m.LEVELS.map(l => l.id);
  const days = Array.from({ length: 400 }, (_, i) => m.dayKey(new Date(2026, 0, 1 + i)));
  const seen = (progress, slot) => new Set(days.map(day => m.makePlan(progress, day).items[slot]));
  const all = { ...m.EMPTY, done: ids };
  assert.equal(seen(all, 0).size, ids.length); assert.equal(seen(all, 1).size, ids.length);
  const ten = ids.slice(0, 10);
  assert.equal(seen({ ...m.EMPTY, done: ten, fails: { 'seq-7': 3 } }, 0).size, 10, '틀린 문제가 있어도 나머지가 빠지지 않는다');
  assert.deepEqual(m.makePlan({ ...m.EMPTY, unlockAll: true }, '2026-02-01').items, ['seq-1', 'seq-2', m.SURPRISE_ITEM]);
});

test('오늘의 놀이는 고른 것을 풀 때만 채워지고, 깨진 값은 버린다', () => {
  const today = m.dayKey();
  m.progressStore.set({ ...m.EMPTY, done: ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'seq-5'] });
  m.progressStore.planFor(today);
  const { items } = m.progressStore.get().plan;
  for (const id of ['touch-tap', items[0], items[0], m.SURPRISE_ITEM]) m.progressStore.countToday(id);
  assert.deepEqual([m.progressStore.get().plan.done, m.progressStore.get().solved], [[items[0], m.SURPRISE_ITEM], 4]);
  m.progressStore.planFor(today);
  assert.equal(m.progressStore.get().plan.done.length, 2, '같은 날 다시 열어도 그대로');
  assert.deepEqual(m.readPlan({ day: '2026-02-01', items: ['seq-1', 'new'], done: ['new', 'x'] }), { day: '2026-02-01', items: ['seq-1', 'new'], done: ['new'] });
  for (const bad of [null, 'x', { day: 'x', items: ['new'] }, { day: '2026-02-01', items: ['nope'] }, { day: '2026-02-01', items: [] }]) assert.equal(m.readPlan(bad), null);
});

test('빠르기: 걸음만 빨라지고, 첫걸음과 배우는 화면은 그대로다', () => {
  assert.deepEqual([1, 2, 3, .5].map(m.nextSpeed), [2, 3, 1, 1]);
  assert.deepEqual([.5, 1, 2].map(speed => m.pace(m.STEP_MS, speed)), [1300, 650, 325]);
  assert.deepEqual([.5, 1, 2, 3].map(m.firstPace), [900, 450, 450, 450]);
  assert.deepEqual([.5, 3].map(speed => m.calmPace(m.STEP_MS, speed)), [1300, 650]);
  // 빠르게 해도 느려지는 걸음은 없고, 너무 짧아 안 보이는 걸음도 없다
  for (const ms of [m.STEP_MS, m.LOOP_STEP_MS, m.PASS_MS, m.untilStep({ card: 0, nth: 1, loop: 9, passed: true })]) for (const speed of [2, 3]) assert.ok(m.pace(ms, speed) <= ms && m.pace(ms, speed) >= Math.min(ms, 120));
  // 옛 기록의 '천천히'는 이어지고, 모르는 값은 보통으로 읽는다
  assert.deepEqual([{ slow: true }, { slow: false }, { slow: true, speed: 2 }, { speed: 9 }, { speed: '3' }, {}].map(old => m.parseProgress(JSON.stringify(old)).speed), [.5, 1, 2, 1, 1, 1]);
});

test('함께 쓰는 아이: 새 아이는 처음부터 시작하고, 깨지거나 겹친 기록은 버린다', () => {
  const now = m.parseProgress(JSON.stringify({ input: 'touch', name: '하늘', done: ['seq-1'], muted: true, noRead: false, speed: 3, restAfter: 10, unlockAll: true, hat: 'ribbon', stamps: ['2026-03-02'] }));
  const kid = m.newKid(now, '바다');
  assert.deepEqual(kid, { ...m.EMPTY, name: '바다', input: 'touch', muted: true, speed: 3, restAfter: 10 });
  assert.deepEqual(m.parseProgress(JSON.stringify(kid)), kid);
  // 차례를 넘겨받으면 자기 기록에 지금 기기의 설정을 입는다. 모든 문제 열기는 자기 것 그대로다
  assert.deepEqual(m.takeTurn(now, { ...kid, speed: 1, restAfter: 0, unlockAll: false, input: 'mouse' }), { ...now, speed: 1, restAfter: 0, input: 'mouse' });
  assert.deepEqual([' ', ' 하늘 ', '바다'].map(name => m.nameProblem(name, [now])), ['empty', 'taken', null]);
  // 바꾸는 도중에 꺼지면 지금 노는 아이가 나머지에도 남아 있다
  assert.deepEqual(m.parseKids(JSON.stringify([kid, now, 3, null, [], 'x']), now), [kid]);
  for (const raw of [null, '', '{', '{}', '3']) assert.deepEqual(m.parseKids(raw, now), []);
  assert.equal(m.parseKids(JSON.stringify(Array.from({ length: 9 }, (_, i) => m.newKid(now, `아이${i}`))), now).length, m.MAX_KIDS - 1);
});

test('기록 파일은 그대로 되살아나고, 다른 파일은 거절한다', () => {
  const progress = m.parseProgress(JSON.stringify({ input: 'touch', done: ['seq-1'], name: '하늘', hat: 'ribbon', color: 'mint', photo: 'data:image/png;base64,AA', maps: ['my-stoooooooooooooo'], stamps: ['2026-03-02'], fails: { 'seq-2': 3 }, awards: { seq: '2026-03-02' } }));
  assert.deepEqual(m.readBackup(m.writeBackup(progress)), { progress, kids: [] });
  // 함께 쓰는 아이들도 한 파일에 들어가고, 옛 판이 만든 파일(progress만 있음)도 열린다
  const kids = [m.newKid(progress, '바다'), { ...m.newKid(progress, '구름'), done: ['seq-1', 'seq-2'] }];
  assert.deepEqual(m.readBackup(m.writeBackup(progress, kids)), { progress, kids });
  assert.deepEqual(m.readBackup(JSON.stringify({ app: 'kids-coding', version: 1, progress })), { progress, kids: [] });
  assert.deepEqual(m.readBackup(JSON.stringify({ app: 'kids-coding', version: 2, progress, kids: 'x' })), { progress, kids: [] });
  for (const bad of ['', '{', 'null', '[]', '{"done":["seq-1"]}', '{"app":"kids-coding"}', '{"app":"other","progress":{}}']) assert.equal(m.readBackup(bad), null, bad);
});

test('돌기: 보는 쪽을 기준으로 가고, 돌 때는 제자리에 있다', () => {
  const won = finish(play(m.initPuzzle(m.getLevel('turn-6')), ...cards('go', 'turnR', 'go', 'go')));
  assert.equal(won.phase, 'won', '아래를 볼 때 오른쪽은 화면의 왼쪽이다');
  assert.deepEqual(won.run.uses.map(u => [u.dir, !!u.turned]), [['down', false], ['left', true], ['left', false], ['left', false]]);
  assert.deepEqual(won.run.result.path[1], won.run.result.path[2]);
  const bump = finish(play(m.initPuzzle(m.getLevel('turn-2')), ...cards('go')));
  assert.deepEqual(bump.run.result.end, { kind: 'bump', index: 0 });
  assert.deepEqual([-90, 0, 90, 450, -450].map(m.facing), ['left', 'up', 'right', 'right', 'left']);
});

test('돌기: 꼭 맞는 카드 수로 풀리고, 어떤 목록에서도 힌트만 따라가면 풀린다', () => {
  assert.equal(m.levelsOf('turn').length, 8);
  for (const level of m.levelsOf('turn')) {
    assert.equal(m.turnAnswers(level)[0]?.length, level.slots, level.id);
    if (level.id !== 'turn-1') assert.ok(m.turnAnswers(level).every(answer => answer.some(card => card !== 'go')), level.id);
    let lists = [[]];
    for (let n = 0; n <= level.slots; n++) {
      for (const list of lists) {
        let program = list;
        for (let i = 0; !m.turnWins(level, program); i++) {
          assert.ok(i <= level.slots, `${level.id} ${list}`);
          program = applyHint(program, m.findTurnHint(level, program));
        }
      }
      lists = lists.flatMap(list => m.TURNS.map(card => [...list, card]));
    }
  }
  let stuck = play(m.initPuzzle(m.getLevel('turn-2')), ...cards('go'));
  for (let i = 0; i < 3; i++) stuck = finish(stuck);
  assert.deepEqual([stuck.hint, /돌기 카드를 눌러/.test(stuck.say)], [{ kind: 'replace', index: 0, need: 'turnR' }, true]);
});

test('몸 색은 도장으로 열리고, 모르는 색은 분홍으로 되돌린다', () => {
  assert.deepEqual([m.COLORS[0].stamps, m.COLORS.every((color, i) => !i || color.stamps > m.COLORS[i - 1].stamps)], [0, true]);
  assert.equal(m.parseProgress('{"color":"sky"}').color, 'sky');
  assert.equal(m.parseProgress('{"color":"gold"}').color, 'pink');
});

test('네 번 틀리면 푸는 법을 보여 주고, 푼 것으로 치지 않는다', () => {
  for (const level of LEVELS.filter(l => l.stage !== 'guess')) {
    const tries = level.face ? [cards('turnL')] : [level.given ? [] : cards('up'), cards('down'), cards('left')];
    let state = tries.map(list => play(m.initPuzzle(level), ...list)).map(finish).find(end => end.phase === 'failed');
    assert.ok(state, level.id);
    state = finish(finish(state));
    assert.equal(play(state, { type: 'show' }), state, `${level.id}: 세 번까지는 힌트만 준다`);
    state = finish(state);
    assert.ok(m.canShow(state) && /전구/.test(state.say), level.id);
    state = play(state, { type: 'show' });
    assert.deepEqual([state.phase, state.demo, state.run.result.end.kind], ['running', true, 'win'], level.id);
    assert.ok(state.program.length <= level.slots, level.id);
    for (let i = 0; state.phase === 'running'; i++) { assert.ok(i < 80); state = play(state, { type: 'tick' }); }
    assert.deepEqual([state.phase, state.demo, state.program, state.run], ['edit', false, level.given ?? [], null], level.id);
    assert.match(state.say, /네 차례/);
  }
});

test('보여 주는 도중에 멈춰도 답이 남지 않는다', () => {
  let state = play(m.initPuzzle(m.getLevel('seq-2')), ...cards('up'));
  for (let i = 0; i < 4; i++) state = finish(state);
  state = play(state, { type: 'show' }, { type: 'tick' }, { type: 'stop' });
  assert.deepEqual([state.phase, state.program, state.demo], ['edit', [], false]);
});

test('마지막 상장을 받은 뒤에 졸업장을 한 번 권한다', () => {
  const all = { ...m.EMPTY, done: LEVELS.map(l => l.id) };
  const awards = Object.fromEntries(m.STAGES.map(stage => [stage.id, '2026-03-02']));
  assert.equal(m.newAward('seq-10', all), 'seq', '단계의 상장이 먼저다');
  assert.equal(m.newAward('seq-10', { ...all, awards }), 'all');
  assert.equal(m.newAward('seq-10', { ...all, awards: { ...awards, all: '2026-03-02' } }), null);
  assert.equal(m.newAward('seq-10', { ...all, awards, done: all.done.slice(0, -1) }), null);
  assert.deepEqual([m.canGraduate(all), m.canGraduate(m.EMPTY)], [true, false]);
  // 문제가 늘기 전에 졸업한 아이는, 졸업장을 받았든 아직 안 열어 봤든 72문제의 졸업장을 그대로 본다
  const before = LEVELS.slice(0, 72).map(l => l.id), with80 = LEVELS.slice(0, 80).map(l => l.id);
  const old = (done, awards = {}) => m.parseProgress(JSON.stringify({ done, awards }));
  const got = old(before, { all: '2026-03-02' });
  assert.deepEqual([got, old(before), old(before.slice(1)), m.EMPTY].map(m.diplomaCount), [72, 72, 0, 0]);
  assert.deepEqual([m.isAllDone(got), m.nextUp(got)], [false, 'spin-1']);
  // 새 문제를 더 풀어도 받은 졸업장은 바뀌지 않고, 다시 권하지도 않는다
  assert.equal(m.diplomaCount({ ...got, done: [...before, 'spin-1'] }), 72);
  assert.deepEqual([m.diplomaCount({ ...got, done: all.done }), m.canGraduate({ ...got, done: all.done })], [72, false]);
  // 80문제이던 판(graduated만 있고 total은 없다)에서 다 풀고 졸업장을 안 열어 본 아이도 마찬가지다
  assert.deepEqual([with80, with80.slice(1), before].map(done => m.diplomaCount(m.parseProgress(JSON.stringify({ done, graduated: 0, awards: {} })))), [80, 0, 0]);
  assert.equal(m.diplomaCount(m.parseProgress(JSON.stringify({ done: with80, graduated: 72, awards: { all: '2026-03-02' } }))), 72);
  // 앞으로 단계가 또 늘어도, 그때의 문제를 다 풀었으면 졸업한 것이다
  assert.equal(m.diplomaCount(m.parseProgress(JSON.stringify({ done: with80.slice(0, 64), graduated: 0, total: 64, awards: {} }))), 64);
  // 아직 안 받았으면 모두 푼 뒤에 전체 문제의 졸업장을 받는다
  assert.deepEqual([m.diplomaCount({ ...old(before), done: all.done }), m.diplomaCount(all)], [LEVELS.length, LEVELS.length]);
  // 새 기록은 앞의 문제를 다 풀었다고 졸업한 것이 아니다
  assert.equal(m.diplomaCount(m.parseProgress(JSON.stringify({ ...m.EMPTY, done: with80 }))), 0);
  assert.equal(m.parseProgress('{"awards":{"all":"2026-03-02"}}').awards.all, '2026-03-02');
});

test('논 시간만큼만 세고, 오래 비웠으면 처음부터 센다', () => {
  const minute = 60_000;
  /** 누른 때(분)를 차례로 넣는다. */
  const press = (...times) => times.reduce((clock, at) => m.addPlay(clock, at * minute), m.NEW_CLOCK);
  assert.equal(press(100).played, 0, '처음 누른 것은 0부터');
  assert.equal(press(100, 100.5, 101).played, minute);
  assert.equal(press(100, 104).played, minute, '켜 두기만 한 시간은 1분까지만');
  assert.equal(press(100, 101, 106).played, 0, '5분을 비우면 쉰 것');
  assert.equal(press(100, 101, 90).played, minute, '시계가 뒤로 가도 줄지 않는다');
  assert.deepEqual([101.5, 107].map(at => m.skipPlay(press(100, 101), at * minute).played), [minute, 0], '어른 화면을 본 시간은 더하지 않는다');
  const busy = press(...Array.from({ length: 16 }, (_, i) => i));
  assert.deepEqual([10, 15, 20, 0].map(after => m.isRestTime(busy, after, 15 * minute)), [true, true, false, false]);
  assert.deepEqual([19, 20].map(now => m.isRestTime(busy, 15, now * minute)), [true, false], '누르지 않고 화면만 바뀌어도 오래 비웠으면 쉰 것');
  assert.deepEqual(['{"restAfter":0}', '{"restAfter":7}', '{"restAfter":"15"}', '{}'].map(raw => m.parseProgress(raw).restAfter), [0, 15, 15, 15]);
});

test('논 시간과 푼 수를 날마다 모으고, 깨진 기록은 버린다', () => {
  let log = m.addLog([], '2026-03-02', { solved: 1 });
  log = m.addLog(m.addLog(log, '2026-03-01', { ms: 5 }), '2026-03-02', { ms: 90_000, solved: 1 });
  assert.deepEqual(log, [{ day: '2026-03-01', ms: 5, solved: 0 }, { day: '2026-03-02', ms: 90_000, solved: 2 }]);
  for (let i = 10; i < 30; i++) log = m.addLog(log, `2026-03-${i}`, { solved: 1 });
  assert.deepEqual([log.length, log[0].day, log.at(-1).day], [14, '2026-03-16', '2026-03-29']);
  assert.deepEqual(m.addLog(log, '2026-01-05', { solved: 1 }).at(-1), { day: '2026-01-05', ms: 0, solved: 1 }, '날짜가 미래였다가 돌아와도 오늘이 남는다');
  const read = m.parseProgress(JSON.stringify({ log: [null, 3, { day: 'x', ms: 1 }, { day: '2026-03-02', ms: -4, solved: '2' }, { day: '2026-03-01', ms: 7.9, solved: 1 }] })).log;
  assert.deepEqual(read, [{ day: '2026-03-02', ms: 0, solved: 0 }, { day: '2026-03-01', ms: 7, solved: 1 }]);
  const old = m.parseProgress(JSON.stringify({ day: '2026-03-02', solved: 5, stamps: ['2026-03-01', '2026-03-02'] }));
  assert.deepEqual(old.log, [{ day: '2026-03-01', ms: 0, solved: 3 }, { day: '2026-03-02', ms: 0, solved: 5 }], '1.1까지의 기록');
  assert.match(m.newsWords(old, new Date(2026, 2, 2)), /최근 7일: 2일 동안 8번 풀었어요/);
  assert.deepEqual(m.parseProgress('{"log":"x"}').log, []);
  assert.deepEqual([0, 10, 89_000, 91_000].map(m.minutes), [0, 1, 1, 2]);
});

test('최근 이레는 달이 바뀌어도 이어지고, 소식에는 보여 준 것만 들어간다', () => {
  const now = new Date(2026, 2, 2, 8); // 3월 2일 월요일 아침
  const log = [{ day: '2026-02-20', ms: 9e6, solved: 9 }, { day: '2026-02-28', ms: 600_000, solved: 4 }, { day: '2026-03-02', ms: 120_000, solved: 1 }];
  const week = m.lastWeek(log, now);
  assert.deepEqual(week.map(item => item.day), ['2026-02-24', '2026-02-25', '2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
  assert.deepEqual([week.map(item => item.weekday).join(''), week[4].solved, week[5].ms], ['화수목금토일월', 4, 0]);
  const words = m.newsWords({ ...m.EMPTY, name: ' 하늘 ', log, done: ['touch-tap', 'seq-1', 'seq-2'], fails: { 'seq-2': 4, 'seq-3': 3, 'seq-4': 1 }, photo: 'data:image/png;base64,AA' }, now);
  assert.equal(words, ['하늘의 꼬마 코딩 소식 (3월 2일)', '푼 문제: 2 / 96', '최근 7일: 2일 동안 약 12분 놀고 5번 풀었어요.', '다음 문제: 순서 3', '여러 번 틀린 문제: 순서 2(4번, 풀었어요), 순서 3(3번)'].join('\n'));
  const all = m.newsWords({ ...m.EMPTY, done: LEVELS.map(l => l.id) }, now);
  assert.match(all, /^꼬마 코딩 소식[^]*96 \/ 96[^]*아직 놀지 않았어요[^]*모든 문제를 풀었어요!$/);
});

test('그림 설명: 단계마다 있고, 시연은 말한 대로 움직인다', () => {
  for (const { id } of m.STAGES) {
    const pages = m.LESSONS[id];
    assert.ok(pages.length >= 2 && pages.length <= 3, id);
    pages.forEach(({ level, plan, say }, i) => {
      const { result, uses } = m.execute({ level, ...plan });
      assert.equal(result.end.kind, id === 'fix' && i === 0 ? 'bump' : 'win', `${id} ${i + 1}장`);
      assert.equal(plan.times.length, plan.program.length, `${id} ${i + 1}장`);
      assert.ok(uses.length >= m.lastFrame(result), `${id} ${i + 1}장: 걸음마다 빛날 카드가 있다`);
      assert.ok(level.rows.every(row => row.length === level.rows[0].length), id);
      assert.ok(say.length <= 32, `${say}: 두 줄에 들어가야 한다`);
    });
  }
});

test('그림 설명: 처음 만나는 단계에서만 저절로 나온다', () => {
  assert.equal(m.needsLesson('seq', m.EMPTY), true);
  assert.equal(m.needsLesson('seq', { ...m.EMPTY, lessons: ['seq'] }), false);
  assert.equal(m.needsLesson('seq', { ...m.EMPTY, done: ['seq-1'] }), false, '이미 풀던 아이를 막지 않는다');
  assert.equal(m.needsLesson('loop', { ...m.EMPTY, lessons: ['seq'] }), true);
  assert.deepEqual(m.parseProgress('{"lessons":["loop","x","seq","seq",3]}').lessons, ['seq', 'loop']);
  assert.deepEqual(['{"lessons":"seq"}', '{}'].map(raw => m.parseProgress(raw).lessons), [[], []]);
});

/** 글로 쓴 블록을 글자만 보고 그대로 실행한다. 카드로 실행한 것과 견주려고 앱의 실행 규칙을 쓰지 않는다. */
function runBlocks(level, blocks) {
  const DELTA = { 위: [-1, 0], 아래: [1, 0], 왼쪽: [0, -1], 오른쪽: [0, 1] }, ROUND = ['위', '오른쪽', '아래', '왼쪽'];
  const mine = blocks.find(block => block.text === '내 카드가 하는 일')?.inside;
  let { r, c } = m.startOf(level.rows), look = { up: '위', right: '오른쪽', down: '아래', left: '왼쪽' }[level.face];
  const at = (y, x) => level.rows[y]?.[x], left = new Set(m.applesOf(level.rows).map(apple => `${apple.r},${apple.c}`));
  let won = false, crashed = false, steps = 0;
  const go = dir => { const [y, x] = DELTA[dir]; if ((at(r + y, c + x) ?? '#') === '#') { crashed = true; return; } r += y; c += x; left.delete(`${r},${c}`); won = at(r, c) === '*' && !left.size; };
  const run = list => { for (const { text, inside } of list) { if (won || crashed || ++steps > 500) return; act(text, inside); } };
  function act(text, inside) {
    let found;
    if (text === '앞으로 한 칸 가기') go(look);
    else if ((found = text.match(/^(위|아래|왼쪽|오른쪽)(?:으)?로 한 칸 가기$/))) go(found[1]);
    else if ((found = text.match(/^(왼쪽|오른쪽)으로 돌기$/))) look = ROUND[(ROUND.indexOf(look) + (found[1] === '왼쪽' ? 3 : 1)) % 4];
    else if ((found = text.match(/^(위|아래|왼|오른)쪽 보기$/))) look = ROUND.find(name => name.startsWith(found[1]));
    else if ((found = text.match(/^(\d)번 되풀이하기$/))) for (let i = 0; i < Number(found[1]); i++) run(inside);
    else if (/^(사과를 다 먹고 )?별에 닿을 때까지 되풀이하기$/.test(text)) { assert.equal(text.startsWith('사과'), m.applesOf(level.rows).length > 0); while (!won && !crashed && steps < 500) run(inside); }
    else if (text === '만약 앞이 막혔다면') { const [y, x] = DELTA[look]; if ((at(r + y, c + x) ?? '#') === '#') run(inside); }
    else if ((found = text.match(/^만약 (빨간|파란|하얀) 꽃을 만났다면$/))) { if (at(r, c) === { 빨간: 'r', 파란: 'b', 하얀: 'w' }[found[1]]) run(inside); }
    else if (text === '내 카드 하기') run(mine);
    else assert.fail(`모르는 블록: ${text}`);
  }
  assert.equal(blocks[0].text, '출발을 눌렀을 때');
  run(blocks[0].inside);
  return won;
}

test('카드를 글로 쓴 것을 그대로 따라 하면 별에 닿는다', () => {
  let seed = 3;
  const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const mixed = m.MIXES.flatMap(mix => Array.from({ length: 20 }, (_, i) => m.mixedLevel(mix, i, random)));
  const mine = DIRS.map(face => m.getLevel(m.mapId(m.BLANK_MAP, face)));
  const kinds = new Set();
  const look = blocks => blocks.forEach(({ kind, inside = [] }) => { kinds.add(kind); look(inside); });
  for (const level of [...LEVELS.filter(l => l.stage !== 'guess'), ...mixed, ...mine, m.getLevel(m.mapId(m.BLANK_MAP))]) {
    const blocks = m.toBlocks(level, m.answerOf(level));
    look(blocks);
    assert.ok(runBlocks(level, blocks), `${level.id} ${JSON.stringify(blocks)}`);
  }
  assert.deepEqual([...kinds].sort(), ['go', 'if', 'loop', 'mine', 'start', 'turn']);
  // 한 번만 하는 것에는 되풀이를 쓰지 않는다
  assert.deepEqual(m.toBlocks(m.getLevel('loop-2'), { program: ['down', 'right'], times: [3, 1], loops: 1 })[0].inside.map(block => block.text), ['3번 되풀이하기', '오른쪽으로 한 칸 가기']);
  // 틀린 카드는 틀린 대로 쓴다
  assert.ok(!runBlocks(m.getLevel('sense-1'), m.toBlocks(m.getLevel('sense-1'), { program: ['go', 'ifL'], times: [1, 1], loops: 1 })));
});

/** 제자리에서 돌거나 지나간 걸음은 빼고, 옮겨 간 자리만. */
const walked = ({ result, uses }) => result.path.filter((_, i) => !i || !uses[i - 1].turned);

test('진짜 코드: 푼 카드와 똑같이 별까지 가고, 한 번만 하는 것에는 for를 쓰지 않는다', () => {
  const levels = LEVELS.filter(m.hasCode);
  assert.deepEqual([...new Set(levels.map(l => l.stage))].sort(), ['apple', 'card', 'draw', 'fix', 'loop', 'rule', 'sense', 'seq', 'spin', 'turn', 'until']);
  for (const level of levels) {
    const plan = m.answerOf(level), code = m.toCode(level, plan), run = m.runCode(level.rows, code, level.face);
    assert.equal(run.end, 'win', level.id);
    assert.deepEqual(run.path, walked(m.execute({ level, ...plan })), level.id);
    assert.equal(run.dirs.length, run.path.length - 1); assert.equal(run.steps[run.steps.length - 1].at, run.path.length - 1);
    // 그리기는 카드가 여섯 장까지라 길다. 화면에서는 지금 하는 줄을 따라간다
    assert.ok(code.length <= (level.stage === 'draw' ? 12 : 9), `${level.id}: 코드가 너무 긺`);
    // 안으로 들어간 줄은 언제나 콜론으로 끝난 줄 바로 아래에서 시작한다
    code.forEach((line, i) => assert.equal(line.depth - (code[i - 1]?.depth ?? 0) > 0, i > 0 && m.textOf(code[i - 1]).endsWith(':'), `${level.id}: ${i}번째 줄의 들여쓰기`));
    run.steps.forEach(({ line, around }) => around.forEach(at => assert.ok(m.textOf(code[at]).endsWith(':') || code[at].kind === 'call', `${level.id}: ${line}을 품은 줄`)));
  }
  const python = (program, times, loops = 1, level = {}) => m.pythonOf(m.toCode(level, { program, times, loops }));
  assert.equal(python(['down', 'right'], [3, 1]), 'for i in range(3):\n    아래()\n오른쪽()');
  assert.equal(python(['right', 'down'], [1, 1], 3), 'for i in range(3):\n    오른쪽()\n    아래()');
  assert.equal(python(['me', 'up'], [1, 1], 1, { mine: { kind: 'use', cards: ['right', 'down'] } }), 'def 내카드():\n    오른쪽()\n    아래()\n내카드()\n위()');
  assert.equal(python(['up'], [1], 1, { mine: { kind: 'make', cards: ['me', 'left', 'me'] } }), 'def 내카드():\n    위()\n내카드()\n왼쪽()\n내카드()');
  // 비워 두고도 푼 꽃은 적지 않는다
  assert.equal(python(['right', null, 'up'], [1, 1, 1], 1, { rules: ['r', 'b'] }), '보기("오른쪽")\nwhile not 별():\n    if 파란꽃():\n        보기("위")\n    앞으로()');
  // 돌기 단계의 카드. 막히면 카드는 if 한 줄과 그 속의 돌기 한 줄이 된다
  assert.equal(python(['go', 'turnL'], [1, 1], 1, { face: 'up' }), '앞으로()\n왼쪽돌기()');
  assert.equal(python(['go', 'turnR'], [1, 1], 3, { face: 'up' }), 'for i in range(3):\n    앞으로()\n    오른쪽돌기()');
  assert.equal(python(['ifL', 'go'], [1, 1], 1, m.getLevel('sense-1')), 'while not 별():\n    if 막힘():\n        왼쪽돌기()\n    앞으로()');
  // 사과가 있는 길에서는 다 먹어야 별을 먹는다고 알려 준다
  assert.match(m.meaningOf(m.toCode(m.getLevel('until-5'), { program: ['go'], times: [1], loops: 1 })[0]), /사과/); assert.doesNotMatch(m.meaningOf(m.toCode(m.getLevel('until-1'), { program: ['go'], times: [1], loops: 1 })[0]), /사과/);
});

test('진짜 코드: 사과 모으기와 고치기도 어떤 카드를 놓아도 문제를 풀 때와 똑같이 간다', () => {
  const ends = new Set();
  for (const level of LEVELS.filter(l => l.stage === 'apple' || l.stage === 'fix')) {
    let lists = [[]];
    for (let size = 1; size <= level.slots; size++) {
      lists = lists.flatMap(list => DIRS.map(card => [...list, card]));
      for (const program of lists) {
        const { path, end } = m.runProgram(level.rows, program), run = m.runCode(level.rows, m.toCode(level, { program, times: program.map(() => 1), loops: 1 }));
        // 조합이 많아 글자로 견준다
        if (JSON.stringify([run.path, run.end]) !== JSON.stringify([path, end.kind])) assert.fail(`${level.id} ${program}`);
        ends.add(run.miss ?? run.end);
      }
    }
    // 빈칸을 남기고는 풀리지 않으므로, 코드로 바꿀 때 빈칸은 없다
    level.given?.forEach((card, i) => { if (card === null) assert.ok(lists.every(list => !m.wins(level.rows, list.slice(0, i))), `${level.id}: 빈칸 앞에서 풀림`); });
  }
  assert.deepEqual([...ends].sort(), ['apple', 'bump', 'short', 'win']);
});

test('진짜 코드: 돌기 단계들은 어떤 카드를 놓아도 문제를 풀 때와 똑같이 간다', () => {
  const ends = new Set(), missed = new Set();
  for (const level of LEVELS.filter(l => l.face)) {
    let lists = [[]];
    for (let size = 1; size <= level.slots; size++) {
      lists = lists.flatMap(list => m.turnCards(level).map(card => [...list, card]));
      for (const program of lists) for (const loops of level.repeat ? [1, 2, 3, 4, 5] : [1]) {
        const turned = m.runTurns(level, program, loops), run = m.runCode(level.rows, m.toCode(level, { program, times: program.map(() => 1), loops }), level.face);
        const label = `${level.id} ${program} ${loops}`;
        assert.deepEqual(run.path, walked(turned), label); assert.equal(run.end, turned.result.end.kind, label);
        // 돌고 난 뒤에 보는 쪽도 같다. 그림의 세모가 이 각도로 돈다
        const last = run.steps[run.steps.length - 1]; if (last) assert.equal(last.angle, turned.uses.findLast(use => !use.passed).angle, label);
        ends.add(run.end); missed.add(run.miss);
      }
    }
  }
  assert.deepEqual([...ends].sort(), ['bump', 'round', 'short', 'win']); assert.deepEqual([...missed].map(String).sort(), ['apple', 'null', 'still']);
});

test('진짜 코드: 만약에와 내 카드는 어떤 카드를 놓아도 문제를 풀 때와 똑같이 간다', () => {
  const END = { win: 'win', bump: 'bump', short: 'round' };
  const all = (slots, cards) => Array.from({ length: slots }).reduce(lists => lists.flatMap(list => cards.map(card => [...list, card])), [[]]);
  const ends = new Set();
  for (const level of LEVELS.filter(l => l.stage === 'rule' || l.stage === 'card')) for (const program of all(level.slots, level.mine?.kind === 'use' ? [...DIRS, 'me'] : DIRS)) {
    const { result } = level.rules ? m.runRules(level, program) : m.runMine(level, program), run = m.runCode(level.rows, m.toCode(level, { program, times: program.map(() => 1), loops: 1 }));
    const label = `${level.id} ${program}`;
    // 빙빙 돌 때는 문제보다 먼저 알아채기도 한다. 그때까지 간 길은 같다
    assert.deepEqual(run.path, run.end === 'round' ? result.path.slice(0, run.path.length) : result.path, label); assert.equal(run.end, level.rules ? END[result.end.kind] : result.end.kind, label); ends.add(run.end);
  }
  assert.deepEqual([...ends].sort(), ['bump', 'round', 'short', 'win']);
});

test('진짜 코드: 누르면 그 줄만 바뀌고, 여러 번 누르면 처음으로 돌아온다', () => {
  const code = m.toCode({}, { program: ['up', 'right'], times: [3, 1], loops: 1 });
  const press = (line, times, from = code) => Array.from({ length: times }).reduce(now => m.changeLine(now, line), from);
  assert.equal(m.pythonOf(press(0, 1)), 'for i in range(4):\n    위()\n오른쪽()');
  assert.equal(m.pythonOf(press(0, 3)), 'for i in range(1):\n    위()\n오른쪽()', '한 번으로 줄여도 for는 남는다');
  assert.deepEqual(press(0, m.MAX_TIMES), code);
  assert.equal(m.pythonOf(press(1, 1)), 'for i in range(3):\n    오른쪽()\n오른쪽()');
  assert.deepEqual(press(1, DIRS.length), code);
  // 돌기 단계의 명령은 앞으로, 왼쪽돌기, 오른쪽돌기를 돈다
  const turns = m.toCode({ face: 'up' }, { program: ['go'], times: [1], loops: 1 });
  assert.deepEqual([1, 2, 3].map(times => m.pythonOf(press(0, times, turns))), ['왼쪽돌기()', '오른쪽돌기()', '앞으로()']);
  // 줄과 맞지 않는 값은 넣지 않는다
  assert.deepEqual(m.setValue(turns, 0, 'up'), turns); assert.deepEqual(m.setValue(code, 1, 'turnL'), code);
  // 보는 쪽도 바뀐다. 고칠 글자가 없는 줄은 그대로다
  const rule = m.toCode({ rules: ['r'] }, { program: ['right', 'down'], times: [1, 1], loops: 1 });
  assert.equal(m.textOf(press(3, 1, rule)[3]), '        보기("왼쪽")');
  rule.forEach((line, i) => { if (!m.isChangeable(line)) assert.deepEqual(press(i, 1, rule), rule); });
});

test('진짜 코드: 끝난 까닭을 말하고, 화면에 있는 코드로만 설명한다', () => {
  const plan = (...program) => ({ program, times: program.map(() => 1), loops: 1 });
  const rows = ['S..*'], words = times => m.codeEndWords(m.runCode(rows, m.toCode({}, { program: ['right'], times: [times], loops: 1 })));
  assert.match(words(3), /별까지 갔어/); assert.match(words(5), /여기서 멈췄어/); assert.match(words(2), /여기야/);
  assert.match(m.codeEndWords(m.runCode(rows, m.toCode({}, plan('up')))), /막혔어/);
  // 꽃 사이를 끝없이 오가면 멈춘다
  assert.match(m.codeEndWords(m.runCode(['r.Sb*'], m.toCode({ rules: ['r', 'b'] }, plan('right', 'right', 'left')))), /빙빙/);
  // 돌기 단계: 제자리에서만 돌거나 사과를 남겼으면 그렇게 말한다
  const told = (id, ...program) => { const level = m.getLevel(id); return m.codeEndWords(m.runCode(level.rows, m.toCode(level, plan(...program)), level.face)); };
  assert.match(told('until-1', 'turnL'), /제자리/); assert.match(told('until-5', 'turnL', 'turnL', 'go'), /빙빙/); const square = m.getLevel('spin-5'); assert.match(m.codeEndWords(m.runCode(square.rows, m.toCode(square, plan('go', 'go')), square.face)), /사과/);
  const story = (program, level = {}, times = 1) => m.storyOf(m.toCode(level, { ...plan(...program), times: program.map(() => times) }));
  const ids = pages => pages.map(page => page.id);
  const mine = { mine: { kind: 'use', cards: ['right', 'down'] } }, rules = { rules: ['r', 'b'] }, sense = m.getLevel('sense-1');
  assert.deepEqual(ids(story(['go'], { face: 'up' })), ['card', 'adult']); assert.deepEqual(ids(story(['go', 'turnL'], { face: 'up' })), ['card', 'turn', 'adult']);
  assert.deepEqual(ids(story(['ifR', 'go'], sense)), ['card', 'turn', 'until', 'wall', 'adult']);
  assert.deepEqual(story(['ifR', 'go'], sense)[3].rows.map(row => row.code), ['if 막힘():', '    오른쪽돌기()']);
  assert.deepEqual(ids(story(['right'])), ['card', 'why', 'adult']);
  assert.deepEqual(ids(story(['down'], {}, 4)), ['card', 'loop', 'why', 'adult']);
  assert.deepEqual(ids(story(['me'], mine)), ['card', 'mine', 'why', 'adult']);
  assert.deepEqual(ids(story(['right', 'down', 'left'], rules)), ['look', 'until', 'if', 'adult']);
  // 나올 수 있는 장은 모두 기록할 수 있어야 한다. 아니면 볼 때마다 다시 나온다
  assert.deepEqual(m.STORY_IDS.filter(id => ![...story(['down'], {}, 4), ...story(['me'], mine), ...story(['right', 'down', 'left'], rules), ...story(['ifR', 'go'], sense)].some(page => page.id === id)), []);
  const codes = page => page.rows.map(row => row.code);
  assert.deepEqual(codes(story(['down'], {}, 4)[1]), ['for i in range(4):', '    아래()']);
  assert.deepEqual(codes(story(['left'])[1]), ['def 왼쪽():', '    지렁이.x -= 1']);
  assert.deepEqual(codes(story(['right', 'down', 'left'], rules)[2]), ['if 빨간꽃():', '    보기("아래")']);
  assert.deepEqual(m.parseProgress('{"codeStory":["why","x","card","card"]}').codeStory, ['card', 'why']);
  assert.deepEqual(['{"codeStory":3}', '{}'].map(raw => m.parseProgress(raw).codeStory), [[], []]);
});

test('코딩 찾기: 물건이 하는 줄이 모두 있고, 배운 이름을 하나씩 알려 준다', () => {
  assert.deepEqual(m.FINDS.map(({ say }) => say.match(/‘(.+)’/)?.[1]), ['순차', '반복', '조건', '함수', undefined]);
  for (const find of m.FINDS) {
    find.lines.forEach(({ depth, code }, i) => assert.equal(depth - (find.lines[i - 1]?.depth ?? 0) > 0, i > 0 && find.lines[i - 1].code.endsWith(':'), `${find.id}: ${code}의 들여쓰기`));
    const used = new Set(find.runs.flatMap(({ steps }) => steps.flatMap(({ line }) => [line, ...m.aroundOf(find, line)])));
    find.lines.forEach(({ code }, i) => assert.ok(used.has(i), `${find.id}: ${code}가 한 번도 빛나지 않음`));
  }
  const at = id => m.FINDS.find(find => find.id === id);
  assert.deepEqual(m.aroundOf(at('robot'), 2), [1, 0]); assert.deepEqual(m.aroundOf(at('oven'), 2), [0, 4], '부른 줄도 함께 빛난다'); assert.deepEqual(m.aroundOf(at('washer'), 1), []);
});

test('컴퓨터 말: 글자와 그림의 0과 1이 맞고, 언어마다 같은 인사를 하는 줄이 하나씩 있다', () => {
  assert.equal(m.PLACES.reduce((sum, place) => sum + place), 255);
  assert.deepEqual([0, 1, 65, 255].map(m.bitsOf), ['00000000', '00000001', '01000001', '11111111']);
  const at = id => m.IDEAS.find(idea => idea.id === id).choices;
  assert.deepEqual(at('letter').map(({ name, bytes, rows }) => [name, bytes, rows[0].code]), [['A', [65], 'A = 65'], ['B', [66], 'B = 66'], ['C', [67], 'C = 67'], ['가', [0xea, 0xb0, 0x80], '11101010 10110000 10000000']]);
  assert.equal(new TextDecoder().decode(new Uint8Array(at('letter')[3].bytes)), '가');
  for (const { name, bytes, rows } of at('picture')) { assert.equal(bytes.length, 8, name); assert.ok(bytes.every(byte => byte >= 0 && byte <= 255), name); assert.equal(rows[0].code, m.bitsOf(bytes[0]), name); }
  assert.deepEqual(at('language').map(({ name }) => name), ['파이썬', '자바스크립트', '자바', 'C', 'C++']);
  for (const { name, rows } of at('language')) {
    assert.equal(rows.filter(({ code }) => code.includes('"안녕!"')).length, 1, name);
    assert.ok(rows.every(({ what }) => what), `${name}: 우리말 뜻이 없는 줄`);
    const code = rows.map(row => row.code).join(''); for (const [open, close] of ['()', '{}', '[]']) assert.equal(code.split(open).length, code.split(close).length, `${name}: ${open}${close} 짝`);
  }
});

const quizRun = (state, ...actions) => {
  let now = actions.reduce(m.quizReducer, state);
  now = m.quizReducer(now, { type: 'go' });
  for (let i = 0; now.phase === 'running'; i++) { assert.ok(i < 80, '실행이 끝나야 한다'); now = m.quizReducer(now, { type: 'tick' }); }
  return now;
};

test('코드 풀기: 문제마다 답이 하나뿐이고, 옳은 코드는 끝까지 실행된다', () => {
  assert.equal(new Set(m.QUIZZES.map(quiz => quiz.id)).size, m.QUIZZES.length);
  assert.deepEqual([...new Set(m.QUIZZES.map(quiz => quiz.stage))], m.QUIZ_STAGES);
  const values = line => ({ loop: [1, 2, 3, 4, 5], go: DIRS, look: DIRS, act: m.TURNS })[line.kind] ?? [];
  for (const stage of m.QUIZ_STAGES) assert.equal(m.quizzesOf(stage).length, 4, stage);
  for (const quiz of m.QUIZZES) {
    const { id, rows, code, face } = quiz, run = m.runCode(rows, code, face), wins = code => m.runCode(rows, code, face).end === 'win';
    assert.equal(!!face, code.some(line => line.kind === 'act'), `${id}: 돌기 코드에는 처음에 보는 쪽이 있어야 함`);
    assert.equal(run.end, 'win', id); assert.ok(!run.cut, `${id}: 별에 닿고도 줄이 남음`);
    assert.ok(rows.every(row => row.length === rows[0].length), id); assert.ok(code.length <= 7, `${id}: 코드가 일곱 줄을 넘음`);
    if (quiz.kind === 'fill') {
      const answer = m.answerValue(quiz);
      assert.deepEqual(quiz.choices.filter(value => wins(m.setValue(code, quiz.line, value))), [answer], id); assert.equal(new Set(quiz.choices).size, 3, id);
      // 고른 것이 모두 실제로 들어갈 수 있는 것이어야 한다
      for (const value of quiz.choices) assert.equal(m.valueOf(m.setValue(code, quiz.line, value)[quiz.line]), value, id);
    } else if (quiz.kind === 'fix') {
      const wrong = m.initQuiz(quiz).code;
      assert.ok(!wins(wrong), id);
      const fixes = wrong.flatMap((line, i) => values(line).filter(value => wins(m.setValue(wrong, i, value))).map(value => [i, value]));
      assert.deepEqual(fixes, [[quiz.line, m.answerValue(quiz)]], `${id}: 한 줄만 고쳐서 되는 방법`);
    } else assert.ok(!rows.some(row => row.includes('#')), `${id}: 막힌 칸이 답을 알려 줌`);
  }
});

test('코드 풀기: 고르고 실행하면 맞고, 틀릴수록 자세히 알려 준다', () => {
  const find = id => m.initQuiz(m.QUIZZES.find(quiz => quiz.id === id));
  for (const quiz of m.QUIZZES) {
    const start = m.initQuiz(quiz), path = m.runCode(quiz.rows, quiz.code, quiz.face).path;
    const presses = quiz.kind === 'fix' ? Array.from({ length: 5 }, (_, i) => i).find(n => m.valueOf(Array.from({ length: n }).reduce(code => m.changeLine(code, quiz.line), start.code)[quiz.line]) === m.answerValue(quiz)) : 0;
    const actions = quiz.kind === 'fill' ? [{ type: 'pick', value: m.answerValue(quiz) }] : quiz.kind === 'fix' ? Array.from({ length: presses }, () => ({ type: 'change', line: quiz.line })) : [{ type: 'star', at: path[path.length - 1] }];
    assert.equal(quizRun(start, ...actions).phase, 'won', quiz.id);
  }
  // 고르기 전에는 실행되지 않는다
  const fill = find('loop-1');
  assert.equal(m.blankLine(fill), 0); assert.equal(m.quizReducer(fill, { type: 'go' }).phase, 'edit'); assert.match(m.quizReducer(fill, { type: 'go' }).say, /먼저 빈칸/); assert.match(m.quizReducer(find('seq-1'), { type: 'go' }).say, /먼저 별/);
  // 빈칸: 세 번 틀리면 답이 반짝이고, 다른 줄은 바꿀 수 없다
  let state = fill; const seen = [];
  for (let i = 0; i < 3; i++) { state = quizRun(state, { type: 'pick', value: 4 }); assert.equal(state.phase, 'missed'); seen.push([state.say, m.quizHint(state).choice]); }
  assert.match(seen[0][0], /다른 것을/); assert.match(seen[1][0], /세어 봐/); assert.deepEqual(seen.map(([, choice]) => choice), [null, null, 3]);
  assert.equal(m.quizReducer(fill, { type: 'change', line: 0 }), fill);
  // 고치기: 두 번째부터 줄을 짚고, 그 줄을 고쳤으면 짚지 않는다
  state = quizRun(quizRun(find('seq-3'))); assert.equal(m.quizHint(state).line, 2); assert.match(state.say, /반짝이는 줄/);
  assert.match(quizRun(state).say, /오른쪽으로 바꿔 봐/); assert.equal(m.quizHint(m.quizReducer(state, { type: 'change', line: 2 })).line, null);
  state = quizRun(state, { type: 'change', line: 2 }, { type: 'change', line: 0 }); assert.match(state.say, /처음 코드로/);
  const back = m.quizReducer(state, { type: 'reset' }); assert.deepEqual(back.code, find('seq-3').code); assert.equal(back.misses, state.misses);
  assert.match(quizRun(quizRun(quizRun(find('loop-3')))).say, /3번으로 바꿔/);
  // 돌기 단계: 고칠 명령의 이름까지 알려 주고, 제자리에서만 돌면 그렇게 말한다
  assert.match(quizRun(quizRun(quizRun(find('turn-3')))).say, /‘왼쪽돌기’로 바꿔/); assert.match(quizRun(find('sense-3'), { type: 'pick', value: 'turnL' }).say, /제자리/);
  // 답이 앞으로 가기면 돌라는 말로 들리지 않게 한다
  const twice = (id, value) => quizRun(quizRun(find(id), { type: 'pick', value })).say;
  assert.match(twice('until-1', 'turnL'), /가려면/); assert.match(twice('sense-3', 'turnR'), /가려면/); assert.match(twice('turn-2', 'go'), /어느 쪽을 볼지/);
  assert.deepEqual(['go', 'turnL', 'turnR'].map(m.choiceText), ['앞으로', '왼쪽돌기', '오른쪽돌기']);
  // 맞히기: 지나친 칸과 가지 않은 칸을 다르게 말한다
  assert.match(quizRun(find('seq-1'), { type: 'star', at: { r: 2, c: 1 } }).say, /지나쳤어/); assert.match(quizRun(find('seq-1'), { type: 'star', at: { r: 0, c: 0 } }).say, /여기까지/); assert.match(m.quizReducer(find('seq-1'), { type: 'star', at: { r: 2, c: 0 } }).say, /나오는 곳/);
  // 멈춤은 첫걸음 뒤에만 받는다
  const running = m.quizReducer(m.quizReducer(fill, { type: 'pick', value: 3 }), { type: 'go' });
  assert.equal(m.quizReducer(running, { type: 'stop' }), running); assert.equal(m.quizReducer(m.quizReducer(running, { type: 'tick' }), { type: 'stop' }).phase, 'edit');
});

test('코드 풀기: 카드로 배운 단계만큼 열리고, 푼 것은 별과 따로 모은다', () => {
  const at = patch => ({ ...m.EMPTY, ...patch }), stars = (stage, n) => m.levelsOf(stage).slice(0, n).map(level => level.id);
  const seq = at({ done: stars('seq', 5) }), loop = at({ done: [...stars('seq', 5), ...stars('loop', 3)] });
  assert.ok(m.isQuizOpen('seq', seq) && !m.isQuizOpen('loop', seq) && m.isQuizOpen('loop', loop) && m.isQuizOpen('card', at({ unlockAll: true })));
  assert.equal(m.nextQuiz(null, seq).id, 'seq-1'); assert.equal(m.nextQuiz('seq-1', at({ ...seq, quizzes: ['seq-1', 'seq-2'] })).id, 'seq-3');
  assert.equal(m.nextQuiz('seq-4', at({ ...seq, quizzes: ['seq-4'] })).id, 'seq-1', '건너뛴 것으로 돌아간다'); assert.equal(m.nextQuiz('seq-4', at({ ...seq, quizzes: stars('seq', 4) })), null);
  assert.equal(m.nextQuiz('seq-4', at({ ...loop, quizzes: stars('seq', 4) })).id, 'loop-1');
  assert.deepEqual(m.parseProgress('{"quizzes":["loop-2","x","seq-1","seq-1"]}').quizzes, ['seq-1', 'loop-2']); assert.deepEqual(['{"quizzes":7}', '{}'].map(raw => m.parseProgress(raw).quizzes), [[], []]);
  // 그 단계에서 처음 나오는 문법을 모두 풀어 준다
  assert.deepEqual(m.QUIZ_STAGES.map(stage => m.quizStory({ stage }).map(page => page.id).join()), ['card,why,adult', 'card,loop,why,adult', 'look,until,if,adult', 'card,mine,why,adult', 'card,turn,adult', 'card,turn,loop,adult', 'card,turn,until,adult', 'card,turn,until,wall,adult']);
});

const writeRun = state => {
  let now = m.writeReducer(state, { type: 'go' });
  for (let i = 0; now.phase === 'running'; i++) { assert.ok(i < 80, '실행이 끝나야 한다'); now = m.writeReducer(now, { type: 'tick' }); }
  return now;
};
const writing = id => m.initWrite(m.WRITES.find(write => write.id === id));
const put = piece => ({ type: 'put', piece }), OUT = { type: 'out' }, BACK = { type: 'remove' };
const wrote = (state, ...actions) => actions.reduce(m.writeReducer, state);
/** 반짝이는 것을 누른다. */
const obey = (state, { line, press }) => m.writeReducer(state, line !== null ? { type: 'change', line } : press === 'out' || press === 'remove' ? { type: press } : put(press));

test('코드 만들기: 정한 줄 수 안에서 풀리고, 배울 것을 쓰지 않으면 풀리지 않는다', () => {
  assert.deepEqual(m.WRITES.map(({ id }) => id), [1, 2, 3, 4, 5, 6, 7, 8].map(n => `write-${n}`));
  /** 놓을 수 있는 모든 코드. for 바로 아래에는 꼭 속이 있고, for로 끝나지 않는다. */
  function* all(max, loops, code = []) {
    const last = code.at(-1);
    if (last && last.kind !== 'loop') yield code;
    if (code.length === max) return;
    for (const depth of !last ? [0] : last.kind === 'loop' ? [last.depth + 1] : Array.from({ length: last.depth + 1 }, (_, i) => i)) {
      for (const dir of DIRS) yield* all(max, loops, [...code, { kind: 'go', dir, depth }]);
      if (loops && depth < 2) for (const times of [1, 2, 3, 4, 5]) yield* all(max, loops, [...code, { kind: 'loop', times, depth }]);
    }
  }
  const uses = { 'write-6': 'tail', 'write-7': 'tail', 'write-8': 'nested' };
  for (const { id, rows, code, loops } of m.WRITES) {
    assert.ok(rows.every(row => row.length === rows[0].length), id);
    const run = m.runCode(rows, code); assert.equal(run.end, 'win', id); assert.ok(!run.cut, `${id}: 별에 닿고도 줄이 남음`);
    const wins = [...all(code.length, loops)].filter(code => m.runCode(rows, code).end === 'win');
    assert.ok(wins.length, id);
    if (loops) assert.ok(wins.every(code => code.some(({ kind }) => kind === 'loop')), `${id}: for 없이 풀림`);
    if (uses[id] === 'tail') assert.ok(wins.every(code => code.some(({ kind, depth }, i) => kind === 'go' && !depth && code.slice(0, i).some(line => line.kind === 'loop'))), `${id}: 되풀이 뒤의 한 줄 없이 풀림`);
    if (uses[id] === 'nested') assert.ok(wins.every(code => code.some(({ kind, depth }) => kind === 'loop' && depth)), `${id}: 되풀이 속 되풀이 없이 풀림`);
  }
});

test('코드 만들기: 어떻게 눌러도 for 속이 비지 않고, 반짝이는 것만 따라가면 풀린다', () => {
  for (const write of m.WRITES) {
    const key = ({ code, depth }) => `${depth}\n${m.pythonOf(code)}`, first = m.initWrite(write), seen = new Set([key(first)]), queue = [first];
    while (queue.length) {
      const state = queue.pop(), { code } = state, label = `${write.id}\n${m.pythonOf(code)}`;
      assert.ok(code.length <= write.code.length, label);
      assert.ok(code.every((line, i) => line.kind !== 'loop' || i === code.length - 1 || code[i + 1].depth === line.depth + 1), `속이 빈 for: ${label}`);
      assert.equal(m.writeReducer(state, { type: 'go' }).phase, code.length && code.at(-1).kind !== 'loop' ? 'running' : 'edit', label);
      let now = { ...state, misses: 3 };
      for (let i = 0; ; i++) {
        const hint = m.writeHint(now); if (hint.press === 'go') break;
        assert.ok(i < 40, `도움이 끝나지 않음: ${label}`); const next = obey(now, hint);
        assert.notEqual(key(next), key(now), `반짝이는 것이 눌리지 않음: ${label}`); now = next;
      }
      assert.equal(m.runCode(write.rows, now.code).end, 'win', label);
      for (const action of [...DIRS.map(put), put('loop'), OUT, BACK, ...code.map((_, line) => ({ type: 'change', line }))]) { const next = m.writeReducer(state, action); if (!seen.has(key(next))) { seen.add(key(next)); queue.push(next); } }
    }
  }
});

test('코드 만들기: 놓기, 밖으로, 빼기와 누를 수 없는 까닭', () => {
  const text = state => m.pythonOf(state.code), start = writing('write-6');
  assert.equal(start.say, start.write.say); assert.match(m.writeReducer(start, { type: 'go' }).say, /먼저 아래에서/); assert.match(m.writeReducer(start, OUT).say, /맨 바깥/); assert.equal(m.writeReducer(start, BACK).code.length, 0);
  const loop = wrote(start, put('loop')); assert.equal(text(loop), 'for i in range(2):'); assert.equal(loop.depth, 1);
  assert.match(m.writeReducer(loop, { type: 'go' }).say, /할 일을 넣어 줘/); assert.match(m.writeReducer(loop, OUT).say, /할 일을 먼저/); assert.equal(m.writeReducer(loop, OUT).depth, 1);
  // 숫자를 바꾼 뒤에도 빼기는 자리부터 되돌리고, 줄은 그다음에 뺀다
  const out = wrote(loop, put('right'), OUT, { type: 'change', line: 0 }); assert.equal(out.depth, 0); assert.equal(text(out), 'for i in range(3):\n    오른쪽()');
  const inside = m.writeReducer(out, BACK); assert.equal(text(inside), text(out)); assert.equal(inside.depth, 1); assert.equal(text(m.writeReducer(inside, BACK)), 'for i in range(3):');
  // 작은 화면에서 보여 줄 줄: 값을 바꾸는 동안에는 그 줄에 머물고, 그 밖에는 놓을 자리로 간다
  assert.deepEqual([start, loop, out, inside].map(m.lineInView), [0, 1, 0, 2]); assert.equal(m.lineInView(writeRun(out)), 0);
  // 꽉 차면 무엇을 눌러도 그대로고, 마지막 자리에는 for를 놓을 수 없다
  assert.match(m.writeReducer(wrote(start, put('up'), put('up')), put('loop')).say, /안에 넣을 자리/);
  const full = m.writeReducer(out, put('down')); assert.equal(text(full), 'for i in range(3):\n    오른쪽()\n아래()');
  for (const action of [put('up'), put('loop'), OUT]) { const next = m.writeReducer(full, action); assert.equal(next.code, full.code); assert.equal(next.depth, full.depth); assert.match(next.say, /꽉 찼어/); }
  assert.equal(m.lineInView(full), 2); assert.equal(writeRun(full).phase, 'won');
  assert.match(m.writeReducer(wrote(writing('write-8'), put('loop'), put('loop')), put('loop')).say, /더 안으로/);
  // 순서 문제에는 for와 밖으로가 없다
  assert.equal(wrote(writing('write-1'), put('loop')).code.length, 0);
  // 예시 답과 달라도 별까지 가면 맞다
  assert.equal(writeRun(wrote(writing('write-4'), put('loop'), { type: 'change', line: 0 }, { type: 'change', line: 0 }, put('down'), put('right'))).phase, 'won');
});

test('코드 만들기: 되풀이 속 되풀이에서 횟수는 세고 있는 줄에만 말한다', () => {
  const { rows, code } = m.WRITES.find(({ id }) => id === 'write-8'), { steps } = m.runCode(rows, code);
  assert.deepEqual(steps.map(step => [m.countingLoop(code, step), step.nth]), [[1, 1], [1, 2], [1, 3], [0, 1], [1, 1], [1, 2], [1, 3], [0, 2]]);
  for (const level of LEVELS.filter(m.hasCode)) { const code = m.toCode(level, m.answerOf(level)); for (const step of m.runCode(level.rows, code, level.face).steps) { const line = m.countingLoop(code, step); assert.equal(line, step.around.find(i => code[i].kind === 'loop') ?? null, `${level.id}: 겹치지 않은 되풀이는 전과 같다`); if (line !== null) assert.ok(step.nth <= code[line].times, level.id); } }
});

test('코드 만들기: 도움이 켜져도 값을 바꾸는 동안에는 그 줄에 머문다', () => {
  let state = wrote(writing('write-5'), put('loop'), put('right'), OUT, put('loop'), put('down'));
  for (let i = 0; i < 3; i++) state = writeRun(state);
  assert.equal(m.writeHint(state).line, 0);
  state = m.writeReducer(state, { type: 'change', line: 0 }); assert.equal(m.writeHint(state).line, 2); assert.equal(m.lineInView(state), 0);
  assert.equal(m.lineInView({ ...state, touched: null }), 2, '손을 멈추면 반짝이는 줄을 보여 준다');
});

test('코드 만들기: 틀릴수록 자세히 알려 주고, 멈춤은 첫걸음 뒤에만 받는다', () => {
  let state = wrote(writing('write-3'), put('loop'), put('right')); const seen = [];
  for (let i = 0; i < 3; i++) { state = writeRun(state); assert.equal(state.phase, 'missed'); assert.equal(state.code.length, 2, '놓은 코드가 남는다'); seen.push([state.say, m.writeHint(state)]); }
  assert.match(seen[0][0], /별까지 못 갔어/); assert.match(seen[1][0], /숫자/); assert.match(seen[2][0], /반짝이는/);
  assert.deepEqual(seen.map(([, hint]) => hint), [{ line: null, press: null }, { line: null, press: null }, { line: 0, press: null }]);
  assert.match(writeRun(wrote(writing('write-1'), put('left'))).say, /쿵/);
  const running = m.writeReducer(state, { type: 'go' }); assert.equal(running.phase, 'running');
  assert.equal(m.writeReducer(running, { type: 'stop' }), running); assert.equal(m.writeReducer(running, put('up')), running);
  const stopped = wrote(running, { type: 'tick' }, { type: 'stop' }); assert.equal(stopped.phase, 'edit'); assert.equal(stopped.code, state.code);
});

test('코드 만들기: 반복 별을 모으면 열리고, 푼 것은 코드 풀기와 따로 모은다', () => {
  const at = patch => ({ ...m.EMPTY, ...patch }), loops = n => at({ done: m.levelsOf('loop').slice(0, n).map(level => level.id) });
  assert.ok(!m.isWriteOpen(loops(2)) && m.isWriteOpen(loops(3)) && m.isWriteOpen(at({ unlockAll: true })));
  assert.equal(m.nextWrite(null, loops(2)), null); assert.equal(m.nextWrite(null, loops(3)).id, 'write-1'); assert.equal(m.nextWrite('write-8', loops(3)).id, 'write-1');
  assert.equal(m.nextWrite('write-1', at({ ...loops(3), writes: ['write-2'] })).id, 'write-3'); assert.equal(m.nextWrite('write-8', at({ ...loops(3), writes: m.WRITES.map(({ id }) => id) })), null);
  const read = m.parseProgress('{"quizzes":["seq-1"],"writes":["write-3","x","seq-1","write-1","write-1"]}'); assert.deepEqual(read.writes, ['write-1', 'write-3']); assert.deepEqual(read.quizzes, ['seq-1']);
  assert.deepEqual(['{"writes":7,"quizzes":["seq-1"]}', '{"quizzes":["seq-1"]}'].map(raw => { const { writes, quizzes } = m.parseProgress(raw); return [writes, quizzes]; }), [[[], ['seq-1']], [[], ['seq-1']]]);
});

/** 게임 한 판을 60분의 1초씩 끝까지 돌린다. tap은 지금 누를지 정한다. */
function playGame(game, tap = () => false, ms = 1000 / 60) {
  let now = m.startGame(() => .5);
  for (let i = 0; !now.end; i++) { assert.ok(i < 5000, '게임이 끝나야 한다'); if (tap(now)) now = m.pressGame(game, now); now = m.stepGame(game, now, ms); }
  return now;
}
/** 돌이나 높은 사과가 가까이 오면 뛴다. */
const near = (low, high) => ({ things, y }) => y === 0 && things.some(({ kind, x, y: up }) => (kind === 'rock' || up > 40) && x > m.STAGE.worm + low && x < m.STAGE.worm + high);

test('내 게임: 뛰면 돌을 모두 넘고 사과를 모두 먹으며, 누르는 때가 조금 달라도 된다', () => {
  const game = { press: 'jump', apple: 'star', rock: 'end' };
  for (const [low, high] of [[22, 27], [30, 35], [38, 43]]) for (const ms of [1000 / 60, 1000 / 30, 50]) {
    const over = playGame(game, near(low, high), ms); assert.equal(over.end, 'all', `${low}, ${ms}`); assert.equal(over.stars, 8, `${low}, ${ms}`);
  }
  // 가만히 있으면 낮은 사과 하나만 먹고 첫 돌에서 끝난다
  const still = playGame(game); assert.equal(still.end, 'act'); assert.equal(still.stars, 1);
  for (const seed of [0, .1, .99]) assert.deepEqual(m.startGame(() => seed).things.slice(0, 3).map(({ kind }) => kind), ['apple', 'apple', 'rock']);
});

test('내 게임: 규칙에 적힌 일을 하고, 비워 두면 아무 일도 없다', () => {
  const none = m.NEW_GAME, before = m.startGame();
  const idle = playGame({ ...none, press: 'jump' }); assert.deepEqual(idle.idle, ['apple', 'rock']); assert.ok(idle.things.every(({ eaten }) => !eaten)); assert.equal(idle.size, 1);
  const up = m.pressGame({ ...none, press: 'jump' }, before); assert.ok(up.rise > 0);
  const air = m.stepGame(none, up, 50); assert.equal(m.pressGame({ ...none, press: 'jump' }, air).rise, air.rise, '누르기로는 공중에서 또 뛰지 않는다');
  const many = act => Array.from({ length: 5 }).reduce(now => m.pressGame({ ...none, press: act }, now), before);
  assert.equal(many('grow').size, m.SIZES.length - 1); assert.equal(many('shrink').size, 0); assert.equal(many('sing').notes, 5); assert.equal(many('star').stars, 5);
  const over = many('end'); assert.equal(over.end, 'act'); assert.equal(over.last.nth, 1); assert.equal(m.stepGame(none, over, 50), over);
  // 사과에 튕기게 해도 지렁이가 무대 위로 사라지지 않는다
  for (let ahead = 20; ahead < 80; ahead += 5) playGame({ press: 'jump', apple: 'jump', rock: null }, now => { assert.ok(now.y <= m.TOP + .5, `${ahead}: ${now.y}`); return near(ahead, ahead + 5)(now); });
  // 커지면 뛰지 않아도 높은 사과에 닿는다
  assert.equal(playGame({ press: null, apple: 'star', rock: null }).stars, 4);
  assert.equal(playGame({ press: 'grow', apple: 'star', rock: null }, ({ time }) => time < 100).stars, 8);
  assert.equal(m.stepGame(none, before, 60_000).time, 50, '오래 멈췄다 와도 한꺼번에 가지 않는다');
});

test('내 게임: 규칙을 고르고 빼며, 코드와 말이 규칙과 같다', () => {
  const one = m.setRule(m.NEW_GAME, 'press', 'jump'); assert.deepEqual(one, { press: 'jump', apple: null, rock: null });
  assert.deepEqual(m.setRule(one, 'press', 'jump'), m.NEW_GAME); assert.equal(m.setRule(one, 'press', 'sing').press, 'sing');
  assert.equal(m.emptyRule(one, 'press'), 'apple'); assert.equal(m.emptyRule(one, 'rock'), 'apple'); assert.equal(m.emptyRule({ press: 'jump', apple: 'star', rock: 'end' }), null);
  assert.deepEqual(m.gameCode({ press: 'jump', apple: 'star', rock: null }).map(({ code }) => code), ['def 누르면(): 점프()', 'def 사과에닿으면(): 별받기()', 'def 돌에닿으면(): pass']);
  assert.match(m.ruleWords(one, 'press', 'apple'), /점프해! 사과에 닿으면 어떻게/); assert.match(m.ruleWords(m.NEW_GAME, 'press', null), /^뺐어/);
  const full = { press: 'jump', apple: 'star', rock: 'end' };
  assert.match(m.gameEndWords(full, { end: 'all', stars: 3, idle: [] }), /끝까지 갔어! 별 3개!.*이벤트/); assert.match(m.gameEndWords({ ...full, rock: null }, { end: 'all', stars: 0, idle: ['rock'] }), /돌에 닿으면 할 일도/);
  assert.equal(m.idleRule({ idle: ['rock'] }).id, 'rock'); assert.equal(m.idleRule({ idle: [] }), null);
  const saved = m.parseProgress(JSON.stringify({ game: { press: 'jump', apple: 'fly', rock: 3 } })); assert.deepEqual(saved.game, one);
  for (const game of [undefined, null, 'x', []]) assert.deepEqual(m.parseProgress(JSON.stringify({ game })).game, m.NEW_GAME); // 3.10까지의 기록에는 없다
  assert.deepEqual(m.readBackup(m.writeBackup({ ...m.EMPTY, game: full })).progress.game, full);
});

test('색칠 놀이: 서 있는 칸을 칠하고 가고, 종이 끝에서는 칠하고 멈춘다', () => {
  const paint = (...actions) => actions.reduce(m.pictureReducer, m.initPicture(m.NEW_PAPER));
  const run = state => { let next = m.pictureReducer(state, { type: 'go' }); for (let i = 0; next.run; i++) { assert.ok(i < 40, '그리기가 끝나야 한다'); next = m.pictureReducer(next, { type: 'tick' }); } return next; };
  const row = (state, r) => state.cells.slice(r * m.PAPER_COLS, (r + 1) * m.PAPER_COLS);
  const crayon = id => ({ type: 'crayon', crayon: id }), go = dir => ({ type: 'card', dir });

  // 빨강, 파랑을 번갈아 놓고 거듭 출발하면 줄무늬가 이어진다
  let state = run(paint(crayon('red'), go('right'), crayon('blue'), go('right')));
  assert.equal(row(state, 4), 'rb.....'); assert.deepEqual(state.at, { r: 4, c: 2 });
  state = run(run(state)); assert.equal(row(state, 4), 'rbrbrb.');
  // 마지막 칸은 칠하고 부딪힌다. 거기서 끝난다
  state = run(state); assert.equal(row(state, 4), 'rbrbrbr'); assert.deepEqual(state.at, { r: 4, c: 6 }); assert.match(state.say, /종이 끝/);
  // 되돌리면 그림과 지렁이가 함께 돌아간다
  state = m.pictureReducer(state, { type: 'undo' }); assert.equal(row(state, 4), 'rbrbrb.'); assert.deepEqual(state.at, { r: 4, c: 6 });
  // 지우개는 빈칸으로 돌린다
  state = run([{ type: 'place', at: { r: 4, c: 0 } }, { type: 'remove' }, crayon('eraser'), go('right'), { type: 'again' }].reduce(m.pictureReducer, state));
  assert.equal(row(state, 4), '..rbrb.');
});

test('색칠 놀이: 카드의 색과 횟수를 고치고, 다 그린 뒤에는 한 번에 비운다', () => {
  const step = (state, ...actions) => actions.reduce(m.pictureReducer, state);
  let state = step(m.initPicture(m.NEW_PAPER), { type: 'go' }); assert.equal(state.run, null); assert.match(state.say, /카드를 먼저/);
  assert.match(step(state, { type: 'card', dir: 'up' }).say, /출발해도 좋아/); // 시킨 대로 했으면 그 말을 거둔다
  assert.match(step(state, { type: 'card', dir: 'up' }, { type: 'remove' }).say, /색을 고르고/);
  state = step(state, { type: 'card', dir: 'up' }, { type: 'again' }, { type: 'card', dir: 'right' });
  // 카드를 고르면 크레용은 그 카드의 색을, 화살표는 방향을, 또!는 횟수를 바꾼다
  state = step(state, { type: 'slot', index: 0 }, { type: 'crayon', crayon: 'green' }, { type: 'again' });
  assert.deepEqual([state.crayons, state.times], [['green', 'red'], [3, 1]]);
  state = step(state, { type: 'card', dir: 'down' }); assert.deepEqual([state.program, state.selected], [['down', 'right'], null]);
  for (let i = 0; i < 9; i++) state = step(state, { type: 'card', dir: 'up' });
  assert.equal(state.program.length, m.MAX_SLOTS); assert.match(state.say, /꽉 찼어/);
  // 첫걸음 전의 멈춤은 버리고, 그 뒤에는 거기까지 그린 것이 남는다
  state = step(state, { type: 'place', at: { r: 0, c: 0 } }, { type: 'go' }, { type: 'stop' }); assert.ok(state.run);
  state = step(state, { type: 'tick' }, { type: 'stop' }); assert.equal(state.run, null); assert.equal(state.cells[0], 'g'); assert.equal(state.cells[7], '.');
  assert.deepEqual(step(state, { type: 'remove' }).program, []); // 그린 뒤의 빼기는 모두
  assert.equal(step(state, { type: 'crayon', crayon: 'red' }, { type: 'card', dir: 'up' }, { type: 'slot', index: 1 }, { type: 'remove' }).program.length, m.MAX_SLOTS - 1); // 카드를 골랐으면 그것만
});

test('색칠 놀이: 본보기는 모두 그릴 수 있고, 점 밖은 마음대로 칠해도 된다', () => {
  for (const { id, cells, cheer } of m.MODELS) {
    assert.ok(m.isPicture(cells), id);
    let state = m.pictureReducer(m.initPicture(m.NEW_PAPER), { type: 'model', id });
    const spots = [...cells].flatMap((letter, i) => (letter === '.' ? [] : [i]));
    for (const i of spots) {
      assert.equal(state.model, id, `${id}: 다 그리기 전에 끝남`);
      const at = { r: Math.floor(i / m.PAPER_COLS), c: i % m.PAPER_COLS };
      for (const action of [{ type: 'remove' }, { type: 'crayon', crayon: m.CRAYONS.find(c => c.letter === cells[i]).id }, { type: 'card', dir: 'up' }, { type: 'place', at }, { type: 'go' }, { type: 'tick' }, { type: 'tick' }]) state = m.pictureReducer(state, action);
    }
    assert.equal(state.model, null, id); assert.ok(state.cheer, id); assert.ok(state.say.startsWith(cheer), id);
  }
});

test('색칠한 그림과 그리던 종이는 저장되고, 깨진 것은 버린다', () => {
  const heart = m.MODELS[0].cells;
  const saved = m.parseProgress(JSON.stringify({ ...m.EMPTY, pictures: [heart, heart, 'x', 3, `${heart}r`], paper: { cells: heart, model: 'house' } }));
  assert.deepEqual(saved.pictures, [heart]); assert.deepEqual(saved.paper, { cells: heart, model: 'house' });
  for (const paper of [undefined, null, 'x', { cells: 'zz' }]) assert.deepEqual(m.parseProgress(JSON.stringify({ paper })).paper, m.NEW_PAPER);
  assert.equal(m.parseProgress(JSON.stringify({ paper: { cells: heart, model: 'nope' } })).paper.model, null);
  assert.deepEqual(m.parseProgress('{}').pictures, []); // 2.3까지의 기록
  assert.deepEqual(m.readBackup(m.writeBackup(saved)).progress.pictures, [heart]);
});
