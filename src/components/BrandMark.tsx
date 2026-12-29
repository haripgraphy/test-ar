interface BrandMarkProps {
  compact?: boolean;
  variant?: 'dark' | 'light';
}

export function BrandMark({ compact = false, variant = 'dark' }: BrandMarkProps) {
  const textColor = variant === 'light' ? 'text-white' : 'text-(--ink)';

  return (
    <span className="inline-flex items-center gap-2.5 sm:gap-3 select-none">
      <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#131313] text-white ring-1 ring-black/10">
        <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none">
          <defs>
            <linearGradient id="leroc-swirl" x1="4" y1="4" x2="28" y2="28" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#d92d27" />
              <stop offset="50%" stopColor="#4462ea" />
              <stop offset="100%" stopColor="#d5960f" />
            </linearGradient>
          </defs>
          <circle
            cx="16"
            cy="16"
            r="12.5"
            stroke="url(#leroc-swirl)"
            strokeWidth="2.2"
            strokeDasharray="58 18"
            strokeLinecap="round"
          />
          <path
            d="M16 7.5L23.5 11.8V20.2L16 24.5L8.5 20.2V11.8L16 7.5Z"
            stroke="#FFFFFF"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <path
            d="M16 7.5V16M16 16L23.5 11.8M16 16L8.5 11.8M16 16V24.5"
            stroke="#d92d27"
            strokeWidth="1.35"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className={`whitespace-nowrap text-[13px] font-bold uppercase tracking-[0.1em] sm:text-[15px] sm:tracking-[0.14em] ${textColor}`}>
          PRODUCT SPACE
        </span>
      )}
    </span>
  );
}
