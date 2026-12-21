export function BrandLogo({ className = 'h-9' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Double triangle pizza slices inspired by the official distributor canopy */}
      <svg
        viewBox="0 0 56 38"
        className="h-8 w-auto shrink-0"
        aria-hidden="true"
        fill="none"
      >
        <polygon
          points="3,5 25,5 14,29"
          stroke="#E12D23"
          strokeWidth="3.2"
          strokeLinejoin="round"
          fill="rgba(225,45,35,0.12)"
        />
        <circle cx="14" cy="12" r="2.2" fill="#FFFFFF" />
        <polygon
          points="30,33 52,33 41,9"
          stroke="#E12D23"
          strokeWidth="3.2"
          strokeLinejoin="round"
          fill="rgba(225,45,35,0.18)"
        />
        <circle cx="41" cy="25" r="2.4" fill="#FFFFFF" />
      </svg>
      <span className="font-extrabold tracking-tight text-xl sm:text-2xl leading-none">
        <span className="text-white">La Pizz’</span>
        <span className="text-[#ef4444]">à Jo</span>
      </span>
    </span>
  );
}
