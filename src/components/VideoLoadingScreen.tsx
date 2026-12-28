import { useEffect, useRef, useState } from 'react';
import { FastForward, Volume2, VolumeX } from 'lucide-react';
import { BittuLogo } from '@/components/BittuLogo';

interface VideoLoadingScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

export function VideoLoadingScreen({ onComplete, durationMs = 5000 }: VideoLoadingScreenProps) {
  const [pct, setPct] = useState(0);
  const [muted, setMuted] = useState(true);
  const [skipVideo] = useState(() => {
    if (typeof window === 'undefined') return false;
    const net = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    return Boolean(reduced || (net && (net.saveData || /2g|3g/.test(net.effectiveType || ''))));
  });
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

  return (
    <div className="fixed inset-0 z-[70] flex flex-col justify-between overflow-hidden bg-[#040b18]">
      {/* Full-Width Full-Viewport Loading Video (respects Data-Saver / Reduced-Motion / 2G-3G!) */}
      {!skipVideo && (
        <video
          ref={videoRef}
          src="/loading-intro.mp4"
          autoPlay
          muted={muted}
          playsInline
          loop
          disablePictureInPicture
          preload="auto"
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}

      {/* Subtle Cinematic Vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(4,11,24,0.45) 0%, rgba(4,11,24,0.12) 40%, rgba(4,11,24,0.22) 68%, rgba(4,11,24,0.88) 100%)',
        }}
      />

      {/* Top Bar: Minimal Logo + Sound & Skip */}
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
            aria-label={muted ? 'Unmute' : 'Mute'}
            className="gta-glass flex h-9 w-9 items-center justify-center rounded-full border border-white/20 text-white hover:border-[#48D8FF]"
          >
            {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4 text-[#48D8FF]" />}
          </button>
          <button
            type="button"
            onClick={finish}
            className="gta-glass flex items-center gap-1.5 rounded-full border border-[#48D8FF]/55 px-3.5 py-1.5 text-[11px] font-extrabold text-[#48D8FF] hover:bg-[#48D8FF] hover:text-[#071426]"
          >
            SKIP <FastForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom Clean Cinematic Welcome Title + 0% -> 100% Bar */}
      <div className="relative z-10 w-full px-5 pb-7 sm:px-12 sm:pb-10">
        <div className="bittu-rise mb-3 flex items-end justify-between gap-4">
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.38em] text-[#48D8FF] drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:text-xs">
              WELCOME TO
            </p>
            <h1
              className="font-display text-4xl font-black tracking-wider text-white sm:text-6xl"
              style={{
                textShadow: '0 6px 28px rgba(0,0,0,0.85), 0 0 24px rgba(72,216,255,0.45)',
              }}
            >
              BITTU <span className="bg-gradient-to-r from-[#48D8FF] to-[#00C875] bg-clip-text text-transparent">WORLD</span>
            </h1>
          </div>
          <span className="font-display text-3xl font-bold tabular-nums text-[#00C875] drop-shadow-[0_4px_16px_rgba(0,0,0,0.85)] sm:text-5xl">
            {pct}%
          </span>
        </div>

        <div className="h-2.5 w-full overflow-hidden rounded-full border border-white/20 bg-slate-950/75 p-0.5 shadow-[0_0_24px_rgba(72,216,255,0.3)]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#287BFF] via-[#48D8FF] to-[#00C875] transition-[width] duration-75"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>
    </div>
  );
}
