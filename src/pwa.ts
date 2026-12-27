import { useSyncExternalStore } from 'react';

/** 한 번 연 뒤에는 인터넷이 없어도 열리게 한다. https나 localhost에서만 되고, 개발 중에는 옛 화면이 남지 않도록 켜지 않는다. */
export function keepOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* 저장하지 못해도 온라인에서는 그대로 쓴다 */ }); });
}

/** Chrome 계열이 "설치할 수 있다"고 알릴 때 주는 것. 한 번만 물어볼 수 있다. Safari에는 없다. */
interface InstallOffer extends Event { prompt(): Promise<unknown> }
let offer: InstallOffer | null = null;
const listeners = new Set<() => void>();
function setOffer(next: InstallOffer | null) {
  offer = next;
  for (const listener of [...listeners]) listener();
}

/** 어른 화면을 열기 전에 오는 알림을 놓치지 않도록 앱을 열 때부터 듣는다. */
export function watchInstall() {
  window.addEventListener('beforeinstallprompt', event => { event.preventDefault(); setOffer(event as InstallOffer); });
  window.addEventListener('appinstalled', () => setOffer(null));
}

/** 설치할 수 있으면 설치 창을 띄우는 함수, 없으면 null. */
export function useInstall(): (() => void) | null {
  const ready = useSyncExternalStore(listener => { listeners.add(listener); return () => { listeners.delete(listener); }; }, () => offer !== null, () => false);
  return ready ? () => { const asked = offer; setOffer(null); void asked?.prompt().catch(() => { /* 창을 못 띄우면 아래 글대로 하면 된다 */ }); } : null;
}
