interface BrandMarkProps {
  compact?: boolean;
}

export function BrandMark({ compact = false }: BrandMarkProps) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#202124] text-white">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none">
          <path
            d="M12 3L20 7.6V16.4L12 21L4 16.4V7.6L12 3Z"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinejoin="round"
          />
          <path
            d="M12 3V12M12 12L20 7.6M12 12L4 7.6M12 12V21"
            stroke="#3478F6"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      </span>
      {!compact && (
        <span className="text-sm font-semibold tracking-[0.08em] text-[#202124]">
          PRODUCT SPACE
        </span>
      )}
    </span>
  );
}
