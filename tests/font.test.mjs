import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { FONT_CSS, usedKorean, WEIGHTS } from '../scripts/font.mjs';

test('앱에 적힌 한글은 모두 작은 글꼴에 있다', async () => {
  const css = readFileSync(FONT_CSS, 'utf8');
  const missing = (await usedKorean()).filter(letter => !css.includes(`U+${letter.codePointAt(0).toString(16).toUpperCase()}`));
  assert.deepEqual(missing, [], 'npm run font로 글꼴을 다시 만들어야 한다');
});

test('쓰는 굵기는 모두 작은 글꼴에 있다', () => {
  const used = [...readFileSync('src/index.css', 'utf8').matchAll(/font-weight: ?(\d+)/g)].map(([, weight]) => Number(weight));
  assert.ok(used.length > 0);
  assert.deepEqual(used.filter(weight => weight < WEIGHTS.min || weight > WEIGHTS.max), []);
  assert.ok(readFileSync(FONT_CSS, 'utf8').includes(`font-weight: ${WEIGHTS.min} ${WEIGHTS.max};`), 'npm run font로 글꼴을 다시 만들어야 한다');
});
