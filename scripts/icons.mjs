/** 설치용 아이콘을 다시 만든다. 그림을 바꿨을 때만 실행한다: node scripts/icons.mjs */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const worm = readFileSync('public/favicon.svg', 'utf8').replace(/^<svg[^>]*>|<\/svg>$/g, '');
// 가장자리는 기기가 동그랗게 자를 수 있어서, 그림을 가운데 80% 안에 둔다.
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" style="display:block;width:100vw;height:100vh">
  <rect width="100" height="100" fill="#2f3a8f"/><path d="M0 78q25-14 50-4t50-6v32H0z" fill="#5fbf62"/>
  <path d="M76 17l3.2 6.6 7.2 1-5.2 5 1.3 7.2L76 33.4l-6.5 3.4 1.3-7.2-5.2-5 7.2-1z" fill="#ffd23f" stroke="#d98a00" stroke-width="1.6" stroke-linejoin="round"/>
  <g transform="translate(17 24) scale(.72)">${worm}</g></svg>`;
const browser = await chromium.launch({ channel: 'chrome' });
for (const [name, size] of [['icon-192', 192], ['icon-512', 512], ['apple-touch-icon', 180]]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<body style="margin:0">${svg}</body>`);
  await page.screenshot({ path: `public/${name}.png` });
}
await browser.close();
