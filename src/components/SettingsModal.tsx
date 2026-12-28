import { Volume2, VolumeX, X } from 'lucide-react';
import { CitySettings, WeatherType } from '@/types/world';
import { useCityStore } from '@/store/useCityStore';

interface SettingsModalProps {
  onClose: () => void;
  onApply: (next: CitySettings) => void;
}

const WEATHERS: WeatherType[] = ['sunny', 'cloudy', 'rain', 'fog'];

export function SettingsModal({ onClose, onApply }: SettingsModalProps) {
  const { settings, updateSettings } = useCityStore();

  const patch = (p: Partial<CitySettings>) => {
    updateSettings(p);
    onApply({ ...settings, ...p });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="gta-glass w-full max-w-md rounded-2xl p-6 text-white">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-3xl font-bold">Settings & World</h2>
          <button type="button" onClick={onClose} className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 text-sm">
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300">Weather</p>
            <div className="grid grid-cols-4 gap-2">
              {WEATHERS.map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => patch({ weather: w })}
                  className={`rounded-lg py-2 text-xs font-bold uppercase ${settings.weather === w ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex justify-between text-xs font-bold text-slate-300">
              <span>Time of Day</span>
              <span>{Math.floor(settings.timeOfDay)}:00</span>
            </div>
            <div className="mb-2 grid grid-cols-5 gap-1.5">
              {(
                [
                  ['Rise', 6.2],
                  ['Morn', 9.5],
                  ['Day', 13.5],
                  ['Sun', 17.65],
                  ['Night', 22.5],
                ] as const
              ).map(([label, val]) => (
                <button
                  key={label}
                  type="button"
                  onClick={() => patch({ timeOfDay: val, autoDayNight: false })}
                  className="rounded-md bg-slate-800 py-1 text-[10px] font-bold uppercase text-slate-200 hover:bg-amber-400 hover:text-slate-950"
                >
                  {label}
                </button>
              ))}
            </div>
            <input
              type="range"
              min={0}
              max={23.9}
              step={0.2}
              value={settings.timeOfDay}
              onChange={(e) => patch({ timeOfDay: Number(e.target.value), autoDayNight: false })}
              className="w-full accent-amber-400"
            />
            <label className="mt-2 flex cursor-pointer items-center justify-between text-xs text-slate-300">
              <span>Auto Day / Night Cycle</span>
              <input
                type="checkbox"
                checked={settings.autoDayNight}
                onChange={(e) => patch({ autoDayNight: e.target.checked })}
                className="h-4 w-4 accent-amber-400"
              />
            </label>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Audio</span>
              <button
                type="button"
                onClick={() => patch({ muted: !settings.muted })}
                className="flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs font-bold"
              >
                {settings.muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
                {settings.muted ? 'Muted' : 'On'}
              </button>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => patch({ sfxVolume: Number(e.target.value) })}
              className="w-full accent-amber-400"
            />
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-300">Graphics Quality</p>
            <div className="grid grid-cols-4 gap-2">
              {(['low', 'medium', 'high', 'ultra'] as const).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => patch({ quality: q })}
                  className={`rounded-lg py-2 text-xs font-bold uppercase ${settings.quality === q ? 'bg-sky-500 text-white' : 'bg-slate-800 text-slate-300'}`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-slate-300">
            <span>Show Mobile Touch Controls</span>
            <input
              type="checkbox"
              checked={settings.showTouchControls}
              onChange={(e) => patch({ showTouchControls: e.target.checked })}
              className="h-4 w-4 accent-sky-400"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between text-xs font-semibold text-slate-300">
            <span>Reduced Motion</span>
            <input
              type="checkbox"
              checked={Boolean(settings.reducedMotion)}
              onChange={(e) => patch({ reducedMotion: e.target.checked })}
              className="h-4 w-4 accent-sky-400"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
