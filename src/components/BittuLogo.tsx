interface BittuLogoProps {
  compact?: boolean;
  showTagline?: boolean;
  className?: string;
}

/** Original stylized coastal-globe + skyline monogram emblem for BITTU WORLD */
export function BittuMark({ size = 40, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bwBg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#071426" />
          <stop offset="100%" stopColor="#0E2547" />
        </linearGradient>
        <linearGradient id="bwRing" x1="6" y1="8" x2="58" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#48D8FF" />
          <stop offset="52%" stopColor="#287BFF" />
          <stop offset="100%" stopColor="#00C875" />
        </linearGradient>
        <linearGradient id="bwMetal" x1="0" y1="12" x2="0" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#F7FAFF" />
          <stop offset="55%" stopColor="#CBE4FF" />
          <stop offset="100%" stopColor="#48D8FF" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="60" rx="16" fill="url(#bwBg)" stroke="url(#bwRing)" strokeWidth="2.5" />
      {/* Subtle stylized globe horizon */}
      <circle cx="32" cy="32" r="20" stroke="url(#bwRing)" strokeWidth="1.6" strokeOpacity="0.48" />
      {/* Geometric city skyline silhouette inside globe */}
      <path d="M18 42V30h5v12M25 42V20h6v22M33 42V25h6v17M41 42V33h5v9" stroke="url(#bwMetal)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* Coastal wave sweep */}
      <path d="M14 45.5C21 42.5 27 48.5 34 45.5C41 42.5 46 46 50 44.5" stroke="#00C875" strokeWidth="2.6" strokeLinecap="round" />
      {/* Zenith star / sun glint */}
      <circle cx="44" cy="18" r="2.6" fill="#48D8FF" />
    </svg>
  );
}

/** Full metallic BITTU WORLD 3D-inspired SVG wordmark with light-sweep highlight */
export function BittuLogo({ compact = false, showTagline = false, className = '' }: BittuLogoProps) {
  if (compact) {
    return (
      <div className={`flex items-center gap-2.5 ${className}`}>
        <BittuMark size={34} className="drop-shadow-[0_0_12px_rgba(72,216,255,0.45)]" />
        <div className="leading-none">
          <div className="font-display text-xl font-extrabold tracking-[0.14em] text-[#F7FAFF]">
            BITTU <span className="bg-gradient-to-r from-[#48D8FF] via-[#287BFF] to-[#00C875] bg-clip-text text-transparent">WORLD</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`select-none ${className}`}>
      <div className="flex items-center gap-3.5">
        <BittuMark size={56} className="shrink-0 drop-shadow-[0_0_24px_rgba(40,123,255,0.55)]" />
        <div className="relative overflow-hidden">
          <div className="font-display text-5xl font-black leading-[0.9] tracking-[0.1em] text-[#F7FAFF] drop-shadow-[0_4px_20px_rgba(7,20,38,0.85)] sm:text-6xl">
            <span className="bg-gradient-to-b from-white via-[#dceeff] to-[#8bb8e8] bg-clip-text text-transparent">
              BITTU
            </span>
          </div>
          <div className="font-display text-3xl font-extrabold leading-none tracking-[0.26em] sm:text-4xl">
            <span className="bg-gradient-to-r from-[#48D8FF] via-[#287BFF] to-[#00C875] bg-clip-text text-transparent">
              WORLD
            </span>
          </div>
          <span
            aria-hidden="true"
            className="bittu-sweep pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 skew-x-[-22deg] bg-gradient-to-r from-transparent via-white/30 to-transparent"
          />
        </div>
      </div>
      {showTagline && (
        <p className="mt-2.5 text-[11px] font-bold uppercase tracking-[0.34em] text-[#A9B8CC] sm:text-xs">
          YOUR CITY. <span className="text-[#48D8FF]">YOUR RULES.</span>{' '}
          <span className="text-[#00C875]">YOUR WORLD.</span>
        </p>
      )}
    </div>
  );
}
