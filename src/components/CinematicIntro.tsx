import { useEffect, useState } from 'react';
import { FastForward } from 'lucide-react';
import { BittuLogo } from '@/components/BittuLogo';

interface CinematicIntroProps {
  onDone: () => void;
}

/** Skippable AAA startup logo reveal sequence remembered for the current browser session */
export function CinematicIntro({ onDone }: CinematicIntroProps) {
  const [phase, setPhase] = useState<'enter' | 'hold' | 'exit'>('enter');

  useEffect(() => {
    const t1 = window.setTimeout(() => setPhase('hold'), 380);
    const t2 = window.setTimeout(() => setPhase('exit'), 2300);
    const t3 = window.setTimeout(() => onDone(), 2850);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [onDone]);

  return (
    <div
      className={`fixed inset-0 z-[80] flex flex-col items-center justify-center bg-gradient-to-b from-[#071426] via-[#0B1730] to-[#040a16] transition-opacity duration-500 ${
        phase === 'exit' ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      {/* Subtle radial electric-blue & emerald studio halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[420px] w-[420px] rounded-full bg-gradient-to-tr from-[#287BFF]/25 via-[#48D8FF]/18 to-[#00C875]/18 blur-3xl transition-transform duration-1000"
        style={{ transform: phase === 'enter' ? 'scale(0.65)' : 'scale(1.1)' }}
      />

      <div
        className={`relative z-10 flex flex-col items-center px-6 transition-all duration-700 ${
          phase === 'enter' ? 'translate-y-4 scale-95 opacity-0' : 'translate-y-0 scale-100 opacity-100'
        }`}
      >
        <BittuLogo showTagline />
        <div className="mt-6 h-[2px] w-48 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#287BFF] via-[#48D8FF] to-[#00C875] transition-all duration-[2000ms] ease-out"
            style={{ width: phase === 'enter' ? '8%' : '100%' }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onDone}
        className="gta-btn absolute bottom-8 right-8 z-20 flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold tracking-wider text-[#F7FAFF]"
      >
        <FastForward className="h-3.5 w-3.5 text-[#48D8FF]" />
        SKIP INTRO
      </button>
    </div>
  );
}
