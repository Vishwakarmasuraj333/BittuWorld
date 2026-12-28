import { Car, Flag, Home, Play, RotateCcw, Save, Settings } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onSave: () => void;
  onGarage: () => void;
  onMissions: () => void;
  onSettings: () => void;
  onRespawn: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  onResume,
  onSave,
  onGarage,
  onMissions,
  onSettings,
  onRespawn,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="gta-glass w-full max-w-sm rounded-2xl p-6 text-white">
        <h2 className="font-display mb-5 text-center text-4xl font-bold tracking-wide text-amber-400">PAUSED</h2>
        <div className="flex flex-col gap-2.5">
          <button type="button" onClick={onResume} className="gta-btn-accent flex w-full items-center justify-center gap-2 rounded-xl py-3 font-display text-lg font-bold">
            <Play className="h-5 w-5 fill-slate-950" /> RESUME
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" onClick={onGarage} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold">
              <Car className="h-4 w-4 text-sky-400" /> Garage
            </button>
            <button type="button" onClick={onMissions} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold">
              <Flag className="h-4 w-4 text-amber-400" /> Missions
            </button>
            <button type="button" onClick={onSave} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold">
              <Save className="h-4 w-4 text-emerald-400" /> Save Game
            </button>
            <button type="button" onClick={onRespawn} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold">
              <RotateCcw className="h-4 w-4 text-slate-300" /> Respawn
            </button>
          </div>
          <button type="button" onClick={onSettings} className="gta-btn flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold">
            <Settings className="h-4 w-4" /> Settings & Weather
          </button>
          <button type="button" onClick={onMainMenu} className="gta-btn flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold text-slate-300">
            <Home className="h-4 w-4" /> Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
