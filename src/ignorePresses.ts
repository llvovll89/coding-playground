/**
 * 빠르게 두 번 누르는 아이가 많다. 화면이 바뀐 직후의 둘째 누름이 같은 자리에 새로 생긴 단추에 닿지 않게 잠깐 버린다.
 * 기기가 바쁘면 누름이 늦게 도착하므로, 처리하는 때가 아니라 누른 때로 가린다.
 */
export function ignorePresses(ms = 600) {
  const until = performance.now() + ms;
  function drop(event: Event) {
    if (event.timeStamp >= until) { window.removeEventListener('click', drop, true); return; }
    event.preventDefault();
    event.stopPropagation();
  }
  window.addEventListener('click', drop, true);
}
