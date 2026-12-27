/** 단계를 모두 풀면 받는 메달. 지도에서는 상장으로 가는 단추가 되고, 상장에도 찍힌다. */
export function MedalShape({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
      <path d="M26 44L16 76l13-5 8 9 5-26zM54 44l10 32-13-5-8 9-5-26z" fill="#e8383f" />
      <circle cx="40" cy="31" r="28" fill="#d98a00" /><circle cx="40" cy="31" r="23" fill="#ffd23f" />
      <path d="M40 15l4.8 10 11 1.5-8 7.6 2 10.9-9.8-5.3-9.8 5.3 2-10.9-8-7.6 11-1.5z" fill="#fff" />
    </svg>
  );
}
