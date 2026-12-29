/**
 * From Uiverse.io by andrew-manzyk - https://uiverse.io/andrew-manzyk/fast-vampirebat-53
 * MIT License, Copyright (c) andrew-manzyk (Andrew Manzyk)
 * Adapted as one static, clean star (no loader animation).
 */
const STAR_PATH =
  "M63,37c-6.7-4-4-27-13-27s-6.3,23-13,27-27,4-27,13,20.3,9,27,13,4,27,13,27,6.3-23,13-27,27-4,27-13-20.3-9-27-13Z";

export function SubscriptionStar() {
  return (
    <span className="subscription-star-loader" aria-hidden="true">
      <svg viewBox="0 0 100 100" className="subscription-star-flow" focusable="false">
        <defs>
          <radialGradient id="ceyo-star-shine" cx="55" cy="20" r="30" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="white" stopOpacity="0.35" />
            <stop offset="50%" stopColor="white" stopOpacity="0.1" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ceyo-star-shade" x1="50" y1="90" x2="50" y2="10" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="black" stopOpacity="0.2" />
            <stop offset="40%" stopColor="black" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={STAR_PATH} fill="currentColor" />
        <path d={STAR_PATH} fill="url(#ceyo-star-shine)" />
        <path d={STAR_PATH} fill="url(#ceyo-star-shade)" />
      </svg>
    </span>
  );
}
