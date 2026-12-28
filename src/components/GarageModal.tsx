import { useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import { isBikeCategory, VEHICLES } from '@/data/catalog';
import { useCityStore } from '@/store/useCityStore';

interface GarageModalProps {
  onClose: () => void;
  onSpawn: (vehicleId: string) => void;
}

export function GarageModal({ onClose, onSpawn }: GarageModalProps) {
  const { cash, ownedVehicleIds, selectedVehicleId, buyVehicle } = useCityStore();
  const [tab, setTab] = useState<'all' | 'cars' | 'bikes'>('all');

  const list = VEHICLES.filter((v) => {
    if (tab === 'cars') return !isBikeCategory(v.category);
    if (tab === 'bikes') return isBikeCategory(v.category);
    return true;
  });

  const handleAction = (id: string) => {
    const ok = buyVehicle(id);
    if (ok) {
      onSpawn(id);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/78 p-4 backdrop-blur-sm">
      <div className="gta-glass max-h-[88vh] w-full max-w-4xl overflow-y-auto rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl font-bold text-white">Vehicle Garage</h2>
            <p className="text-xs text-slate-400">
              Balance: <strong className="text-sky-300">${cash.toLocaleString()}</strong> • Select any owned car or bike to drive immediately.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(
              [
                ['all', `All (${VEHICLES.length})`],
                ['cars', 'Cars (8)'],
                ['bikes', 'Bikes (5)'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  tab === k ? 'bg-sky-500 text-white shadow' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {label}
              </button>
            ))}
            <button type="button" onClick={onClose} className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((v) => {
            const owned = ownedVehicleIds.includes(v.id);
            const active = selectedVehicleId === v.id;
            const canAfford = cash >= v.price;
            return (
              <div
                key={v.id}
                className={`flex flex-col rounded-xl border p-4 transition hover:-translate-y-1 ${
                  active ? 'border-sky-400 bg-sky-400/10' : 'border-white/15 bg-slate-900/75 hover:border-sky-400/50'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      {v.category.replace('_', ' ')}
                    </span>
                    <h3 className="font-display text-xl font-bold text-white">{v.name}</h3>
                  </div>
                  <span className="h-5 w-5 rounded-full border border-white/50" style={{ background: v.color }} />
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{v.description}</p>
                <div className="mt-3 space-y-1.5 text-[10px] font-semibold text-slate-300">
                  <div>
                    <div className="mb-0.5 flex justify-between">
                      <span>Top Speed</span>
                      <span>{Math.round(v.maxSpeed * 3.6)} km/h</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-sky-400" style={{ width: `${Math.min(100, (v.maxSpeed / 56) * 100)}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="mb-0.5 flex justify-between">
                      <span>Handling</span>
                      <span>{v.handling.toFixed(1)}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-cyan-300" style={{ width: `${Math.min(100, (v.handling / 4.2) * 100)}%` }} />
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={!owned && !canAfford}
                  onClick={() => handleAction(v.id)}
                  className={`mt-4 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold ${
                    owned
                      ? 'gta-btn-accent'
                      : canAfford
                        ? 'gta-btn text-sky-300'
                        : 'cursor-not-allowed bg-slate-800 text-slate-500'
                  }`}
                >
                  {owned ? (
                    <>
                      <Check className="h-3.5 w-3.5" /> {active ? 'DRIVE NOW' : 'SELECT & DRIVE'}
                    </>
                  ) : (
                    <>
                      <Lock className="h-3.5 w-3.5" /> BUY ${v.price.toLocaleString()}
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
