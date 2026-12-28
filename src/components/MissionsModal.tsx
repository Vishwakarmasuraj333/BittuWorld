import { CheckCircle2, Clock, Flag, X } from 'lucide-react';
import { MISSIONS } from '@/data/catalog';
import { MissionDef } from '@/types/world';
import { useCityStore } from '@/store/useCityStore';

interface MissionsModalProps {
  activeMissionId: string | null;
  onStart: (m: MissionDef) => void;
  onCancel: () => void;
  onClose: () => void;
}

export function MissionsModal({ activeMissionId, onStart, onCancel, onClose }: MissionsModalProps) {
  const completedMissionIds = useCityStore((s) => s.completedMissionIds);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="gta-glass max-h-[86vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-6">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="font-display text-3xl font-bold text-white">City Missions</h2>
            <p className="text-xs text-slate-400">Completed: {completedMissionIds.length} / {MISSIONS.length}</p>
          </div>
          <button type="button" onClick={onClose} className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {MISSIONS.map((m) => {
            const done = completedMissionIds.includes(m.id);
            const active = activeMissionId === m.id;
            return (
              <div key={m.id} className={`flex flex-col justify-between rounded-xl border p-4 ${active ? 'border-amber-400 bg-amber-400/10' : 'border-white/15 bg-slate-900/70'}`}>
                <div>
                  <div className="flex items-center justify-between">
                    <span className="rounded bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-300">{m.kind.replace('_', ' ')}</span>
                    <span className="font-display text-sm font-bold text-emerald-300">+${m.reward}</span>
                  </div>
                  <h3 className="font-display mt-2 flex items-center gap-1.5 text-xl font-bold text-white">
                    {done ? <CheckCircle2 className="h-4 w-4 text-emerald-400" /> : <Flag className="h-4 w-4 text-amber-400" />}
                    {m.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">{m.description}</p>
                  {m.timeLimit && (
                    <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-amber-200">
                      <Clock className="h-3.5 w-3.5" /> Time Limit: {m.timeLimit}s
                    </p>
                  )}
                </div>
                {active ? (
                  <button type="button" onClick={() => { onCancel(); onClose(); }} className="gta-btn mt-4 w-full rounded-lg py-2 text-xs font-bold text-rose-300">
                    Cancel Mission
                  </button>
                ) : (
                  <button type="button" onClick={() => { onStart(m); onClose(); }} className="gta-btn-accent mt-4 w-full rounded-lg py-2 text-xs font-extrabold">
                    {done ? 'REPLAY MISSION' : 'START MISSION'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
