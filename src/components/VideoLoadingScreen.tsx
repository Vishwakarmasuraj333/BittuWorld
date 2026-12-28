import { useEffect, useRef, useState } from 'react';
import { FastForward, Volume2, VolumeX } from 'lucide-react';
import { BittuLogo } from '@/components/BittuLogo';

interface VideoLoadingScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

const STAGES = [
  'Initializing Coastal Open World...',
  'Loading Roads, Bridges & Skyscrapers...',
  'Spawning 27 Vehicles, Bus, Jeep, Auto & Cycles...',
  'Syncing Weather, Sakura Grove & Aurora...',
  'Ready to Enter BITTU WORLD!',
];

export function VideoLoadingScreen({ onComplete, durationMs = 5000 }: VideoLoadingScreenProps) {
  const [pct, setPct] = useState(0);
  const [muted, setMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const doneRef = useRef(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onComplete();
  };

  useEffect(() => {
    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const next = Math.min(100, Math.round((elapsed / durationMs) * 100));
      setPct(next);
      if (next >= 100) {
        window.clearInterval(timer);
        window.setTimeout(finish, 260);
      }
    }, 50);

    videoRef.current?.play().catch(() => {
      /* graceful autoplay fallback */
    });

    return () => window.clearInterval(timer);
  }, [durationMs]);

  const stageLabel =
    pct < 22 ? STAGES[0] : pct < 48 ? STAGES[1] : pct < 74 ? STAGES[2] : pct < 96 ? STAGES[3] : STAGES[4];

  return (
    <div className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden bg-[#040b18]">
      {/* Full-Width Full-Viewport Uploaded Loading Video */}
      <video
        ref={videoRef}
        src="/loading-intro.mp4"
        autoPlay
        muted={muted}
        playsInline
        loop
        preload="auto"
        className="absolute inset-0 h-full w-full object-cover"
      />

      {/* Cinematic Top & Bottom Readability Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(4,11,24,0.58) 0%, rgba(4,11,24,0.12) 38%, rgba(4,11,24,0.22) 66%, rgba(4,11,24,0.92) 100%)',
        }}
      />

      {/* Top Controls: Brand + Sound + Skip */}
      <div className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-8">
        <BittuLogo compact />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = !muted;
              setMuted(next);
              if (videoRef.current) videoRef.current.muted = next;
            }}
            className="gta-glass flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 text-[11px] font-bold text-white hover:border-[#48D8FF]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-300" /> : <Volume2 className="h-3.5 w-3.5 text-[#48D8FF]" />}
            {muted ? 'SOUND OFF' : 'SOUND ON'}
          </button>
          <button
            type="button"
            onClick={finish}
            className="gta-glass flex items-center gap-1.5 rounded-full border border-[#48D8FF]/50 px-3.5 py-1.5 text-[11px] font-extrabold text-[#48D8FF] hover:bg-[#48D8FF] hover:text-[#071426]"
          >
            SKIP <FastForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom 0% -> 100% AAA Progress Bar */}
      <div className="relative z-10 w-full px-5 pb-7 sm:px-12 sm:pb-10">
        <div className="mb-2 flex items-end justify-between gap-3">
          <div>
            <p className="font-display text-lg font-bold tracking-wider text-white sm:text-2xl">
              {stageLabel}
            </p>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#48D8FF]">
              BITTU WORLD • OPEN WORLD CITY
            </p>
          </div>
          <span className="font-display text-3xl font-bold tabular-nums text-[#00C875] sm:text-5xl">
            {pct}%
          </span>
        </div>

        {/* Full-Width Glowing Progress Bar */}
        <div className="h-3 w-full overflow-hidden rounded-full border border-white/20 bg-slate-950/80 p-0.5 shadow-[0_0_24px_rgba(72,216,255,0.28)]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#287BFF] via-[#48D8FF] to-[#00C875] transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
