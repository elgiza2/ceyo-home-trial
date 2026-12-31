/** Telegram Stars icon: gold five-point star like Telegram's own. */
export function TelegramStar({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style={{ display: "inline-block", verticalAlign: "-3px", flexShrink: 0 }}>
      <defs>
        <linearGradient id="tg-star-g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFD84D" />
          <stop offset="100%" stopColor="#F5A623" />
        </linearGradient>
      </defs>
      <path fill="url(#tg-star-g)" d="M12 1.8l3.1 6.9 7.5.8-5.6 5.1 1.6 7.4L12 18.3 5.4 22l1.6-7.4L1.4 9.5l7.5-.8z" />
    </svg>
  );
}
