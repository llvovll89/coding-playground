import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

// 한글 글꼴은 1.7MB라 느린 인터넷에서는 10초쯤 뒤에야 온다. 앱에 적힌 글자만 담은 작은 글꼴을 만들어 먼저 쓰고,
// 아이 이름처럼 여기에 없는 글자가 나올 때만 큰 글꼴을 받는다. 글을 고쳐 새 글자가 생기면 npm run font로 다시 만든다.
const KOREAN = /[\u3131-\u318E\uAC00-\uD7A3]/g;
const FROM = 'node_modules/@fontsource-variable/pretendard/files/pretendard-korean-wght-normal.woff2';
/** 쓰는 굵기. index.css의 font-weight가 모두 이 안에 있어야 한다. 가장 얇은 것은 어른 화면의 긴 글이다. */
export const WEIGHTS = { min: 450, max: 900 };
/** 고친 글꼴에는 본래 이름을 쓸 수 없다(OFL 3조). 글자 수가 같아야 이름표의 자리가 밀리지 않는다. */
const [OLD_NAME, NEW_NAME] = ['Pretendard', 'KkomaGulja'];
/** 제목과 큰 단추에 쓰는 둥근 글꼴. 글을 배우는 아이가 보므로 자음 모양이 교과서와 같은 것을 골랐다. 굵기가 하나뿐이고, 숫자와 기호는 라틴 파일에 따로 들어 있다. */
const TITLE = { name: 'KkomaJemok', from: 'node_modules/@fontsource/jua' };
export const FONT_CSS = 'src/font/kkoma-gulja.css';

/** 화면에 나올 수 있는 한글. 주석은 esbuild가 지운다. */
export async function usedKorean() {
  const files = readdirSync('src', { recursive: true }).filter(name => /\.tsx?$/.test(name));
  const codes = await Promise.all(files.map(name => transform(readFileSync(`src/${name}`, 'utf8'), { loader: 'tsx', charset: 'utf8', legalComments: 'none' })));
  return [...new Set(codes.flatMap(({ code }) => code.match(KOREAN) ?? []))].sort();
}

function rename(font) {
  const bytes = Buffer.from(font);
  for (const encode of [name => Buffer.from(name, 'latin1'), name => Buffer.from(name, 'utf16le').swap16()]) {
    for (let at = bytes.indexOf(encode(OLD_NAME)); at >= 0; at = bytes.indexOf(encode(OLD_NAME), at)) encode(NEW_NAME).copy(bytes, at);
  }
  return bytes;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { default: subsetFont } = await import('subset-font');
  const letters = await usedKorean();
  // 빈칸도 담아야 한다. 없으면 빈칸 하나 때문에 큰 글꼴을 받는다.
  const text = ` \u00A0${letters.join('')}`;
  const plain = rename(await subsetFont(readFileSync(FROM), text, { targetFormat: 'sfnt', variationAxes: { wght: WEIGHTS } }));
  const small = await subsetFont(plain, text, { targetFormat: 'woff2' });
  const title = kind => readFileSync(`${TITLE.from}/files/jua-${kind}-400-normal.woff2`);
  const ascii = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
  const titleKorean = await subsetFont(title('korean'), letters.join(''), { targetFormat: 'woff2' });
  const titleLatin = await subsetFont(title('latin'), ascii, { targetFormat: 'woff2' });
  const korean = letters.map(letter => `U+${letter.codePointAt(0).toString(16).toUpperCase()}`).join(', ');
  mkdirSync('src/font', { recursive: true });
  writeFileSync('src/font/kkoma-jemok.woff2', titleKorean);
  writeFileSync('src/font/kkoma-jemok-latin.woff2', titleLatin);
  copyFileSync(`${TITLE.from}/LICENSE`, 'src/font/LICENSE-Jua');
  writeFileSync('src/font/kkoma-gulja.woff2', small);
  writeFileSync(FONT_CSS, `/* npm run font로 만든다. 손으로 고치지 않는다. Pretendard에서 앱에 쓰는 글자만 담았다(SIL OFL 1.1, 같은 폴더의 LICENSE). */
@font-face {
  font-family: '${NEW_NAME}';
  font-display: swap;
  font-weight: ${WEIGHTS.min} ${WEIGHTS.max};
  src: url(./kkoma-gulja.woff2) format('woff2');
  unicode-range: U+20, U+A0, ${korean};
}
/* 제목 글꼴. Jua(배달의민족 주아)에서 담았다(SIL OFL 1.1, LICENSE-Jua). */
@font-face {
  font-family: '${TITLE.name}';
  font-display: swap;
  font-weight: 400 900;
  src: url(./kkoma-jemok.woff2) format('woff2');
  unicode-range: ${korean};
}
@font-face {
  font-family: '${TITLE.name}';
  font-display: swap;
  font-weight: 400 900;
  src: url(./kkoma-jemok-latin.woff2) format('woff2');
  unicode-range: U+20-7E;
}
`);
  console.log(`한글 ${letters.length}자, ${Math.round(small.length / 1024)}KB, 제목 ${Math.round((titleKorean.length + titleLatin.length) / 1024)}KB`);
}
