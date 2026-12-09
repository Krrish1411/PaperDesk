interface BuyMeCoffeeButtonProps {
  compact?: boolean;
  className?: string;
}

/**
 * React-safe Buy Me a Coffee button matching the BMC widget colors and label
 * without relying on third-party document.write() scripts.
 */
export function BuyMeCoffeeButton({ compact = false, className = '' }: BuyMeCoffeeButtonProps) {
  return (
    <a
      href="https://www.buymeacoffee.com/Krrish1411"
      target="_blank"
      rel="noopener noreferrer"
      title="Buy me a coffee"
      style={{
        backgroundColor: '#FFDD00',
        color: '#000000',
        borderColor: '#000000',
      }}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border font-bold tracking-tight shadow-[0_2px_0_#000000] hover:-translate-y-[1px] hover:shadow-[0_3px_0_#000000] active:translate-y-[1px] active:shadow-none transition ${
        compact ? 'p-2 w-full' : 'px-3.5 py-2 text-xs'
      } ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className="w-4 h-4 shrink-0"
        fill="none"
      >
        <path
          d="M5 8h11v6a5 5 0 0 1-5 5H10a5 5 0 0 1-5-5V8Z"
          fill="#ffffff"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M16 9.5h1.75a2.25 2.25 0 0 1 0 4.5H16"
          stroke="#000000"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <path
          d="M8 4.5c0 .9.9 1.2.9 2.1M11.5 4.5c0 .9.9 1.2.9 2.1"
          stroke="#000000"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      {!compact && <span className="truncate">Buy me a coffee</span>}
    </a>
  );
}
