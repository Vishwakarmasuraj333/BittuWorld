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
  onRespawn: () => void;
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
  onRespawn,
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

    const { playerX, playerZ, heading, vehicles, police, collectibles, activeTarget, waypoint } = hud.minimap;
    const toMap = (wx: number, wz: number) => ({
      x: half + (wx - playerX) * scale,
      y: half + (wz - playerZ) * scale,
    });

    // Clip to crisp circular radar!
    ctx.save();
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.clip();

    // Dark coastal terrain base
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, size, size);

    // Beach sand & Ocean shoreline south of z = 148 / 202
    const sandPt = toMap(0, 148);
    if (sandPt.y < size) {
      ctx.fillStyle = '#9c7e4e';
      ctx.fillRect(0, sandPt.y, size, size - sandPt.y);
    }
    const seaPt = toMap(0, 202);
    if (seaPt.y < size) {
      ctx.fillStyle = '#0c4a6e';
      ctx.fillRect(0, seaPt.y, size, size - seaPt.y);
    }

    // Central Park green patch
    const parkTL = toMap(-33, -33);
    ctx.fillStyle = '#1d5e3a';
    ctx.fillRect(parkTL.x, parkTL.y, 66 * scale, 66 * scale);

    // Roads
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 8.5;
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
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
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
      ctx.fillStyle = v.isTraffic ? '#94a3b8' : '#38bdf8';
      ctx.fillRect(pt.x - 2, pt.y - 2, 4, 4);
    });

    // Police Patrols (flashing red/blue dots on minimap!)
    const pFlash = Math.floor(performance.now() / 220) % 2 === 0;
    police.forEach((p) => {
      const pt = toMap(p.x, p.z);
      ctx.fillStyle = p.chasing ? (pFlash ? '#ef4444' : '#38bdf8') : '#60a5fa';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, p.chasing ? 3.8 : 2.8, 0, Math.PI * 2);
      ctx.fill();
    });

    // Custom GPS waypoint & route guide line
    if (waypoint) {
      const pt = toMap(waypoint.x, waypoint.z);
      const dx = pt.x - half;
      const dy = pt.y - half;
      const dist = Math.hypot(dx, dy);
      const maxR = half - 10;
      const wx = dist > maxR ? half + (dx / dist) * maxR : pt.x;
      const wy = dist > maxR ? half + (dy / dist) * maxR : pt.y;
      ctx.strokeStyle = 'rgba(56,189,248,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(half, half);
      ctx.lineTo(wx, wy);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(wx, wy, 4.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Mission beacon target
    if (activeTarget) {
      const pt = toMap(activeTarget.x, activeTarget.z);
      const dx = pt.x - half;
      const dy = pt.y - half;
      const dist = Math.hypot(dx, dy);
      const maxR = half - 10;
      const clampedX = dist > maxR ? half + (dx / dist) * maxR : pt.x;
      const clampedY = dist > maxR ? half + (dy / dist) * maxR : pt.y;
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 5.5, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Player arrow
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(-heading);
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 6;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(5.5, 6.5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-5.5, 6.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.restore(); // end circular clip

    // Crisp outer golden-tinted bezel ring
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(half, half, half - 2, 0, Math.PI * 2);
    ctx.stroke();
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

          {/* Police Dispatch Status Banner */}
          {hud.policeStatus && (
            <div className="gta-glass w-fit rounded-xl border border-blue-400/50 px-3 py-1.5 text-[11px] font-bold text-blue-200">
              🚓 {hud.policeStatus}
              {hud.arrestProgress > 0.05 && (
                <div className="mt-1 h-1.5 w-44 overflow-hidden rounded-full bg-slate-800">
                  <div className="h-full bg-rose-500 transition-all" style={{ width: `${Math.round(hud.arrestProgress * 100)}%` }} />
                </div>
              )}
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

        {/* Right Top: Cinematic Clock, Cash, Health & Wanted Stars */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="gta-glass flex flex-col items-end rounded-2xl border border-amber-200/30 px-4 py-2 text-right shadow-2xl">
            <div className="flex items-center gap-2 text-slate-100">
              {hud.weather === 'rain' ? <CloudRain className="h-4 w-4 text-sky-300" /> : <Sun className="h-4 w-4 text-amber-300" />}
              <span className="font-display text-2xl font-bold leading-none tracking-wider tabular-nums">
                {hud.timeLabel}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-1">
              <DollarSign className="h-4 w-4 text-emerald-400" />
              <span className="font-display text-xl font-bold leading-none tracking-wide text-emerald-300 tabular-nums">
                {hud.cash.toLocaleString()}
              </span>
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-[10px] font-bold text-rose-300">♥ {hud.health}</span>
              <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-800/90">
                <div className="h-full bg-gradient-to-r from-rose-500 to-pink-400 transition-all" style={{ width: `${hud.health}%` }} />
              </div>
            </div>
            <div className="mt-1 flex gap-0.5 text-sm leading-none">
              {[1, 2, 3, 4, 5].map((s) => (
                <span
                  key={s}
                  className={
                    s <= hud.wantedLevel
                      ? 'animate-pulse text-amber-400 drop-shadow-[0_0_6px_rgba(251,191,36,0.9)]'
                      : 'text-slate-600/70'
                  }
                >
                  ★
                </span>
              ))}
            </div>
            {hud.evadeProgress > 0 && hud.wantedLevel > 0 && (
              <div className="mt-1 h-1 w-24 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full bg-sky-400" style={{ width: `${Math.round(hud.evadeProgress * 100)}%` }} />
              </div>
            )}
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

      {/* BUSTED Screen Overlay (shown only if jail booking modal is not active) */}
      {hud.busted && !hud.jail?.active && (
        <div className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="gta-glass max-w-sm rounded-2xl border-2 border-rose-500/80 p-8 text-center shadow-2xl">
            <h2 className="font-display text-5xl font-bold tracking-widest text-rose-500">BUSTED</h2>
            <p className="mt-2 text-sm text-slate-300">Police caught you! Fine deducted: <strong className="text-rose-300">$250</strong></p>
            <button
              type="button"
              onClick={onRespawn}
              className="gta-btn-accent mt-6 w-full rounded-xl py-3 font-display text-lg font-bold tracking-wider"
            >
              RESPAWN AT CENTRAL PARK
            </button>
          </div>
        </div>
      )}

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

      {/* Bottom Row: Circular Coastal Radar Minimap | Speedometer + Gear */}
      <div className="flex items-end justify-between gap-3">
        <div className="flex flex-col items-start gap-1.5">
          <div className="relative h-32 w-32 rounded-full shadow-[0_8px_28px_rgba(0,0,0,0.65)] sm:h-36 sm:w-36">
            <canvas ref={miniRef} width={152} height={152} className="h-full w-full rounded-full" />
            <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 rounded-full border border-amber-200/70 bg-slate-950/90 px-1.5 text-[10px] font-extrabold text-amber-200">
              N
            </span>
          </div>
          <div className="gta-glass flex w-36 flex-col gap-1 rounded-xl px-2.5 py-1.5 text-[10px] font-bold text-slate-200">
            <div className="flex items-center justify-between gap-1">
              <span className="truncate">{hud.district}</span>
              <span className="text-amber-300">{hud.collectiblesFound}/{hud.collectiblesTotal}</span>
            </div>
            <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full bg-sky-400 transition-all" style={{ width: `${hud.stamina}%` }} />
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
              <div className="flex items-center justify-between gap-3 text-[10px] font-bold uppercase text-slate-400">
                <span className="truncate">{hud.vehicleName}</span>
                <span className="shrink-0 text-sky-300">{hud.cameraLabel} (C)</span>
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
            WASD Move • Shift Sprint • Space Jump • Drag 360° Cam • V Look Back • C View • L Lights • E Car/Heli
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
