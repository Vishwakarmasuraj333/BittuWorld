import { X } from 'lucide-react';
import { CITY_POIS, CITY_SIZE, ROAD_COORDS } from '@/data/catalog';
import { MinimapSnapshot } from '@/types/world';

interface MapModalProps {
  minimap: MinimapSnapshot;
  onSetWaypoint: (x: number, z: number) => void;
  onClearWaypoint: () => void;
  onClose: () => void;
}

export function MapModal({ minimap, onSetWaypoint, onClearWaypoint, onClose }: MapModalProps) {
  const size = 460;
  const toMap = (v: number) => ((v + CITY_SIZE / 2) / CITY_SIZE) * size;
  const toWorld = (px: number) => (px / size) * CITY_SIZE - CITY_SIZE / 2;

  const handleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * size;
    const sy = ((e.clientY - rect.top) / rect.height) * size;
    onSetWaypoint(Math.round(toWorld(sx)), Math.round(toWorld(sy)));
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/82 p-4 backdrop-blur-sm">
      <div className="gta-glass w-full max-w-xl rounded-2xl p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-bold text-white">Interactive World Map</h2>
            <p className="text-xs text-slate-400">Click anywhere on the map to set a cyan GPS waypoint!</p>
          </div>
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

        <div className="overflow-hidden rounded-xl border-2 border-sky-500/40 bg-slate-900">
          <svg viewBox={`0 0 ${size} ${size}`} onClick={handleClick} className="h-auto w-full cursor-crosshair">
            <rect width={size} height={size} fill="#1e293b" />
            {/* Countryside & Industrial Wings */}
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
            {CITY_POIS.map((p) => (
              <g key={p.id}>
                <circle cx={toMap(p.x)} cy={toMap(p.z)} r={7} fill={p.color} stroke="#0f172a" strokeWidth={2} />
                <text x={toMap(p.x)} y={toMap(p.z) - 11} textAnchor="middle" fill="#ffffff" fontSize={11} fontWeight={700}>
                  {p.label}
                </text>
              </g>
            ))}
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
      </div>
    </div>
  );
}
