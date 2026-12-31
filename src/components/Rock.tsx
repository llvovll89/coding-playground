/** 내 게임에서 굴러오는 돌. */
export const Rock = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
    <path d="M8 70q-4-22 10-34 8-18 27-16 18 1 22 19 10 13 5 31z" fill="#8d86a3" /><path d="M20 44q5-13 17-15" fill="none" stroke="#c9c4d8" strokeWidth="6" strokeLinecap="round" /><path d="M52 44l7 9-5 8" fill="none" stroke="#5f5877" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
