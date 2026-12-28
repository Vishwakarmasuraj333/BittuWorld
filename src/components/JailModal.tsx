import { ShieldAlert } from 'lucide-react';
import { JailState } from '@/types/world';

interface JailModalProps {
  jail: JailState;
  arrestCount: number;
  onReleaseNow: () => void;
}

export function JailModal({ jail, arrestCount, onReleaseNow }: JailModalProps) {
  const pct = Math.max(0, Math.min(100, ((jail.totalSec - jail.remainingSec) / Math.max(1, jail.totalSec)) * 100));
  const done = jail.remainingSec <= 0;

  return (
    <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-sm">
      <div className="gta-glass w-full max-w-md rounded-2xl border-2 border-blue-500/70 p-7 text-center shadow-2xl">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-blue-400/60 bg-blue-500/20 text-blue-300">
          <ShieldAlert className="h-7 w-7" />
        </div>
        <h2 className="font-display mt-3 text-4xl font-bold tracking-widest text-rose-400">
          {done ? 'RELEASED' : 'ARRESTED & BOOKED'}
        </h2>
        <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-blue-300">
          Metro Police Station • Holding Cell #2
        </p>

        <div className="mt-4 space-y-1.5 rounded-xl border border-white/10 bg-slate-900/80 p-3.5 text-left text-xs text-slate-200">
          <div className="flex justify-between">
            <span className="text-slate-400">Charge</span>
            <strong className="text-amber-300">{jail.crime}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Wanted Level</span>
            <strong className="text-rose-400">{'★'.repeat(Math.max(1, jail.wantedLevel))}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Fine Deducted</span>
            <strong className="text-rose-300">${jail.fine.toLocaleString()}</strong>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Total Records</span>
            <strong className="text-slate-100">{arrestCount}</strong>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-1 flex justify-between text-[11px] font-bold text-slate-300">
            <span>Sentence Progress</span>
            <span className="tabular-nums text-sky-300">{Math.max(0, Math.ceil(jail.remainingSec))}s</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-sky-400 transition-all" style={{ width: `${pct}%` }} />
          </div>
        </div>

        <button
          type="button"
          onClick={onReleaseNow}
          className={`mt-5 w-full rounded-xl py-3 font-display text-lg font-bold tracking-wider ${
            done ? 'gta-btn-accent' : 'gta-btn text-slate-200'
          }`}
        >
          {done ? 'WALK FREE' : 'PAY BAIL ($150) & LEAVE'}
        </button>
      </div>
    </div>
  );
}
