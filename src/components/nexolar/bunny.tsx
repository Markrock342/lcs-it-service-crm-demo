/** Team mascot: the ByteBunny rabbit */
export function BunnyMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden className="nx-bunny shrink-0">
      <rect width="40" height="40" rx="10" fill="#0f1b33" />
      <g className="nx-ear-l">
        <g transform="rotate(-14 15.5 20)">
          <rect x="12" y="3.5" width="7" height="18" rx="3.5" fill="#fff" />
          <rect x="14.3" y="6.8" width="2.4" height="10.5" rx="1.2" fill="#3b7bff" />
        </g>
      </g>
      <g className="nx-ear-r">
        <g transform="rotate(12 24.5 20)">
          <rect x="21" y="3.5" width="7" height="18" rx="3.5" fill="#fff" />
          <rect x="23.3" y="6.8" width="2.4" height="10.5" rx="1.2" fill="#3b7bff" />
        </g>
      </g>
      <ellipse cx="20" cy="26" rx="10" ry="8.8" fill="#fff" />
      <circle cx="16.4" cy="25" r="1.35" fill="#0f1b33" />
      <circle cx="23.6" cy="25" r="1.35" fill="#0f1b33" />
      <path d="M18.8 28h2.4l-1.2 1.3z" fill="#3b7bff" />
      <circle cx="13.6" cy="28.2" r="1.3" fill="#3b7bff" opacity=".25" />
      <circle cx="26.4" cy="28.2" r="1.3" fill="#3b7bff" opacity=".25" />
    </svg>
  );
}
