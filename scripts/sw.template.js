/** 아래 두 줄의 밑줄 친 이름은 빌드할 때 vite.config.ts가 채운다. 주석에 그 이름을 적으면 주석이 먼저 바뀌므로 적지 않는다. */
const CACHE = 'kids-coding-__VERSION__';
const FILES = __FILES__;
const PAGE = './';
/** 서버가 Vary를 붙이면 저장할 때와 머리글이 조금만 달라도 못 찾는다. 파일은 주소만으로 정해지므로 무시한다. */
const ANY = { ignoreVary: true };
/** 와이파이는 잡혔는데 인터넷이 안 될 때 이만큼만 기다리고 저장해 둔 화면을 연다. */
const WAIT_MS = 3000;

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll([new Request(PAGE, { cache: 'reload' }), ...FILES]))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(name => name.startsWith('kids-coding-') && name !== CACHE).map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});

/** 화면은 새것을 먼저 찾고(주소를 옮긴 응답은 ok가 아니어도 그대로 따른다), 이름에 내용이 담긴 파일(글꼴, 코드)은 저장해 둔 것을 먼저 쓴다. */
async function page(request) {
  const saved = await caches.open(CACHE).then(cache => cache.match(PAGE, ANY));
  const fresh = fetch(request);
  if (!saved) return fresh;
  const late = new Promise(resolve => { setTimeout(() => resolve(saved), WAIT_MS); });
  return Promise.race([fresh.then(response => (response.status >= 500 ? saved : response), () => saved), late]);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') event.respondWith(page(request));
  else event.respondWith(caches.open(CACHE).then(cache => cache.match(request, ANY)).then(saved => saved ?? fetch(request)));
});
