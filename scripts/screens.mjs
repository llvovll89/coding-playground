/**
 * 실제 브라우저로 처음부터 풀어 보며 확인한다. 화면은 output/에 남긴다.
 * 실행: npm run build && npm run check:screens
 */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright-core';
import { preview } from 'vite';

/** 아이폰·아이패드의 Safari와 같은 계열의 엔진으로 본다. 진짜 기기는 아니어서 소리, 홈 화면에 추가, 화면 키보드는 볼 수 없다. */
const SAFARI = process.argv.includes('safari');
const VIEWS = SAFARI ? [
  { name: 'iphone', width: 390, height: 664, touch: true },
  { name: 'iphone-wide', width: 750, height: 342, touch: true },
  { name: 'ipad', width: 820, height: 1106, touch: true },
] : [
  { name: 'phone', width: 360, height: 740, touch: true },
  { name: 'phone-short', width: 360, height: 620, touch: true },
  { name: 'phone-wide', width: 740, height: 360, touch: true },
  { name: 'phone-small-wide', width: 640, height: 360, touch: true },
  { name: 'phone-bars-wide', width: 780, height: 280, touch: true },
  { name: 'tablet', width: 768, height: 1024, touch: true },
  { name: 'laptop', width: 1280, height: 800, touch: false },
  // 주소창이 보이는 가장 작은 휴대폰. 여기서 전구끼리 겹친 적이 있어, 세로로 많이 쌓이는 갈래만 본다.
  { name: 'phone-tiny', width: 320, height: 568, touch: true, parts: ['idea', 'mygame'] },
  { name: 'phone-se', width: 375, height: 553, touch: true, parts: ['idea', 'mygame'] },
  // 낮은 창에서 넘칠 수 있는 것은 줄이 많은 코드뿐이라 그 갈래만 본다.
  { name: 'laptop-short', width: 1024, height: 640, touch: false, parts: ['realcode', 'applecode', 'drawcode', 'newcode', 'turncode', 'find', 'idea', 'mygame', 'quiz', 'morequiz', 'turnquiz', 'untilquiz', 'writecode', 'writeout'] },
];
/** 지도에 놓인 문제들. 배우는 차례대로. */
const LEVEL_IDS = Object.entries({ seq: 10, guess: 8, apple: 8, fix: 6, loop: 8, draw: 8, rule: 8, card: 8, turn: 8, spin: 8, until: 8, sense: 8 }).flatMap(([stage, count]) => Array.from({ length: count }, (_, i) => `${stage}-${i + 1}`));
/** 아이가 보는 속도 그대로 확인하는 화면. */
const REAL_SPEED = ['phone', 'laptop', 'iphone'];
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAEBgIApD5fRAAAAABJRU5ErkJggg==', 'base64');

// 화면이나 갈래 이름을 주면 그것만 본다: npm run check:screens -- phone laptop offline
const wanted = process.argv.slice(2);
const views = VIEWS.filter((view, _, all) => !all.some(({ name }) => wanted.includes(name)) || wanted.includes(view.name));
const PARTS = { lessons: '그림 설명', realcode: '진짜 코드', applecode: '사과 모으기·고치기 코드', drawcode: '그리기 코드', newcode: '만약에·내 카드 코드', turncode: '돌기·길 찾기 코드', find: '코딩 찾기', idea: '컴퓨터 말', mygame: '내 게임', quiz: '코드 풀기', morequiz: '만약에·내 카드 코드 풀기', turnquiz: '돌기·빙글빙글 코드 풀기', untilquiz: '끝까지·길 찾기 코드 풀기', writecode: '코드 만들기', writeout: '코드 만들기의 밖으로', paint: '색칠 놀이', speed: '빠르기', rules: '만약에·깜짝·모자', advanced: '반복·만들기', cards: '내 카드·놀이·어른 화면', reading: '맞혀 보기·사과·도장', basic: '기본', together: '그리기·둘이서·상장', daily: '한 칸씩·오늘의 놀이·옮기기', graduate: '졸업', rest: '쉬는 시간·소식', kids: '함께 쓰는 아이', offline: '오프라인', oldDevice: '옛 기기' };
// 오래 걸리는 갈래부터 늘어놓아야 마지막에 하나만 남아 기다리는 일이 없다. 오프라인은 화면 크기와 상관없어 한 번만 한다.
const jobs = Object.keys(PARTS).filter((part, _, all) => !all.some(name => wanted.includes(name)) || wanted.includes(part)).flatMap(part => views.filter(view => (part !== 'offline' || view === views[0]) && (!view.parts || view.parts.includes(part))).map(view => ({ view, part })));

// 프로세스 하나가 서버와 모든 화면을 맡으면 그 하나가 막혀 다 같이 느려진다. 여럿이 나눠 맡고, 저마다 서버와 크롬을 따로 띄운다.
// 여섯 개쯤부터는 크롬이 화면을 그리는 속도가 한계라, 더 늘려도 빨라지지 않고 시간 초과만 난다.
const WORKERS = Math.min(6, Math.max(1, Math.floor(availableParallelism() / 2)), Math.ceil(jobs.length / 2));
const EACH = availableParallelism() >= 12 ? 2 : 1;
if (process.env.SCREENS_WORKER === undefined) {
  mkdirSync('output', { recursive: true });
  const codes = await Promise.all(Array.from({ length: WORKERS }, (_, worker) => new Promise(resolve => {
    spawn(process.execPath, [fileURLToPath(import.meta.url), ...wanted], { env: { ...process.env, SCREENS_WORKER: String(worker) }, stdio: 'inherit' }).on('exit', resolve);
  })));
  process.exit(codes.every(code => code === 0) ? 0 : 1);
}
const worker = Number(process.env.SCREENS_WORKER);
const mine = jobs.filter((_, i) => i % WORKERS === worker);

/** 주소를 옮긴 호스팅을 흉내 낸다. */
const moved = { name: 'moved', configurePreviewServer(server) { server.middlewares.use('/old', (_, response) => { response.writeHead(302, { location: '/?moved' }); response.end(); }); } };
const server = await preview({ plugins: [moved], preview: { port: 4179 + worker * 10, strictPort: false }, logLevel: 'error' });
const base = server.resolvedUrls.local[0];
/** 이 버전에 맞는 WebKit이 없으면, 다른 프로젝트에서 받아 둔 것 가운데 가장 새것을 쓴다. */
function webkitPath() {
  const wantedPath = webkit.executablePath();
  if (existsSync(wantedPath)) return wantedPath;
  const [folder] = wantedPath.match(/^.*webkit-\d+/) ?? [''];
  const home = dirname(folder);
  const found = existsSync(home) ? readdirSync(home).filter(item => /^webkit-\d+$/.test(item)).sort((a, b) => b.slice(7) - a.slice(7)).map(item => join(home, item) + wantedPath.slice(folder.length)).find(path => existsSync(path)) : undefined;
  return found ?? wantedPath;
}
const browser = SAFARI ? await webkit.launch({ executablePath: webkitPath() }) : await chromium.launch({ channel: 'chrome' });

async function check({ name, width, height, touch }, part) {
  // 저장해 두기(sw.js)는 offline 갈래에서만 켠다. 화면마다 글꼴을 모두 내려받으면 느려진다.
  const context = await browser.newContext({ serviceWorkers: part === 'offline' ? 'allow' : 'block', viewport: { width, height }, hasTouch: touch, isMobile: touch, locale: 'ko-KR' });
  // 나머지 화면은 배치가 다를 뿐이라 지렁이 걸음(0.4~0.7초)만 빨리 돌린다. 실제 속도는 아래 두 화면에서 본다.
  // 첫걸음(0.45초)은 줄이지 않는다. 그 전까지가 '출발'을 두 번 눌렀을 때 둘째 누름을 버리는 시간이라, 줄이면 컴퓨터가 바쁠 때 둘째 누름이 '멈춤'으로 받아들여진다.
  const quick = !REAL_SPEED.includes(name) || part === 'lessons';
  if (quick) await context.addInitScript(() => { const wait = window.setTimeout; window.setTimeout = (run, ms, ...rest) => wait(run, ms > 450 && ms <= 700 ? ms * .35 : ms, ...rest); });
  const page = await context.newPage();
  // 실제 속도로는 가장 긴 문제(11걸음)가 바쁠 때 7초를 넘겨서 넉넉히 기다린다.
  page.setDefaultTimeout(quick ? 9000 : 15000);
  const errors = [];
  /** 누르기 어려운 단추. 여러 화면의 것을 모아 끝에 한꺼번에 알린다. */
  const hard = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });

  const shot = label => page.screenshot({ path: `output/${name}-${label}.png` });
  const press = target => (touch ? target.tap() : target.click());
  const button = text => page.getByRole('button', { name: text, exact: true });
  const card = text => press(button(`${text} 카드 놓기`));
  /** 기다리던 말이 안 나오면, 그때 화면에 있던 말과 카드를 함께 알린다. */
  const says = (text, timeout) => page.getByRole('status').filter({ hasText: new RegExp(text) }).waitFor({ timeout }).catch(async error => {
    const now = await page.evaluate(() => ({ 말: document.querySelector('.say p')?.textContent, 카드: [...document.querySelectorAll('.program .card')].map(el => el.getAttribute('aria-label') ?? el.textContent), 단추: [...document.querySelectorAll('.desk .big-button')].map(el => el.textContent), 주소: location.hash }));
    throw new Error(`"${text}" 대신 ${JSON.stringify(now)}`, { cause: error });
  });
  /**
   * '출발'을 누르고, 첫걸음을 간 뒤에야 처리되는 누름을 같은 자리(이제는 '멈춤')에 넣는다. ms는 '출발'부터 그 누름까지 걸린 시간.
   * 바쁜 기기에서는 빠르게 두 번 누른 둘째 누름이 이렇게 늦게 처리된다. 실제로 기다리면 컴퓨터 속도에 따라 결과가 달라져서 누른 때만 적어 넣는다.
   */
  const goThenPress = ms => page.evaluate(ms => new Promise((resolve, reject) => {
    setTimeout(() => reject(new Error('첫걸음을 가지 않음')), 8000);
    const first = new MouseEvent('click', { bubbles: true, cancelable: true });
    new MutationObserver((_, look) => {
      if (!document.querySelector('.trace')) return;
      look.disconnect();
      const second = new MouseEvent('click', { bubbles: true, cancelable: true }); Object.defineProperty(second, 'timeStamp', { value: first.timeStamp + ms });
      document.querySelector('.desk .stop-button').dispatchEvent(second); resolve();
    }).observe(document.body, { childList: true, subtree: true });
    document.querySelector('.desk .go-button').dispatchEvent(first);
  }), ms);
  /** 다른 탭에서 기록을 바꾼 것처럼 한다. 알리지 않고 저장소만 바꾸면, 앱이 화면을 떠나며 저장할 때 덮어쓴다. */
  const patchSaved = patch => page.evaluate(patch => {
    const key = 'kids-coding:progress-v1', newValue = JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), ...patch });
    localStorage.setItem(key, newValue); window.dispatchEvent(new StorageEvent('storage', { key, newValue }));
  }, patch);
  async function fits(label, oneScreen) {
    const size = await page.evaluate(() => ({ w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
    assert.ok(size.w <= width, `${label}: 가로 넘침 ${size.w}`);
    if (oneScreen) assert.ok(size.h <= height, `${label}: 세로 넘침 ${size.h}`);
    const cut = await page.evaluate(() => [...document.querySelectorAll('button:not(.cell), a:not(.stone), .slot, .say p, .top-bar h1')].filter(el => el.checkVisibility() && el.scrollWidth > el.clientWidth + 1).map(el => el.textContent));
    assert.deepEqual(cut, [], `${label}: 잘린 글자`);
    // 제목 줄에 단추가 많으면 글자가 잘리지 않고 단추 밑으로 들어간다
    assert.deepEqual(await page.evaluate(() => {
      const title = document.querySelector('.top-bar h1'); if (!title) return [];
      const words = document.createRange(); words.selectNodeContents(title); const text = words.getBoundingClientRect();
      return [...document.querySelectorAll('.top-bar :is(a, button)')].filter(el => { const box = el.getBoundingClientRect(); return box.left < text.right - 1 && box.right > text.left + 1 && box.top < text.bottom && box.bottom > text.top; }).map(el => el.getAttribute('aria-label') ?? el.textContent);
    }), [], `${label}: 제목을 가린 단추`);
    // 아이 손가락으로 누르기에 너무 작거나, 화면을 읽어 주는 기능이 부를 이름이 없는 단추
    const poor = await page.evaluate(() => [...document.querySelectorAll('button, a[href], label.setting')].filter(el => el.checkVisibility()).flatMap(el => {
      const name = el.getAttribute('aria-label') ?? el.textContent.trim();
      // 판의 칸은 길 크기에 따라 달라지고, 최소 크기를 아래에서 따로 본다. 누를 수 없는 보기용 카드는 작아도 된다.
      const small = !el.matches('.cell, :disabled') && Math.min(el.offsetWidth, el.offsetHeight) < 40;
      return !name ? [`이름 없음 ${el.className}`] : small ? [`${name} ${el.offsetWidth}x${el.offsetHeight}`] : [];
    }));
    poor.forEach(item => hard.add(`${label}: ${item}`));
    if (!oneScreen) return;
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector)?.getBoundingClientRect();
      const desk = box('.desk');
      const covered = [...document.querySelectorAll('header a, header button')].filter(el => { const b = el.getBoundingClientRect(); return b.right > desk.left && b.left < desk.right && b.bottom > desk.top && b.top < desk.bottom; }).length;
      return { cell: box('.cell')?.width ?? null, covered, bottom: desk.bottom };
    });
    assert.ok(layout.cell === null || layout.cell >= 28, `${label}: 길이 너무 작음 ${layout.cell}`);
    assert.equal(layout.covered, 0, `${label}: 위쪽 버튼이 가려짐`);
    assert.ok(layout.bottom <= height, `${label}: 조작판이 아래로 넘침 ${layout.bottom}`);
  }

  /** 홈에서 서로 겹친 돌, 제목, 단추. */
  const overlaps = () => page.evaluate(() => {
    const was = scrollY; scrollTo(0, 0);
    const items = [...document.querySelectorAll('.stone, .stone-caption, .here, .sign > *, .map-header > *:not(dialog), .map-footer > *')].map(el => ({ el, b: el.getBoundingClientRect() }));
    const found = items.flatMap((p, i) => items.slice(i + 1).filter(q => !p.el.contains(q.el) && !(q.el.matches('.stone') && p.el.matches('.here')) && !(p.el.matches('.stone') && q.el.matches('.here')) && p.b.left < q.b.right && p.b.right > q.b.left && p.b.top < q.b.bottom && p.b.bottom > q.b.top).map(q => `${p.el.textContent}|${q.el.textContent}`));
    scrollTo(0, was); return found;
  });

  /** 지렁이 찾기 단추가 가리는 것. 돌은 그쪽으로 더 스크롤하면 보이므로, 늘 떠 있거나 맨 끝에 있는 단추만 본다. */
  const covered = () => page.evaluate(() => { const f = document.querySelector('.find-worm').getBoundingClientRect(); return [...document.querySelectorAll('.dock > *, .map-footer > *, .map-header > *:not(dialog)')].filter(el => { const b = el.getBoundingClientRect(); return b.left < f.right && b.right > f.left && b.top < f.bottom && b.bottom > f.top; }).map(el => el.textContent); });

  /** 지렁이가 있는 돌이 화면 안에 보이고, 돌과 제목이 서로 가리지 않는다. */
  async function mapReady(label) {
    await page.locator('.map .here').waitFor();
    const seen = await page.evaluate(() => { const b = document.querySelector('.here').parentElement.getBoundingClientRect(); const h = document.querySelector('.map-header'); const top = getComputedStyle(h).position === 'fixed' ? h.getBoundingClientRect().bottom : 0; return b.top >= top && b.bottom <= innerHeight; });
    assert.ok(seen, `${label}: 지금 할 돌이 화면 밖`);
    const hits = await overlaps();
    assert.deepEqual(hits, [], `${label}: 겹침`);
  }

  /** 화면에 보이는 길을 읽어 별까지 가는 카드 이름을 찾는다. */
  const wayOut = () => page.evaluate(() => {
    const cells = [...document.querySelectorAll('.board > .cell')], cols = Number(document.querySelector('.board').style.getPropertyValue('--cols'));
    const from = document.querySelector('.walker').style; const start = Number(from.getPropertyValue('--r')) * cols + Number(from.getPropertyValue('--c'));
    const seen = new Set([start]); let edge = [[start, []]];
    while (edge.length) {
      const next = [];
      for (const [at, names] of edge) {
        if (cells[at].querySelector('.goal')) return names;
        for (const [name, to, ok] of [['위', at - cols, at >= cols], ['아래', at + cols, at + cols < cells.length], ['왼쪽', at - 1, at % cols > 0], ['오른쪽', at + 1, at % cols < cols - 1]]) {
          if (ok && !seen.has(to) && cells[to].classList.contains('path')) { seen.add(to); next.push([to, [...names, name]]); }
        }
      }
      edge = next;
    }
  });

  /** 화면마다 여러 갈래를 따로 열어 동시에 돌린다. 저장소가 달라서 서로 영향을 주지 않는다. */
  await { lessons, realcode, applecode, drawcode, newcode, turncode, find, idea, mygame, quiz, morequiz, turnquiz, untilquiz, writecode, writeout, paint, speed, basic, advanced, rules, reading, cards, together, daily, graduate, rest, kids, offline, oldDevice }[part]().catch(async error => { error.stack += `\n실패한 때: ${await scene()}`; throw error; });
  assert.deepEqual(errors, []);
  assert.deepEqual([...hard], [], '누르기 어려운 단추');
  await context.close();

  /** 실패한 때의 모습. 그린 횟수가 0에 가까우면 앱이 틀린 것이 아니라 컴퓨터가 바빠 브라우저가 멈춘 것이다. */
  async function scene() {
    const look = page.evaluate(() => new Promise(done => {
      let frames = 0;
      const count = () => { frames++; requestAnimationFrame(count); };
      requestAnimationFrame(count);
      setTimeout(() => done(JSON.stringify({ 주소: location.hash, 말: document.querySelector('.say p')?.textContent, '1초에 그린 횟수': frames })), 1000);
    })).catch(error => error.message);
    const told = await Promise.race([look, new Promise(done => { setTimeout(() => done('화면이 5초 동안 대답하지 않음'), 5000); })]);
    const saved = await shot(`fail-${part}`).then(() => `output/${name}-fail-${part}.png`, () => '화면을 찍지 못함');
    return `${told} ${saved}`;
  }

  /** 처음 만나는 단계에서 저절로 나오는 그림 설명을 끝까지 넘긴다. */
  async function learn() {
    await page.locator('.lesson').waitFor(); await page.waitForTimeout(650);
    for (let more = true; more;) { more = await button('다음').count() > 0; await press(button(more ? '다음' : '해 보기!')); await page.waitForTimeout(650); }
    await page.locator('.lesson').waitFor({ state: 'detached' });
  }

  async function lessons() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', unlockAll: true })); }, touch);
    // 단계마다: 모든 장이 한 화면에 들어가고, 시연이 끝까지 간다
    for (const [stage, count] of Object.entries({ seq: 2, guess: 2, apple: 2, fix: 2, loop: 3, draw: 2, rule: 2, card: 2, turn: 2, spin: 2, until: 2, sense: 2 })) {
      await page.goto(`${base}#/play/${stage}-1`); await page.locator('.lesson').waitFor(); await page.waitForTimeout(650);
      for (let i = 1; i <= count; i++) {
        await page.getByRole('img', { name: `그림 설명 ${count}장 가운데 ${i}장` }).waitFor();
        await fits(`${stage} 설명 ${i}`, true);
        assert.ok(await page.evaluate(() => document.querySelector('.worm').lastElementChild.getBoundingClientRect().right <= document.querySelector('.desk').getBoundingClientRect().right && [...document.querySelectorAll('.program > li')].at(-1).getBoundingClientRect().right <= document.querySelector('.desk').getBoundingClientRect().right), `${stage} 설명 ${i}: 카드가 잘림`);
        if (!(stage === 'guess' && i === 1)) await page.locator(stage === 'fix' && i === 1 ? '.program .stopped' : '.walker-body.cheer').waitFor();
        await shot(`70-lesson-${stage}-${i}`);
        if (stage === 'seq' && i === 2) { await press(button('앞 장 보기')); await page.getByRole('img', { name: /가운데 1장/ }).waitFor(); await page.waitForTimeout(650); await button('다음').dblclick(); await page.getByRole('img', { name: /가운데 2장/ }).waitFor(); await page.waitForTimeout(650); }
        // 두 번 눌러도 다음 장이나 문제의 '출발'까지 누르지 않는다
        await button(i < count ? '다음' : '해 보기!').dblclick(); await page.waitForTimeout(650);
      }
      await page.locator('.lesson').waitFor({ state: 'detached' }); await page.locator('.desk .go-button').waitFor(); assert.equal(await page.locator('.trace').count(), 0, `${stage}: 두 번 눌러서 문제가 시작됨`);
      await fits(`${stage}-1`, true);
    }
    // 한 번 본 설명은 다시 막지 않는다. 책 단추로 다시 보고 와도 놓던 카드가 그대로다
    await page.goto(`${base}#/play/seq-4`); await page.reload(); await page.getByRole('heading', { name: '순서 4' }).waitFor();
    await card('오른쪽'); await card('아래'); await press(button('그림 설명 보기')); await learn();
    assert.equal(await page.locator('.program .card').count(), 2, '설명을 보고 오니 카드가 사라짐');
    // 안내 글 속의 낱말은 단추와 같은 색이다. 돌기는 지렁이 기준이라 붙이지 않는다
    await page.goto(`${base}#/play/seq-1`); await page.getByRole('heading', { name: '순서 1', exact: true }).waitFor();
    assert.deepEqual(await page.locator('.say .word').allTextContents(), ['오른쪽', '출발']);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.say .word')).backgroundColor), await page.evaluate(() => getComputedStyle(document.querySelector('.commands .card-right')).backgroundColor), '낱말과 카드의 색이 다름');
    await page.goto(`${base}#/play/turn-6`); await page.getByRole('heading', { name: '돌기 6' }).waitFor(); assert.equal(await page.locator('.say .word').count(), 0);
    await page.goto(`${base}#/practice/mouse-tap`); await page.getByRole('heading', { name: '클릭' }).waitFor(); assert.equal(await page.locator('.say .word').count(), 0, '마우스 단추를 카드로 그림');
    // 지도의 책 단추: 다 보면 아직 안 푼 첫 문제로 간다
    await patchSaved({ done: ['seq-1', 'seq-2'] }); await page.goto(`${base}#/`); await mapReady('책 단추가 있는 홈');
    await press(page.getByRole('link', { name: '순서 그림 설명' })); await learn(); await page.getByRole('heading', { name: '순서 3' }).waitFor();
  }

  /** 진짜 코드 화면에서 함께 쓰는 것. */
  async function codeTools() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', unlockAll: true, lessons: ['seq', 'apple', 'fix', 'loop', 'draw', 'rule', 'card', 'turn', 'spin', 'until', 'sense'] })); }, touch);
    const lines = () => page.locator('.code li > code').allTextContents();
    const meanings = () => page.locator('.code-mean').allTextContents();
    const record = () => page.evaluate(() => { const { done, fails } = JSON.parse(localStorage.getItem('kids-coding:progress-v1')); return JSON.stringify({ done, fails }); });
    const part = text => page.locator('.code').getByRole('button', { name: text });
    /** 지금 하는 줄은 코드가 다 보이지 않는 낮은 화면에서도 보여야 한다. */
    const nowSeen = () => page.evaluate(() => { const now = document.querySelector('.code .now').getBoundingClientRect(), box = document.querySelector('.code').getBoundingClientRect(); return now.top >= box.top - 1 && now.bottom <= box.bottom + 1; });
    /** now번째 줄을 하는 동안 그 줄을 품은 줄들도 함께 빛난다. 금방 지나가므로 한 번에 본다. */
    const lit = (now, around) => page.waitForFunction(({ now, around }) => { const on = name => [...document.querySelectorAll('.code li')].flatMap((li, i) => (li.classList.contains(name) ? [i + 1] : [])).join(); return on('now') === `${now}` && on('around') === around.join(); }, { now, around });
    /** 실행이 끝날 때까지 지켜보며 빛난 줄을 모은다. 따라가는 스크롤은 그린 다음에 하므로, 몇 번을 이어 그려도 안 보일 때만 안 보인 것으로 친다. */
    const watch = () => page.evaluate(() => new Promise(resolve => {
      const lit = new Set(), hidden = new Set(); let missed = 0, begun = false;
      const look = () => {
        begun ||= !!document.querySelector('.stop-button');
        if (begun && !document.querySelector('.stop-button')) return resolve({ lit: [...lit].sort((a, b) => a - b), hidden: [...hidden] });
        const now = document.querySelector('.code .now');
        if (now) {
          const line = [...now.parentElement.children].indexOf(now) + 1, a = now.getBoundingClientRect(), b = now.parentElement.getBoundingClientRect();
          lit.add(line); missed = a.top >= b.top - 1 && a.bottom <= b.bottom + 1 ? 0 : missed + 1; if (missed > 3) hidden.add(line);
        }
        requestAnimationFrame(look);
      };
      look();
    }));
    /** 설명을 끝까지 넘기며 제목이 된 말을 모은다. 두 번 눌러도 한 장씩만 넘어간다. */
    async function story(label) {
      const said = [];
      await page.getByRole('heading', { name: '이게 뭐야?' }).waitFor(); await page.waitForTimeout(650);
      for (let more = true; more;) {
        said.push(await page.locator('.say p').textContent()); await fits(`${label} 설명 ${said.length}`, true); await shot(`code-0-${label}-${said.length}`);
        assert.ok(await page.evaluate(() => { const box = document.querySelector('.story'); return box.scrollWidth <= box.clientWidth; }), `${label} 설명 ${said.length}: 넘침`);
        more = await button('다음').count() > 0; await button(more ? '다음' : '코드 보기').dblclick(); await page.waitForTimeout(650);
      }
      await page.getByRole('heading', { name: '진짜 코드' }).waitFor(); assert.equal(await button('실행').count(), 1, `${label}: 두 번 눌러서 실행됨`);
      return said;
    }
    async function open(id, title, place, told = 0, cheer = '별을 먹었어') {
      await page.goto(`${base}#/play/${id}`); await page.getByRole('heading', { name: title, exact: true }).waitFor(); await place();
      // 길 찾기 7은 마흔 걸음이 넘어서, 기기가 바쁘면 9초를 넘기기도 한다
      await press(button('출발')); await says(cheer, 20_000); await page.waitForTimeout(650); await fits(`${id} 성공`, true);
      // 두 번 눌러도 열자마자 돌아가지 않는다
      await button('진짜 코드').dblclick(); if (told) assert.equal((await story(id)).length, told, `${id}: 처음 만나는 설명만 나와야 함`); else await page.waitForTimeout(650);
      await page.getByRole('heading', { name: '진짜 코드' }).waitFor(); await fits(`${id} 코드`, true);
      assert.equal(await page.evaluate(() => { const box = document.querySelector('.code'); return box.scrollWidth <= box.clientWidth && [...box.querySelectorAll('li')].every(li => li.offsetHeight <= 50); }), true, `${id}: 코드 줄이 넘치거나 접힘`);
    }
    return { lines, meanings, record, part, nowSeen, lit, watch, story, open };
  }

  async function realcode() {
    const { lines, meanings, record, part, nowSeen, story, open } = await codeTools();
    // 처음 열면 카드가 코드가 되는 것부터 보여 준다
    // 순서: 여섯 줄이 카드와 같은 차례로 나오고, 한 줄씩 빛난다
    await open('seq-9', '순서 9', async () => { for (const name of await wayOut()) await card(name); }, 3); await shot('code-1-seq');
    assert.deepEqual(await lines(), ['아래()', '아래()', '오른쪽()', '오른쪽()', '위()', '위()']); assert.equal((await meanings())[2], '오른쪽으로 한 칸 가!');
    await press(button('실행')); await page.locator('.code li:last-child.now').waitFor(); await page.waitForTimeout(50); assert.ok(await nowSeen(), '지금 하는 줄이 안 보임'); await says('코드대로 별까지 갔어'); await page.waitForTimeout(200); assert.ok(await nowSeen(), '끝난 뒤 마지막 줄이 안 보임'); await fits('코드 성공', true);
    // 되풀이: 숫자를 눌러 고치면 지렁이가 다르게 가고, 별과 틀린 횟수는 그대로다
    await open('loop-4', '반복 4', async () => { for (const name of ['위', '오른쪽', '아래']) { await card(name); await press(button('또!')); await press(button('또!')); } }, 1); await shot('code-2-loop');
    assert.deepEqual(await lines(), ['for i in range(3):', '위()', 'for i in range(3):', '오른쪽()', 'for i in range(3):', '아래()']); assert.deepEqual((await meanings()).slice(0, 2), ['3번 되풀이해!', '위로 한 칸 가!']);
    const before = await record();
    await press(button('실행')); await page.getByText('3번 중 2번째').first().waitFor(); assert.ok(await nowSeen()); await shot('code-3-run'); await fits('코드 실행 중', true);
    await says('코드대로 별까지 갔어'); await page.waitForTimeout(650); await press(part('3번').first()); await says('코드가 바뀌었어'); assert.equal((await lines())[0], 'for i in range(4):'); await fits('고친 코드', true);
    await press(button('실행')); await says('쿵!'); await fits('막힌 코드', true); await shot('code-4-bump'); await page.waitForTimeout(650);
    await press(button('처음 코드로')); await page.waitForTimeout(650); assert.equal((await lines())[0], 'for i in range(3):'); assert.equal(await button('처음 코드로').count(), 0);
    await press(part('위').first()); assert.equal((await lines())[1], '오른쪽()'); assert.equal(await record(), before, '코드를 고쳤더니 기록이 바뀜');
    // 출발과 마찬가지로 실행을 두 번 눌러도 멈추지 않고, 나중에 누르면 멈춘다
    await press(button('처음 코드로')); await page.waitForTimeout(650); await goThenPress(150); assert.equal(await button('멈춤').count(), 1, '실행을 두 번 누르니 멈춤');
    // 멈춤을 두 번 눌러도 다시 실행되지 않는다
    await page.waitForTimeout(650); await page.evaluate(() => { document.querySelector('.stop-button').click(); setTimeout(() => document.querySelector('.desk .go-button').click(), 150); }); await page.waitForTimeout(650); assert.equal(await button('실행').count(), 1, '멈춤을 두 번 누르니 다시 실행됨'); assert.equal(await page.locator('.trace').count(), 0);
    // 다시 보기: 네 장이 다 나오고, 고친 코드로 설명한다. 건너뛰어도 고친 코드가 남는다
    await page.waitForTimeout(650); await press(part('3번').first()); await press(button('이게 뭐야?')); const said = await story('again'); assert.equal(said.length, 4); assert.match(said[2], /함수/); assert.equal((await lines())[0], 'for i in range(4):');
    await press(button('이게 뭐야?')); await page.waitForTimeout(650); await button('건너뛰기').dblclick(); await page.waitForTimeout(650); await button('실행').waitFor(); assert.equal((await lines())[0], 'for i in range(4):');
    // 키보드로 설명을 닫고 Enter를 또 눌러도, 초점이 '돌아가기'나 '처음 코드로'에 남아 고친 코드를 잃지 않는다
    await press(button('이게 뭐야?')); await page.waitForTimeout(650); await button('건너뛰기').focus(); await page.keyboard.press('Enter'); await button('실행').waitFor(); await page.waitForTimeout(650); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => document.activeElement.tagName), 'H1', '닫은 설명의 초점이 단추에 남음'); assert.equal((await lines())[0], 'for i in range(4):');
    // 돌아가면 푼 화면 그대로고, 두 번 눌러도 다시 열리지 않는다
    await page.waitForTimeout(650); await button('돌아가기').dblclick(); await page.waitForTimeout(650); await page.getByRole('heading', { name: '반복 4' }).waitFor(); assert.equal(await page.locator('.program .card').count(), 3); await page.getByRole('link', { name: '다음' }).waitFor();
    // 새 모자를 받은 문제에서 코드를 보고 와도 알림이 남는다. 오늘의 세 번째 문제라 도장으로 받은 색도 함께 나온다
    await patchSaved({ done: ['seq-1', 'seq-2', 'seq-3'] }); await open('seq-4', '순서 4', async () => { for (const name of await wayOut()) await card(name); }); await press(button('돌아가기')); await page.getByText('새 모자랑 새 색이 생겼어!').waitFor(); await page.waitForTimeout(650);
    // 묶음을 되풀이하는 문제
    await open('loop-8', '반복 8', async () => { for (const name of ['오른쪽', '아래', '아래']) await card(name); await press(button('또!')); }); await shot('code-6-all');
    assert.deepEqual(await lines(), ['for i in range(2):', '오른쪽()', '아래()', '아래()']);
    // 상장에서 코딩에서 쓰는 이름을 알려 준다
    await patchSaved({ done: LEVEL_IDS.filter(id => id.startsWith('loop')) }); await page.goto(`${base}#/award/loop`); await says('코딩에서는 ‘반복’'); await page.getByText('코딩에서 배운 것: 반복(되풀이하기)').waitFor(); await fits('반복 상장'); await page.screenshot({ path: `output/${name}-code-7-award.png`, fullPage: true });
  }

  async function applecode() {
    const { lines, record, part, watch, open } = await codeTools();
    // 사과 모으기: 줄을 바꿔 사과를 남기면 별을 지나도 그렇게 말한다
    await open('apple-5', '사과 모으기 5', async () => { for (const name of ['오른쪽', '오른쪽', '오른쪽', '왼쪽', '왼쪽']) await card(name); }, 3); await shot('code-17-apple');
    assert.deepEqual(await lines(), ['오른쪽()', '오른쪽()', '오른쪽()', '왼쪽()', '왼쪽()']); const before = await record();
    const seen = watch(); await press(button('실행')); assert.deepEqual(await seen, { lit: [1, 2, 3, 4, 5], hidden: [] }, '사과 모으기: 지금 하는 줄이 안 보임'); await says('코드대로 별까지 갔어'); assert.equal(await page.locator('.apple').count(), 0); await fits('사과 모으기 코드 성공', true); await page.waitForTimeout(650);
    for (const line of [2, 2, 3, 3]) await press(page.locator('.code li').nth(line).getByRole('button'));
    assert.deepEqual(await lines(), ['오른쪽()', '오른쪽()', '왼쪽()', '오른쪽()', '왼쪽()']); await press(button('실행')); await says('사과가 아직 남아'); await fits('사과를 남긴 코드', true); assert.equal(await record(), before, '코드를 고쳤더니 기록이 바뀜'); await page.waitForTimeout(650);
    // 고치기: 고친 카드가 코드로 나온다
    await open('fix-2', '고치기 2', () => card('아래')); await shot('code-18-fix'); assert.deepEqual(await lines(), ['오른쪽()', '아래()', '아래()']); assert.equal(await part('아래').count(), 2);
    await press(button('실행')); await says('코드대로 별까지 갔어'); await fits('고치기 코드 성공', true);
    await patchSaved({ done: LEVEL_IDS.filter(id => id.startsWith('fix')) }); await page.goto(`${base}#/award/fix`); await says('코딩에서는 ‘디버깅’'); await page.getByText('코딩에서 배운 것: 디버깅(틀린 곳을 찾아 고치기)').waitFor(); await fits('고치기 상장'); await page.screenshot({ path: `output/${name}-code-19-award.png`, fullPage: true });
  }

  async function drawcode() {
    const { lines, watch, open } = await codeTools();
    // 카드 여섯 장을 저마다 되풀이해 열두 줄이다. 길을 밀어내지 않고, 지금 하는 줄이 늘 보인다
    await open('draw-8', '그리기 8', async () => { for (const name of ['위', '오른쪽', '아래', '오른쪽', '위', '오른쪽']) { await card(name); await press(button('또!')); } }, 4, '물결을 그렸어'); await shot('code-20-draw');
    assert.deepEqual(await lines(), ['위()', '오른쪽()', '아래()', '오른쪽()', '위()', '오른쪽()'].flatMap(line => ['for i in range(2):', line]));
    const cell = () => page.evaluate(() => document.querySelector('.board .cell').getBoundingClientRect().width); assert.ok(await cell() >= 24, `길이 너무 작음 ${await cell()}`);
    const seen = watch(); await press(button('실행')); assert.deepEqual(await seen, { lit: [2, 4, 6, 8, 10, 12], hidden: [] }, '그리기: 지금 하는 줄이 안 보임'); await says('코드대로 별까지 갔어'); await fits('그리기 코드 성공', true); await shot('code-21-draw-won');
  }

  async function newcode() {
    const { lines, meanings, part, lit, watch, open } = await codeTools();
    // 만약에: 꽃이 세 가지면 아홉 줄이다. 보기만 하는 줄도 빛나고, 꽃의 쪽을 바꾸면 다르게 간다
    await open('rule-7', '만약에 7', async () => { for (const name of ['오른쪽', '아래', '왼쪽', '위']) await card(name); }, 4); await shot('code-8-rule');
    assert.deepEqual(await lines(), ['보기("오른쪽")', 'while not 별():', 'if 빨간꽃():', '보기("아래")', 'if 파란꽃():', '보기("왼쪽")', 'if 하얀꽃():', '보기("위")', '앞으로()']); assert.deepEqual((await meanings()).slice(1, 4), ['별까지 되풀이해!', '만약 빨간 꽃이면', '아래쪽을 봐!']);
    const flowers = watch(); await press(button('실행')); await lit(4, [2, 3]); await shot('code-9-if'); await fits('만약에 코드 실행 중', true); assert.deepEqual(await flowers, { lit: [1, 4, 6, 8, 9], hidden: [] }, '만약에: 지금 하는 줄이 안 보임');
    await says('코드대로 별까지 갔어', 20_000); await page.waitForTimeout(650); await press(part('아래')); assert.equal((await lines())[3], '보기("왼쪽")'); await press(button('실행')); await says('쿵!', 20_000); await fits('꽃의 쪽을 바꾼 코드', true);
    // 내 카드: 카드의 뜻이 먼저 나오고, 부른 줄과 하는 줄이 함께 빛난다. 뜻을 바꾸면 부른 곳마다 바뀐다
    await open('card-7', '내 카드 7', async () => { for (const name of ['위', '위', '오른쪽']) await card(name); }, 3); await shot('code-10-mine');
    assert.deepEqual(await lines(), ['def 내카드():', '위()', '위()', '오른쪽()', '내카드()', '오른쪽()', '내카드()']);
    const called = watch(); await press(button('실행')); await lit(3, [1, 5]); await shot('code-11-call'); assert.deepEqual(await called, { lit: [2, 3, 4, 6], hidden: [] }, '내 카드: 지금 하는 줄이 안 보임'); await says('코드대로 별까지 갔어', 20_000); await page.waitForTimeout(650);
  }

  async function turncode() {
    const { lines, meanings, part, nowSeen, lit, watch, open } = await codeTools();
    const nose = () => page.evaluate(() => document.querySelector('.nose').style.transform);
    // 돌기: 카드와 같은 이름으로 나오고, 처음 보던 쪽에서 시작해 돌 때마다 세모가 돈다
    await open('turn-8', '돌기 8', async () => { for (const name of ['오른쪽 돌기', '앞으로', '왼쪽 돌기', '앞으로', '오른쪽 돌기', '앞으로']) await card(name); }, 3); await shot('code-12-turn');
    assert.deepEqual(await lines(), ['오른쪽돌기()', '앞으로()', '왼쪽돌기()', '앞으로()', '오른쪽돌기()', '앞으로()']); assert.deepEqual((await meanings()).slice(0, 2), ['오른쪽으로 돌아!', '앞으로 한 칸 가!']); assert.equal(await nose(), 'rotate(0deg)');
    await press(button('실행')); await lit(1, []); assert.equal(await nose(), 'rotate(90deg)'); await says('코드대로 별까지 갔어', 20_000); await fits('돌기 코드 성공', true); await page.waitForTimeout(650);
    await press(part('오른쪽돌기').first()); assert.equal((await lines())[0], '앞으로()'); await press(button('실행')); await says('쿵!'); await page.waitForTimeout(650);
    // 길 찾기: 막혔을 때만 하는 줄이 그 위의 두 줄과 함께 빛난다
    await open('sense-7', '길 찾기 7', async () => { for (const name of ['앞으로', '막히면 왼쪽', '막히면 오른쪽', '막히면 오른쪽']) await card(name); }, 2); await shot('code-13-sense');
    assert.deepEqual(await lines(), ['while not 별():', '앞으로()', 'if 막힘():', '왼쪽돌기()', 'if 막힘():', '오른쪽돌기()', 'if 막힘():', '오른쪽돌기()']); assert.equal((await meanings())[2], '만약 앞이 막혔으면');
    const walls = watch(); await press(button('실행')); await lit(4, [1, 3]); assert.ok(await nowSeen(), '돌 때 지금 하는 줄이 안 보임'); await shot('code-14-wall'); await fits('길 찾기 코드 실행 중', true); assert.deepEqual(await walls, { lit: [2, 4, 6, 8], hidden: [] }, '길 찾기: 지금 하는 줄이 안 보임');
    await says('별까지 갔어|여기서 멈췄어', 20_000); await page.waitForTimeout(650);
    // 끝까지: 사과가 있으면 뜻에도 나오고, 제자리에서만 돌면 그렇게 말한다
    await open('until-5', '끝까지 5', async () => { for (const name of ['오른쪽 돌기', '앞으로', '앞으로']) await card(name); }); assert.equal((await meanings())[0], '사과 다 먹고 별까지 되풀이해!');
    for (const line of [2, 3]) await press(page.locator('.code li').nth(line).getByRole('button')); await shot('code-15-until'); await press(button('실행')); await says('제자리에서만', 20_000); await fits('맴도는 코드', true);
    // 상장에 새 이름이 나온다
    await patchSaved({ done: LEVEL_IDS.filter(id => id.startsWith('sense')) }); await page.goto(`${base}#/award/sense`); await says('코딩에서는 ‘알고리즘’'); await fits('길 찾기 상장'); await page.screenshot({ path: `output/${name}-code-16-award.png`, fullPage: true });
  }

  /** 코드 풀기: 빈칸 채우기, 틀린 줄 고치기, 어디까지 갈지 맞히기. */
  async function quizTools() {
    await page.addInitScript(({ touch, done }) => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', done, codeStory: ['card', 'why', 'adult'] })); }, { touch, done: LEVEL_IDS.filter(id => /^seq|^loop-[1-4]$/.test(id)) });
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('kids-coding:progress-v1')));
    const calm = () => page.waitForTimeout(650);
    /** 판의 칸 누르기. */
    const cell = (r, c) => press(page.getByRole('button', { name: new RegExp(`^${r}째 줄 ${c}째 칸`) }));
    const run = async words => { await press(button('실행')); await says(words, 25_000); await calm(); };
    const change = async (name, times) => { for (let i = 0; i < times; i++) await press(page.locator('.code li').nth(name).getByRole('button')); };
    const neat = label => page.evaluate(() => { const box = document.querySelector('.code'); return { wide: box.scrollWidth <= box.clientWidth, fold: [...box.querySelectorAll('li')].every(li => li.offsetHeight <= 50), tall: box.clientHeight >= 60 }; }).then(seen => assert.deepEqual(seen, { wide: true, fold: true, tall: true }, `${label}: 코드가 잘림`));
    const at = async (name, label) => { await page.getByRole('heading', { name, exact: true }).waitFor(); await calm(); await fits(name, true); await neat(name); await shot(`quiz-${label}`); };
    /** 두 번 눌러도 다음 문제가 저절로 실행되거나 설명이 넘어가지 않는다. */
    const next = async () => { await button('다음').dblclick(); await calm(); assert.equal(await button('멈춤').count(), 0, '다음을 두 번 누르니 실행됨'); };
    /** 짚어 주는 줄이 보이고, 움직임을 줄인 기기에서도 테두리가 있다. */
    const pointed = async label => {
      const seen = () => page.evaluate(() => { const li = document.querySelector('.hinted').closest('li').getBoundingClientRect(), box = document.querySelector('.code').getBoundingClientRect(); return li.top >= box.top - 1 && li.bottom <= box.bottom + 1; });
      assert.ok(await seen(), `${label}: 짚어 주는 줄이 안 보임`);
      await page.emulateMedia({ reducedMotion: 'reduce' }); assert.notEqual(await page.evaluate(() => getComputedStyle(document.querySelector('.hinted b')).boxShadow), 'none', `${label}: 움직임을 줄이면 표시가 없음`); await page.emulateMedia({ reducedMotion: null });
    };
    /** 번호와 이름표가 제 줄 안에 있고, 서로 겹치지 않는다. */
    const listed = async label => { await fits(label); assert.ok(await page.evaluate(() => document.querySelector('.world').getBoundingClientRect().bottom + scrollY >= document.documentElement.scrollHeight - 1), `${label}: 배경이 목록보다 짧음`); assert.deepEqual(await page.evaluate(() => {
      const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom, over = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
      const rows = [...document.querySelectorAll('.quiz-list li')].map(li => ({ li: li.getBoundingClientRect(), items: [...li.querySelectorAll('b, a, .quiz-lock')].map(el => ({ name: `${li.textContent}|${el.textContent}`, box: el.getBoundingClientRect() })) }));
      return rows.flatMap(({ li, items }) => items.filter(({ box }, i) => !inside(box, li) || items.some((other, j) => j > i && over(box, other.box))).map(({ name }) => name));
    }), [], `${label}: 번호가 겹치거나 밖으로 나감`); };
    /** 차례대로 모두 푼다. how는 별 놓기(줄, 칸), 고르기(이름), 고치기(줄, 누르는 수)다. */
    const solve = async rest => {
      for (const [i, [id, name, how, a, b]] of rest.entries()) {
        await at(name, id); if (id === 'loop-3' || id === 'sense-4') { await run('어느 줄이'); await run('반짝이는 줄'); await pointed(name); }
        if (how === 'star') await cell(a, b); else if (how === 'pick') await press(button(`${a} 고르기`)); else await change(a, b);
        await run(how === 'star' ? '딱 맞혔어' : how === 'pick' ? '맞았어' : '고쳤다'); if (i < rest.length - 1) await next();
      }
    };
    return { saved, calm, cell, run, change, at, next, listed, pointed, solve };
  }

  async function quiz() {
    const { saved, calm, cell, run, change, at, next, listed, pointed } = await quizTools();

    await page.goto(`${base}#/`); await press(page.getByRole('link', { name: '놀이방' })); await press(page.getByRole('link', { name: '코드 풀기' })); await page.getByRole('heading', { name: '코드 풀기' }).waitFor(); await listed('코드 풀기 목록'); await shot('quiz-list');
    assert.equal(await page.locator('.quiz-row a').count(), 16, '순서와 반복 네 개씩, 코드 만들기 여덟 개'); assert.equal(await page.getByText('별 3개 더!').count(), 6);
    await press(page.getByRole('link', { name: '순서 코드 1' })); await at('순서 코드 1', 'seq-1');
    // 맞히기: 별을 놓아야 실행되고, 틀리면 옮겨서 다시 한다
    await press(button('실행')); await says('먼저 별을'); await cell(1, 1); await run('여기까지 왔네'); await fits('틀린 맞히기', true); await shot('quiz-seq-1-miss'); await cell(2, 3); await run('딱 맞혔어'); await fits('맞힌 코드', true); await shot('quiz-seq-1-won'); await next();
    // 빈칸: 고르기 전에는 답이 드러나지 않는다. 세 번 틀리면 반짝인다
    await at('순서 코드 2', 'seq-2'); assert.equal(await page.locator('.code-blank').count(), 1); assert.equal(await page.locator('.code-mean').nth(1).textContent(), '어디로 갈까?');
    await press(button('실행')); await says('먼저 빈칸'); await press(button('위 고르기')); assert.equal(await page.locator('.code li').nth(1).locator('code').textContent(), '위()'); await run('다른 것을'); await run('쿵!'); assert.equal(await page.locator('.code-choice.glow').count(), 0); await run('반짝이는 것'); await shot('quiz-seq-2-hint'); await fits('빈칸 힌트', true);
    await press(page.locator('.code-choice.glow')); await run('맞았어'); assert.deepEqual((await saved()).quizzes, ['seq-1', 'seq-2']); await next();
    // 고치기: 두 번 틀리면 줄을 짚고, 처음 코드로 돌아갈 수 있다
    await at('순서 코드 3', 'seq-3'); await run('어느 줄이'); await run('반짝이는 줄'); assert.equal(await page.locator('.code li').nth(2).locator('.hinted').count(), 1); await pointed('순서 코드 3'); await shot('quiz-seq-3-hint'); await fits('고치기 힌트', true);
    await change(0, 1); assert.equal(await page.locator('.code li code').first().textContent(), '오른쪽()'); await press(button('처음 코드로')); assert.equal(await page.locator('.code li code').first().textContent(), '위()'); await change(2, 1); await run('고쳤다'); await next();
    await at('순서 코드 4', 'seq-4'); await cell(1, 3); await run('딱 맞혔어'); await next();
    // 처음 나오는 문법은 먼저 풀어 준다. 책 단추로 다시 본다
    await page.getByRole('heading', { name: '이게 뭐야?' }).waitFor(); await calm(); await fits('코드 문제 설명', true); await shot('quiz-story'); await press(button('코드 보기')); await at('반복 코드 1', 'loop-1');
    await press(button('그림 설명 보기')); await page.getByRole('heading', { name: '이게 뭐야?' }).waitFor(); await calm(); await press(button('건너뛰기')); await page.getByRole('heading', { name: '반복 코드 1' }).waitFor(); await calm();
    await press(button('3 고르기')); await run('맞았어'); await press(button('목록'));
    // 목록으로 돌아와도 기록이 겹치지 않아, 뒤로 두 번이면 홈이다
    await page.getByRole('heading', { name: '코드 풀기' }).waitFor(); assert.equal(await page.locator('.quiz-row .done').count(), 5); await shot('quiz-list-5'); await page.goBack(); await page.getByRole('heading', { name: '놀이방' }).waitFor(); await page.goBack(); assert.equal(await page.evaluate(() => location.hash), '#/');
  }

  async function morequiz() {
    const { solve } = await quizTools();
    // 만약에와 내 카드도 모두 화면에 맞는다
    await page.goto(`${base}#/`); await page.locator('.map .here').waitFor(); await patchSaved({ unlockAll: true, quizzes: ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'loop-1'], codeStory: ['card', 'look', 'loop', 'mine', 'until', 'if', 'why', 'adult'] });
    await page.goto(`${base}#/quiz`); await press(page.getByRole('link', { name: '반복 코드 2' }));
    await solve([['loop-2', '반복 코드 2', 'star', 2, 3], ['loop-3', '반복 코드 3', 'fix', 1, 1], ['loop-4', '반복 코드 4', 'pick', '오른쪽'], ['rule-1', '만약에 코드 1', 'pick', '빨간꽃'], ['rule-2', '만약에 코드 2', 'pick', '왼쪽'], ['rule-3', '만약에 코드 3', 'fix', 5, 3], ['rule-4', '만약에 코드 4', 'pick', '하얀꽃'], ['card-1', '내 카드 코드 1', 'star', 3, 4], ['card-2', '내 카드 코드 2', 'pick', '오른쪽'], ['card-3', '내 카드 코드 3', 'fix', 3, 2], ['card-4', '내 카드 코드 4', 'pick', '오른쪽']]);
  }

  async function turnquiz() {
    const { solve } = await quizTools();
    // 돌기와 빙글빙글: 세모로 보는 쪽을 알려 주고, 고르는 단추는 카드 그림이다
    const known = ['seq', 'loop', 'rule', 'card'].flatMap(stage => [1, 2, 3, 4].map(i => `${stage}-${i}`));
    await page.goto(`${base}#/`); await page.locator('.map .here').waitFor(); await patchSaved({ unlockAll: true, quizzes: known, codeStory: ['card', 'turn', 'loop', 'adult'] });
    await page.goto(`${base}#/quiz`); await press(page.getByRole('link', { name: '돌기 코드 1' })); await page.getByRole('heading', { name: '돌기 코드 1' }).waitFor(); assert.equal(await page.locator('.nose').count(), 1); await page.getByRole('group', { name: '지렁이가 도착할 칸 고르기, 지렁이는 위쪽을 봐요' }).waitFor();
    await solve([
      ['turn-1', '돌기 코드 1', 'star', 2, 3], ['turn-2', '돌기 코드 2', 'pick', '오른쪽돌기'], ['turn-3', '돌기 코드 3', 'fix', 2, 2], ['turn-4', '돌기 코드 4', 'star', 2, 3],
      ['spin-1', '빙글빙글 코드 1', 'star', 2, 3], ['spin-2', '빙글빙글 코드 2', 'pick', '3'], ['spin-3', '빙글빙글 코드 3', 'pick', '오른쪽돌기'], ['spin-4', '빙글빙글 코드 4', 'fix', 1, 2],
    ]);
  }

  async function untilquiz() {
    const { saved, listed, solve } = await quizTools();
    // 끝까지와 길 찾기: 마지막까지 풀면 목록으로 간다
    const known = ['seq', 'loop', 'rule', 'card', 'turn', 'spin'].flatMap(stage => [1, 2, 3, 4].map(i => `${stage}-${i}`));
    await page.goto(`${base}#/`); await page.locator('.map .here').waitFor(); await patchSaved({ unlockAll: true, quizzes: known, codeStory: ['card', 'turn', 'until', 'wall', 'adult'] });
    await page.goto(`${base}#/quiz`); await press(page.getByRole('link', { name: '끝까지 코드 1' }));
    await solve([
      ['until-1', '끝까지 코드 1', 'pick', '앞으로'], ['until-2', '끝까지 코드 2', 'pick', '왼쪽돌기'], ['until-3', '끝까지 코드 3', 'fix', 3, 2], ['until-4', '끝까지 코드 4', 'pick', '왼쪽돌기'],
      ['sense-1', '길 찾기 코드 1', 'pick', '오른쪽돌기'], ['sense-2', '길 찾기 코드 2', 'fix', 2, 2], ['sense-3', '길 찾기 코드 3', 'pick', '앞으로'], ['sense-4', '길 찾기 코드 4', 'fix', 4, 2],
    ]);
    await press(button('목록으로')); await says('다 풀었어'); assert.equal((await saved()).quizzes.length, 32); await listed('다 푼 목록'); await shot('quiz-list-all');
  }

  /** 코드 만들기: 빈 화면에 한 줄씩 놓아 푼다. */
  async function writeTools() {
    const tools = await quizTools(), { calm, change } = tools;
    /** 코드 칸에 이 줄이 다 보인다. */
    const shown = async (selector, label) => assert.ok(await page.evaluate(selector => { const li = document.querySelector(selector)?.getBoundingClientRect(), box = document.querySelector('.code').getBoundingClientRect(); return !!li && li.top >= box.top - 1 && li.bottom <= box.bottom + 1; }, selector), `${label}: ${selector}가 안 보임`);
    const lines = () => page.locator('.code li:not(.code-next)').evaluateAll(all => all.map(li => '    '.repeat(li.style.getPropertyValue('--depth')) + li.querySelector('code').textContent));
    /** 흐린 단추를 눌러 까닭을 듣는다. 그냥 누르면 켜질 때까지 기다린다. */
    const dim = async (name, words) => { assert.equal(await button(name).getAttribute('aria-disabled'), 'true', name); await (touch ? button(name).tap({ force: true }) : button(name).click({ force: true })); await says(words); };
    /** 낱말은 단추 이름, 숫자는 그 줄의 값을 한 번 바꾸기. */
    const write = async (...steps) => { for (const step of steps) { if (typeof step === 'number') { await change(step, 1); await shown(`.code li:nth-child(${step + 1})`, '값을 바꾼 뒤'); continue; } await press(button(step === '밖으로' || step === '빼기' ? step : `${step} 놓기`)); if (await page.locator('.code-next').count()) await shown('.code-next', `${step} 뒤`); } };
    const at = async n => { await page.getByRole('heading', { name: `코드 만들기 ${n}`, exact: true }).waitFor(); await calm(); await fits(`코드 만들기 ${n}`, true); await shot(`write-${n}`); };
    const fold = async label => { assert.deepEqual(await page.evaluate(() => { const box = document.querySelector('.code'); return { wide: box.scrollWidth <= box.clientWidth, tall: [...box.querySelectorAll('li')].filter(li => li.offsetHeight > 50).length }; }), { wide: true, tall: 0 }, `${label}: 코드가 잘림`); await fits(label, true); };
    return { ...tools, shown, lines, dim, write, at, fold };
  }

  async function writecode() {
    const { saved, calm, run, next, listed, shown, lines, dim, write, at, fold } = await writeTools();
    await page.goto(`${base}#/quiz`); await listed('코드 만들기가 있는 목록'); await page.locator('.write-list').scrollIntoViewIfNeeded(); await shot('write-list'); assert.equal(await page.locator('.write-list .next').textContent(), '1');
    await press(page.getByRole('link', { name: '코드 만들기 1', exact: true })); await at(1);
    // 순서 문제에는 for와 밖으로가 없고, 누를 수 없는 단추는 까닭을 말한다
    assert.equal(await button('for 놓기').count() + await button('밖으로').count(), 0); await press(button('실행')); await says('먼저 아래에서'); await dim('빼기', '아직 놓은 줄이');
    await write('왼쪽'); await run('쿵!'); await shown('.code .crashed', '막힌 줄'); await fits('막힌 코드', true); await write('빼기');
    if (touch) await write('위', '위'); else { await page.keyboard.press('ArrowUp'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('Backspace'); await page.keyboard.press('ArrowUp'); }
    await write('오른쪽', '오른쪽'); await dim('위 놓기', '꽉 찼어'); assert.deepEqual(await lines(), ['위()', '위()', '오른쪽()', '오른쪽()']); await fold('꽉 찬 코드'); await shot('write-1-full');
    // 두 번 눌러도 달리다 멈추지 않고, 다음 문제가 저절로 돌지 않는다
    await button('실행').dblclick(); await says('네가 쓴 코드로', 25_000); await calm(); await fits('코드 만들기 성공', true); await shot('write-1-won'); assert.deepEqual((await saved()).writes, ['write-1']); await next();
    await at(2); await write('오른쪽', '아래', '오른쪽', '아래', '오른쪽'); await run('네가 쓴 코드로'); await next();

    // for: 처음이면 설명부터 나오고, 놓으면 다음 줄이 안으로 들어간다
    await page.getByRole('heading', { name: '이게 뭐야?' }).waitFor(); await calm(); await press(button('코드 보기')); await at(3);
    await write('for'); await says('되풀이할 일을'); await press(button('실행')); await says('할 일을 넣어 줘'); await dim('밖으로', '할 일을 먼저'); await write('오른쪽'); assert.deepEqual(await lines(), ['for i in range(2):', '    오른쪽()']);
    // 세 번 틀리면 반짝이는 것만 따라가도 풀린다
    await run('고쳐 볼까'); await run('숫자를'); await run('반짝이는'); await shown('.code li:has(.hinted)', '도움'); await fold('코드 만들기 도움'); await shot('write-3-hint'); await write(0, 0, 0); assert.equal(await page.locator('.go-button.glow').count(), 1); await run('네가 쓴 코드로'); await next();
    await at(4); await write('for', '아래', 0, '오른쪽'); await run('네가 쓴 코드로');
  }

  /** 코드 만들기 5~8: 되풀이 밖에 놓기와 되풀이 속 되풀이. */
  async function writeout() {
    const { saved, run, change, next, listed, shown, lines, dim, write, at, fold } = await writeTools();
    await page.goto(`${base}#/`); await page.locator('.map .here').waitFor(); await patchSaved({ writes: ['write-1', 'write-2', 'write-3', 'write-4'], codeStory: ['card', 'loop', 'why', 'adult'] });
    await page.goto(`${base}#/quiz`); await press(page.getByRole('link', { name: '코드 만들기 5', exact: true }));
    // 앞쪽 줄에서 막히면 그 줄이 보이고, 값을 잇달아 바꿔도 손가락 밑에서 달아나지 않는다
    await at(5); await write('for', '위', '밖으로', 'for'); await write('아래'); assert.deepEqual(await lines(), ['for i in range(2):', '    위()', 'for i in range(2):', '    아래()']); await run('쿵!'); await shown('.code .crashed', '앞에서 막힌 줄'); await fold('앞에서 막힌 코드'); await shot('write-5-miss');
    const top = () => page.evaluate(() => document.querySelectorAll('.code li')[1].getBoundingClientRect().top), was = await top(); for (let i = 0; i < 4; i++) { await change(1, 1); assert.equal(await top(), was, '값을 바꾸니 줄이 달아남'); }
    await run('쿵!'); await run('반짝이는');
    // 반짝이는 숫자를 고쳐 다음 줄이 반짝여도, 누르던 줄은 그대로 있다가 손을 멈추면 넘어간다
    const first = () => page.evaluate(() => document.querySelector('.code li').getBoundingClientRect().top), before = await first(); await change(0, 1); await page.waitForTimeout(100); assert.equal(await first(), before, '반짝이는 숫자를 바꾸니 줄이 달아남');
    await page.waitForTimeout(1500); await shown('.code li:has(.hinted)', '손을 멈춘 뒤'); for (let i = 0; i < 20 && !await page.locator('.go-button.glow').count(); i++) { const glow = page.locator('.hinted, .write-desk button.glow'); assert.equal(await glow.count(), 1, '반짝이는 것은 하나'); await press(glow); }
    assert.deepEqual(await lines(), ['for i in range(3):', '    오른쪽()', 'for i in range(3):', '    아래()']); await fold('도움으로 고친 코드'); await run('네가 쓴 코드로'); await next();
    // 밖으로: 빼기는 줄보다 자리를 먼저 되돌린다
    await at(6); await write('for', 0, '오른쪽', '밖으로'); await says('되풀이 밖이야'); await shot('write-6-out'); await write('빼기'); assert.equal((await lines()).length, 2); await write('밖으로', '아래'); assert.deepEqual(await lines(), ['for i in range(3):', '    오른쪽()', '아래()']); await run('네가 쓴 코드로'); await next();
    await at(7); await write('for', '오른쪽', '아래', '밖으로', '아래'); await run('네가 쓴 코드로'); await next();
    await at(8); await write('for', 'for'); await dim('for 놓기', '더 안으로'); await write(1, '오른쪽', '밖으로', '아래'); assert.deepEqual(await lines(), ['for i in range(2):', '    for i in range(3):', '        오른쪽()', '    아래()']); await fold('되풀이 속 되풀이'); await shot('write-8-full'); await run('네가 쓴 코드로');
    await press(button('목록으로')); await page.getByRole('heading', { name: '코드 풀기' }).waitFor(); assert.equal(await page.locator('.write-list .done').count(), 8); assert.equal(await page.locator('.write-list .next').count(), 0); assert.equal((await saved()).quizzes.length, 0, '코드 풀기와 따로 모은다'); await listed('다 만든 목록'); await page.locator('.write-list').scrollIntoViewIfNeeded(); await shot('write-list-all');
  }

  /** 코딩 찾기: 물건을 누르면 움직이고, 지금 하는 줄이 함께 빛난다. */
  async function find() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', done: ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'seq-5'] })); }, touch);
    const things = [['세탁기', [['빨래 시작', '빨래 끝']]], ['신호등', [['켜기', '다음은 또 초록불']]], ['자동문', [['사람 와요', '문이 열렸어'], ['없어요', '닫혀 있어']]], ['전자레인지', [['팝콘', '다 해 줬어']]], ['로봇 청소기', [['청소 시작', '깨끗해졌어']]]];
    await page.goto(`${base}#/`); await press(page.getByRole('link', { name: '놀이방' })); await press(page.getByRole('link', { name: '코딩 찾기' }));
    for (const [i, [thing, runs]] of things.entries()) {
      await page.getByRole('heading', { name: thing, exact: true }).waitFor(); await page.waitForTimeout(650); await fits(thing, true); await shot(`find-${i + 1}-0`);
      assert.deepEqual(await page.evaluate(() => { const box = document.querySelector('.code'), art = document.querySelector('.gadget').getBoundingClientRect(), desk = document.querySelector('.desk').getBoundingClientRect(); return { wide: box.scrollWidth <= box.clientWidth, fold: [...box.querySelectorAll('li')].every(li => li.offsetHeight <= 50), art: art.height >= 90 && art.width >= 140, apart: art.bottom <= desk.top + 1 || art.right <= desk.left + 1 }; }), { wide: true, fold: true, art: true, apart: true }, `${thing}: 그림이나 코드가 잘림`);
      for (const [j, [name, end]] of runs.entries()) {
        await press(button(name)); await page.locator('.code .now').waitFor(); await page.waitForTimeout(1500); await shot(`find-${i + 1}-${j + 1}a`);
        assert.ok(await page.evaluate(() => { const now = document.querySelector('.code .now')?.getBoundingClientRect(), box = document.querySelector('.code').getBoundingClientRect(); return !now || now.top >= box.top - 1 && now.bottom <= box.bottom + 1; }), `${thing}: 지금 하는 줄이 안 보임`);
        await says(end, 15_000); assert.equal(await page.locator('.code .now, .code .around').count(), 0); await fits(`${thing} 끝`, true); await shot(`find-${i + 1}-${j + 1}b`);
      }
      // 두 번 눌러도 하나만 넘어간다
      if (i < things.length - 1) await button('다음 물건 보기').dblclick();
    }
    await press(button('앞 물건 보기')); await page.getByRole('heading', { name: '전자레인지' }).waitFor(); await page.waitForTimeout(650);
    // 움직이는 가운데 넘겨도 다음 물건은 멈춰 있다
    await press(button('팝콘')); await press(button('다음 물건 보기')); await page.getByRole('heading', { name: '로봇 청소기' }).waitFor(); await page.waitForTimeout(650); assert.equal(await page.locator('.code .now').count(), 0);
    await press(button('놀이방으로')); await page.getByRole('heading', { name: '놀이방' }).waitFor();
    // 놀이방에서 왔으면 기록에 놀이방이 두 번 남지 않는다. 주소로 바로 열었어도 놀이방으로 간다
    await page.goBack(); assert.equal(await page.evaluate(() => location.hash), '#/', '뒤로 가기 한 번에 홈으로 가지 않음');
    await page.goto(`${base}#/find`); await page.reload(); for (let i = 1; i < things.length; i++) { await page.getByRole('heading', { name: things[i - 1][0], exact: true }).waitFor(); await page.waitForTimeout(650); await press(button('다음 물건 보기')); }
    await page.waitForTimeout(650); await press(button('놀이방으로')); await page.getByRole('heading', { name: '놀이방' }).waitFor();
  }

  /** 컴퓨터 말: 전구를 켜 수를 만들고, 글자와 그림과 언어를 골라 본다. */
  async function idea() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', done: ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'seq-5'] })); }, touch);
    /** 그림, 단추, 조작판이 서로 가리거나 잘리지 않는다. */
    const clear = async label => {
      await fits(label, true); await shot(`idea-${label}`);
      assert.deepEqual(await page.evaluate(() => {
        const rect = el => el.getBoundingClientRect(), desk = rect(document.querySelector('.desk')), box = rect(document.querySelector('.idea-box')), panel = document.querySelector('.story, .code');
        const parts = [...document.querySelector('.idea-box').children].map(rect), inner = [...document.querySelectorAll('.idea-bulb, .idea-choices .chip, .idea-screen')].map(rect), art = document.querySelector('.idea-art');
        return { apart: box.bottom <= desk.top + 1 || box.right <= desk.left + 1, inside: [...parts, ...inner].every(b => b.top >= box.top - 1 && b.bottom <= box.bottom + 1 && b.left >= box.left - 1 && b.right <= box.right + 1), apartBulbs: inner.every((a, i) => inner.slice(i + 1).every(b => a.right <= b.left + 1 || b.right <= a.left + 1 || a.bottom <= b.top + 1 || b.bottom <= a.top + 1)), stacked: parts.every((b, i) => !i || b.top >= parts[i - 1].bottom - 1), wide: panel.scrollWidth <= panel.clientWidth, tall: panel.matches('.code') || panel.scrollHeight <= panel.clientHeight + 1, seen: panel.clientHeight >= 44, art: !art || art.offsetHeight >= 70 };
      }), { apart: true, inside: true, apartBulbs: true, stacked: true, wide: true, tall: true, seen: true, art: true }, `${label}: 겹치거나 잘림`);
    };
    const next = async heading => { await button('다음').dblclick(); await page.getByRole('heading', { name: heading, exact: true }).waitFor(); await page.waitForTimeout(650); };
    const rows = () => page.locator('.idea-rows code').allTextContents();
    await page.goto(`${base}#/`); await press(page.getByRole('link', { name: '놀이방' })); await page.getByRole('heading', { name: '놀이방' }).waitFor(); await shot('idea-plays'); await press(page.getByRole('link', { name: '컴퓨터 말' }));
    await page.getByRole('heading', { name: '비트', exact: true }).waitFor(); await page.waitForTimeout(650); await clear('비트');
    await press(button('전구')); assert.equal(await button('전구').getAttribute('aria-pressed'), 'true'); await clear('비트 켬');
    await next('바이트'); await clear('바이트'); await press(button('64 전구')); await press(button('1 전구')); assert.equal(await page.locator('.idea-sum').textContent(), '65'); assert.equal((await rows())[0], '01000001');
    for (const place of [128, 32, 16, 8, 4, 2]) await press(button(`${place} 전구`)); assert.equal(await page.locator('.idea-sum').textContent(), '255'); await clear('바이트 모두');
    await next('글자'); await clear('글자'); await press(button('가')); await says('세 개나 필요해'); assert.equal((await rows())[0], '11101010 10110000 10000000'); await clear('글자 가');
    await next('그림'); await clear('그림'); await press(button('웃는 얼굴')); await says('웃는 얼굴이야'); await clear('그림 얼굴'); await press(button('나무')); await says('나무야');
    await next('크기'); await clear('크기'); for (const [name, say] of [['글자', '1바이트야'], ['이야기', '킬로바이트쯤'], ['사진', '메가바이트쯤'], ['영화', '기가바이트쯤']]) { await press(button(name)); await says(say); await clear(`크기 ${name}`); }
    await next('코딩 언어'); await clear('언어'); const chips = () => page.locator('.idea-choices').evaluate(el => Math.round(el.getBoundingClientRect().top)), before = await chips();
    for (const name of ['파이썬', '자바스크립트', '자바', 'C', 'C++']) { await press(button(name)); await page.getByRole('list', { name: `${name} 코드`, exact: true }).waitFor(); assert.equal(await page.locator('.code .now').count(), 1); await clear(`언어 ${name}`); assert.equal(await chips(), before, `${name}: 고르는 단추가 움직임`); }
    await press(button('앞 이야기 보기')); await page.getByRole('heading', { name: '크기', exact: true }).waitFor(); await page.waitForTimeout(650); await next('코딩 언어');
    await press(button('놀이방으로')); await page.getByRole('heading', { name: '놀이방' }).waitFor(); await page.goBack(); assert.equal(await page.evaluate(() => location.hash), '#/', '뒤로 가기 한 번에 홈으로 가지 않음');
  }

  /** 내 게임: 규칙을 골라 만들고, 놀며 빛나는 줄을 보고, 고쳐서 또 한다. */
  async function mygame() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', done: ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'seq-5'] })); }, touch);
    const clear = async label => {
      await fits(label, true); await shot(`mygame-${label}`);
      assert.deepEqual(await page.evaluate(() => {
        const rect = el => el.getBoundingClientRect(), desk = rect(document.querySelector('.desk')), box = rect(document.querySelector('.game-box'));
        const rules = [...document.querySelectorAll('.game-rule')].map(rect), inner = [...document.querySelectorAll('.game-rule > *')].filter(el => el.checkVisibility()), stage = document.querySelector('.game-stage > svg'), code = document.querySelector('.game-code');
        return { apart: box.bottom <= desk.top + 1 || box.right <= desk.left + 1, rules: rules.every((b, i) => b.top >= box.top - 1 && b.bottom <= box.bottom + 1 && (!i || b.top >= rules[i - 1].bottom)), inner: inner.every(el => { const b = rect(el), p = rect(el.parentElement); return b.left >= p.left - 1 && b.right <= p.right + 1 && b.top >= p.top - 1 && b.bottom <= p.bottom + 1 && el.scrollWidth <= el.clientWidth + 1; }), stage: !stage || (stage.clientHeight >= 120 && stage.clientWidth >= 200), code: !code || (code.scrollWidth <= code.clientWidth && code.clientHeight >= 90) };
      }), { apart: true, rules: true, inner: true, stage: true, code: true }, `${label}: 겹치거나 잘림`);
    };
    const rule = name => page.getByRole('button', { name: new RegExp(`^${name}`) }), stage = page.getByRole('button', { name: '게임 화면 누르기' });
    await page.goto(`${base}#/`); await press(page.getByRole('link', { name: '놀이방' })); await page.getByRole('heading', { name: '놀이방' }).waitFor(); await fits('놀이방 아홉 방'); await shot('mygame-plays');
    assert.deepEqual(await page.evaluate(() => { const rooms = [...document.querySelectorAll('.room')].map(el => el.getBoundingClientRect()); return [...document.querySelectorAll('.room-name')].filter((el, i) => { const b = el.getBoundingClientRect(), r = rooms[i]; return b.left < r.left || b.right > r.right || b.top < r.top || b.bottom > r.bottom; }).map(el => el.textContent); }), [], '방 이름이 방을 벗어남');
    await press(page.getByRole('link', { name: '내 게임' })); await page.getByRole('heading', { name: '내 게임' }).waitFor(); await clear('빈 규칙');
    await press(button('해 보기')); await says('먼저 할 일을 하나'); 
    
    // 두 번 눌러도 다음 규칙까지 채우거나 도로 빼지 않는다
    await button('점프').dblclick(); await says('사과에 닿으면 어떻게'); await page.getByRole('button', { name: '사과에 닿으면, 아직 비어 있음' }).waitFor(); assert.equal(await rule('사과에').getAttribute('aria-pressed'), 'true'); await press(button('별 받기')); await says('돌에 닿으면 어떻게'); await clear('두 규칙'); await button('끝내기').dblclick(); await says('다 만들었어'); await clear('다 채움');
    // 두 번 눌러도 둘째 누름이 멈춤에 닿지 않는다. 무대에 닿은 누름과 키가 모두 규칙을 부른다
    await button('해 보기').dblclick(); await stage.waitFor(); await says('지렁이가 있는 화면을'); assert.deepEqual(await page.locator('.game-code code').allTextContents(), ['def 누르면(): 점프()', 'def 사과에닿으면(): 별받기()', 'def 돌에닿으면(): 끝내기()']); await clear('노는 중'); const stageSize = () => page.locator('.game-stage').evaluate(el => `${el.offsetWidth}x${el.offsetHeight}`), size = await stageSize();
    // 줄은 잠깐만 빛나서, 찍는 사이에 놓치지 않게 빛난 줄을 모두 적어 둔다
    await page.evaluate(() => { window.litLines = new Set(); new MutationObserver(() => { const line = document.querySelector('.game-code .now code'); if (line) window.litLines.add(line.textContent); }).observe(document.querySelector('.game-code'), { attributes: true, subtree: true }); });
    if (touch) await press(stage); else await page.keyboard.down('Space');
    await page.waitForFunction(() => window.litLines.has('def 누르면(): 점프()')); await shot('mygame-뛰는 중');
    await page.waitForFunction(() => window.litLines.has('def 사과에닿으면(): 별받기()')); await says('게임 끝! 별 \\d개!.*이벤트'); await clear('끝'); assert.equal(await stageSize(), size, '끝나면 무대 크기가 바뀜');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), '또 하기'); await page.waitForTimeout(650);
    if (touch) await press(button('또 하기'));
    else {
      // 누르고 있던 스페이스를 끝난 뒤에 떼도 새 판이 시작되지 않고, Enter를 누르고 있어도 게임을 계속 누르지 않는다
      await page.keyboard.down('Space'); await page.keyboard.up('Space'); await page.waitForTimeout(150); assert.equal(await button('또 하기').count(), 1, '스페이스를 떼자 새 판이 시작됨');
      await page.keyboard.down('Enter'); await stage.waitFor(); for (let i = 0; i < 5; i++) await page.keyboard.down('Enter'); assert.equal(await page.locator('.game-code .now').count(), 0, 'Enter를 누르고 있자 게임을 계속 누름'); await page.keyboard.up('Enter');
    }
    await stage.waitFor(); await page.waitForTimeout(700); await press(button('멈춤')); await rule('화면을').waitFor(); await page.waitForTimeout(650);
    // 뺀 규칙은 pass가 되고, 겪고 나면 그 규칙을 채워 보라고 한다
    await press(rule('돌에')); await press(button('끝내기')); await says('뺐어'); await press(button('해 보기')); await stage.waitFor(); assert.equal(await page.locator('.game-code code').last().textContent(), 'def 돌에닿으면(): pass'); await page.waitForTimeout(700); await press(button('멈춤')); await rule('돌에').waitFor(); assert.equal(await rule('돌에').getAttribute('aria-pressed'), 'true');
    // 비어 있던 규칙이 여럿이면, 끝난 뒤에 말한 그 규칙을 고르게 한다
    await page.waitForTimeout(650); await patchSaved({ game: { press: null, apple: null, rock: 'end' } }); await press(button('해 보기')); await says('게임 끝! 사과에 닿으면 할 일도'); await page.waitForTimeout(650); await press(button('고치기')); await says('사과에 닿으면 어떻게'); assert.equal(await rule('사과에').getAttribute('aria-pressed'), 'true');
    // 규칙은 화면을 떠나도 남는다
    await patchSaved({ game: { press: 'jump', apple: 'star', rock: null } }); await page.reload(); await page.getByRole('button', { name: '화면을 누르면, 점프' }).waitFor(); await page.getByRole('button', { name: '돌에 닿으면, 아직 비어 있음' }).waitFor();
  }

  async function paint() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', name: '하늘', done: ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'seq-5'] })); }, touch);
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('kids-coding:progress-v1')));
    const cell = (r, c) => page.getByRole('button', { name: new RegExp(`^${r}째 줄 ${c}째 칸`) });
    const row = r => page.locator('.painting > .cell').evaluateAll((cells, r) => cells.slice((r - 1) * 7, r * 7).map(el => el.getAttribute('aria-label').split(', ')[1]), r);
    /** 다 그릴 때까지 기다린다. 끝난 직후의 누름은 버리므로 그만큼 더 기다린다. */
    const go = async words => { await press(button('출발')); await says(words, 25_000); await page.waitForTimeout(650); };
    const album = page.getByRole('dialog', { name: '내 그림책' });
    /** 창을 여닫은 직후의 누름은 두 번 누른 것으로 보고 버린다. */
    const calm = () => page.waitForTimeout(650);
    const open = async () => { await press(button('그림책')); await album.waitFor(); await calm(); };

    await page.goto(`${base}#/`); await mapReady('색칠 단추가 있는 홈'); await fits('색칠 단추가 있는 홈'); await shot('90-paint-home');
    await press(page.getByRole('link', { name: '놀이방' })); await page.getByRole('heading', { name: '놀이방' }).waitFor(); await fits('놀이방'); await shot('97-plays');
    // 이름표가 방 밖으로 나가거나 다른 방을 가리지 않는다
    assert.equal(await page.evaluate(() => document.querySelector('meta[name="theme-color"]').content), '#a5e2f3', '주소창 색이 놀이방과 다름');
    assert.deepEqual(await page.evaluate(() => { const rooms = [...document.querySelectorAll('.room')].map(el => el.getBoundingClientRect()); return [...document.querySelectorAll('.room-name')].filter((el, i) => { const b = el.getBoundingClientRect(), r = rooms[i]; return b.left < r.left || b.right > r.right || b.bottom > r.bottom || r.bottom > innerHeight || r.height < 64; }).map(el => el.textContent); }), [], '놀이방 이름표가 넘침');
    await page.goBack(); await page.locator('.map .here').waitFor(); assert.ok(await page.evaluate(() => document.querySelector('.road-body').getBoundingClientRect().left < 0 && !!(document.querySelector('.map-header').compareDocumentPosition(document.querySelector('.stone')) & Node.DOCUMENT_POSITION_FOLLOWING)), '지렁이가 화면 안에서 시작하거나, 위쪽 단추가 돌보다 뒤에 있음'); assert.equal(await page.locator('.dock .go-button').getAttribute('href'), await page.locator('.stone.next').getAttribute('href')); await press(page.getByRole('link', { name: '놀이방' }));
    await press(page.getByRole('link', { name: '색칠', exact: true })); await page.getByRole('heading', { name: '색칠 놀이' }).waitFor();
    await fits('색칠 놀이', true); await shot('91-paint');
    // 크레용을 바꾸며 놓고, 거듭 출발하면 무늬가 이어진다
    await press(button('빨강')); await card('오른쪽'); await press(button('파랑')); await card('오른쪽');
    await go('이어서 그려'); await go('이어서 그려'); assert.deepEqual(await row(5), ['빨강', '파랑', '빨강', '파랑', '빈칸', '빈칸', '빈칸']);
    await press(button('되돌리기')); assert.deepEqual((await row(5)).slice(0, 4), ['빨강', '파랑', '빈칸', '빈칸']);
    // 칸이 꽉 차도 카드와 횟수가 보인다
    await press(button('모두 빼기')); assert.equal(await page.locator('.program .card').count(), 0);
    for (const [color, name] of [['초록', '위'], ['노랑', '오른쪽'], ['보라', '아래'], ['검정', '오른쪽'], ['빨강', '위'], ['지우개', '왼쪽']]) { await press(button(color)); await card(name); }
    await press(button('또!')); await card('위'); await says('꽉 찼어'); await fits('카드가 꽉 찬 색칠', true); await shot('92-paint-full');
    await press(page.getByRole('button', { name: '1번째 초록 위 1번' })); await press(button('파랑')); await press(button('또!')); await page.getByRole('button', { name: '1번째 파랑 위 2번' }).waitFor();
    // 가는 중에 멈추면 거기까지 남는다
    await press(cell(3, 1)); await says('여기서부터'); await press(button('출발')); await page.locator('.program .active').waitFor(); await press(button('멈춤')); await page.waitForTimeout(650);
    assert.equal((await row(3))[0], '파랑'); await fits('멈춘 색칠', true);
    // 떠났다 와도 그리던 종이가 남는다
    const before = await row(5); await page.goto(`${base}#/`); await mapReady('색칠하다 온 홈'); await page.goto(`${base}#/paint`); await page.reload(); await cell(5, 1).waitFor(); assert.deepEqual(await row(5), before);

    // 그림책에 넣고, 본보기를 따라 그린다
    await button('그림책').dblclick(); await calm(); assert.ok(await album.isVisible(), '두 번 눌러서 그림책이 바로 닫힘'); await fits('빈 그림책'); await press(button('이 그림 넣기')); await says('그림책에 넣었어'); await calm(); assert.equal((await saved()).pictures.length, 1);
    await open(); assert.ok(await button('넣었어!').isDisabled()); await fits('그림책'); await shot('93-album');
    await press(button('무지개 따라 그리기')); await says('점이 있는'); await calm(); assert.equal(await page.locator('.model-dot').count(), 35); await fits('본보기', true); await shot('94-model');
    for (const [i, color] of ['빨강', '노랑', '초록', '파랑', '보라'].entries()) {
      if (i) await press(button('모두 빼기'));
      await press(cell(i + 1, 1)); await press(button(color)); await card('오른쪽'); for (let n = 1; n < 5; n++) await press(button('또!')); await card('오른쪽'); await press(button('또!'));
      await go(i < 4 ? '종이 끝' : '무지개를 그렸어');
    }
    await fits('다 그린 본보기', true); await shot('95-rainbow');
    await open(); await press(button('이 그림 넣기')); await says('그림책에 넣었어'); await calm(); assert.equal((await saved()).pictures.length, 2);
    // 넣어 둔 그림을 꺼내 이어서 그리고, 되돌리면 앞의 종이로 돌아간다
    await open(); await press(button('새 종이')); await says('새 종이야'); await calm(); assert.deepEqual(await row(1), Array(7).fill('빈칸'));
    await open(); await press(button('내 그림 2')); await says('이어서'); await calm(); assert.equal((await row(1))[6], '빨강');
    await press(button('되돌리기')); assert.deepEqual(await row(1), Array(7).fill('빈칸'));
    // 저장할 자리가 없으면 넣은 척하지 않는다
    await press(cell(1, 1)); await press(button('검정')); await card('아래'); await go('이어서 그려'); const wasKept = (await saved()).pictures.length;
    await page.evaluate(() => { window.setItemWas = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw new Error('가득 참'); }; });
    await open(); await press(button('이 그림 넣기')); await says('자리가 없어'); await calm(); await page.evaluate(() => { Storage.prototype.setItem = window.setItemWas; }); assert.equal((await saved()).pictures.length, wasKept);
    // 그리는 도중에 떠나도 거기까지 남는다
    await press(button('모두 빼기')); await press(cell(2, 1)); await card('오른쪽'); for (let n = 1; n < 5; n++) await press(button('또!'));
    await press(button('출발')); await page.locator('.painting > .cell[aria-label^="2째 줄 2째 칸, 검정"]').waitFor(); await page.goto(`${base}#/`); await page.locator('.map .here').waitFor(); await page.goto(`${base}#/paint`); await cell(2, 1).waitFor();
    assert.deepEqual((await row(2)).slice(0, 2), ['검정', '검정'], '그리다 떠나면 사라짐');
    // 쉬는 시간이 끼어도 잘못 바꾼 종이를 되돌릴 수 있다
    const mine = await row(2); await page.evaluate(() => { const now = Date.now; let jump = 0; Date.now = () => now() + jump; for (let i = 0; i < 17; i++) { jump += 60_000; window.dispatchEvent(new Event('pointerdown')); } });
    await open(); await press(button('새 종이')); await page.getByRole('heading', { name: '쉬는 시간' }).waitFor(); await page.evaluate(() => { const now = Date.now; Date.now = () => now() + 25_000; });
    await calm(); await press(page.getByRole('button', { name: /다 쉬었어/ })); await cell(2, 1).waitFor(); assert.deepEqual(await row(2), Array(7).fill('빈칸')); await calm(); await press(button('되돌리기')); assert.deepEqual(await row(2), mine, '쉬고 나니 되돌릴 수 없음');
    // 다른 탭에서 아이가 바뀌면 그 아이의 종이로 바뀌고, 앞 아이의 그림이 덮어쓰지 않는다
    await patchSaved({ name: '바다', paper: { cells: 'g'.repeat(35), model: null } }); await page.getByRole('button', { name: '1째 줄 1째 칸, 초록' }).waitFor(); await page.goto(`${base}#/`); await page.locator('.map .here').waitFor(); assert.equal((await saved()).paper.cells, 'g'.repeat(35)); await page.goto(`${base}#/paint`); await cell(1, 1).waitFor();
    // 멈춘 뒤에 Enter를 누르면 카드가 지워지지 않고 다시 출발한다
    if (!touch) {
      await press(button('빨강')); await card('위'); await press(button('또!')); await press(button('출발')); await page.locator('.program .active').waitFor(); await press(button('멈춤')); await calm();
      await page.keyboard.press('Enter'); await page.locator('.desk .stop-button').waitFor(); assert.equal(await page.locator('.program .card').count(), 1, '멈춘 뒤의 Enter가 카드를 지움'); await says('이어서 그려|종이 끝'); await calm(); await press(button('모두 빼기'));
    }
    // 화살표 키와 Enter
    if (!touch) { await page.keyboard.press('ArrowUp'); await page.waitForTimeout(650); await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('Enter'); await says('이어서 그려'); }

    // 어른 화면: 고른 그림만 사진으로 나간다
    await page.goto(`${base}#/grownup`); await page.getByRole('heading', { name: '색칠한 그림 보내기' }).waitFor(); await fits('그림이 있는 어른 화면');
    await page.getByRole('heading', { name: '색칠한 그림 보내기' }).evaluate(el => { el.scrollIntoView(); }); await shot('96-send-pictures');
    await page.evaluate(() => { navigator.canShare = () => true; navigator.share = async data => { window.shared = { keys: Object.keys(data), size: (await createImageBitmap(data.files[0])).width, type: data.files[0].type }; }; });
    await press(button('그림 1')); assert.equal(await button('그림 1').getAttribute('aria-pressed'), 'true');
    if (await button('그림 보내기').count()) { await press(button('그림 보내기')); await page.waitForFunction(() => window.shared); assert.deepEqual(await page.evaluate(() => window.shared), { keys: ['files'], size: 1170, type: 'image/png' }); }
    const [file] = await Promise.all([page.waitForEvent('download'), press(button('사진으로 저장'))]); assert.equal(file.suggestedFilename(), '꼬마코딩-그림.png'); await page.getByText('사진으로 저장했습니다').waitFor();
  }

  async function speed() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', unlockAll: true, slow: true, lessons: ['seq', 'guess', 'apple', 'fix', 'loop', 'draw', 'rule', 'card', 'turn', 'spin', 'until', 'sense'], codeStory: ['card', 'look', 'loop', 'mine', 'until', 'if', 'why', 'adult'] })); }, touch);
    const chip = page.locator('.speed-button'), saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('kids-coding:progress-v1')).speed);
    /** 첫걸음 뒤부터 한 걸음에 걸린 시간의 가운데 값. */
    const stepMs = start => page.evaluate(start => new Promise((resolve, reject) => {
      const at = []; let count = 0; setTimeout(() => reject(new Error('끝까지 가지 않음')), 12000);
      const look = new MutationObserver(() => {
        const now = document.querySelectorAll('.trace').length; if (now > count) { count = now; at.push(performance.now()); }
        if (document.querySelector('.stop-button')) return;
        look.disconnect(); const gaps = at.slice(1).map((time, i) => time - at[i]).sort((a, b) => a - b); resolve(gaps[gaps.length >> 1]);
      });
      document.querySelector(start).click(); look.observe(document.body, { childList: true, subtree: true });
    }), start);

    // 옛 기록의 '천천히'에서 시작한다. 가는 동안에만 나오고, 누를 때마다 1배, 2배, 3배로 바뀌어 저장된다
    await page.goto(`${base}#/play/seq-10`); await page.getByRole('heading', { name: '순서 10' }).waitFor(); assert.equal(await chip.count(), 0, '가기 전에 빠르기가 보임');
    for (const dir of ['오른쪽', '오른쪽', '왼쪽', '오른쪽', '왼쪽']) await card(dir);
    await press(button('출발')); await chip.waitFor(); assert.equal(await chip.textContent(), '0.5배'); await fits('빠르기', true); await shot('98-speed');
    for (const times of [1, 2, 3]) { await press(chip); assert.equal(await chip.textContent(), `${times}배`); assert.equal(await saved(), times); }
    await fits('3배', true); await shot('99-speed-3');
    // 지렁이가 옮겨 가는 시간도 같이 짧아진다
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.walker')).transitionDuration), '0.14s');
    await button('출발').waitFor(); assert.equal(await chip.count(), 0, '끝난 뒤에 빠르기가 남음');
    await page.waitForTimeout(650); const quickStep = await stepMs('.desk .go-button'); await page.waitForTimeout(650);
    await patchSaved({ speed: 1 }); const usual = await stepMs('.desk .go-button');
    assert.ok(quickStep < 330, `3배인데 한 걸음에 ${quickStep}`); if (!quick) assert.ok(usual > quickStep * 2, `1배 ${usual}, 3배 ${quickStep}`);
    // 3배에서도 '출발'을 두 번 누른 것이 멈춤이나 다시 출발이 되지 않는다
    await patchSaved({ speed: 3 }); await page.goto(`${base}#/play/seq-1`); await page.getByRole('heading', { name: '순서 1' }).waitFor(); await card('오른쪽'); await button('출발').dblclick(); await says('별을 먹었어');
    // 걸음 도중에 계속 눌러도 지렁이가 멈춰 있지 않는다. 0.2초마다 누르면 0.65초짜리 걸음을 처음부터 다시 셀 때 한 칸도 못 간다
    await patchSaved({ speed: 1 }); await page.goto(`${base}#/play/seq-10`); await page.getByRole('heading', { name: '순서 10' }).waitFor(); for (const dir of ['오른쪽', '오른쪽', '왼쪽', '오른쪽', '왼쪽']) await card(dir);
    assert.ok(await page.evaluate(() => new Promise(resolve => {
      document.querySelector('.desk .go-button').click(); let most = 0;
      const timer = setInterval(() => { most = Math.max(most, document.querySelectorAll('.trace').length); document.querySelector('.speed-button')?.click(); }, 100);
      setTimeout(() => { clearInterval(timer); resolve(most); }, 2500);
    })) >= 3, '빠르기를 계속 누르니 지렁이가 멈춤');
    await button('출발').waitFor();
    // 한 칸씩 볼 때는 감춘다
    await page.goto(`${base}#/play/seq-10`); await page.getByRole('heading', { name: '순서 10' }).waitFor(); for (const dir of ['오른쪽', '왼쪽', '오른쪽']) await card(dir);
    await patchSaved({ speed: .5 }); await press(button('출발')); await page.locator('.trace').first().waitFor(); await press(button('한 칸씩')); await button('한 칸 더').waitFor(); assert.equal(await chip.count(), 0, '한 칸씩인데 빠르기가 보임');

    // 지렁이가 가는 다른 화면에서도 제목과 단추가 잘리지 않는다
    await page.goto(`${base}#/play/guess-1`); await page.getByRole('heading', { name: '맞혀 보기 1' }).waitFor(); await press(page.getByRole('button', { name: /^2째 줄 2째 칸/ })); await press(button('출발')); await chip.waitFor(); await fits('맞혀 보기 빠르기', true);
    await page.goto(`${base}#/play/apple-8`); await page.getByRole('heading', { name: '사과 모으기 8' }).waitFor(); await card('오른쪽'); await card('왼쪽'); await press(button('출발')); await chip.waitFor(); await fits('사과 모으기 빠르기', true); await shot('100-speed-apple');
    await page.goto(`${base}#/paint`); await page.getByRole('heading', { name: '색칠 놀이' }).waitFor(); await card('오른쪽'); await card('아래'); await press(button('출발')); await chip.waitFor(); await fits('색칠 빠르기', true); await shot('101-speed-paint');
    await page.goto(`${base}#/quiz/seq-1`); await page.getByRole('heading', { name: '순서 코드 1' }).waitFor(); await press(page.getByRole('button', { name: /^1째 줄 1째 칸/ })); await press(button('실행')); await chip.waitFor(); await fits('코드 풀기 빠르기', true);
    await patchSaved({ speed: 3 }); await page.goto(`${base}#/play/seq-1`); await page.getByRole('heading', { name: '순서 1' }).waitFor(); await card('오른쪽'); await press(button('출발')); await says('별을 먹었어'); await page.waitForTimeout(650);
    await patchSaved({ speed: .5 }); await press(button('진짜 코드')); await page.getByRole('heading', { name: '진짜 코드' }).waitFor(); await page.waitForTimeout(650); await press(button('실행')); await chip.waitFor(); await fits('진짜 코드 빠르기', true); await shot('102-speed-code');
    // 전구로 보여 줄 때는 빨라지지 않는다
    await patchSaved({ speed: 3, fails: {} }); await page.goto(`${base}#/play/seq-4`); await page.getByRole('heading', { name: '순서 4' }).waitFor(); await card('위');
    for (let i = 0; i < 4; i++) { await page.waitForTimeout(650); await press(button('출발')); await button('멈춤').waitFor({ state: 'detached' }); }
    await page.waitForTimeout(650); await press(button('푸는 법 보기')); await page.locator('.trace').first().waitFor(); assert.equal(await chip.count(), 0, '시범에 빠르기가 보임'); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.walker')).transitionDuration), '0.42s'); await button('출발').waitFor();
    // 그림 설명은 빨라지지 않는다
    await patchSaved({ speed: 3 }); await page.goto(`${base}#/play/seq-2`); await press(button('그림 설명 보기')); await page.locator('.lesson').waitFor(); assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.walker')).transitionDuration), '0.42s');
    await page.goto(`${base}#/grownup`); assert.equal(await page.getByLabel('지렁이 빠르기').inputValue(), '3'); await fits('어른 화면의 빠르기');
  }

  async function basic() {
    await page.goto(base); await button(touch ? '손가락' : '마우스').waitFor();
    await fits('고르기'); assert.ok(await page.evaluate(() => Math.max(...[...document.querySelectorAll('.choose .choice')].map(el => el.getBoundingClientRect().bottom)) <= innerHeight), '첫 화면의 두 단추가 한눈에 안 들어옴'); await page.waitForTimeout(1300); await shot('0-choose');
    await press(page.getByRole('button', { name: touch ? '손가락' : '마우스', exact: true }));
    await fits('홈'); await mapReady('홈'); await shot('1-home');

    // 친해지기: 끌기
    await page.goto(`${base}#/practice/${touch ? 'touch' : 'mouse'}-drag`); await page.locator('.draggable').first().waitFor();
    await fits('끌기', true); await shot('2-drag');
    const middle = await page.locator('.draggable').last().boundingBox();
    await page.mouse.click(middle.x + middle.width - 6, middle.y + middle.height / 2);
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.draggable').count(), 3, '누르기만 했는데 끈 것으로 셈');
    for (let i = 3; i > 0; i--) {
      const from = await page.locator('.draggable').first().boundingBox();
      const to = await page.locator('.thing.big').boundingBox();
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 5 });
      await page.mouse.up();
      await page.waitForFunction(left => document.querySelectorAll('.draggable').length === left, i - 1);
  }
  await says('참 잘했어');
  if (!touch) {
    await page.goto(`${base}#/practice/mouse-hover`);
    await page.getByRole('heading', { name: '움직이기' }).waitFor();
    const field = await page.locator('.field').boundingBox();
    for (let y = 30; y < field.height; y += 50) {
      await page.mouse.move(field.x + 5, field.y + y);
      await page.mouse.move(field.x + field.width - 5, field.y + y, { steps: 25 });
    }
    await says('참 잘했어');
    await page.goto(`${base}#/practice/mouse-tap`);
    await page.getByRole('heading', { name: '클릭' }).waitFor();
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: '사과' }).first().click();
    await says('참 잘했어');
    await page.goto(`${base}#/practice/mouse-keys`);
    await page.getByRole('heading', { name: '화살표 키' }).waitFor();
    await fits('화살표 키', true); await shot('2-keys');
    for (const key of ['ArrowUp', 'ArrowUp', 'ArrowRight', 'ArrowRight']) await page.keyboard.press(key);
    await says('참 잘했어');
    await page.getByText('새 모자가 생겼어! 리본').waitFor(); await fits('연습에서 새 모자', true);
  } else {
    await page.goto(`${base}#/practice/touch-tap`);
    for (let i = 0; i < 5; i++) await page.getByRole('button', { name: '사과' }).first().tap();
    await says('참 잘했어');
  }

  // 순서 1: 성공하고 다음으로
  await page.goto(`${base}#/play/seq-1`); await learn();
  await page.locator('.commands .card-right .finger').waitFor();
  /** 손가락이 짚는 단추의 글자나 화살표, 위의 말풍선을 가리면 안 된다. */
  const clearFinger = async label => assert.deepEqual(await page.evaluate(() => {
    const finger = document.querySelector('.finger'); const f = finger.getBoundingClientRect();
    const range = document.createRange(); const parts = [];
    for (const node of finger.parentElement.childNodes) if (node !== finger && !(node.nodeType === 1 && getComputedStyle(node).display === 'none')) { range.selectNode(node); parts.push([node.textContent || 'svg', range.getBoundingClientRect()]); }
    parts.push(['말풍선', document.querySelector('.say').getBoundingClientRect()]);
    return parts.filter(([, r]) => r.width && Math.min(f.right, r.right) - Math.max(f.left, r.left) > 3 && Math.min(f.bottom, r.bottom) - Math.max(f.top, r.top) > 3).map(([what]) => what);
  }), [], `${label}: 손가락이 가림`);
  await clearFinger('카드 짚기'); await fits('순서 1', true); await shot('3-seq1');
  await card('오른쪽'); await page.locator('.go-button .finger').waitFor(); await clearFinger('출발 짚기'); await fits('출발 짚기', true); await shot('3-seq1-go'); await button('출발').dblclick(); await says('별을 먹었어');
  assert.equal(await page.locator('.trace').count(), 1, '카드 한 장에 몸통 하나');
  await fits('성공', true); await shot('4-won');
  // 키보드로 '다음'을 빠르게 두 번 눌러도 새 문제가 저절로 출발하지 않는다
  if (touch) await press(page.getByRole('link', { name: '다음' })); else { await page.keyboard.press('Enter'); await page.getByRole('heading', { name: '순서 2' }).waitFor(); await page.keyboard.press('Enter'); }

  // 순서 2: 세 번 틀리고 힌트대로 고치기
  await page.getByRole('heading', { name: '순서 2' }).waitFor();
  // 화면 읽기 프로그램이 새 화면을 알 수 있게 초점과 탭 제목이 따라온다
  assert.deepEqual(await page.evaluate(() => [document.activeElement?.textContent, document.title]), ['순서 2', '순서 2 - 꼬마 코딩']);
  assert.match(await page.locator('.say p').textContent(), /두 칸/, '열자마자 출발하면 안 된다');
  await card('오른쪽'); await card('위');
  await press(button('출발')); await says('하나씩 살펴보자');
  await press(button('출발')); await says('반짝이는 카드를 바꿔');
  await press(button('출발')); await says('반짝이는 화살표'); await fits('힌트', true); await shot('5-hint');
  if (touch) { await card('오른쪽'); await press(button('출발')); } else { await page.keyboard.press('ArrowRight'); await page.waitForTimeout(650); await page.keyboard.press('Enter'); }
  await says('별을 먹었어');

  // 새로고침해도 남고, 잠긴 문제는 주소로도 안 열린다
  await page.goto(`${base}#/`); await page.reload();
  await page.getByRole('link', { name: '순서 2, 별을 모았어요' }).waitFor();
  await mapReady('두 문제 뒤'); await shot('1-home-later');
  await page.goto(`${base}#/play/fix-1`);
  await page.getByRole('heading', { name: '꼬마 코딩' }).waitFor();

  // 다른 탭에서 모은 별이 사라지지 않는다
  const other = await context.newPage();
  await other.goto(`${base}#/`);
  await other.evaluate(() => { const key = 'kids-coding:progress-v1'; const p = JSON.parse(localStorage.getItem(key)); localStorage.setItem(key, JSON.stringify({ ...p, done: [...p.done, 'seq-3'] })); });
  await page.getByRole('link', { name: '순서 3, 별을 모았어요' }).waitFor();
  await other.close(); await page.bringToFront();

  // 어른 화면: 짧게 누르면 안 열리고 3초 누르면 열린다
  const hold = button('어른 화면 (꾹 누르기)');
  await press(hold);
  await hold.scrollIntoViewIfNeeded();
  const spot = await hold.boundingBox();
  await page.mouse.move(spot.x + 20, spot.y + 20); await page.mouse.down();
  await page.waitForTimeout(1500); assert.ok(!page.url().includes('grownup'));
  await page.getByRole('heading', { name: '어른 화면' }).waitFor(); await page.mouse.up();
  assert.equal(await page.evaluate(() => scrollY), 0, '어른 화면이 중간부터 보임');
  await page.getByLabel('모든 문제 열기').check();
  // 자주 쓰는 설정이 긴 글보다 먼저 나오고, 안내는 접혀 있다가 누른 것만 펼쳐진다
  assert.ok(await page.evaluate(() => { const top = name => [...document.querySelectorAll('.grownup h2')].find(el => el.textContent === name).getBoundingClientRect().top; return top('설정') < top('최근 7일') && top('기록') < top('이렇게 해 보세요'); }), '설정이 긴 글 뒤에 있음');
  assert.equal(await page.locator('.guide details[open]').count(), 0, '안내가 처음부터 펼쳐져 있음');
  await press(page.locator('.guide summary', { hasText: '쉬는 시간' })); await page.getByText('20초 동안 별 열 개가').waitFor();
  // 읽어 주기만 꺼도 효과음은 그대로다
  await page.getByLabel('안내를 저절로 읽어 주기').uncheck();
  assert.deepEqual(await page.evaluate(() => { const { muted, noRead } = JSON.parse(localStorage.getItem('kids-coding:progress-v1')); return { muted, noRead }; }), { muted: false, noRead: true }, '읽어 주기만 꺼야 함');
  await page.getByLabel('안내를 저절로 읽어 주기').check(); assert.ok(await page.getByLabel('효과음').isChecked());
  // 설치 단추는 브라우저가 설치할 수 있다고 알릴 때만 나오고, 한 번 물어본 뒤에는 사라진다
  assert.equal(await button('이 기기에 설치').count(), 0, '설치할 수 없는데 단추가 나옴');
  await page.evaluate(() => { window.asked = 0; dispatchEvent(Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: async () => { window.asked++; } })); });
  await press(button('이 기기에 설치')); await button('이 기기에 설치').waitFor({ state: 'detached' }); assert.equal(await page.evaluate(() => window.asked), 1, '설치 창을 띄우지 않음');
  await fits('어른 화면'); await page.screenshot({ path: `output/${name}-6-grownup.png`, fullPage: true });

  // 고치기 6: 카드가 여섯 장인 가장 빽빽한 화면
  await page.goto(`${base}#/play/fix-6`); await learn(); await page.getByRole('heading', { name: '고치기 6' }).waitFor();
  await fits('고치기 6', true); await shot('7-fix6');
  // 여기서도 늦게 처리된 둘째 누름이 지렁이를 멈추지 않는다
  await goThenPress(300); await page.locator('.trace').nth(3).waitFor(); await page.waitForTimeout(450); await shot('7-fix6-run'); await says('아직 별에|여기서 쿵');
  await press(page.getByRole('button', { name: '5번째 아래' })); await press(button('빼기'));
  await press(button('출발')); await says('별을 먹었어');

  // 사진 캐릭터
  await page.goto(`${base}#/`);
  await press(button('캐릭터 바꾸기'));
  await shot('8-picker');
  await page.locator('input[type=file]').setInputFiles({ name: 'a.txt', mimeType: 'image/png', buffer: Buffer.from('x') });
  await page.getByRole('alert').waitFor();
  await page.evaluate(() => { window.realSet = Storage.prototype.setItem; Storage.prototype.setItem = function (key, value) { if (value.includes('data:image')) throw new Error('자리 없음'); window.realSet.call(this, key, value); }; });
  await page.locator('input[type=file]').setInputFiles({ name: 'b.png', mimeType: 'image/png', buffer: PNG });
  await page.getByRole('alert').filter({ hasText: '자리가 모자라서' }).waitFor();
  assert.equal(await page.locator('dialog img.photo').count(), 0, '저장 못 한 사진이 남음');
  await page.evaluate(() => { Storage.prototype.setItem = window.realSet; });
  await page.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG });
  await page.locator('dialog img.photo').waitFor();
  await page.reload(); await page.locator('.avatar .photo-face').waitFor();
  await fits('홈 마지막'); await page.screenshot({ path: `output/${name}-9-home.png`, fullPage: true });

  }

  async function rules() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', unlockAll: true, lessons: ['seq', 'guess', 'apple', 'fix', 'loop', 'draw', 'rule', 'card', 'turn', 'spin', 'until', 'sense'] })); }, touch);
    // 만약에: 꽃마다 카드를 놓고, 같은 약속이 되풀이해서 쓰인다
    await page.goto(`${base}#/play/rule-5`);
    await page.getByRole('heading', { name: '만약에 5' }).waitFor();
    await fits('만약에', true); await shot('14-rule5');
    await card('오른쪽'); await card('위'); await card('오른쪽');
    for (const hint of ['하나씩', '바꿔', '화살표']) { await press(button('출발')); await says(hint); }
    await fits('만약에 힌트', true); await shot('15-rule5-hint');
    await card('아래'); await press(button('출발')); await says('별을 먹었어'); await shot('16-rule5-won');
    await page.goto(`${base}#/play/rule-8`);
    await page.getByRole('heading', { name: '만약에 8' }).waitFor();
    for (const dir of ['오른쪽', '위', '오른쪽', '아래']) await card(dir);
    await fits('만약에 8', true); await press(button('출발')); await says('별을 먹었어'); await shot('17-rule8-won');

    // 깜짝 문제: 화면에 보이는 길을 읽어서 두 번 푼다
    await page.goto(`${base}#/surprise`);
    for (const number of [1, 2]) {
      await page.getByRole('heading', { name: `깜짝 문제 ${number}`, exact: true }).waitFor();
      await fits('깜짝 문제', true); await shot(`18-surprise${number}`);
      const way = await wayOut();
      for (const name of way) await card(name);
      await press(button('출발')); await says('별을 먹었어');
      if (number === 1) await press(button('또 다른 길'));
    }
    // 풀었다는 말이 먼저 나오고 기록은 바로 뒤에 저장된다. 저장될 때까지 기다리고, 끝내 다르면 아래에서 실제 수를 알린다
    const surprises = () => JSON.parse(localStorage.getItem('kids-coding:progress-v1')).surprises;
    await page.waitForFunction(`(${surprises})() >= 2`).catch(() => {});
    assert.equal(await page.evaluate(surprises), 2, '깜짝 문제 수');

    // 다 푼 단계의 카드도 섞여 나온다. 네 번 틀려서 답을 본 다음 그대로 따라 푼다
    const before = await page.evaluate(() => { const { done, surprises } = JSON.parse(localStorage.getItem('kids-coding:progress-v1')); return { done, surprises }; });
    // 홈이 그려지기 전에 돌아오면 깜짝 문제가 새로 시작되지 않는다
    await patchSaved({ done: LEVEL_IDS, surprises: 0 }); await page.goto(`${base}#/`); await mapReady('깜짝 문제로 가는 홈'); await page.goto(`${base}#/surprise`);
    for (const [number, first] of [[1, '위'], [2, '앞으로'], [3, '앞으로'], [4, '앞으로'], [5, '앞으로']]) {
      await page.getByRole('heading', { name: `깜짝 문제 ${number}`, exact: true }).waitFor(); await fits(`섞인 깜짝 문제 ${number}`, true); await shot(`18-surprise-mix${number}`);
      await card(first);
      for (const hint of ['하나씩', '반짝이는|되풀이', '반짝이는|또!|너무', '전구']) {
        await page.evaluate(() => { window.ran = false; new MutationObserver((_, look) => { if (document.querySelector('.step-button')) { window.ran = true; look.disconnect(); } }).observe(document.body, { childList: true, subtree: true }); });
        await press(button('출발')); await page.waitForFunction(() => window.ran); await button('출발').waitFor(); await page.locator('.say', { hasText: new RegExp(hint) }).waitFor();
      }
      await page.waitForTimeout(650); await press(button('푸는 법 보기')); await says('내가 해 볼게');
      const answer = await page.evaluate(() => ({ cards: [...document.querySelectorAll('.program .card')].map(el => el.getAttribute('aria-label')), loops: Number(document.querySelector('button.loop-tail')?.getAttribute('aria-label').match(/\d+/)[0] ?? 1) }));
      await fits(`섞인 깜짝 문제 ${number} 보여 주기`, true); await says('네 차례야', 20_000);
      for (const label of answer.cards) { const [, name, times] = label.match(/번째 (.+?)(?: (\d)번)?(?:,.*)?$/); await card(name); for (let i = 1; i < Number(times ?? 1); i++) await press(button('또!')); }
      for (let i = 1; i < answer.loops; i++) await press(button('또!'));
      await press(button('출발')); await says('별을 먹었어', 20_000); await fits(`섞인 깜짝 문제 ${number} 성공`, true); await shot(`18-surprise-mix${number}-won`);
      if (number < 5) await press(button('또 다른 길'));
    }
    await patchSaved(before);

    // 모자: 별이 모자라면 잠겨 있고, 모은 만큼만 쓸 수 있다
    await patchSaved({ done: ['seq-1', 'seq-2', 'seq-3'] });
    await page.goto(`${base}#/play/seq-4`); await page.reload();
    await card('오른쪽'); await card('아래'); await card('아래'); await press(button('출발'));
    await page.getByText('새 모자가 생겼어! 리본').waitFor(); await fits('새 모자', true); await shot('19-new-hat');
    await page.goto(`${base}#/`); await press(button('캐릭터 바꾸기'));
    assert.ok(await page.getByRole('button', { name: /^왕관/ }).isDisabled());
    await press(button('리본')); await fits('모자 고르기'); await shot('20-hats');
    assert.equal(await button('리본').getAttribute('aria-pressed'), 'true');
  }

  async function reading() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', unlockAll: true, lessons: ['seq', 'guess', 'apple', 'fix', 'loop', 'draw', 'rule', 'card', 'turn', 'spin', 'until', 'sense'] })); }, touch);
    const cell = (r, c) => press(page.getByRole('button', { name: new RegExp(`^${r}째 줄 ${c}째 칸`) }));
    // 맞혀 보기: 별 없이는 출발하지 않고, 지나친 별을 옮겨서 맞힌다
    await page.goto(`${base}#/play/guess-1`);
    await page.getByRole('heading', { name: '맞혀 보기 1' }).waitFor();
    assert.equal(await page.locator('.goal').count(), 0, '답이 보임');
    await press(button('출발')); await says('먼저 별을');
    await cell(2, 2); await press(button('출발')); await says('별을 지나쳤어');
    await fits('맞혀 보기 틀림', true); await shot('21-guess-missed');
    // 빠르게 두 번 누른 둘째 누름이 늦게 처리돼도 멈추지 않고, 일부러 누른 멈춤은 멈춘다
    await page.waitForTimeout(650); await goThenPress(300); await page.getByRole('status').filter({ hasText: '출발!' }).waitFor({ state: 'detached' }); await says('별을 지나쳤어');
    await page.waitForTimeout(650); await goThenPress(700); await says('지렁이가 어디까지 갈까'); await button('출발').waitFor();
    await cell(2, 3); await button('출발').dblclick(); await says('별을 먹었어');
    await page.getByRole('img', { name: '오늘 1개 풀었어요. 3개를 풀면 도장을 받아요' }).waitFor();
    await fits('맞혀 보기 맞힘', true); await shot('22-guess-won');
    await page.goto(`${base}#/play/guess-8`);
    await page.getByRole('heading', { name: '맞혀 보기 8' }).waitFor();
    await cell(2, 3); await fits('맞혀 보기 8', true); await shot('23-guess8');

    // 사과 모으기: 사과를 두고 별에 가면 끝나지 않는다
    await page.goto(`${base}#/play/apple-5`);
    await page.getByRole('heading', { name: '사과 모으기 5' }).waitFor();
    await card('오른쪽'); await press(button('출발')); await says('사과가 아직'); await shot('24-apple5-left');
    for (const dir of ['오른쪽', '오른쪽', '왼쪽', '왼쪽']) await card(dir);
    await press(button('출발')); await says('별을 먹었어'); await shot('25-apple5-won');
    await page.goto(`${base}#/play/apple-8`); await page.getByRole('heading', { name: '사과 모으기 8' }).waitFor();
    await fits('사과 모으기 8', true); await shot('26-apple8');

    // 길 만들기에 사과 놓기. 네 번째는 안 놓인다
    await page.goto(`${base}#/make`); await page.getByRole('heading', { name: '내 길 만들기' }).waitFor();
    await page.waitForTimeout(650);
    await press(button('사과')); await cell(4, 2); await cell(4, 3); await cell(4, 4); await cell(1, 1); await says('3개까지');
    assert.equal(await page.locator('.board .apple').count(), 3);
    await cell(4, 3); await cell(4, 4); await fits('사과 만들기', true); await shot('27-make-apple');
    await press(button('풀어 보기')); await page.getByRole('heading', { name: '내 길', exact: true }).waitFor();
    for (const dir of ['오른쪽', '오른쪽', '오른쪽', '위', '위', '위']) await card(dir);
    // 안내가 바뀔 때마다 적어 둔다. 말이 도중에 바뀌면 읽어 주다가 끊긴다.
    const listen = () => page.evaluate(() => { window.heard = []; new MutationObserver(() => window.heard.push(document.querySelector('.say p').textContent)).observe(document.querySelector('.say p'), { childList: true, characterData: true, subtree: true }); });
    const heard = () => page.evaluate(() => window.heard);
    await listen(); await press(button('출발')); await says('오늘의 도장 꾹');
    assert.deepEqual(await heard(), ['출발!', '별을 먹었어! 오늘의 도장 꾹! 이제 쉬어도 좋아.']);
    // 별은 맨 오른쪽 칸에서 튄다. 튀는 동안 화면이 옆으로 밀리지 않아야 한다.
    const widest = await page.evaluate(async () => { let most = 0; for (const end = performance.now() + 900; performance.now() < end;) { most = Math.max(most, document.documentElement.scrollWidth); await new Promise(requestAnimationFrame); } return most; });
    assert.ok(widest <= width, `별이 튈 때 가로 넘침 ${widest}`);
    await page.getByRole('img', { name: '오늘의 도장을 받았어요' }).waitFor(); await fits('도장', true); await page.waitForTimeout(500); await shot('28-stamped');

    // 도장을 받은 뒤에는 도장 이야기를 다시 꺼내지 않는다
    await page.goto(`${base}#/play/seq-1`); await page.getByRole('heading', { name: '순서 1', exact: true }).waitFor();
    await card('오른쪽'); await listen(); await press(button('출발')); await says('냠냠! 별을 먹었어');
    assert.deepEqual(await heard(), ['출발!', '냠냠! 별을 먹었어!']);

    // 도장 달력
    await page.goto(`${base}#/`); await mapReady('도장 뒤 홈'); await shot('29-home');
    await press(button('도장 달력, 오늘 도장을 받았어요'));
    await page.getByText('오늘 도장 꾹!').waitFor(); assert.equal(await page.locator('.day svg').count(), 1);
    await fits('달력'); await shot('30-calendar');
    await press(button('지난달')); assert.equal(await page.locator('.day svg').count(), 0);
  }

  async function cards() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', unlockAll: true, lessons: ['seq', 'guess', 'apple', 'fix', 'loop', 'draw', 'rule', 'card', 'turn', 'spin', 'until', 'sense'] })); }, touch);
    const me = () => press(page.getByRole('button', { name: /^내 카드 .*놓기$/ }));
    // 정해진 내 카드 쓰기
    await page.goto(`${base}#/play/card-4`); await page.getByRole('heading', { name: '내 카드 4' }).waitFor();
    await me(); await me(); await me(); await fits('내 카드 쓰기', true); await shot('31-card4');
    for (const hint of ['하나씩', '바꿔', '화살표']) { await press(button('출발')); await says(hint); }
    await card('오른쪽'); await press(button('출발')); await page.locator('.trace').nth(2).waitFor(); await page.waitForTimeout(300); await shot('32-card4-run'); await says('별을 먹었어');
    // 내 카드 속 채우기: 가장 빽빽한 화면
    await page.goto(`${base}#/play/card-8`); await page.getByRole('heading', { name: '내 카드 8' }).waitFor();
    await fits('내 카드 만들기 처음', true); await shot('33-card8');
    await card('아래'); await card('아래'); await card('위');
    for (const hint of ['하나씩', '바꿔', '화살표']) { await press(button('출발')); await says(hint); }
    await fits('내 카드 만들기 힌트', true); await shot('34-card8-hint');
    await card('오른쪽'); await press(button('출발')); await says('별을 먹었어'); await fits('내 카드 만들기 성공', true); await shot('35-card8-won');

    // 돌기: 보는 쪽이 보이고, 도는 카드는 제자리에서 돈다
    await page.goto(`${base}#/play/turn-8`); await page.getByRole('heading', { name: '돌기 8' }).waitFor();
    await page.getByRole('img', { name: /지렁이는 위쪽을 봐요/ }).waitFor();
    for (const name of ['오른쪽 돌기', '앞으로', '왼쪽 돌기', '앞으로', '오른쪽 돌기', '왼쪽 돌기']) await card(name);
    await fits('돌기 8', true); await shot('52-turn8');
    for (const hint of ['하나씩', '바꿔', '화살표']) { await press(button('출발')); await says(hint); }
    await fits('돌기 힌트', true); await shot('53-turn8-hint');
    if (touch) await card('앞으로'); else await page.keyboard.press('ArrowUp');
    await press(button('출발')); await says('별을 먹었어'); assert.equal(await page.locator('.trace').count(), 3, '앞으로 카드마다 몸통 하나'); await fits('돌기 성공', true); await shot('54-turn8-won');

    // 빙글빙글: 돌기 카드 묶음을 되풀이한다. 카드 네 장에 되풀이 꼬리까지 붙어 가장 길다
    await page.goto(`${base}#/play/spin-8`); await page.getByRole('heading', { name: '빙글빙글 8' }).waitFor();
    for (const name of ['앞으로', '앞으로', '앞으로', '왼쪽 돌기']) await card(name);
    await fits('빙글빙글 8', true); await shot('55-spin8');
    for (const hint of ['하나씩', '바꿔', '돌기 카드']) { await press(button('출발')); await says(hint); }
    await fits('빙글빙글 힌트', true); await shot('56-spin8-hint');
    await card('오른쪽 돌기'); for (let i = 0; i < 3; i++) await press(button('또!'));
    await press(button('출발')); await page.locator('.loop-count', { hasText: '2/4' }).waitFor(); await fits('빙글빙글 도는 중', true); await shot('57-spin8-run');
    await says('커다란 네모'); assert.equal(await page.locator('.trace').count(), 11, '앞으로 카드마다 몸통 하나'); await fits('빙글빙글 성공', true); await shot('58-spin8-won');

    // 끝까지와 길 찾기는 판이 크다. 안내 말이 길면 판이 작아지므로 모든 문제의 첫 화면을 본다
    for (const id of LEVEL_IDS.filter(id => /^(until|sense)/.test(id))) { await page.goto(`${base}#/play/${id}`); await page.getByRole('heading', { name: `${id.startsWith('until') ? '끝까지' : '길 찾기'} ${id.at(-1)}` }).waitFor(); await fits(id, true); }
    // 끝까지: 별에 못 닿고 맴돌면 알려 주고, 맞으면 별까지 저절로 되풀이한다
    await page.goto(`${base}#/play/until-2`); await page.getByRole('heading', { name: '끝까지 2' }).waitFor(); assert.equal(await button('또!').count(), 0);
    await card('오른쪽 돌기'); await press(button('출발')); await says('제자리'); await page.waitForTimeout(650); await press(button('빼기'));
    for (const name of ['앞으로', '오른쪽 돌기', '앞으로', '왼쪽 돌기']) await card(name);
    await fits('끝까지 2', true); await shot('59-until2'); await press(button('출발')); await page.getByRole('img', { name: /되풀이, [2-4]바퀴째/ }).waitFor(); await fits('끝까지 가는 중', true); await shot('60-until2-run');
    await says('별을 먹었어'); await fits('끝까지 성공', true); await shot('61-until2-won');
    // 길 찾기: 막히면 카드 네 장
    await page.goto(`${base}#/play/sense-7`); await page.getByRole('heading', { name: '길 찾기 7' }).waitFor(); await fits('길 찾기 7 처음', true);
    for (const name of ['앞으로', '막히면 왼쪽', '막히면 오른쪽', '앞으로']) await card(name);
    for (const hint of ['하나씩', '바꿔', '막히면']) { await press(button('출발')); await says(hint); }
    await fits('길 찾기 힌트', true); await shot('62-sense7-hint');
    if (touch) await card('막히면 오른쪽'); else await page.keyboard.press('ArrowRight');
    await press(button('출발')); await page.getByRole('img', { name: /되풀이, ([5-9]|1\d)바퀴째/ }).waitFor(); await shot('63-sense7-run');
    // 기기가 바쁘면 마흔 걸음이 넘는 실행은 9초를 넘기기도 한다
    await says('별을 먹었어', 20_000); assert.equal(await page.locator('.trace').count(), 12, '앞으로 카드마다 몸통 하나'); await fits('길 찾기 성공', true); await shot('64-sense7-won');
    // 글로 보기: 첫 줄부터 보이고, 닫는 단추도 늘 보인다
    const myWay = '#/play/my-roootoxoooooosooo'; await page.goto(`${base}${myWay}`); await page.getByRole('heading', { name: '내 길', exact: true }).waitFor(); for (const name of ['막히면 왼쪽', '앞으로', '막히면 오른쪽', '막히면 오른쪽']) await card(name);
    await press(button('출발')); await says('별을 먹었어', 20_000); assert.equal(await button('진짜 코드').count(), 0);
    await page.waitForTimeout(650); await press(button('글로 보기')); const blocks = page.getByRole('dialog', { name: '카드를 글로 쓰면' }); await blocks.waitFor();
    assert.deepEqual(await blocks.locator('.block > span').allTextContents(), ['출발을 눌렀을 때', '별에 닿을 때까지 되풀이하기', '만약 앞이 막혔다면', '왼쪽으로 돌기', '앞으로 한 칸 가기', '만약 앞이 막혔다면', '오른쪽으로 돌기', '만약 앞이 막혔다면', '오른쪽으로 돌기']);
    const seen = await page.evaluate(() => { const d = document.querySelector('dialog[open]'), box = el => el.getBoundingClientRect(); return { title: box(d.querySelector('h2')).top >= box(d).top, close: box(d.querySelector('.go-button')).bottom <= box(d).bottom, wide: d.scrollWidth <= d.clientWidth }; });
    assert.deepEqual(seen, { title: true, close: true, wide: true }, '글로 보기 창'); await fits('글로 보기'); await shot('65-blocks');
    // 두 번 눌러도 열자마자 닫히지 않고, 닫자마자 다음 문제로 넘어가지 않는다
    await page.waitForTimeout(650); await press(button('좋아!')); await blocks.waitFor({ state: 'hidden' }); await page.evaluate(() => document.querySelector('.next-button').click()); await page.waitForTimeout(100); assert.ok(page.url().endsWith(myWay), '닫자마자 다음으로 넘어감');
    await page.waitForTimeout(650); await page.evaluate(() => { document.querySelector('.blocks-button').click(); document.querySelector('dialog[open]').click(); }); await page.waitForTimeout(100); assert.ok(await blocks.isVisible(), '열자마자 닫힘');
    await page.waitForTimeout(650); await page.evaluate(() => document.querySelector('dialog[open]').click()); await blocks.waitFor({ state: 'hidden' }); await page.waitForTimeout(650);

    // 홈: 놀이 단추가 늘 보이고, 맨 아래까지 내려도 다른 단추를 가리지 않는다
    await page.goto(`${base}#/`); await mapReady('놀이 단추 홈'); await shot('36-home');
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const bar = await page.evaluate(() => ({ plays: document.querySelector('.dock').getBoundingClientRect().top, footer: Math.max(...[...document.querySelectorAll('.map-footer > *')].map(el => el.getBoundingClientRect().bottom)) }));
    assert.ok(bar.footer <= bar.plays, `놀이 단추가 아래 단추를 가림 ${JSON.stringify(bar)}`); await shot('37-home-bottom');
    await press(page.getByRole('link', { name: '놀이방' })); await press(page.getByRole('link', { name: '깜짝 문제' })); await page.getByRole('heading', { name: '깜짝 문제 1' }).waitFor();

    // 어른 화면: 막혔던 문제
    await page.goto(`${base}#/grownup`);
    await page.getByText('내 카드 8: 3번 틀리고 풀었어요').waitFor(); await fits('어른 화면'); await page.screenshot({ path: `output/${name}-38-grownup.png`, fullPage: true });
    // 활동지: 누를 때마다 새 길이 나오고 종이 한 장에 들어간다
    await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
    await press(page.getByRole('link', { name: '활동지 보기' })); await page.getByRole('heading', { name: '종이로 놀기' }).waitFor(); await fits('활동지'); await page.screenshot({ path: `output/${name}-39-paper.png`, fullPage: true });
    await page.waitForTimeout(650); await press(button('종이로 뽑기')); assert.equal(await page.evaluate(() => window.printed), 1);
    const sheetMap = () => page.locator('.sheet-map').innerHTML(); const firstMap = await sheetMap();
    for (let i = 0; i < 5 && await sheetMap() === firstMap; i++) await press(button('다른 길'));
    assert.notEqual(await sheetMap(), firstMap, '다른 길'); assert.equal(await page.locator('.sheet-cards > div').count(), 17);
    assert.ok(await page.evaluate(() => document.querySelector('.sheet-worm').offsetWidth < document.querySelector('.sheet-path').offsetWidth), '지렁이 말이 길 한 칸보다 작다');
    for (const landscape of SAFARI ? [] : [false, true]) assert.equal((await page.pdf({ format: 'A4', landscape, preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page[^s]/g).length, 1, `활동지는 한 장 ${landscape ? '가로' : '세로'}`);
  }

  /** 칸 크기를 재는 단위(cqw)나 화면 높이 단위(dvh)를 모르는 기기에서도 판이 자리에 꼭 맞고 끝까지 풀린다. */
  async function oldDevice() {
    const DEVICES = { 'Safari 15': { cq: false, dvh: true }, 'Chrome 106': { cq: true, dvh: false }, 'Chrome 104': { cq: false, dvh: false } };
    let device;
    await page.route('**/assets/*.css', async route => {
      let body = await (await fetch(route.request().url())).text();
      if (!device.cq) body = body.replace(/([\d.]+)cq(w|h)/g, '$1zz$2').replaceAll('container-type:', 'x-container-type:');
      if (!device.dvh) body = body.replaceAll('dvh', 'zzvh');
      await route.fulfill({ contentType: 'text/css', body: body.replace(/(overflow(?:-x)?: ?)clip/g, '$1zzclip') });
    });
    await page.addInitScript(touch => { const real = CSS.supports.bind(CSS); CSS.supports = (...query) => !(sessionStorage.noCq && query.join().includes('cqw')) && real(...query); localStorage.setItem('kids-coding:progress-v1', JSON.stringify({ input: touch ? 'touch' : 'mouse', unlockAll: true, lessons: ['seq', 'sense'] })); }, touch);
    const snug = async label => { const box = await page.evaluate(() => { const b = document.querySelector('.board').getBoundingClientRect(), f = document.querySelector('.board-fit').getBoundingClientRect(); return { cq: getComputedStyle(document.querySelector('.board-fit')).containerType, fits: b.width <= f.width + 1 && b.height <= f.height + 1 }; }); assert.deepEqual(box, { cq: device.cq ? 'size' : 'normal', fits: true }, label); await fits(label, true); };
    for (const [name, has] of Object.entries(DEVICES)) {
      device = has;
      await page.goto(`${base}favicon.svg`); await page.evaluate(cq => { if (cq) sessionStorage.removeItem('noCq'); else sessionStorage.noCq = '1'; }, has.cq);
      for (const id of ['play/sense-7', 'make', 'play/seq-2']) { await page.goto(`${base}#/${id}`); await page.locator('.board').waitFor(); await page.waitForTimeout(300); await snug(`${name} ${id}`); }
      for (let i = 0; i < 2; i++) await card('오른쪽');
      await press(button('출발')); await says('별을 먹었어'); await snug(`${name} 성공`);
    }
    await shot('70-old-device');
  }

  async function together() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', unlockAll: true, done: ['draw-1', 'draw-2', 'draw-3', 'draw-5', 'draw-6', 'draw-7', 'draw-8'] })); }, touch);
    // 그리기: 카드 여섯 장에 횟수까지 붙는 가장 빽빽한 화면
    const draw = async plan => { for (const [dir, times] of plan) { await card(dir); for (let i = 1; i < times; i++) await press(button('또!')); } };
    await page.goto(`${base}#/play/draw-8`); await page.getByRole('heading', { name: '그리기 8' }).waitFor();
    await draw([['위', 2], ['오른쪽', 2], ['아래', 2], ['오른쪽', 2], ['위', 2], ['오른쪽', 2]]);
    await fits('그리기 8', true); await shot('40-draw8');
    const hidden = await page.evaluate(() => [...document.querySelectorAll('.program .card')].filter(el => el.querySelector('.card-arrow').getBoundingClientRect().bottom > el.querySelector('.times').getBoundingClientRect().top + 1).length);
    assert.equal(hidden, 0, '횟수표가 화살표를 가림');

    // 둘이서: 한 장마다 차례가 바뀌고, 깜짝 문제 번호는 그대로다
    await page.goto(`${base}#/pair`); await page.getByRole('heading', { name: '둘이서' }).waitFor();
    await page.getByRole('img', { name: '별 차례' }).waitFor(); await says('별 차례');
    await card('위'); await page.getByRole('img', { name: '사과 차례' }).waitFor(); await says('사과 차례');
    await fits('둘이서', true); await shot('41-pair');
    await press(button('빼기')); await page.getByRole('img', { name: '사과 차례' }).waitFor();

    // 둘이서도 네 번 틀리면 전구가 나온다. 깜짝 문제의 별은 멀어서 카드 한 장으로는 못 간다
    await card('위');
    for (const hint of ['하나씩', '반짝이는', '반짝이는', '전구']) { 
      // 카드 한 장은 금방 끝나서 '멈춤'을 놓칠 수 있다. 누르기 전부터 페이지 안에서 달리기 시작했는지 적어 둔다
      await page.evaluate(() => { window.ran = false; new MutationObserver((_, look) => { if (document.querySelector('.step-button')) { window.ran = true; look.disconnect(); } }).observe(document.body, { childList: true, subtree: true }); });
      await press(button('출발')); await page.waitForFunction(() => window.ran); await button('출발').waitFor(); await says(hint);
    }
    await fits('둘이서 전구', true); await page.waitForTimeout(650); await press(button('푸는 법 보기')); await says('내가 해 볼게'); await says('차례야! 카드를 놓거나');

    // 마지막 하나를 풀면 상장을 받는다
    await page.goto(`${base}#/award/seq`); await page.getByRole('heading', { name: '꼬마 코딩' }).waitFor();
    await page.goto(`${base}#/play/draw-4`); await page.getByRole('heading', { name: '그리기 4' }).waitFor();
    await draw([['오른쪽', 3], ['아래', 3], ['왼쪽', 3], ['위', 2]]); await press(button('출발')); await says('미음을 그렸어');
    await fits('그리기 성공', true); await shot('42-draw4-won');
    // 두 번 눌러도 인쇄 창이 뜨거나 지도로 가 버리지 않는다
    await page.evaluate(() => { window.printed = 0; window.print = () => { window.printed++; }; });
    await page.getByRole('link', { name: '상장 받기' }).evaluate(link => { link.click(); setTimeout(() => { document.querySelector('.award-desk button:not(.round-button)')?.click(); document.querySelector('.award-desk .next-button')?.click(); }, 150); });
    await page.waitForTimeout(700); assert.ok(page.url().includes('#/award/draw'), '두 번 누르면 상장을 지나침'); assert.equal(await page.evaluate(() => window.printed), 0, '두 번 누르면 인쇄됨');
    await press(button('종이로 뽑기')); assert.equal(await page.evaluate(() => window.printed), 1);
    await page.getByRole('heading', { name: '그리기 박사' }).waitFor();
    await page.getByLabel('상장에 쓸 이름').fill('김하늘별'); await page.getByText(/^\d{4}년 \d+월 \d+일$/).waitFor();
    await fits('상장'); await page.screenshot({ path: `output/${name}-43-award.png`, fullPage: true });
    // 종이로 뽑는 확인은 크롬에서만 할 수 있다.
    for (const landscape of SAFARI ? [] : [false, true]) {
      const sheets = (await page.pdf({ format: 'A4', landscape, preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g).length;
      assert.equal(sheets, 1, `상장이 ${sheets}장으로 나옴`);
    }
    await page.emulateMedia({ media: 'print' }); await page.screenshot({ path: `output/${name}-44-print.png`, fullPage: true });
    assert.equal(await page.locator('.award-desk').isVisible(), false, '인쇄에 단추가 나옴'); await page.emulateMedia({ media: 'screen' });
    await press(page.getByRole('link', { name: '지도로' }));
    await mapReady('메달 있는 홈'); await page.getByRole('link', { name: '그리기 박사 상장 보기' }).scrollIntoViewIfNeeded(); await shot('45-home');
    await press(page.getByRole('link', { name: '그리기 박사 상장 보기' }));
    assert.equal(await page.getByLabel('상장에 쓸 이름').inputValue(), '김하늘별');
    assert.equal(await page.evaluate(() => scrollY), 0, '상장이 중간부터 보임');
    // 이미 받았으면 다시 풀어도 권하지 않는다
    await page.goto(`${base}#/play/draw-1`); await page.getByRole('heading', { name: '그리기 1' }).waitFor();
    await draw([['오른쪽', 3], ['아래', 3]]); await press(button('출발')); await says('기역을 그렸어');
    await page.getByRole('link', { name: '다음' }).waitFor();
  }

  async function daily() {
    // 순서 다섯 개를 푼 아이. 순서 4는 여러 번 틀렸다
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', name: '하늘', done: ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'seq-5'], fails: { 'seq-4': 4 } })); }, touch);
    const at = () => page.evaluate(() => { const s = document.querySelector('.walker').style; return `${s.getPropertyValue('--r')},${s.getPropertyValue('--c')}`; });
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('kids-coding:progress-v1')));

    // 한 칸씩: 누르지 않으면 서 있고, 누르면 한 칸만 간다
    await page.goto(`${base}#/play/seq-4`); await page.getByRole('heading', { name: '순서 4' }).waitFor();
    await card('오른쪽'); await card('아래'); await card('위');
    // 첫 칸을 가는 순간 페이지 안에서 바로 누른다. 밖에서 누르면 컴퓨터가 바쁠 때 지렁이가 이미 끝까지 가 버린다
    await page.evaluate(() => { new MutationObserver((_, look) => { if (document.querySelector('.trace')) { look.disconnect(); document.querySelector('.step-button').click(); } }).observe(document.body, { childList: true, subtree: true }); });
    await press(button('출발')); await says('한 칸씩 가 보자');
    const stood = await at(); await fits('한 칸씩', true); await page.waitForTimeout(1100); await shot('46-step');
    assert.equal(await at(), stood, '누르지 않았는데 감');
    // 빠르게 누르다 끝나도 카드가 빠지지 않는다
    // 끝날 때까지 누르고, 끝나서 '빼기'로 바뀌는 순간 세 번 더 누른다. 시간을 재며 누르면 컴퓨터가 멈칫할 때 보호 시간(0.6초)을 넘긴다
    await page.evaluate(() => new Promise((resolve, reject) => {
      const next = () => document.querySelector('.desk .flex.gap-2 button');
      const timer = setInterval(() => { if (next().matches('.step-button')) next().click(); }, 60);
      setTimeout(() => { clearInterval(timer); reject(new Error('빼기로 바뀌지 않음')); }, 9000);
      new MutationObserver((_, look) => { if (!next().matches('.remove-button')) return; look.disconnect(); clearInterval(timer); for (let i = 0; i < 3; i++) next().click(); resolve(); }).observe(document.querySelector('.desk'), { childList: true, subtree: true });
    }));
    await says('하나씩 살펴보자'); assert.equal(await page.locator('.program .card').count(), 3, '한 칸 더를 누르다 카드가 빠짐');

    // 저절로 가다 끝나는 순간 '한 칸씩'을 눌러도 카드가 빠지지 않는다
    await page.waitForTimeout(650); await press(button('출발'));
    await page.evaluate(() => new Promise((resolve, reject) => { setTimeout(() => reject(new Error('빼기가 나타나지 않음')), 9000); const look = new MutationObserver(() => { const remove = document.querySelector('.desk .remove-button'); if (remove) { look.disconnect(); remove.click(); resolve(); } }); look.observe(document.querySelector('.desk'), { childList: true, subtree: true }); }));
    await says('반짝이는 카드를 바꿔'); assert.equal(await page.locator('.program .card').count(), 3, '끝나는 순간 카드가 빠짐');

    // 보여 줘: 네 번째로 틀리면 전구가 나오고, 두 번 눌러도 끝까지 보여 준 뒤 카드를 비운다. 별은 늘지 않는다
    await page.waitForTimeout(650);
    await press(button('출발')); await says('화살표');
    // 전구가 나오는 순간 페이지 안에서 바로 누른다. 밖에서 누르면 컴퓨터가 바쁠 때 보호 시간(0.6초)을 넘긴다
    await page.evaluate(() => { new MutationObserver((_, look) => { const bulb = document.querySelector('.bulb'); if (bulb) { look.disconnect(); bulb.click(); window.bulbPressed = true; } }).observe(document.body, { childList: true, subtree: true }); });
    await press(button('출발')); await says('전구'); await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => window.bulbPressed) && await button('푸는 법 보기').isVisible(), '막 나온 전구가 눌림');
    await fits('전구', true); await shot('57-bulb'); await page.waitForTimeout(650);
    // 빨리 돌리는 화면에서는 시범이 금방 끝나서, 누르기 전부터 페이지 안에서 적어 둔다
    await page.evaluate(() => {
      const seen = window.demoSeen = { words: false, steps: 0 };
      new MutationObserver(() => { seen.words ||= document.querySelector('.say').textContent.includes('내가 해 볼게'); if (seen.words) seen.steps = Math.max(seen.steps, document.querySelectorAll('.trace').length); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await button('푸는 법 보기').dblclick();
    if (REAL_SPEED.includes(name)) { await page.locator('.trace').nth(1).waitFor(); await shot('58-show'); }
    await says('이제 네 차례야'); assert.deepEqual(await page.evaluate(() => window.demoSeen), { words: true, steps: 3 }, '시범이 끝까지 나오지 않음'); assert.equal(await page.locator('.program .card').count(), 0, '답이 남음'); await fits('네 차례', true);
    assert.equal((await saved()).solved ?? 0, 0, '보기만 했는데 푼 것으로 셈');

    // 지렁이가 어느 문제에 서 있어도 제목이나 옆의 돌과 겹치지 않는다
    await page.goto(`${base}#/`); await page.locator('.map .here').waitFor();
    const bad = [];
    const ids = await page.evaluate(() => [...document.querySelectorAll('.map .stone')].length);
    for (let n = 1; n < LEVEL_IDS.length; n++) {
      await page.evaluate(done => { const key = 'kids-coding:progress-v1'; dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify({ ...JSON.parse(localStorage.getItem(key)), done }) })); return new Promise(requestAnimationFrame); }, LEVEL_IDS.slice(0, n));
      const hits = await overlaps(); if (hits.length) bad.push(`${LEVEL_IDS[n]} ${hits}`);
    }
    assert.ok(ids >= LEVEL_IDS.length); assert.deepEqual(bad, [], '지렁이가 선 자리에서 겹침'); await page.reload();

    // 오늘의 놀이: 홈 아래에서 들어가 세 개를 차례로 푼다
    await page.goto(`${base}#/`); await mapReady('오늘의 놀이 전 홈');
    await press(page.getByRole('link', { name: '놀이방' })); await press(page.getByRole('link', { name: '오늘 놀이' })); await says('세 가지');
    await fits('오늘의 놀이', true); await shot('48-today');
    // 다른 탭에서 어제 기록으로 바뀌어도 빈 화면이 되지 않는다
    await page.evaluate(() => { const key = 'kids-coding:progress-v1'; const p = JSON.parse(localStorage.getItem(key)); dispatchEvent(new StorageEvent('storage', { key, newValue: JSON.stringify({ ...p, plan: { ...p.plan, day: '2026-01-01' } }) })); });
    await says('세 가지'); await page.waitForTimeout(650);
    const plan = (await saved()).plan.items; assert.equal(plan.length, 3); assert.equal(plan[1], 'seq-6');
    for (const i of plan.keys()) {
      await press(page.getByRole('link', { name: i ? '다음' : '시작!' })); await page.locator('.board').waitFor();
      for (const name of await wayOut()) await card(name);
      await press(button('출발')); await says('별을 먹었어');
      // 두 번 눌러도 오늘의 놀이 화면을 지나치지 않는다
      await page.getByRole('link', { name: '다음' }).evaluate(link => { link.click(); setTimeout(() => document.querySelector('.daily ~ .desk .next-button')?.click(), 150); });
      await page.waitForTimeout(700); await says(i < 2 ? `이제 ${2 - i}개 남았어` : '오늘의 놀이 끝');
      if (i === 0) { await fits('하나 푼 뒤', true); await shot('49-today-one'); }
    }
    await fits('오늘의 놀이 끝', true); await shot('50-today-done');
    assert.equal((await saved()).stamps.length, 1, '세 개를 풀었는데 도장이 없음');
    await page.goBack(); await page.getByRole('heading', { name: '놀이방' }).waitFor(); await page.goBack(); await page.locator('.map .here').waitFor(); // 몇 개를 풀었든 뒤로 가기 한 번에 놀이방, 두 번에 홈

    // 첫 도장으로 민트색이 열리고, 고르면 화면 전체가 바뀐다
    await press(button('캐릭터 바꾸기')); assert.ok(await page.getByRole('button', { name: /^하늘, 도장/ }).isDisabled());
    await press(button('민트')); await fits('몸 색 고르기'); await shot('47-colors'); await press(button('좋아!'));
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.road-body')).stroke), 'rgb(143, 227, 181)');

    // 기록 옮기기: 저장한 파일로 되살리고, 다른 파일은 거절한다
    await page.goto(`${base}#/grownup`); await page.getByRole('heading', { name: '기록' }).waitFor();
    const waiting = page.waitForEvent('download'); await press(button('파일로 저장'));
    const file = `output/${name}-backup.json`; await (await waiting).saveAs(file);
    const before = await saved();
    await press(button('기록 지우기')); await press(button('모두 지우기')); assert.equal((await saved()).done.length, 0);
    await patchSaved({ input: touch ? 'mouse' : 'touch' }); await page.reload();
    const chooser = page.locator('input[type=file]');
    await chooser.setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"done":["seq-1"]}') }); await page.getByText('기록 파일이 아닙니다').waitFor();
    await chooser.setInputFiles(file); await page.getByText('별 6개, 도장 1개가 든 기록입니다').waitFor();
    assert.equal((await saved()).done.length, 0, '묻기 전에 바뀜'); await fits('기록 불러오기'); await page.screenshot({ path: `output/${name}-51-backup.png`, fullPage: true });
    await press(button('바꾸기')); await page.getByText('기록을 불러왔습니다').waitFor();
    assert.deepEqual(await saved(), { ...before, input: touch ? 'mouse' : 'touch' }, '되살린 기록이 다르거나 기기 설정이 바뀜');

    // 모자와 몸 색이 한 문제에서 같이 열리면 둘 다 알린다. 하양은 흰 바탕에서도 보인다
    await patchSaved({ color: 'snow', solved: 2, stamps: ['2026-01-01', '2026-01-02'], done: Array.from({ length: 9 }, (_, i) => `seq-${i + 1}`) });
    await page.goto(`${base}#/play/seq-10`); await page.reload();
    for (const name of ['오른쪽', '아래', '아래', '오른쪽', '오른쪽', '위']) await card(name);
    await shot('55-snow'); await press(button('출발')); await page.getByText('새 모자랑 새 색이 생겼어!').waitFor(); await fits('모자와 색', true); await shot('56-both');
  }

  async function graduate() {
    // 하나만 남은 아이: 마지막 단계의 상장 다음에 졸업장을 받는다
    await page.addInitScript(([touch, done]) => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', name: '하늘', done, graduated: 0, total: done.length + 1 })); }, [touch, LEVEL_IDS.filter(id => id !== 'sense-1')]);
    await page.goto(`${base}#/award/all`); await page.getByRole('heading', { name: '꼬마 코딩' }).waitFor();
    await page.goto(`${base}#/play/sense-1`); await card('앞으로'); await card('막히면 오른쪽'); await press(button('출발')); await says('별을 먹었어');
    await press(page.getByRole('link', { name: '상장 받기' })); await page.getByRole('heading', { name: '길 찾기 박사' }).waitFor(); await page.waitForTimeout(650); await fits('마지막 상장');
    await press(page.getByRole('link', { name: '졸업장 받기' })); await page.getByRole('heading', { name: '꼬마 코딩 박사' }).waitFor(); await says('끝까지 해냈어');
    await page.waitForTimeout(650); await fits('졸업장'); await page.screenshot({ path: `output/${name}-60-graduate.png`, fullPage: true });
    if (!SAFARI) assert.equal((await page.pdf({ format: 'A4', preferCSSPageSize: true })).toString('latin1').match(/\/Type\s*\/Page\b/g).length, 1);
    await press(page.getByRole('link', { name: '지도로' })); await mapReady('졸업한 홈'); await fits('졸업한 홈'); await shot('61-home');
    // 지렁이가 안 보일 만큼 내려가면 돌아가는 단추가 나오고, 아래 놀이 단추를 가리지 않는다
    const find = button('지렁이에게 가기'); assert.equal(await find.count(), 0, '지렁이가 보이는데 단추가 나옴');
    await page.evaluate(() => scrollTo(0, 99_999)); await page.locator('.find-up').waitFor(); await fits('지렁이 찾기'); await page.waitForTimeout(200); await shot('65-find');
    assert.deepEqual(await covered(), [], '다른 단추를 가림');
    await press(find); await find.waitFor({ state: 'detached' });
    // 위에 떠 있는 줄을 벗어날 때까지 기다린다. mapReady도 같은 곳을 본다
    await page.waitForFunction(() => { const b = document.querySelector('.here').parentElement.getBoundingClientRect(); const h = document.querySelector('.map-header'); return b.top > (getComputedStyle(h).position === 'fixed' ? h.getBoundingClientRect().bottom : 0) && b.bottom < innerHeight; }); await mapReady('지렁이를 찾은 홈');
    // 위에 떠 있는 줄 뒤에 숨어도 안 보이는 것으로 친다
    if (height > 480) { await page.waitForTimeout(500); await page.evaluate(() => scrollBy(0, document.querySelector('.here').parentElement.getBoundingClientRect().bottom - document.querySelector('.map-header').getBoundingClientRect().bottom + 4)); await find.waitFor(); }
    await page.getByRole('link', { name: '졸업장', exact: true }).click(); await page.getByRole('heading', { name: '꼬마 코딩 박사' }).waitFor();
    // 새 단계가 생기기 전에 다 푼 아이는 졸업장을 안 열어 봤어도 그대로 볼 수 있고, 새 문제를 풀어도 졸업장의 문제 수는 그대로다
    await patchSaved({ done: LEVEL_IDS.slice(0, 72), awards: {}, graduated: undefined, total: undefined, lessons: ['spin'] }); await page.goto(`${base}#/`); await mapReady('새 단계가 생긴 홈'); await shot('66-new-stage');
    await page.getByRole('link', { name: '졸업장', exact: true }).click(); await page.getByRole('heading', { name: '꼬마 코딩 박사' }).waitFor(); await page.getByText('문제 72개를').waitFor();
    await page.goto(`${base}#/play/spin-1`); await card('앞으로'); for (let i = 0; i < 3; i++) await press(button('또!')); await press(button('출발')); await says('별을 먹었어');
    await page.goto(`${base}#/award/all`); await page.getByText('문제 72개를').waitFor();
  }

  async function rest() {
    // 시계만 앞으로 돌린다. 1분마다 한 번씩 누른 아이로 만든다
    await page.addInitScript(touch => {
      const now = Date.now; window.skip = 0; Date.now = () => now() + window.skip;
      window.playFor = minutes => { for (let i = 0; i <= minutes; i++) { window.dispatchEvent(new PointerEvent('pointerdown')); if (i < minutes) window.skip += 60_000; } };
      // 보내기 창과 복사는 브라우저마다 달라서 흉내만 낸다
      window.sent = []; Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ text }) => { if (window.shareError) throw new DOMException('', window.shareError); window.sent.push(text); } });
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { if (window.noCopy) throw new Error('막힘'); window.sent.push(`복사 ${text}`); } } });
      const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', name: '하늘', done: ['seq-1', 'seq-2', 'seq-3', 'seq-4', 'seq-5'], fails: { 'seq-4': 4 } }));
    }, touch);
    const playFor = minutes => page.evaluate(minutes => window.playFor(minutes), minutes);
    const skip = ms => page.evaluate(ms => { window.skip += ms; }, ms);
    const title = text => page.getByRole('heading', { name: text, exact: true });
    const endRest = async () => { await skip(20_000); await says('별이 다 떴어'); await press(button('다 쉬었어')); };

    // 아직이면 나오지 않고, 때가 돼도 푸는 도중에는 끊지 않는다
    await page.goto(`${base}#/play/seq-1`); await title('순서 1').waitFor(); await playFor(13);
    await card('오른쪽'); await press(button('출발')); await says('별을 먹었어'); await press(page.getByRole('link', { name: '다음' })); await title('순서 2').waitFor();
    await playFor(2); await title('순서 2').waitFor();
    // 어른 화면은 막지 않는다
    await page.goto(`${base}#/grownup`); await title('어른 화면').waitFor();
    // 논 시간과 푼 수가 적히고, 소식은 누를 때만 보이는 글 그대로 나간다
    assert.match(await page.locator('.week li').last().innerText(), /1[4-6]분, 1개/); assert.equal(await page.locator('.week li').count(), 7);
    const news = await page.getByLabel('보낼 소식').inputValue(); assert.match(news, /^하늘의 꼬마 코딩 소식[^]*최근 7일: 1일 동안 약 1[4-6]분 놀고 1번[^]*순서 4\(4번, 풀었어요\)/);
    assert.equal(await page.getByLabel('보낼 소식').evaluate(el => el.scrollHeight <= el.clientHeight + 1), true, '소식 글이 잘림');
    await fits('소식'); await page.locator('.week').scrollIntoViewIfNeeded(); await page.screenshot({ path: `output/${name}-64-news.png`, fullPage: true });
    assert.deepEqual(await page.evaluate(() => window.sent), []);
    await press(button('보내기')); await page.waitForFunction(() => window.sent.length === 1); await press(button('글 복사')); await page.getByText('복사했습니다').waitFor();
    assert.deepEqual(await page.evaluate(() => window.sent), [news, `복사 ${news}`]);
    await page.evaluate(() => { window.noCopy = true; }); for (const error of ['AbortError', 'InvalidStateError']) { await page.evaluate(error => { window.shareError = error; }, error); await press(button('보내기')); await page.waitForTimeout(100); } assert.equal(await page.getByText('골라 두었습니다').count(), 0, '보내기 창을 닫았는데 실패로 알림');
    await press(button('글 복사')); await page.getByText('골라 두었습니다').waitFor(); assert.equal(await page.getByLabel('보낼 소식').evaluate(el => el.value.slice(el.selectionStart, el.selectionEnd)), news);
    await page.goto(`${base}#/play/seq-3`); await title('쉬는 시간').waitFor(); await says('창밖 먼 곳');
    assert.ok(await button('쉬는 중').isDisabled(), '쉬기도 전에 끝남'); await fits('쉬는 중', true);
    await skip(9000); await page.getByRole('img', { name: /별 10개 중 [4-6]개/ }).waitFor(); await page.waitForTimeout(700); await shot('62-rest');
    await skip(12_000); await says('별이 다 떴어'); await fits('다 쉼', true); await page.waitForTimeout(700); await shot('63-rested');
    await press(button('다 쉬었어')); await title('순서 3').waitFor();
    await page.goto(`${base}#/`); await mapReady('쉰 뒤의 홈');
    // 지렁이가 아래에 있으면 단추도 아래쪽에 나온다
    await page.evaluate(() => scrollTo(0, 0)); await page.locator('.find-down').waitFor(); assert.deepEqual(await covered(), [], '아래 단추를 가림'); await shot('66-find-down');
    await press(button('지렁이에게 가기')); await page.locator('.find-worm').waitFor({ state: 'detached' });

    // 둘이서는 주소가 바뀌지 않아도 문제 사이에 쉬고, 몇 번째인지 이어진다
    // 화면에 번호가 없어서, 번호마다 다른 배경(1번 연못, 2번 나무)으로 안다
    await page.goto(`${base}#/pair`); await page.locator('.world-pond .board').waitFor(); await playFor(15);
    for (const name of await wayOut()) await card(name);
    await press(button('출발')); await says('둘이서 해냈어'); await press(button('또 다른 길'));
    await title('쉬는 시간').waitFor(); await endRest(); await page.locator('.world-tree .board').waitFor();

    // 쉬는 중에 화면을 옮겨도 뜬 별은 그대로고, 기기 시계가 뒤로 가도 갇히지 않는다. 상장은 막지 않는다
    const stars = count => page.getByRole('img', { name: new RegExp(`별 10개 중 [${count}]개`) }).waitFor();
    await playFor(15); for (const name of await wayOut()) await card(name);
    await press(button('출발')); await says('오늘의 도장 꾹'); await press(button('또 다른 길')); await title('쉬는 시간').waitFor(); // 오늘 세 번째로 푼 문제
    await skip(13_000); await stars('6-9'); await page.goto(`${base}#/`); await stars('6-9');
    await skip(-600_000); await stars('0-1'); await skip(9000); await stars('4-7');
    await page.goto(`${base}#/grownup`); await title('어른 화면').waitFor(); await page.goto(`${base}#/`); await title('쉬는 시간').waitFor();
    // 쉬는 중에 어른이 끄면 바로 끝난다
    await page.goto(`${base}#/grownup`); await page.getByLabel('쉬는 시간 알리기').selectOption('0'); await page.goto(`${base}#/`); await mapReady('쉬는 시간을 끈 홈');
    await page.goto(`${base}#/grownup`); await page.getByLabel('쉬는 시간 알리기').selectOption('15');
    // 오래 비운 뒤에는, 누르지 않고 화면만 바뀌어도 나오지 않는다
    await page.goto(`${base}#/play/seq-1`); await title('순서 1').waitFor(); await playFor(16); await page.goto(`${base}#/grownup`); await title('어른 화면').waitFor();
    await skip(6 * 60_000); await page.goto(`${base}#/play/seq-2`); await title('순서 2').waitFor();
    // 비운 동안 어른 화면에서 활동지로 옮겨 가도 마찬가지다
    await page.goto(`${base}#/play/seq-1`); await title('순서 1').waitFor(); await playFor(16); await page.goto(`${base}#/grownup`); await title('어른 화면').waitFor(); await skip(3 * 60_000);
    await page.goto(`${base}#/paper`); await title('종이로 놀기').waitFor(); await skip(3 * 60_000); await page.goto(`${base}#/play/seq-2`); await title('순서 2').waitFor();

    // 어른 화면을 보는 동안은 논 시간에 넣지 않는다
    const logged = () => page.evaluate(() => JSON.parse(localStorage.getItem('kids-coding:progress-v1')).log.reduce((sum, { ms }) => sum + ms, 0));
    await page.goto(`${base}#/play/seq-1`); await title('순서 1').waitFor(); await playFor(0); await page.goto(`${base}#/grownup`); await title('어른 화면').waitFor();
    const played = await logged(); await skip(50_000); await page.goto(`${base}#/play/seq-1`); await title('순서 1').waitFor(); await playFor(0); await page.goto(`${base}#/play/seq-2`); await title('순서 2').waitFor();
    assert.ok(await logged() - played < 10_000, `어른 화면을 본 시간이 들어감 ${await logged() - played}`);

    // 끄면 나오지 않고, 오래 비우면 처음부터 센다
    await page.goto(`${base}#/grownup`); await page.getByLabel('쉬는 시간 알리기').selectOption('10'); await fits('어른 화면 설정');
    await page.goto(`${base}#/play/seq-1`); await title('순서 1').waitFor(); await playFor(9); await skip(6 * 60_000); await playFor(3);
    await page.goto(`${base}#/play/seq-2`); await title('순서 2').waitFor();
    await page.goto(`${base}#/grownup`); await page.getByLabel('쉬는 시간 알리기').selectOption('0');
    await page.goto(`${base}#/play/seq-1`); await title('순서 1').waitFor(); await playFor(40);
    await page.goto(`${base}#/play/seq-2`); await title('순서 2').waitFor();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('kids-coding:progress-v1')).restAfter), 0);
  }

  async function kids() {
    // 순서 세 개를 풀고 리본을 쓴 아이가 혼자 쓰던 기기
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', name: '하늘', done: ['seq-1', 'seq-2', 'seq-3'], hat: 'ribbon', muted: true })); }, touch);
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('kids-coding:progress-v1')));
    const others = () => page.evaluate(() => JSON.parse(localStorage.getItem('kids-coding:kids-v1') ?? '[]').map(kid => [kid.name, kid.done.length]));
    const add = async name => { await page.getByLabel('새 아이 이름').fill(name); await press(button('아이 더하기')); };

    // 혼자 쓰면 차례를 고르는 줄이 없다
    await page.goto(`${base}#/`); await mapReady('혼자 쓰는 홈'); await press(button('캐릭터 바꾸기'));
    assert.equal(await page.locator('.kids').count(), 0, '혼자인데 차례를 고르게 함'); await press(button('좋아!'));
    assert.equal(await page.locator('.avatar-name').count(), 0, '혼자인데 이름표가 붙음');

    // 어른 화면에서 아이를 더한다. 빈 이름과 같은 이름은 받지 않는다
    await page.goto(`${base}#/grownup`); await page.getByRole('heading', { name: '함께 쓰는 아이' }).waitFor();
    assert.equal(await page.getByLabel('지금 노는 아이').inputValue(), '하늘'); assert.ok((await page.getByLabel('지금 노는 아이').boundingBox()).width > 100, '이름 칸이 너무 좁음');
    await press(button('아이 더하기')); await page.getByText('새 아이의 이름을 적어 주세요').waitFor();
    await add('하늘'); await page.getByText('같은 이름의 아이가 이미 있습니다').waitFor();
    await add('바다'); await page.getByText('지금부터 바다의 차례입니다').waitFor();
    // 새 아이는 처음부터 시작하고, 소리 같은 기기 설정만 이어받는다. 먼저 있던 아이의 별은 그대로 남는다
    const sea = await saved(); assert.deepEqual([sea.name, sea.done, sea.hat, sea.input, sea.muted], ['바다', [], 'sprout', touch ? 'touch' : 'mouse', true]);
    assert.deepEqual(await others(), [['하늘', 3]]); await page.getByText('별 3개').waitFor();
    await fits('아이를 더한 어른 화면'); await page.screenshot({ path: `output/${name}-80-kids-grownup.png`, fullPage: true });
    // 바다 차례에 바꾼 설정: 빠르기는 기기의 것이라 하늘에게도 가고, 모든 문제 열기는 바다만의 것이다
    await page.getByLabel('지렁이 빠르기').selectOption('0.5'); await page.getByLabel('모든 문제 열기').check();

    // 바다가 하나 풀고, 홈에서 하늘의 차례로 바꾼다. 하늘의 별이 돌아오고 바다의 별은 바다에게 남는다
    await page.goto(`${base}#/play/seq-1`); await learn(); await card('오른쪽'); await press(button('출발')); await says('별을 먹었어');
    // 여럿이 쓰면 캐릭터 단추에 지금 차례인 아이의 이름표가 붙는다
    await page.goto(`${base}#/`); await mapReady('바다의 홈'); assert.equal(await page.locator('.avatar-name').textContent(), '바다'); await fits('이름표가 붙은 홈'); await shot('84-kids-home');
    await press(button('캐릭터 바꾸기'));
    assert.equal(await page.locator('.kid').count(), 2); await fits('차례 고르기'); await shot('81-kids');
    await press(button('하늘 차례로 바꾸기')); await page.getByRole('link', { name: '순서 3, 별을 모았어요' }).waitFor(); await mapReady('하늘의 홈');
    assert.equal(await page.locator('dialog[open]').count(), 0, '바꾼 뒤에도 고르는 창이 남음'); assert.equal(await page.locator('.avatar-name').textContent(), '하늘');
    const sky = await saved(); assert.deepEqual([sky.name, sky.done.length, sky.hat], ['하늘', 3, 'ribbon']); assert.deepEqual(await others(), [['바다', 1]]);
    assert.deepEqual([sky.speed, sky.muted, sky.unlockAll], [.5, true, false], '기기 설정은 따라가고 모든 문제 열기는 아이마다');
    await page.reload(); await page.getByRole('link', { name: '순서 3, 별을 모았어요' }).waitFor();

    // 바꾸는 도중에 꺼져서 지금 아이가 양쪽에 남아도 한 번만 나온다
    await page.evaluate(() => { const key = 'kids-coding:kids-v1'; localStorage.setItem(key, JSON.stringify([...JSON.parse(localStorage.getItem(key)), JSON.parse(localStorage.getItem('kids-coding:progress-v1'))])); });
    await page.reload(); await page.locator('.map .here').waitFor(); await press(button('캐릭터 바꾸기'));
    assert.equal(await page.locator('.kid').count(), 2, '같은 아이가 두 번 나옴'); await press(button('좋아!'));
    assert.deepEqual(await others(), [['바다', 1]], '남은 사본을 치우지 않음');

    // 파일 하나에 두 아이가 모두 들어간다
    await page.goto(`${base}#/grownup`); await page.getByRole('heading', { name: '기록' }).waitFor();
    const waiting = page.waitForEvent('download'); await press(button('파일로 저장')); const file = `output/${name}-kids-backup.json`; await (await waiting).saveAs(file);

    // 지울 때는 한 번 더 묻는다
    await press(button('바다 기록 지우기')); await page.getByText('바다의 별과 도장, 사진, 만든 길이 모두 지워집니다').waitFor();
    assert.equal(await page.locator('.kid-list li').count(), 1, '묻기 전에 지워짐');
    await press(button('지우기')); await page.getByText('바다의 기록을 지웠습니다').waitFor(); assert.deepEqual(await others(), []);

    // 네 명이 차면 더 만들 수 없고, 넷이어도 고르는 줄이 화면에 들어간다
    for (const kid of ['바다', '구름', '김하늘별님반짝이']) { await add(kid); await page.getByText(`지금부터 ${kid}의 차례입니다`).waitFor(); }
    await page.getByText('4명이 모두 찼습니다').waitFor(); assert.equal(await button('아이 더하기').count(), 0);
    await fits('네 명인 어른 화면'); await page.screenshot({ path: `output/${name}-82-kids-full.png`, fullPage: true });
    await page.goto(`${base}#/`); await page.locator('.map .here').waitFor(); await press(button('캐릭터 바꾸기'));
    assert.equal(await page.locator('.kid').count(), 4); await fits('네 명 고르기'); await shot('83-kids-four');
    // 긴 이름도 이름표가 단추 밖으로 나가지 않는다
    assert.ok(await page.evaluate(() => { const tag = document.querySelector('.avatar-name').getBoundingClientRect(), button = document.querySelector('.avatar').getBoundingClientRect(); return tag.left >= button.left - 1 && tag.right <= button.right + 1; }), '이름표가 단추보다 넓음');

    // 저장해 둔 파일을 불러오면 그때의 두 아이로 모두 바뀐다. 묻기 전에는 바뀌지 않는다
    await page.goto(`${base}#/grownup`); await page.getByRole('heading', { name: '기록' }).waitFor();
    await page.locator('input[type=file]').setInputFiles(file); await page.getByText('아이 2명(하늘 별 3개, 바다 별 1개)의 기록이 든 파일입니다. 이 기기에 있는 아이 4명의 기록은 모두 지워지고 바뀝니다.').waitFor();
    assert.equal((await others()).length, 3, '묻기 전에 바뀜'); await fits('아이들 기록 불러오기');
    await press(button('바꾸기')); await page.getByText('기록을 불러왔습니다').waitFor();
    const back = await saved(); assert.deepEqual([back.name, back.done.length, back.hat], ['하늘', 3, 'ribbon']); assert.deepEqual(await others(), [['바다', 1]]);
    await page.getByText('별 1개').waitFor(); assert.equal(await page.locator('.kid-list li').count(), 1);
    // 한 아이만 든 파일은 지금 노는 아이의 자리에 들어간다. 이름이 같은 아이가 이미 있으면 알린다
    await page.locator('input[type=file]').setInputFiles({ name: 'one.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ app: 'kids-coding', version: 1, progress: { name: '바다', done: ['seq-1', 'seq-2'] } })) });
    await page.getByText('한 아이(바다)만 든 파일이라, 지금 노는 아이(하늘)의 자리에 들어가고').waitFor(); await page.getByText('이름이 같은 아이가 이미 있으니').waitFor(); await fits('한 아이 파일');
    await press(button('그대로 두기')); assert.equal((await saved()).name, '하늘', '그대로 두었는데 바뀜');
  }

  async function offline() {
    await page.goto(base);
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 });
    const icons = await page.evaluate(async () => { const at = document.querySelector('link[rel=manifest]').href; const { icons } = await (await fetch(at)).json(); return Promise.all(icons.map(async icon => (await (await fetch(new URL(icon.src, at))).blob()).type)); });
    assert.deepEqual(new Set(icons), new Set(['image/png']), '설치 아이콘');
    const kept = await page.evaluate(async () => { const [name] = await caches.keys(); return (await (await caches.open(name)).keys()).map(request => new URL(request.url).pathname); });
    for (const path of ['/', '/icon-192.png', '/icon-512.png', '/manifest.webmanifest']) assert.ok(kept.includes(path), `저장 안 됨 ${path}`);
    await page.goto(`${base}old`); assert.ok(page.url().includes('?moved'), `옮긴 주소로 넘어가지 못함 ${page.url()}`);
    await page.goto(base);
    await context.setOffline(true);
    // 글꼴 조각은 글자마다 다르므로, 처음 여는 화면의 글자까지 저장돼 있어야 한다
    const missing = []; page.on('requestfailed', request => { const why = request.failure()?.errorText; if (!['net::ERR_ABORTED', 'Load request cancelled'].includes(why)) missing.push(`${request.url()} ${why}`); }); // 이 둘은 새로고침이 앞 화면의 요청을 취소한 것(크롬, WebKit)
    await page.reload();
    await press(page.getByRole('button', { name: touch ? '손가락' : '마우스', exact: true }));
    await page.goto(`${base}#/play/seq-1`); await learn(); await card('오른쪽'); await press(button('출발')); await says('별을 먹었어');
    await page.evaluate(() => document.fonts.ready); await shot('39-offline');
    assert.deepEqual(missing, [], '저장 안 된 파일');
    const fonts = await page.evaluate(() => [...document.fonts].reduce((sum, { status }) => ({ ...sum, [status]: (sum[status] ?? 0) + 1 }), {}));
    assert.ok(fonts.loaded > 0 && !fonts.error, `오프라인 글꼴 ${JSON.stringify(fonts)}`);
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 1);
  }

  async function advanced() {
    await page.addInitScript(touch => { const key = 'kids-coding:progress-v1'; if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify({ input: touch ? 'touch' : 'mouse', unlockAll: true, lessons: ['seq', 'guess', 'apple', 'fix', 'loop', 'draw', 'rule', 'card', 'turn', 'spin', 'until', 'sense'] })); }, touch);
    // 반복: 카드 한 장씩, 그리고 묶음 전체
    await page.goto(`${base}#/play/loop-3`);
    await page.getByRole('heading', { name: '반복 3' }).waitFor();
    const again = async times => { for (let i = 1; i < times; i++) await press(button('또!')); };
    await card('오른쪽'); await again(2); await card('아래'); await again(2); await card('왼쪽'); await again(3);
    for (const hint of ['하나씩', '몇 번 가야', '또!를 눌러서']) { await press(button('출발')); await says(hint); }
    await fits('반복 힌트', true); await shot('11-loop3-hint');
    await press(button('또!')); await press(button('출발')); await says('별을 먹었어');
    await page.goto(`${base}#/play/loop-8`);
    await page.getByRole('heading', { name: '반복 8' }).waitFor();
    await card('오른쪽'); await card('아래'); await card('아래'); await press(button('또!'));
    await press(button('출발')); await page.locator('.trace').nth(3).waitFor(); await page.waitForTimeout(300);
    await fits('묶음 반복', true); await shot('12-loop8-run'); await says('별을 먹었어');
    await fits('마지막 문제 성공', true);

    // 창이 아주 낮으면 스크롤해서라도 출발 단추에 닿는다
    if (name === 'phone-bars-wide') {
      await page.setViewportSize({ width, height: 200 });
      await page.goto(`${base}#/play/fix-6`); await page.getByRole('heading', { name: '고치기 6' }).waitFor();
      await button('출발').scrollIntoViewIfNeeded();
      const low = await button('출발').boundingBox();
      assert.ok(low.y + low.height <= 200, `낮은 창에서 출발 단추가 잘림 ${JSON.stringify(low)}`);
      await page.setViewportSize({ width, height });
    }

    // 내 길 만들기: 막힌 길은 못 내고, 고쳐서 풀면 저장된다
    await page.goto(`${base}#/make`);
    await page.getByRole('heading', { name: '내 길 만들기' }).waitFor();
    const cell = (r, c) => press(page.getByRole('button', { name: new RegExp(`^${r}째 줄 ${c}째 칸`) }));
    await page.waitForTimeout(650); // 열리자마자 누르는 것은 두 번 누름으로 보고 무시한다
    await cell(3, 1); await cell(4, 2); await press(button('풀어 보기')); await says('길이 막혔어');
    await cell(1, 1); assert.equal(await page.getByRole('status').filter({ hasText: '막혔어' }).count(), 0, '고쳤는데 막혔다는 말이 남음'); await cell(1, 1);
    await cell(4, 2); await press(button('별')); await cell(4, 4); await fits('만들기', true);
    await press(button('풀어 보기'));
    await page.getByRole('heading', { name: '내 길' }).waitFor();
    await page.goBack(); await page.getByRole('button', { name: '4째 줄 4째 칸, 별' }).waitFor(); await page.goForward();
    for (let i = 0; i < 3; i++) await card('오른쪽');
    await press(button('출발')); await says('별을 먹었어');
    await page.waitForTimeout(700);
    await page.getByRole('link', { name: '또 만들기' }).evaluate(link => { link.click(); setTimeout(() => document.querySelector('.go-button')?.click(), 150); });
    await page.waitForTimeout(400); assert.ok(page.url().endsWith('#/make'), '두 번 누르면 만들기를 지나침');
    await page.getByRole('link', { name: '내가 만든 길 1' }).waitFor();
    await fits('만든 뒤', true); await shot('13-make');
    await press(button('풀숲')); await cell(3, 3); await press(page.getByRole('link', { name: '내가 만든 길 1' }));
    await page.getByRole('link', { name: '길 고치기' }).waitFor(); await page.goBack();
    await page.getByRole('button', { name: '3째 줄 3째 칸, 풀숲' }).waitFor();
    // 만들기가 잠긴 기기에서 받은 길을 열면 만들기로 보내지 않는다
    await page.goto(`${base}#/play/my-stoooooooooooooo`);
    await page.getByRole('link', { name: '길 고치기' }).waitFor();
    await patchSaved({ unlockAll: false });
    await page.reload(); await card('오른쪽');
    assert.equal(await page.getByRole('link', { name: '길 고치기' }).count(), 0);
    await press(button('출발')); await page.getByRole('link', { name: '처음으로', exact: true }).waitFor();
    // 깜짝 문제 수와 같은 까닭으로 저장될 때까지 기다린다
    const maps = () => JSON.parse(localStorage.getItem('kids-coding:progress-v1')).maps.length;
    await page.waitForFunction(`(${maps})() >= 2`).catch(() => {});
    assert.equal(await page.evaluate(maps), 2, '만든 길과 받은 길 저장');

    // 길 찾기를 다 풀면 '막히면' 카드로 푸는 길도 만든다. 그 전에는 단추가 없다
    await patchSaved({ unlockAll: true }); await page.goto(`${base}#/make`); await page.getByRole('heading', { name: '내 길 만들기' }).waitFor();
    const sense = button('‘막히면’ 카드로 풀기'); assert.equal(await sense.count(), 0, '배우기 전에 막히면 단추가 보임');
    const before = await page.evaluate(() => JSON.parse(localStorage.getItem('kids-coding:progress-v1')).done);
    await patchSaved({ unlockAll: true, done: [...before, ...LEVEL_IDS.filter(id => id.startsWith('sense'))] }); await page.reload();
    await sense.waitFor(); await page.waitForTimeout(650); await press(sense); await says('지렁이를 누르면'); await page.getByRole('button', { name: '4째 줄 1째 칸, 지렁이, 위쪽을 봐요' }).waitFor(); await fits('막히면 카드로 만들기', true); await shot('13-make-sense');
    await cell(4, 1); await page.getByRole('button', { name: '4째 줄 1째 칸, 지렁이, 오른쪽을 봐요' }).waitFor(); for (let i = 0; i < 3; i++) await cell(4, 1); await page.getByRole('button', { name: '4째 줄 1째 칸, 지렁이, 위쪽을 봐요' }).waitFor();
    // 별을 고른 채로 지렁이를 눌러도 자리를 바꾸지 않고 돈다. 위 칸으로 삐져나온 세모를 누르면 그 칸이 바뀐다
    await press(button('별')); await cell(4, 1); await page.getByRole('button', { name: '4째 줄 1째 칸, 지렁이, 오른쪽을 봐요' }).waitFor(); for (let i = 0; i < 3; i++) await cell(4, 1); await press(button('풀숲')); await page.waitForTimeout(500);
    const nose = await page.locator('.making .nose i').boundingBox(), above = await page.getByRole('button', { name: /^3째 줄 1째 칸/ }).boundingBox(); assert.ok(nose.y < above.y + above.height, '세모가 위 칸에 걸치지 않음');
    await page.mouse.click(nose.x + nose.width / 2, (Math.max(nose.y, above.y) + above.y + above.height) / 2); await page.getByRole('button', { name: '3째 줄 1째 칸, 풀숲' }).waitFor(); await cell(3, 1);
    // 못 가는 까닭을 나눠서 말하고 내보내지 않는다: 막힌 길, 보는 쪽, 사과
    await cell(3, 1); await cell(4, 2); await press(button('풀어 보기')); await says('길이 막혔어'); await cell(3, 1); await cell(4, 2);
    await cell(1, 2); await cell(4, 4); await press(button('풀어 보기')); await says('다른 쪽을 보면'); await cell(1, 2); await cell(4, 4);
    await press(button('사과')); await cell(3, 3); await press(button('풀어 보기')); await says('사과를 옮겨'); await fits('막히면 카드로 못 가는 길', true); await cell(3, 3);
    await press(button('풀어 보기')); await page.getByRole('heading', { name: '내 길', exact: true }).waitFor(); await fits('막히면 카드로 푸는 내 길', true); await shot('13-my-sense');
    for (const name of ['앞으로', '막히면 오른쪽']) await card(name);
    await press(button('출발')); await says('별을 먹었어', 20_000); await page.getByRole('link', { name: '또 만들기' }).waitFor();
    await page.waitForTimeout(700);
    await page.getByRole('link', { name: '또 만들기' }).evaluate(link => { link.click(); setTimeout(() => document.querySelector('.sense-tool')?.click(), 150); });
    await page.getByRole('link', { name: '내가 만든 길 3' }).waitFor(); await page.waitForTimeout(400); assert.equal(await sense.getAttribute('aria-pressed'), 'false', '두 번 누르면 카드가 바뀜'); await fits('막히면 길을 만든 뒤', true); await shot('13-make-sense-saved');
    await patchSaved({ unlockAll: true, done: before }); await page.reload();

    // 만든 길 보내기: 길이 담긴 주소만 나가고, 보내기 창을 못 쓰면 주소를 복사한다. 받은 주소는 그대로 열린다
    await page.goto(`${base}#/grownup`); await page.getByRole('heading', { name: '만든 길 보내기' }).waitFor(); await fits('만든 길 보내기');
    await page.evaluate(() => { window.sent = []; Object.defineProperty(navigator, 'share', { configurable: true, value: async ({ url }) => { if (window.noShare) throw new Error('막힘'); window.sent.push(url); } }); Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { window.sent.push(`복사 ${text}`); } } }); });
    await press(button('내가 만든 길 1 보내기')); await page.waitForFunction(() => window.sent.length === 1);
    const link = await page.evaluate(() => window.sent[0]); assert.match(link, /#\/play\/my-[stoxa]{16}$/, '보낸 주소');
    await page.evaluate(() => { window.noShare = true; }); await press(button('내가 만든 길 1 보내기')); await page.getByText('주소를 복사했습니다').waitFor();
    assert.deepEqual(await page.evaluate(() => window.sent), [link, `복사 ${link}`]);
    await page.goto(link); await page.getByRole('heading', { name: '내 길', exact: true }).waitFor();

    // 노치가 있는 휴대폰을 눕혔을 때: 놀이 자리와 조작판이 가려지지 않는다
    if (name === 'phone-wide') {
      const cdp = await context.newCDPSession(page);
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { left: 47, right: 47, bottom: 21 } });
      await patchSaved({ unlockAll: true });
      await page.reload();
      for (const [path, area] of [['practice/touch-tap', '.field'], ['play/fix-6', '.board']]) {
        await page.goto(`${base}#/${path}`);
        await page.locator(area).waitFor();
        const box = await page.evaluate(sel => ({ left: document.querySelector(sel).getBoundingClientRect().left, right: document.querySelector('.desk').getBoundingClientRect().right, bottom: document.querySelector('.desk').getBoundingClientRect().bottom }), area);
        assert.ok(box.left >= 47 && box.right <= width - 47 && box.bottom <= height - 21, `노치에 가림 ${path} ${JSON.stringify(box)}`);
      }
      await shot('10-notch');
      await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: {} });
  }

  }
}

let failed = false;
await Promise.all(Array.from({ length: EACH }, async () => {
  for (let job = mine.shift(); job; job = mine.shift()) {
    const from = performance.now();
    const [result] = await Promise.allSettled([check(job.view, job.part)]);
    if (result.status === 'rejected') failed = true;
    console.log(job.view.name, PARTS[job.part], result.status === 'fulfilled' ? `통과 ${Math.round((performance.now() - from) / 1000)}초` : `실패\n${result.reason.stack}`);
  }
}));
await browser.close();
await server.close();
process.exit(failed ? 1 : 0);
