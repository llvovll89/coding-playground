/** 컴퓨터가 쓰는 말. 0과 1에서 시작해 사람이 쓰는 코딩 언어까지 한 장씩 눌러 본다. */
export type IdeaId = 'bit' | 'byte' | 'letter' | 'picture' | 'size' | 'language';
export type SizeLook = 'letter' | 'story' | 'photo' | 'movie';
export interface IdeaRow { depth?: number; code: string; what: string }
export interface IdeaChoice {
  /** 고르는 단추의 이름. */
  name: string;
  say: string;
  rows: readonly IdeaRow[];
  /** 전구나 칸으로 보여 줄 바이트. */
  bytes?: readonly number[];
  look?: SizeLook;
}
export interface Idea {
  id: IdeaId;
  name: string;
  /** 처음 열었을 때의 말. 7세가 들으면 알 수 있게 짧게 쓴다. */
  say: string;
  /** 고를 것이 있으면 그것의 줄을 대신 보여 준다. */
  rows?: readonly IdeaRow[];
  choices?: readonly IdeaChoice[];
}

/** 바이트 하나를 0과 1 여덟 개로 쓴다. */
export const bitsOf = (byte: number) => byte.toString(2).padStart(8, '0');
/** 전구마다 밑에 적힌 수. 왼쪽이 가장 크다. */
export const PLACES = [128, 64, 32, 16, 8, 4, 2, 1] as const;
/** 글자를 저장할 때의 바이트(UTF-8). 영어 글자는 하나, 한글은 세 개다. */
export const bytesOf = (text: string) => [...new TextEncoder().encode(text)];

const row = (code: string, what: string, depth = 0): IdeaRow => ({ depth, code, what });

function letter(name: string, say: string): IdeaChoice {
  const bytes = bytesOf(name);
  const bits = bytes.map(bitsOf).join(' ');
  // 한글은 번호(44032)를 그대로 0과 1로 쓴 것이 아니라 세 바이트에 나눠 담은 것이라, 번호와 나란히 적으면 서로 맞지 않는다.
  if (bytes.length > 1) return { name, say, bytes, rows: [row(bits, '번호를 바이트 세 개에 나눠 담았어.'), row(`${bytes.length}바이트`, '한글은 글자가 아주 많아서 자리가 더 필요해!')] };
  return { name, say, bytes, rows: [row(`${name} = ${bytes[0]}`, '글자마다 번호가 하나씩 있어.'), row(bits, '번호를 0과 1로 쓰면 이래. 바이트 하나야!')] };
}

function picture(name: string, say: string, lines: readonly string[]): IdeaChoice {
  return { name, say, bytes: lines.map(line => parseInt(line, 2)), rows: [row(lines[0], '맨 윗줄이야. 1은 칠하고 0은 비워!'), row('8바이트', '한 줄이 바이트 하나, 모두 여덟 줄!')] };
}

const HELLO = '화면에 ‘안녕!’이라고 써!';

export const IDEAS: readonly Idea[] = [
  {
    id: 'bit', name: '비트', say: '컴퓨터는 켜짐과 꺼짐만 알아. 이 한 칸이 ‘비트’야! 전구를 눌러 봐.',
    rows: [row('1', '켜졌어!'), row('0', '꺼졌어!')],
  },
  { id: 'byte', name: '바이트', say: '비트 여덟 개가 모이면 바이트! 전구를 켜서 수를 만들어 봐.' },
  {
    id: 'letter', name: '글자', say: '컴퓨터는 글자도 0과 1로 기억해. 글자를 하나 골라 봐!',
    choices: [
      letter('A', 'A는 65번이야. 전구 두 개만 켜면 돼!'),
      letter('B', 'B는 A 다음이라 66번이야!'),
      letter('C', 'C는 67번! 전구가 하나 더 켜졌어.'),
      letter('가', '한글 ‘가’는 바이트가 세 개나 필요해!'),
    ],
  },
  {
    id: 'picture', name: '그림', say: '그림도 0과 1이야. 작은 칸을 칠하거나 비워서 만들어!',
    choices: [
      picture('하트', '하트야! 1이 있는 칸만 칠했어.', ['01100110', '11111111', '11111111', '11111111', '01111110', '00111100', '00011000', '00000000']),
      picture('웃는 얼굴', '웃는 얼굴이야! 눈이랑 입은 어디에 있을까?', ['00111100', '01000010', '10100101', '10000001', '10100101', '10011001', '01000010', '00111100']),
      picture('나무', '나무야! 칸이 더 작고 많으면 사진이 돼.', ['00011000', '00111100', '01111110', '11111111', '01111110', '00011000', '00011000', '00111100']),
    ],
  },
  {
    id: 'size', name: '크기', say: '바이트가 많이 모이면 이름이 바뀌어. 무엇이 가장 클까?',
    choices: [
      { name: '글자', look: 'letter', say: '영어 글자 하나는 1바이트야. 아주 작아!', rows: [row('1B', '바이트 한 개. B는 바이트라는 뜻이야.')] },
      { name: '이야기', look: 'story', say: '짧은 이야기 한 쪽은 몇 킬로바이트쯤 돼.', rows: [row('1KB = 1,000B', '킬로바이트는 바이트가 천 개!')] },
      { name: '사진', look: 'photo', say: '사진 한 장은 몇 메가바이트쯤 돼.', rows: [row('1MB = 1,000KB', '메가바이트는 바이트가 백만 개!')] },
      { name: '영화', look: 'movie', say: '영화 한 편은 몇 기가바이트쯤 돼. 정말 크지?', rows: [row('1GB = 1,000MB', '기가바이트는 바이트가 십억 개!')] },
    ],
  },
  {
    id: 'language', name: '코딩 언어', say: '코딩 언어로 쓴 코드는 0과 1로 바뀌어. 언어마다 어떻게 다를까?',
    choices: [
      { name: '파이썬', say: '파이썬은 짧고 쉬워. 인공지능을 만들 때 많이 써!', rows: [row('print("안녕!")', HELLO)] },
      { name: '자바스크립트', say: '자바스크립트는 인터넷 화면을 움직여. 이 놀이도 그래!', rows: [row('console.log("안녕!");', HELLO)] },
      {
        name: '자바', say: '자바는 자바스크립트와 달라. 마인크래프트를 처음 만든 언어야!',
        rows: [row('class Hello {', '코드를 담을 상자야.'), row('public static void main(String[] args) {', '여기서 시작해!', 1), row('System.out.println("안녕!");', HELLO, 2), row('}', '할 일은 여기까지!', 1), row('}', '상자도 여기까지!')],
      },
      {
        name: 'C', say: 'C는 나이가 많아. 기계나 컴퓨터 깊은 곳에서 일해!',
        rows: [row('#include <stdio.h>', '글 쓰는 도구를 가져와.'), row('int main(void) {', '여기서 시작해!'), row('printf("안녕!");', HELLO, 1), row('return 0;', '잘 끝났다고 알려.', 1), row('}', '할 일은 여기까지!')],
      },
      {
        name: 'C++', say: 'C에 기능을 더한 언어야. 크고 빠른 게임을 만들 때 써!',
        rows: [row('#include <iostream>', '글 쓰는 도구를 가져와.'), row('int main() {', '여기서 시작해!'), row('std::cout << "안녕!";', HELLO, 1), row('return 0;', '잘 끝났다고 알려.', 1), row('}', '할 일은 여기까지!')],
      },
    ],
  },
];
