/** 한 번 연 뒤에는 인터넷이 없어도 열리게 한다. https나 localhost에서만 되고, 개발 중에는 옛 화면이 남지 않도록 켜지 않는다. */
export function keepOffline() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => { navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => { /* 저장하지 못해도 온라인에서는 그대로 쓴다 */ }); });
}
