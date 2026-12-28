import { Car, Flag, LogOut, Map as MapIcon, Play, Settings, User } from 'lucide-react';

interface MainMenuProps {
  hasSave: boolean;
  cash: number;
  completedCount: number;
  totalMissions: number;
  onStart: () => void;
  onContinue: () => void;
  onGarage: () => void;
  onMissions: () => void;
  onMap: () => void;
  onCharacters: () => void;
  onSettings: () => void;
}

export function MainMenu({
  hasSave,
  cash,
  completedCount,
  totalMissions,
  onStart,
  onContinue,
  onGarage,
  onMissions,
  onMap,
  onCharacters,
  onSettings,
}: MainMenuProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-start bg-gradient-to-r from-slate-950/92 via-slate-950/60 to-transparent p-6 sm:p-14">
      <div className="w-full max-w-md space-y-6">
        <div>
          <span className="inline-block rounded-full border border-sky-400/50 bg-sky-400/15 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-sky-300">
            Open World 3D
          </span>
          <h1 className="font-display mt-3 text-6xl font-bold leading-none tracking-tight text-white sm:text-7xl">
            CITY LIFE <span className="text-sky-400">3D</span>
          </h1>
          <p className="mt-3 text-sm text-slate-300">
            Explore a living open-world city, drive sports cars, police cruisers, taxis & superbikes, obey live traffic signals, set GPS waypoints, and complete missions.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={hasSave ? onContinue : onStart}
            className="gta-btn-accent flex w-full items-center justify-center gap-2 rounded-xl py-3.5 font-display text-xl font-bold tracking-wider"
          >
            <Play className="h-5 w-5 fill-white" />
            {hasSave ? 'CONTINUE' : 'PLAY GAME'}
          </button>

          {hasSave && (
            <button
              type="button"
              onClick={onStart}
              className="gta-btn flex w-full items-center justify-center gap-2 rounded-xl py-2.5 font-display text-base font-bold tracking-wider text-white"
            >
              <Play className="h-4 w-4 text-sky-300" />
              PLAY GAME (NEW)
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button type="button" onClick={onGarage} className="gta-btn flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-slate-100">
              <Car className="h-4 w-4 text-sky-400" />
              Garage (13)
            </button>
            <button type="button" onClick={onMissions} className="gta-btn flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-slate-100">
              <Flag className="h-4 w-4 text-amber-400" />
              Missions ({completedCount}/{totalMissions})
            </button>
            <button type="button" onClick={onMap} className="gta-btn flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-slate-100">
              <MapIcon className="h-4 w-4 text-cyan-400" />
              World Map
            </button>
            <button type="button" onClick={onCharacters} className="gta-btn flex items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold text-slate-100">
              <User className="h-4 w-4 text-emerald-400" />
              Characters
            </button>
            <button type="button" onClick={onSettings} className="gta-btn flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold text-slate-100">
              <Settings className="h-4 w-4 text-slate-300" />
              Settings
            </button>
            <button
              type="button"
              onClick={() => {
                window.location.href = 'http://localhost:5173';
              }}
              className="gta-btn flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-bold text-slate-300"
            >
              <LogOut className="h-4 w-4 text-rose-400" />
              Exit
            </button>
          </div>
        </div>

        <div className="flex items-center gap-4 text-xs font-semibold text-slate-400">
          <span>Cash: <strong className="text-sky-300">${cash.toLocaleString()}</strong></span>
          <span>•</span>
          <span>8 Cars</span>
          <span>•</span>
          <span>5 Bikes</span>
          <span>•</span>
          <span>8 Missions</span>
        </div>
      </div>
    </div>
  );
}
