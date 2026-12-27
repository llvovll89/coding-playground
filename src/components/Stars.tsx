import type { CSSProperties } from 'react';

/** 모은 별. 화면 읽기 프로그램에는 "별 22개 중 3개"로 읽힌다. */
export function StarCount({ value, max }: { value: number; max: number }) {
  return (
    <span className="star-count" role="img" aria-label={`별 ${max}개 중 ${value}개`}>
      <StarShape className="size-9" />{value}
    </span>
  );
}

export function StarShape({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.6l2.9 6 6.5.9-4.8 4.6 1.2 6.5L12 17.5l-5.8 3.1 1.2-6.5L2.6 9.5l6.5-.9z" fill="#ffd23f" stroke="#d98a00" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}
