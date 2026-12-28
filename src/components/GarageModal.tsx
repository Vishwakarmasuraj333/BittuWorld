import { useState } from 'react';
import { Check, Lock, Palette, Play, X } from 'lucide-react';
import { getVehicleById, isBikeCategory, VEHICLES } from '@/data/catalog';
import { useCityStore } from '@/store/useCityStore';
import { PaintFinish, VehicleCustomOptions } from '@/game/models/vehicleModels';
import { VehiclePreview3D } from '@/components/VehiclePreview3D';

interface GarageModalProps {
  onClose: () => void;
  onSpawn: (vehicleId: string, custom?: VehicleCustomOptions) => void;
}

const SWATCHES = ['#dc2626', '#1d4ed8', '#10b981', '#facc15', '#f97316', '#f8fafc', '#1e293b', '#7c3aed'];

export function GarageModal({ onClose, onSpawn }: GarageModalProps) {
  const { cash, ownedVehicleIds, selectedVehicleId, buyVehicle } = useCityStore();
  const [tab, setTab] = useState<'all' | 'supercars' | 'luxury' | 'suvs' | 'bikes'>('all');
  const [paintColor, setPaintColor] = useState<string | null>(null);
  const [finish, setFinish] = useState<PaintFinish>('metallic');
  const [previewId, setPreviewId] = useState<string>(selectedVehicleId);
  const previewSpec = getVehicleById(previewId);

  const carsCount = VEHICLES.filter((v) => !isBikeCategory(v.category)).length;
  const bikesCount = VEHICLES.filter((v) => isBikeCategory(v.category)).length;

  const list = VEHICLES.filter((v) => {
    if (tab === 'supercars') return v.category === 'supercar' || v.category === 'sports';
    if (tab === 'luxury') return v.category === 'sedan' || v.category === 'police' || v.category === 'taxi';
    if (tab === 'suvs') return v.category === 'suv' || v.category === 'offroad' || v.category === 'truck';
    if (tab === 'bikes') return isBikeCategory(v.category);
    return true;
  });

  const buildCustom = (): VehicleCustomOptions | undefined =>
    paintColor ? { paintColor, finish } : { finish };

  const handleAction = (id: string) => {
    const ok = buyVehicle(id);
    if (ok) {
      onSpawn(id, buildCustom());
      onClose();
    }
  };

  const handleTestDrive = (id: string) => {
    onSpawn(id, buildCustom());
    onClose();
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="gta-glass max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-2xl p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-3xl font-bold text-white">Luxury Showroom & Garage</h2>
            <p className="text-xs text-slate-400">
              Balance: <strong className="text-sky-300">${cash.toLocaleString()}</strong> • {carsCount} Cars, {bikesCount} Bikes & Sky Chopper at Beach Helipad.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', `All (${VEHICLES.length})`],
                ['supercars', 'Supercars'],
                ['luxury', 'Luxury'],
                ['suvs', 'SUVs'],
                ['bikes', `Bikes (${bikesCount})`],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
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

        {/* Live Interactive 3D Rotating Vehicle Showroom Turntable */}
        <div className="mb-4 grid gap-3 md:grid-cols-[1fr_240px]">
          <VehiclePreview3D vehicleId={previewId} paintColor={paintColor} finish={finish} />
          <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#091629]/85 p-3.5">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#48D8FF]">
                {previewSpec.category.replace('_', ' ')} • 3D Preview
              </span>
              <h3 className="font-display text-2xl font-bold text-white">{previewSpec.name}</h3>
              <p className="mt-1 text-[11px] leading-snug text-[#A9B8CC]">{previewSpec.description}</p>
            </div>
            <div className="mt-3 space-y-1 text-[10px] font-bold text-slate-300">
              <div className="flex justify-between">
                <span>Top Speed</span>
                <span className="text-[#48D8FF]">{Math.round(previewSpec.maxSpeed * 3.6)} km/h</span>
              </div>
              <div className="flex justify-between">
                <span>Acceleration</span>
                <span className="text-[#00C875]">{previewSpec.accel} m/s²</span>
              </div>
              <div className="flex justify-between">
                <span>Handling</span>
                <span className="text-amber-300">{previewSpec.handling.toFixed(1)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Live Paint & Finish Customization Bar */}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-slate-900/65 px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <Palette className="h-4 w-4 text-sky-400" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-300">Custom Paint:</span>
            <button
              type="button"
              onClick={() => setPaintColor(null)}
              className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                paintColor === null ? 'bg-sky-500 text-white' : 'bg-slate-800 text-slate-300'
              }`}
            >
              Stock
            </button>
            {SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setPaintColor(hex)}
                title={hex}
                className={`h-5 w-5 rounded-full border-2 transition ${
                  paintColor === hex ? 'scale-125 border-white shadow-[0_0_8px_rgba(56,189,248,0.85)]' : 'border-white/30'
                }`}
                style={{ background: hex }}
              />
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            {(['metallic', 'glossy', 'matte'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFinish(f)}
                className={`rounded-md px-2.5 py-1 text-[10px] font-bold uppercase ${
                  finish === f ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                }`}
              >
                {f}
              </button>
            ))}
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
                onMouseEnter={() => setPreviewId(v.id)}
                onClick={() => setPreviewId(v.id)}
                className={`flex cursor-pointer flex-col rounded-xl border p-4 transition hover:-translate-y-1 ${
                  previewId === v.id ? 'border-[#48D8FF] bg-[#48D8FF]/12' : active ? 'border-sky-400 bg-sky-400/10' : 'border-white/15 bg-slate-900/75 hover:border-sky-400/50'
                }`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                      {v.category.replace('_', ' ')}
                    </span>
                    <h3 className="font-display text-xl font-bold text-white">{v.name}</h3>
                  </div>
                  <span
                    className="h-5 w-5 rounded-full border border-white/50"
                    style={{ background: paintColor ?? v.color }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] leading-snug text-slate-400">{v.description}</p>
                <div className="mt-3 space-y-1.5 text-[10px] font-semibold text-slate-300">
                  <div>
                    <div className="mb-0.5 flex justify-between">
                      <span>Top Speed</span>
                      <span>{Math.round(v.maxSpeed * 3.6)} km/h</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-800">
                      <div className="h-full rounded-full bg-sky-400" style={{ width: `${Math.min(100, (v.maxSpeed / 64) * 100)}%` }} />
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
                <div className="mt-4 flex flex-col gap-1.5">
                  <button
                    type="button"
                    disabled={!owned && !canAfford}
                    onClick={() => handleAction(v.id)}
                    className={`flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold ${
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
                  {!owned && (
                    <button
                      type="button"
                      onClick={() => handleTestDrive(v.id)}
                      className="flex w-full items-center justify-center gap-1 rounded-lg border border-amber-300/35 bg-amber-400/10 py-1.5 text-[10px] font-bold text-amber-300 hover:bg-amber-400/20"
                    >
                      <Play className="h-3 w-3 fill-amber-300" /> FREE TEST DRIVE
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
