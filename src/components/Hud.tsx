import { useEffect, useRef } from 'react';
import { Car, CloudRain, DollarSign, Flag, Fuel, Map as MapIcon, Navigation, Pause, RotateCcw, Sun } from 'lucide-react';
import { LiveHudSnapshot } from '@/types/world';
import { CITY_POIS, ROAD_COORDS } from '@/data/catalog';
import { VirtualInputState } from '@/game/engine/CityEngine';

interface HudProps {
  hud: LiveHudSnapshot;
  showTouchControls: boolean;
  onPause: () => void;
  onOpenMap: () => void;
  onOpenGarage: () => void;
  onOpenMissions: () => void;
  onEnterExit: () => void;
  onResetVehicle: () => void;
  onVirtualInput: (state: Partial<VirtualInputState>) => void;
}

export function Hud({
  hud,
  showTouchControls,
  onPause,
  onOpenMap,
  onOpenGarage,
  onOpenMissions,
  onEnterExit,
  onResetVehicle,
  onVirtualInput,
}: HudProps) {
  const miniRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = miniRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const size = c.width;
    const half = size / 2;
    const scale = 0.52;

    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, size, size);

    const { playerX, playerZ, heading, vehicles, collectibles, activeTarget, waypoint } = hud.minimap;
    const toMap = (wx: number, wz: number) => ({
      x: half + (wx - playerX) * scale,
      y: half + (wz - playerZ) * scale,
    });

    // Roads
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 8;
    ROAD_COORDS.forEach((rc) => {
      const rx = half + (rc - playerX) * scale;
      const rz = half + (rc - playerZ) * scale;
      ctx.beginPath();
      ctx.moveTo(rx, 0);
      ctx.lineTo(rx, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, rz);
      ctx.lineTo(size, rz);
      ctx.stroke();
    });

    // POIs
    CITY_POIS.forEach((p) => {
      const pt = toMap(p.x, p.z);
      ctx.fillStyle = p.color;
      ctx.fillRect(pt.x - 3, pt.y - 3, 6, 6);
    });

    // Collectibles
    ctx.fillStyle = '#facc15';
    collectibles.forEach((co) => {
      const pt = toMap(co.x, co.z);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Vehicles
    vehicles.forEach((v) => {
      if (v.isCurrent) return;
      const pt = toMap(v.x, v.z);
      ctx.fillStyle = v.isTraffic ? '#64748b' : '#38bdf8';
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    });

    // Custom GPS waypoint
    if (waypoint) {
      const pt = toMap(waypoint.x, waypoint.z);
      const wx = Math.max(8, Math.min(size - 8, pt.x));
      const wy = Math.max(8, Math.min(size - 8, pt.y));
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(wx, wy, 5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mission beacon target
    if (activeTarget) {
      const pt = toMap(activeTarget.x, activeTarget.z);
      const clampedX = Math.max(8, Math.min(size - 8, pt.x));
      const clampedY = Math.max(8, Math.min(size - 8, pt.y));
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player arrow
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-heading);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 6);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [hud.minimap]);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-4"
      style={{
        paddingTop: 'max(0.75rem, var(--safe-top))',
        paddingBottom: 'max(0.75rem, var(--safe-bottom))',
      }}
    >
      {/* Top Row: Cash / Clock / Mission Tracker / Quick Icons */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-col gap-2">
          {/* Active Mission Box */}
          {hud.activeMission && (
            <div className="gta-glass max-w-xs rounded-xl border-l-4 border-l-amber-400 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-3">
                <span className="font-display text-sm font-bold uppercase tracking-wide text-amber-300">
                  {hud.activeMission.title}
                </span>
                {hud.activeMission.timeLeft !== null && (
                  <span className={`font-display text-sm font-bold tabular-nums ${hud.activeMission.timeLeft < 10 ? 'text-rose-400' : 'text-white'}`}>
                    {hud.activeMission.timeLeft}s
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-300">
                Checkpoint {hud.activeMission.step}/{hud.activeMission.totalSteps} •{' '}
                <span className="font-bold text-white">{hud.activeMission.distanceM}m</span> • Reward ${hud.activeMission.reward}
              </p>
            </div>
          )}

          {/* GPS Direction Compass Pill */}
          {hud.gpsLabel && hud.gpsDistanceM !== null && (
            <div className="gta-glass flex w-fit items-center gap-2 rounded-xl border border-sky-400/50 px-3 py-1.5 text-xs font-bold text-sky-200">
              <Navigation
                className="h-4 w-4 text-sky-400 transition-transform"
                style={{ transform: `rotate(${hud.gpsAngleDeg ?? 0}deg)` }}
              />
              <span>{hud.gpsLabel}</span>
              <span className="text-white tabular-nums">{hud.gpsDistanceM}m</span>
            </div>
          )}

          {/* Toast Notification */}
          {hud.toast && (
            <div
              key={hud.toast.id}
              className="gta-glass w-fit rounded-lg px-3 py-1.5 text-xs font-bold tracking-wide"
              style={{ color: hud.toast.color }}
            >
              {hud.toast.text}
            </div>
          )}
        </div>

        {/* Right Top: Cash, Weather/Time, Buttons */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-2">
            <div className="gta-glass flex items-center gap-1.5 rounded-xl px-3 py-1.5">
              <DollarSign className="h-4 w-4 text-emerald-400" />
              <span className="font-display text-xl font-bold tracking-wide text-emerald-300 tabular-nums">
                {hud.cash.toLocaleString()}
              </span>
            </div>

            <div className="gta-glass hidden items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200 sm:flex">
              {hud.weather === 'rain' ? <CloudRain className="h-3.5 w-3.5 text-sky-300" /> : <Sun className="h-3.5 w-3.5 text-amber-300" />}
              <span className="tabular-nums">{hud.timeLabel}</span>
              <span className="text-slate-500">•</span>
              <span className="uppercase">{hud.weather}</span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button type="button" onClick={onOpenMissions} title="Missions" className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg text-amber-300">
              <Flag className="h-4 w-4" />
            </button>
            <button type="button" onClick={onOpenGarage} title="Garage" className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg text-sky-300">
              <Car className="h-4 w-4" />
            </button>
            <button type="button" onClick={onOpenMap} title="City Map (M)" className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg text-white">
              <MapIcon className="h-4 w-4" />
            </button>
            <button type="button" onClick={onPause} title="Pause (Esc)" className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg text-white">
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mission Success / Failure Banner */}
      {hud.missionBanner && (
        <div className="flex flex-1 items-center justify-center">
          <div
            className={`gta-glass rounded-2xl border-2 px-8 py-4 text-center shadow-2xl ${
              hud.missionBanner.success ? 'border-emerald-400' : 'border-rose-400'
            }`}
          >
            <p className={`font-display text-3xl font-bold ${hud.missionBanner.success ? 'text-emerald-300' : 'text-rose-400'}`}>
              {hud.missionBanner.title}
            </p>
            <p className="mt-1 text-xs font-semibold text-slate-200">{hud.missionBanner.subtitle}</p>
          </div>
        </div>
      )}

      {/* Interaction Prompt Pill */}
      <div className="flex flex-1 items-end justify-center pb-6">
        {hud.promptText && (
          <div className="gta-glass rounded-full border border-amber-300/60 px-4 py-1.5 text-xs font-bold text-amber-200 shadow-lg">
            {hud.promptText}
          </div>
        )}
      </div>

      {/* Bottom Row: Minimap + Health/Stamina | Speedometer + Gear */}
      <div className="flex items-end justify-between gap-3">
        {/* Minimap + Bars */}
        <div className="flex flex-col gap-1.5">
          <div className="gta-glass overflow-hidden rounded-xl border-2 border-slate-400/40 p-1">
            <canvas ref={miniRef} width={136} height={136} className="h-28 w-28 rounded-lg sm:h-32 sm:w-32" />
            <div className="mt-1 flex justify-between px-1 text-[10px] font-bold text-slate-300">
              <span className="truncate">{hud.district}</span>
              <span className="text-amber-300">{hud.collectiblesFound}/{hud.collectiblesTotal}</span>
            </div>
            <div className="mt-1 grid grid-cols-2 gap-1 px-1 pb-0.5">
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-emerald-400 transition-all" style={{ width: `${hud.health}%` }} />
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-sky-400 transition-all" style={{ width: `${hud.stamina}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Speedometer & Gear (when driving) */}
        {hud.inVehicle ? (
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={onResetVehicle}
              className="pointer-events-auto gta-btn flex h-10 w-10 items-center justify-center rounded-xl text-slate-200"
              title="Reset Vehicle (R)"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <div className="gta-glass flex min-w-[148px] flex-col rounded-2xl px-4 py-2.5 text-right">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                <span>{hud.vehicleName}</span>
                <span>{hud.cameraLabel} Cam (C)</span>
              </div>
              <div className="mt-0.5 flex items-baseline justify-end gap-2">
                <span className="font-display text-4xl font-bold leading-none text-white tabular-nums">
                  {hud.speedKmh}
                </span>
                <div className="flex flex-col items-center">
                  <span className="font-display text-sm font-bold leading-none text-amber-300">G{hud.gear}</span>
                  <span className="text-[9px] font-bold text-slate-400">KM/H</span>
                </div>
              </div>
              <div className="mt-1.5 space-y-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-bold text-slate-400">HP</span>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all ${hud.vehicleHealth < 40 ? 'bg-rose-500' : 'bg-emerald-400'}`}
                      style={{ width: `${hud.vehicleHealth}%` }}
                    />
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <Fuel className="h-3 w-3 text-sky-400" />
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all ${hud.vehicleFuel < 20 ? 'bg-rose-500' : 'bg-sky-400'}`}
                      style={{ width: `${hud.vehicleFuel}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="gta-glass hidden rounded-xl px-3 py-1.5 text-[11px] font-semibold text-slate-300 sm:block">
            WASD Move • Shift Sprint • Space Jump • E Enter Car • M Map
          </div>
        )}
      </div>

      {/* Optional Mobile Touch Controls */}
      {showTouchControls && (
        <div className="pointer-events-auto fixed bottom-36 left-4 right-4 flex items-end justify-between">
          <div className="flex gap-2">
            <button
              type="button"
              onPointerDown={() => onVirtualInput({ moveX: -1 })}
              onPointerUp={() => onVirtualInput({ moveX: 0 })}
              onPointerLeave={() => onVirtualInput({ moveX: 0 })}
              className="gta-glass flex h-12 w-12 items-center justify-center rounded-xl text-lg font-bold"
            >
              ◀
            </button>
            <button
              type="button"
              onPointerDown={() => onVirtualInput({ moveX: 1 })}
              onPointerUp={() => onVirtualInput({ moveX: 0 })}
              onPointerLeave={() => onVirtualInput({ moveX: 0 })}
              className="gta-glass flex h-12 w-12 items-center justify-center rounded-xl text-lg font-bold"
            >
              ▶
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onEnterExit}
              className="gta-btn-accent flex h-12 w-12 items-center justify-center rounded-xl text-xs font-extrabold"
            >
              {hud.inVehicle ? 'EXIT' : 'CAR'}
            </button>
            <button
              type="button"
              onPointerDown={() => onVirtualInput({ moveY: -1, handbrake: hud.inVehicle })}
              onPointerUp={() => onVirtualInput({ moveY: 0, handbrake: false })}
              onPointerLeave={() => onVirtualInput({ moveY: 0, handbrake: false })}
              className="gta-glass flex h-12 w-12 items-center justify-center rounded-xl text-xs font-bold text-rose-300"
            >
              BRK
            </button>
            <button
              type="button"
              onPointerDown={() => onVirtualInput({ moveY: 1, sprint: !hud.inVehicle })}
              onPointerUp={() => onVirtualInput({ moveY: 0, sprint: false })}
              onPointerLeave={() => onVirtualInput({ moveY: 0, sprint: false })}
              className="gta-glass flex h-12 w-14 items-center justify-center rounded-xl text-xs font-bold text-emerald-300"
            >
              GAS
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
