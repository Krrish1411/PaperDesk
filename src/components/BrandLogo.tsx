interface BrandLogoProps {
  size?: number;
  className?: string;
}

/**
 * Minimal folded-sheet paper emblem for PaperDesk (lightweight inline vector, crisp at any DPR).
 */
export function BrandLogo({ size = 32, className = '' }: BrandLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {/* Back paper sheet subtle depth */}
      <rect
        x="7"
        y="3.5"
        width="24"
        height="27.5"
        rx="6.5"
        fill="#fdfcf9"
        stroke="#18181b"
        strokeWidth="1.7"
      />
      {/* Main tactile paper card */}
      <path
        d="M5 10.5C5 7.46 7.46 5 10.5 5H21.2L28.5 12.3V26.5C28.5 29.54 26.04 32 23 32H10.5C7.46 32 5 29.54 5 26.5V10.5Z"
        fill="#ffe766"
        stroke="#18181b"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      {/* Folded corner */}
      <path
        d="M21 5V10.5C21 11.6 21.9 12.5 23 12.5H28.5"
        fill="#fdfcf9"
        stroke="#18181b"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Clean typographic ruled desk lines */}
      <path
        d="M10.5 17.5H22.5M10.5 22.5H18.5"
        stroke="#18181b"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </svg>
  );
}
