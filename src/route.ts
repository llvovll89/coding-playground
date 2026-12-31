import { useSyncExternalStore } from 'react';
import { getLevel } from './core/levels';

/** 주소의 # 뒤만 쓴다. 정적 호스팅에서도 따로 설정 없이 열리고, 기기의 뒤로 가기가 홈으로 간다. */
export const HOME = '#/';
export const MAKE = '#/make';
export const SURPRISE = '#/surprise';
export const PAIR = '#/pair';
export const awardHref = (stage: string) => `#/award/${stage}`;
export const TODAY = '#/today';
export const PAPER = '#/paper';
export const PAINT = '#/paint';
export const PLAYS = '#/plays';
export const FIND = '#/find';
export const IDEA = '#/idea';
export const GAME = '#/game';
export const QUIZ = '#/quiz';
export const quizHref = (id: string) => `${QUIZ}/${id}`;
export const learnHref = (stage: string) => `#/learn/${stage}`;
/** 오늘의 놀이에서 연 문제. 풀고 나면 다음 문제 대신 오늘의 놀이로 돌아간다. */
export const fromToday = (href: string) => `${href}/today`;
export const hrefFor = (id: string) => (getLevel(id) ? `#/play/${id}` : `#/practice/${id}`);

export function useRoute(): { page: string; id: string; today: boolean } {
  const hash = useSyncExternalStore(
    listener => { window.addEventListener('hashchange', listener); return () => window.removeEventListener('hashchange', listener); },
    () => window.location.hash,
  );
  const parts = hash.split('/').slice(1);
  const today = parts.length > 1 && parts[parts.length - 1] === 'today';
  if (today) parts.pop();
  const [page = '', id = ''] = parts;
  return { page, id, today };
}

/** 기록에서 이 화면의 바로 앞에 있는 화면. 기록을 바꿔 끼울 때는 앞의 것이 그대로다. */
let cameFrom = '', replacing = false;
window.addEventListener('hashchange', event => { if (!replacing) cameFrom = new URL(event.oldURL).hash; replacing = false; });
/** 앞 화면으로 돌아간다. 거기서 왔으면 정말 뒤로 가야, 같은 화면이 기록에 두 번 남지 않는다. */
export const backTo = (href: string) => { if (cameFrom === href) window.history.back(); else replaceRoute(href); };

/** 다음 문제로 갈 때는 기록을 바꿔 끼운다. 그래야 뒤로 가기 한 번에 홈으로 간다. */
export function replaceRoute(href: string) {
  replacing = window.location.hash !== href;
  window.location.replace(href);
}
