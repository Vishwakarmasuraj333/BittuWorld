import { useState } from 'react';
import {
  Car,
  CloudRain,
  Compass,
  Download,
  Flag,
  Heart,
  Info,
  Map as MapIcon,
  Maximize2,
  Menu,
  Play,
  Settings,
  Shield,
  Sparkles,
  Sun,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BittuLogo } from '@/components/BittuLogo';
import { WeatherType } from '@/types/world';

export type GameStartMode = 'free_roam' | 'story' | 'social' | 'police' | 'vehicles';

interface MainMenuProps {
  hasSave: boolean;
  cash: number;
  ownedCars: number;
  ownedBikes: number;
  completedCount: number;
  totalMissions: number;
  collectiblesFound: number;
  collectiblesTotal: number;
  friendsCount: number;
  arrestsCount: number;
  district: string;
  timeLabel: string;
  weather: WeatherType;
  muted: boolean;
  quality: 'low' | 'medium' | 'high' | 'ultra';
  onStart: () => void;
  onContinue: () => void;
  onSelectMode: (mode: GameStartMode) => void;
  onGarage: () => void;
  onMissions: () => void;
  onMap: () => void;
  onCharacters: () => void;
  onSettings: () => void;
  onToggleMute: () => void;
  onSetTimePreset: (hour: number) => void;
  onSetWeather: (weather: WeatherType) => void;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
}

export function MainMenu({
  hasSave,
  cash,
  ownedCars,
  ownedBikes,
  completedCount,
  totalMissions,
  collectiblesFound,
  collectiblesTotal,
  friendsCount,
  arrestsCount,
  district,
  timeLabel,
  weather,
  muted,
  quality,
  onStart,
  onContinue,
  onSelectMode,
  onGarage,
  onMissions,
  onMap,
  onCharacters,
  onSettings,
  onToggleMute,
  onSetTimePreset,
  onSetWeather,
  canInstallApp,
  onInstallApp,
}: MainMenuProps) {
  const [showAbout, setShowAbout] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const toggleFullscreen = () => {
    try {
      if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
      else document.exitFullscreen?.();
    } catch {
      /* ignore */
    }
  };

  const navItems: Array<{ label: string; onClick: () => void; active?: boolean }> = [
    { label: 'Home', onClick: () => setShowAbout(false), active: !showAbout },
    { label: 'Play', onClick: hasSave ? onContinue : onStart },
    { label: 'Vehicles', onClick: onGarage },
    { label: 'Characters', onClick: onCharacters },
    { label: 'World Map', onClick: onMap },
    { label: 'Police HQ', onClick: () => onSelectMode('police') },
    { label: 'Settings', onClick: onSettings },
    { label: 'About', onClick: () => setShowAbout(true), active: showAbout },
  ];

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#071426]/65 via-[#0B1730]/18 to-[#071426]/20">
      {/* Floating AAA Top Navigation Bar (rock-solid dark navy glass + z-50 so mobile dropdown stays above hero card!) */}
      <header
        style={{
          background: 'linear-gradient(180deg, rgba(6,16,32,0.97) 0%, rgba(10,24,48,0.94) 100%)',
          borderBottom: '1px solid rgba(72,216,255,0.25)',
          boxShadow: '0 8px 28px rgba(0,0,0,0.45)',
        }}
        className="relative z-50 flex items-center justify-between gap-3 px-4 py-3 backdrop-blur-md sm:px-8"
      >
        <BittuLogo compact />

        {/* Desktop Nav */}
        <nav className="hidden items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#F1F5F9] lg:flex">
          {navItems.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              style={{ color: item.active ? '#48D8FF' : '#F1F5F9' }}
              className={`rounded-lg px-2.5 py-1.5 transition-all duration-150 hover:-translate-y-0.5 hover:bg-white/15 active:scale-95 ${item.active ? 'bg-white/12 shadow-[inset_0_-2px_0_#48D8FF]' : ''
                }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setMobileNavOpen((o) => !o)}
          className="gta-btn flex h-9 w-9 items-center justify-center rounded-lg text-white active:scale-95 lg:hidden"
          aria-label="Toggle Menu"
        >
          {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>

        {/* Mobile Dropdown (high z-60 so NEVER hidden behind hero card!) */}
        {mobileNavOpen && (
          <div
            style={{ background: 'rgba(7, 20, 38, 0.99)' }}
            className="absolute right-4 top-14 z-[60] grid w-52 gap-1 rounded-2xl border border-[#48D8FF]/55 p-2 shadow-[0_24px_56px_rgba(0,0,0,0.88)] lg:hidden"
          >
            {navItems.map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  item.onClick();
                }}
                className={`rounded-xl px-3 py-2 text-left text-xs font-bold uppercase tracking-wider transition hover:bg-white/12 active:scale-95 ${
                  item.active ? 'bg-[#48D8FF]/20 text-[#48D8FF]' : 'text-[#F7FAFF]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Main Hero + Compact Live Player Dashboard */}
      <main className="flex flex-1 flex-col items-stretch justify-between gap-4 overflow-y-auto px-4 py-4 sm:flex-row sm:items-center sm:px-10">
        {/* Left Hero Card */}
        <div className="gta-glass bittu-rise w-full max-w-[420px] space-y-4 rounded-3xl border border-[#48D8FF]/30 bg-[#071426]/74 p-5 shadow-[0_24px_64px_rgba(0,0,0,0.55)] sm:p-6">
          <BittuLogo showTagline />

          {/* Primary CTAs */}
          <div className="flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={hasSave ? onContinue : onStart}
              className="bittu-cta-btn flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#287BFF] via-[#48D8FF] to-[#00C875] py-3 font-display text-xl font-bold tracking-wider text-[#071426] shadow-[0_8px_28px_rgba(72,216,255,0.45)] transition hover:-translate-y-0.5 hover:brightness-110"
            >
              <Play className="h-5 w-5 fill-[#071426]" />
              {hasSave ? 'CONTINUE GAME' : 'PLAY NOW'}
            </button>
            {hasSave && (
              <button
                type="button"
                onClick={onStart}
                className="gta-btn flex items-center justify-center gap-1.5 rounded-xl px-4 py-3 font-display text-sm font-bold tracking-wider text-[#F7FAFF]"
              >
                NEW GAME
              </button>
            )}
          </div>

          {/* Real Mode Shortcuts */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <button type="button" onClick={() => onSelectMode('free_roam')} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] font-bold text-[#F7FAFF]">
              <Compass className="h-3.5 w-3.5 text-[#48D8FF]" /> Free Roam
            </button>
            <button type="button" onClick={onMissions} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] font-bold text-[#F7FAFF]">
              <Flag className="h-3.5 w-3.5 text-amber-300" /> Story ({completedCount}/{totalMissions})
            </button>
            <button type="button" onClick={() => onSelectMode('social')} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] font-bold text-[#F7FAFF]">
              <Heart className="h-3.5 w-3.5 text-pink-400" /> Beach &amp; Social
            </button>
            <button type="button" onClick={() => onSelectMode('police')} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] font-bold text-[#F7FAFF]">
              <Shield className="h-3.5 w-3.5 text-blue-400" /> Police HQ
            </button>
            <button type="button" onClick={onGarage} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] font-bold text-[#F7FAFF]">
              <Car className="h-3.5 w-3.5 text-[#00C875]" /> Vehicles (27)
            </button>
            <button type="button" onClick={onMap} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] font-bold text-[#F7FAFF]">
              <MapIcon className="h-3.5 w-3.5 text-sky-300" /> World Map
            </button>
          </div>

          {/* Mobile-only 1-Tap Time & Weather Switchers (visible on phones where right dashboard hides!) */}
          <div className="space-y-1.5 border-t border-white/10 pt-3 md:hidden">
            <div className="grid grid-cols-3 gap-1.5">
              {([['Day', 13.5], ['Sunset', 17.65], ['Night', 22.5]] as const).map(([label, hr]) => {
                const hrNum = Number(timeLabel.slice(0, 2));
                const isActive =
                  (label === 'Day' && hrNum >= 10 && hrNum < 16) ||
                  (label === 'Sunset' && hrNum >= 16 && hrNum < 20) ||
                  (label === 'Night' && (hrNum >= 20 || hrNum < 6));
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => onSetTimePreset(hr)}
                    className={`rounded-lg border py-1.5 text-[10px] font-extrabold uppercase transition active:scale-95 ${
                      isActive ? 'border-[#48D8FF] bg-[#48D8FF] text-[#071426]' : 'border-white/15 bg-white/5 text-white'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(['sunny', 'cloudy', 'rain', 'fog'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onSetWeather(w)}
                  className={`rounded-md border py-1 text-[9px] font-extrabold uppercase transition active:scale-95 ${
                    weather === w ? 'border-amber-300 bg-amber-300 text-[#071426]' : 'border-white/12 bg-white/5 text-slate-200'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right-Side Compact Live Player Dashboard (Desktop/Tablet) */}
        <aside className="gta-glass bittu-rise-delay bittu-card hidden w-64 shrink-0 flex-col gap-3 self-end rounded-2xl border border-[#48D8FF]/25 bg-[#071426]/78 p-4 md:flex">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-[#287BFF] to-[#00C875] text-[#071426]">
                <User className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-extrabold text-white">Player Profile</p>
                <p className="text-[10px] font-semibold text-[#48D8FF]">{district}</p>
              </div>
            </div>
            <span className="rounded bg-[#00C875]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#00C875]">
              LVL {Math.max(1, 1 + completedCount + Math.floor(collectiblesFound / 3))}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="rounded-xl bg-white/5 p-2">
              <span className="block text-[9px] font-bold uppercase text-[#A9B8CC]">Cash</span>
              <strong className="font-display text-base text-[#00C875] tabular-nums">${cash.toLocaleString()}</strong>
            </div>
            <div className="rounded-xl bg-white/5 p-2">
              <span className="block text-[9px] font-bold uppercase text-[#A9B8CC]">Garage</span>
              <strong className="font-display text-base text-white">{ownedCars}C • {ownedBikes}B</strong>
            </div>
            <div className="rounded-xl bg-white/5 p-2">
              <span className="block text-[9px] font-bold uppercase text-[#A9B8CC]">Relics</span>
              <strong className="font-display text-base text-amber-300">{collectiblesFound}/{collectiblesTotal}</strong>
            </div>
            <div className="rounded-xl bg-white/5 p-2">
              <span className="block text-[9px] font-bold uppercase text-[#A9B8CC]">Social</span>
              <strong className="font-display text-base text-pink-300">{friendsCount} Met</strong>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl bg-white/5 px-2.5 py-1.5 text-[10px] font-bold text-slate-200">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#00C875]" />
              {weather === 'rain' ? <CloudRain className="h-3 w-3 text-[#48D8FF]" /> : <Sun className="h-3 w-3 text-amber-300" />}
              {timeLabel} • {weather.toUpperCase()}
            </span>
            <span className="text-blue-300">Records: {arrestsCount}</span>
          </div>

          {/* 1-Click Separate Time & Weather (Mausam) Switchers */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['Day', 13.5],
                  ['Sunset', 17.65],
                  ['Night', 22.5],
                ] as const
              ).map(([label, hr]) => {
                const isActive =
                  (label === 'Day' && timeLabel.startsWith('1') && Number(timeLabel.slice(0, 2)) >= 10 && Number(timeLabel.slice(0, 2)) < 16) ||
                  (label === 'Sunset' && Number(timeLabel.slice(0, 2)) >= 16 && Number(timeLabel.slice(0, 2)) < 20) ||
                  (label === 'Night' && (Number(timeLabel.slice(0, 2)) >= 20 || Number(timeLabel.slice(0, 2)) < 6));
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => onSetTimePreset(hr)}
                    className={`rounded-lg border py-1 text-[10px] font-bold uppercase tracking-wide transition ${
                      isActive
                        ? 'border-[#48D8FF] bg-[#48D8FF] text-[#071426]'
                        : 'border-white/15 bg-white/5 text-[#F1F5F9] hover:border-[#48D8FF]/70 hover:bg-[#48D8FF]/20'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {(['sunny', 'cloudy', 'rain', 'fog'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => onSetWeather(w)}
                  className={`rounded-md border py-1 text-[9px] font-bold uppercase tracking-wide transition ${
                    weather === w
                      ? 'border-amber-300 bg-amber-300 text-[#071426]'
                      : 'border-white/12 bg-white/5 text-slate-200 hover:border-amber-300/60 hover:bg-amber-300/20'
                  }`}
                >
                  {w}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onSettings}
            className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2 text-[11px] font-bold text-[#48D8FF]"
          >
            <Sparkles className="h-3.5 w-3.5" /> Environment &amp; Settings
          </button>
        </aside>
      </main>

      {/* Clean Compact Footer Status Bar */}
      <footer
        style={{
          background: 'linear-gradient(180deg, rgba(6,16,32,0.95) 0%, rgba(10,24,48,0.97) 100%)',
          borderTop: '1px solid rgba(72,216,255,0.2)',
        }}
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px] font-semibold text-[#D5E2F2] backdrop-blur-md sm:px-8"
      >
        <span>
          <strong className="text-[#F7FAFF]">BITTU WORLD</strong> <span className="text-[#48D8FF]">v12.0</span> • {timeLabel} • {weather.toUpperCase()} • {district}
        </span>
        <div className="flex items-center gap-2">
          <span className="rounded-md border border-[#00C875]/40 bg-[#00C875]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#00C875]">
            {quality}
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-[#F7FAFF] hover:bg-white/10"
          >
            {muted ? <VolumeX className="h-3 w-3 text-rose-400" /> : <Volume2 className="h-3 w-3 text-[#48D8FF]" />}
            {muted ? 'MUTED' : 'AUDIO'}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Toggle Fullscreen"
            className="flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] font-bold text-[#F7FAFF] hover:bg-white/10"
          >
            <Maximize2 className="h-3 w-3 text-[#48D8FF]" />
          </button>
          {canInstallApp && onInstallApp && (
            <button
              type="button"
              onClick={onInstallApp}
              className="flex items-center gap-1 rounded-md border border-[#00C875]/60 bg-[#00C875]/20 px-2.5 py-0.5 text-[10px] font-extrabold text-[#00C875] hover:bg-[#00C875]/30"
            >
              <Download className="h-3 w-3" /> INSTALL APP
            </button>
          )}
        </div>
      </footer>

      {/* About Overlay */}
      {showAbout && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="gta-glass w-full max-w-md rounded-2xl border border-[#48D8FF]/40 p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Info className="h-5 w-5 text-[#48D8FF]" />
                <h2 className="font-display text-2xl font-bold text-white">About BITTU WORLD</h2>
              </div>
              <button type="button" onClick={() => setShowAbout(false)} className="gta-btn flex h-8 w-8 items-center justify-center rounded-lg">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-slate-300">
              Built with Three.js, React, TypeScript &amp; Web Audio API. Features a living coastal open world, GLSL sky/ocean/double-rainbow shaders, 23 customizable cars &amp; superbikes, a flyable Sky Chopper, 16 adult (21+) social characters with consensual relationships, Beach Club nightlife, Metro Police HQ, line-of-sight pursuit AI &amp; jail system.
            </p>
            <div className="mt-3 rounded-xl bg-slate-900/80 p-3 text-[11px] text-slate-300">
              <strong>Controls:</strong> WASD Move/Drive • Shift Sprint • Space Jump/Handbrake/Ascend • Ctrl Descend (Heli) • Drag 360° Cam • Scroll Zoom • V Look Back • C Camera Mode • L Headlights • H Horn • E Enter/Exit/Talk • M Map • Esc Pause
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
