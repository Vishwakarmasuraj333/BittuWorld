import { useState } from 'react';
import { Cloud, CloudFog, CloudRain, Moon, Navigation, Sun, Sunrise, X } from 'lucide-react';
import { CITY_POIS, CITY_SIZE, ROAD_COORDS } from '@/data/catalog';
import { MinimapSnapshot, WeatherType } from '@/types/world';

interface MapModalProps {
  minimap: MinimapSnapshot;
  timeOfDay: number;
  weather: WeatherType;
  onSetWaypoint: (x: number, z: number) => void;
  onClearWaypoint: () => void;
  onTeleport: (x: number, z: number, label: string) => void;
  onSetTimePreset: (hour: number) => void;
  onSetWeather: (weather: WeatherType) => void;
  onClose: () => void;
}

export function MapModal({
  minimap,
  timeOfDay,
  weather,
  onSetWaypoint,
  onClearWaypoint,
  onTeleport,
  onSetTimePreset,
  onSetWeather,
  onClose,
}: MapModalProps) {
  const [selectedPoiId, setSelectedPoiId] = useState<string>(CITY_POIS[0].id);
  const selectedPoi = CITY_POIS.find((p) => p.id === selectedPoiId) ?? CITY_POIS[0];

  const size = 460;
  const toMap = (v: number) => ((v + CITY_SIZE / 2) / CITY_SIZE) * size;
  const toWorld = (px: number) => (px / size) * CITY_SIZE - CITY_SIZE / 2;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * size;
    const sy = ((e.clientY - rect.top) / rect.height) * size;
    onSetWaypoint(Math.round(toWorld(sx)), Math.round(toWorld(sy)));
  };

  const activeTime = timeOfDay >= 6 && timeOfDay < 16 ? 'day' : timeOfDay >= 16 && timeOfDay < 20 ? 'sunset' : 'night';

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/84 p-3 backdrop-blur-sm sm:p-4">
      <div className="gta-glass flex max-h-[94vh] w-full max-w-3xl flex-col gap-3 overflow-y-auto rounded-2xl p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-bold text-white">World Map &amp; Weather</h2>
          <div className="flex items-center gap-2">
            {minimap.waypoint && (
              <button
                type="button"
                onClick={onClearWaypoint}
                className="gta-btn rounded-lg px-2.5 py-1.5 text-[11px] font-bold text-rose-300"
              >
                Clear GPS
              </button>
            )}
            <button type="button" onClick={onClose} className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg">
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Separate 1-Click Time (Day / Sunset / Night) & Mausam (Sunny / Cloudy / Rain / Fog) Bars */}
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-2">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-[#48D8FF]">Time Mode</p>
            <div className="grid grid-cols-3 gap-1.5">
              {([
                ['day', 'Day', 13.5, Sun],
                ['sunset', 'Sunset', 17.65, Sunrise],
                ['night', 'Night', 22.5, Moon],
              ] as const).map(([key, label, hr, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSetTimePreset(hr)}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-bold uppercase transition ${
                    activeTime === key
                      ? 'bg-[#48D8FF] text-[#071426]'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-slate-900/70 p-2">
            <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">Weather / Mausam</p>
            <div className="grid grid-cols-4 gap-1">
              {([
                ['sunny', 'Sun', Sun],
                ['cloudy', 'Cloud', Cloud],
                ['rain', 'Rain', CloudRain],
                ['fog', 'Fog', CloudFog],
              ] as const).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onSetWeather(key)}
                  className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[10px] font-bold uppercase transition ${
                    weather === key
                      ? 'bg-amber-300 text-[#071426]'
                      : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Icon className="h-3 w-3" /> {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Main Interactive Map + Selected Location Panel */}
        <div className="grid gap-3 md:grid-cols-[1fr_220px]">
          <div className="overflow-hidden rounded-xl border-2 border-sky-500/40 bg-slate-900">
            <svg viewBox={`0 0 ${size} ${size}`} onClick={handleClick} className="h-auto w-full cursor-crosshair">
              <rect width={size} height={size} fill="#1e293b" />
              <rect x={0} y={0} width={toMap(-146)} height={toMap(148)} fill="#365314" opacity={0.55} />
              <rect x={toMap(146)} y={0} width={size - toMap(146)} height={toMap(148)} fill="#334155" opacity={0.75} />
              <rect x={0} y={toMap(146)} width={size} height={38} fill="#d6b989" />
              <rect x={0} y={toMap(182)} width={size} height={90} fill="#0284c7" />
              <rect x={toMap(-34)} y={toMap(-34)} width={toMap(34) - toMap(-34)} height={toMap(34) - toMap(-34)} fill="#15803d" rx={6} />
              {ROAD_COORDS.map((rc) => (
                <g key={rc}>
                  <line x1={toMap(rc)} y1={0} x2={toMap(rc)} y2={toMap(148)} stroke="#475569" strokeWidth={14} />
                  <line x1={0} y1={toMap(rc)} x2={size} y2={toMap(rc)} stroke="#475569" strokeWidth={14} />
                </g>
              ))}
              {CITY_POIS.map((p) => {
                const isSel = p.id === selectedPoiId;
                return (
                  <g
                    key={p.id}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      setSelectedPoiId(p.id);
                    }}
                    className="cursor-pointer"
                  >
                    {isSel && <circle cx={toMap(p.x)} cy={toMap(p.z)} r={13} fill="none" stroke="#ffffff" strokeWidth={2.5} />}
                    <circle cx={toMap(p.x)} cy={toMap(p.z)} r={isSel ? 8.5 : 7} fill={p.color} stroke="#0f172a" strokeWidth={2} />
                    <text x={toMap(p.x)} y={toMap(p.z) - 12} textAnchor="middle" fill={isSel ? '#48D8FF' : '#ffffff'} fontSize={11} fontWeight={700}>
                      {p.label}
                    </text>
                  </g>
                );
              })}
              {minimap.collectibles.map((c, i) => (
                <circle key={i} cx={toMap(c.x)} cy={toMap(c.z)} r={4} fill="#facc15" />
              ))}
              {minimap.vehicles.filter((v) => !v.isTraffic).map((v, i) => (
                <rect key={i} x={toMap(v.x) - 4} y={toMap(v.z) - 4} width={8} height={8} fill="#38bdf8" rx={2} />
              ))}
              {minimap.police.map((p, i) => (
                <circle key={`pol-${i}`} cx={toMap(p.x)} cy={toMap(p.z)} r={5.5} fill={p.chasing ? '#ef4444' : '#60a5fa'} stroke="#ffffff" strokeWidth={1.5} />
              ))}
              {minimap.waypoint && (
                <g>
                  <circle cx={toMap(minimap.waypoint.x)} cy={toMap(minimap.waypoint.z)} r={11} fill="none" stroke="#38bdf8" strokeWidth={3} />
                  <circle cx={toMap(minimap.waypoint.x)} cy={toMap(minimap.waypoint.z)} r={4} fill="#38bdf8" />
                </g>
              )}
              {minimap.activeTarget && (
                <circle cx={toMap(minimap.activeTarget.x)} cy={toMap(minimap.activeTarget.z)} r={13} fill="none" stroke="#facc15" strokeWidth={3} />
              )}
              <circle cx={toMap(minimap.playerX)} cy={toMap(minimap.playerZ)} r={7} fill="#ffffff" stroke="#ef4444" strokeWidth={2.5} />
            </svg>
          </div>

          {/* Selected Map Location Selector */}
          <div className="flex flex-col gap-2 rounded-xl border border-white/10 bg-slate-900/75 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#48D8FF]">Select Location</p>
            <div className="flex max-h-56 flex-col gap-1 overflow-y-auto pr-1">
              {CITY_POIS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPoiId(p.id)}
                  className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-bold transition ${
                    p.id === selectedPoiId
                      ? 'bg-[#48D8FF]/20 text-white ring-1 ring-[#48D8FF]'
                      : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                  <span className="truncate">{p.label}</span>
                </button>
              ))}
            </div>

            <div className="mt-auto space-y-1.5 border-t border-white/10 pt-2">
              <p className="truncate text-xs font-extrabold text-white">{selectedPoi.label}</p>
              <button
                type="button"
                onClick={() => onTeleport(selectedPoi.x, selectedPoi.z, selectedPoi.label)}
                className="gta-btn-accent flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold"
              >
                <Navigation className="h-3.5 w-3.5" /> TRAVEL HERE
              </button>
              <button
                type="button"
                onClick={() => onSetWaypoint(selectedPoi.x, selectedPoi.z)}
                className="gta-btn w-full rounded-lg py-1.5 text-[11px] font-bold text-[#48D8FF]"
              >
                SET GPS MARKER
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
