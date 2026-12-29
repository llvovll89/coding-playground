/** 생활 속 물건에 든 코딩. 물건을 움직이면 지금 하는 줄이 함께 빛난다. 진짜 물건 속의 코드는 훨씬 길지만 생각하는 방법은 같다. */
export type ThingId = 'washer' | 'light' | 'door' | 'oven' | 'robot';
export interface Find {
  id: ThingId;
  name: string;
  /** 물건과 배운 것을 잇는 말. 7세가 들으면 알 수 있게 짧게 쓴다. */
  say: string;
  lines: readonly { depth: number; code: string; what: string }[];
  /** 움직이기 전의 모습. */
  rest: string;
  /** 누를 수 있는 단추. 걸음마다 몇 번째 줄을 하는지(line)와 그때의 모습(look)을 적는다. */
  runs: readonly { button: string; steps: readonly { line: number; look: string }[]; end: string }[];
}

const line = (depth: number, code: string, what: string) => ({ depth, code, what });
const steps = (...list: [number, string][]) => list.map(([line, look]) => ({ line, look }));

/** 배우는 차례대로: 순차, 반복, 조건, 함수, 그리고 모두 모인 것. */
export const FINDS: readonly Find[] = [
  {
    id: 'washer', name: '세탁기', say: '세탁기는 정해진 차례대로 빨래를 해. 이게 ‘순차’야!', rest: 'idle',
    lines: [line(0, '물넣기()', '물을 넣어!'), line(0, '빨기()', '빙글빙글 빨아!'), line(0, '헹구기()', '깨끗이 헹궈!'), line(0, '물빼기()', '물을 빼!')],
    runs: [{ button: '빨래 시작', steps: steps([0, 'water'], [1, 'wash'], [2, 'rinse'], [3, 'drain']), end: '빨래 끝! 차례가 바뀌면 어떻게 될까?' }],
  },
  {
    id: 'light', name: '신호등', say: '신호등은 같은 차례를 계속 되풀이해. 이게 ‘반복’이야!', rest: 'red',
    lines: [line(0, 'while True:', '쉬지 않고 되풀이해!'), line(1, '초록불()', '초록불을 켜!'), line(1, '노란불()', '노란불을 켜!'), line(1, '빨간불()', '빨간불을 켜!')],
    runs: [{ button: '켜기', steps: steps([1, 'green'], [2, 'yellow'], [3, 'red'], [1, 'green'], [2, 'yellow'], [3, 'red']), end: '다음은 또 초록불! 신호등은 밤에도 쉬지 않아.' }],
  },
  {
    id: 'door', name: '자동문', say: '자동문은 사람이 왔을 때만 열려. 이게 ‘조건’이야!', rest: 'idle',
    lines: [line(0, 'if 사람이왔다():', '만약 사람이 왔으면'), line(1, '문열기()', '문을 열어!'), line(0, 'else:', '아니면'), line(1, '문닫기()', '문을 닫아!')],
    runs: [
      { button: '사람 와요', steps: steps([0, 'person'], [1, 'open']), end: '사람이 와서 문이 열렸어!' },
      { button: '없어요', steps: steps([0, 'idle'], [2, 'idle'], [3, 'idle']), end: '아무도 없으면 문은 닫혀 있어.' },
    ],
  },
  {
    id: 'oven', name: '전자레인지', say: '단추 하나에 여러 일을 묶어 뒀어. 이게 ‘함수’야!', rest: 'idle',
    lines: [line(0, 'def 팝콘():', '팝콘 단추의 뜻이야'), line(1, '문잠그기()', '문을 잠가!'), line(1, '데우기(3)', '3분 동안 데워!'), line(1, '삐삐()', '다 됐다고 알려!'), line(0, '팝콘()', '팝콘 단추를 눌렀어!')],
    runs: [{ button: '팝콘', steps: steps([4, 'press'], [1, 'lock'], [2, 'heat'], [3, 'beep']), end: '단추 하나만 눌렀는데 다 해 줬어!' }],
  },
  {
    id: 'robot', name: '로봇 청소기', say: '로봇 청소기에는 반복이랑 조건이 같이 들어 있어!', rest: 'p0',
    lines: [line(0, 'while 먼지있다():', '먼지가 있으면 또 해!'), line(1, 'if 앞이막혔다():', '만약 앞이 막혔으면'), line(2, '돌기()', '옆으로 돌아!'), line(1, '앞으로()', '앞으로 가!')],
    runs: [{ button: '청소 시작', steps: steps([3, 'p1'], [3, 'p2'], [1, 'p2'], [2, 't2'], [3, 'p3'], [3, 'p4']), end: '깨끗해졌어! 우리 집에는 또 뭐가 있을까?' }],
  },
];

/** 이 줄을 품고 있는 줄들. 단추로 부른 묶음은 부른 줄도 함께 알려 준다. */
export function aroundOf({ lines }: Pick<Find, 'lines'>, index: number): number[] {
  const around: number[] = [];
  for (let i = index - 1, depth = lines[index].depth; i >= 0 && depth > 0; i--) if (lines[i].depth < depth) { around.push(i); ({ depth } = lines[i]); }
  const outer = around[around.length - 1];
  if (outer !== undefined && lines[outer].code.startsWith('def ')) { const call = lines.findIndex(({ code }) => `def ${code}:` === lines[outer].code); if (call >= 0) around.push(call); }
  return around;
}
