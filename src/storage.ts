const NAMESPACE = 'kids-coding';
export const storageKey = (suffix: string) => `${NAMESPACE}:${suffix}`;

export function safeGetItem(key: string): string | null {
  try { return localStorage.getItem(key); } catch { return null; }
}

/** 브라우저가 저장을 거부하면(사생활 보호 모드, 용량 초과) false. */
export function safeSetItem(key: string, value: string): boolean {
  try { localStorage.setItem(key, value); return true; } catch { return false; }
}
