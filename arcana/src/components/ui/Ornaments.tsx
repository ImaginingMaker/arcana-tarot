interface IconProps {
  className?: string;
}

/** Ornamental astrolabe sigil used as the brand mark. */
export function BrandMark({ className }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="29" stroke="currentColor" strokeWidth="1" opacity="0.75" />
      <circle cx="32" cy="32" r="23.5" stroke="currentColor" strokeWidth="0.7" opacity="0.55" />
      <circle cx="32" cy="32" r="13" stroke="currentColor" strokeWidth="0.8" opacity="0.8" />
      <circle cx="32" cy="32" r="4.2" fill="currentColor" />
      <path d="M32 3v9M32 52v9M3 32h9M52 32h9" stroke="currentColor" strokeWidth="0.9" opacity="0.8" />
      <path
        d="M32 14.5 36.4 27.6 49.5 32l-13.1 4.4L32 49.5l-4.4-13.1L14.5 32l13.1-4.4Z"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeLinejoin="round"
        opacity="0.9"
      />
      <path
        d="M12.5 12.5 20 20M51.5 12.5 44 20M12.5 51.5 20 44M51.5 51.5 44 44"
        stroke="currentColor"
        strokeWidth="0.8"
        opacity="0.6"
      />
    </svg>
  );
}

/** Four small gold corner brackets for framed panels. */
export function CornerMarks() {
  return (
    <>
      <i className="corner corner--tl" />
      <i className="corner corner--tr" />
      <i className="corner corner--bl" />
      <i className="corner corner--br" />
    </>
  );
}
