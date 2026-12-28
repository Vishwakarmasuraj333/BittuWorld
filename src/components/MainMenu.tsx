import { useState } from 'react';
import {
  Car,
  Compass,
  Flag,
  Heart,
  Info,
  Play,
  Settings,
  Shield,
  User,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BittuLogo } from '@/components/BittuLogo';

export type GameStartMode = 'free_roam' | 'story' | 'social' | 'police' | 'vehicles';

interface MainMenuProps {
  hasSave: boolean;
  cash: number;
  completedCount: number;
  totalMissions: number;
  muted: boolean;
  quality: 'low' | 'medium' | 'high';
  onStart: () => void;
  onContinue: () => void;
  onSelectMode: (mode: GameStartMode) => void;
  onGarage: () => void;
  onMissions: () => void;
  onMap: () => void;
  onCharacters: () => void;
  onSettings: () => void;
  onToggleMute: () => void;
}

export function MainMenu({
  hasSave,
  cash,
  completedCount,
  totalMissions,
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
}: MainMenuProps) {
  const [showAbout, setShowAbout] = useState(false);

  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between bg-gradient-to-r from-[#071426]/92 via-[#0B1730]/58 to-transparent">
      {/* Top AAA Navigation Bar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#071426]/65 px-5 py-3 backdrop-blur-md sm:px-10">
        <BittuLogo compact />
        <nav className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#A9B8CC] sm:gap-2">
          <button type="button" onClick={() => setShowAbout(false)} className="rounded-lg px-2.5 py-1.5 text-[#F7FAFF] hover:bg-white/10">
            Home
          </button>
          <button type="button" onClick={hasSave ? onContinue : onStart} className="rounded-lg px-2.5 py-1.5 text-[#48D8FF] hover:bg-white/10">
            Play
          </button>
          <button type="button" onClick={onGarage} className="rounded-lg px-2.5 py-1.5 hover:bg-white/10 hover:text-white">
            Vehicles
          </button>
          <button type="button" onClick={onCharacters} className="rounded-lg px-2.5 py-1.5 hover:bg-white/10 hover:text-white">
            Characters
          </button>
          <button type="button" onClick={onSettings} className="rounded-lg px-2.5 py-1.5 hover:bg-white/10 hover:text-white">
            Settings
          </button>
          <button type="button" onClick={() => setShowAbout(true)} className="rounded-lg px-2.5 py-1.5 hover:bg-white/10 hover:text-white">
            About
          </button>
        </nav>
      </header>

      {/* Center Hero Panel over Live Sunset Boulevard 3D World */}
      <main className="flex flex-1 items-center px-5 py-4 sm:px-12">
        <div className="gta-glass w-full max-w-lg space-y-5 rounded-3xl border border-[#48D8FF]/25 bg-[#071426]/75 p-6 shadow-[0_24px_64px_rgba(0,0,0,0.65)] sm:p-7">
          <BittuLogo showTagline />
          <p className="text-xs leading-relaxed text-[#A9B8CC] sm:text-sm">
            Explore a living golden-hour coastal open world with 23 luxury cars &amp; superbikes, a flyable Sky Chopper, 16 adult social characters, Beach Club nightlife, dynamic weather, wildlife &amp; live police pursuits.
          </p>

          {/* Primary Launch Actions */}
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={hasSave ? onContinue : onStart}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#287BFF] via-[#48D8FF] to-[#00C875] py-3.5 font-display text-xl font-bold tracking-wider text-[#071426] shadow-[0_8px_28px_rgba(72,216,255,0.42)] transition hover:-translate-y-0.5 hover:brightness-110"
            >
              <Play className="h-5 w-5 fill-[#071426]" />
              {hasSave ? 'CONTINUE' : 'START GAME'}
            </button>
            {hasSave && (
              <button
                type="button"
                onClick={onStart}
                className="gta-btn flex items-center justify-center gap-1.5 rounded-xl px-5 py-3 font-display text-base font-bold tracking-wider text-[#F7FAFF]"
              >
                <Play className="h-4 w-4 text-[#48D8FF]" />
                NEW GAME
              </button>
            )}
          </div>

          {/* Connected Real Game Modes */}
          <div>
            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.22em] text-[#A9B8CC]">
              Quick Start Modes
            </p>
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
                <Car className="h-3.5 w-3.5 text-[#00C875]" /> Vehicles (23)
              </button>
              <button type="button" onClick={onMap} className="gta-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-[11px] font-bold text-[#F7FAFF]">
                <User className="h-3.5 w-3.5 text-sky-300" /> World Map
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-[11px] font-semibold text-[#A9B8CC]">
            <span>
              Cash: <strong className="text-[#00C875]">${cash.toLocaleString()}</strong> • 16 Cars • 7 Bikes • 1 Heli
            </span>
            <button type="button" onClick={onSettings} className="inline-flex items-center gap-1 text-[#48D8FF] hover:underline">
              <Settings className="h-3.5 w-3.5" /> Settings
            </button>
          </div>
        </div>
      </main>

      {/* Bottom AAA Footer Bar */}
      <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 bg-[#071426]/65 px-5 py-2.5 text-[11px] font-semibold text-[#A9B8CC] backdrop-blur-md sm:px-10">
        <span>BITTU WORLD <strong className="text-[#48D8FF]">v9.0.0</strong> • © 2026 BITTU WORLD</span>
        <div className="flex items-center gap-3">
          <span className="rounded-md border border-[#00C875]/40 bg-[#00C875]/10 px-2 py-0.5 text-[10px] font-bold uppercase text-[#00C875]">
            Quality: {quality}
          </span>
          <button
            type="button"
            onClick={onToggleMute}
            className="flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2.5 py-1 text-[10px] font-bold text-[#F7FAFF] hover:bg-white/10"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-[#48D8FF]" />}
            {muted ? 'MUTED' : 'AUDIO ON'}
          </button>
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
              Built with Three.js, React, TypeScript &amp; Web Audio API. Features a golden-hour coastal open world, GLSL sky/ocean shaders, 23 customizable cars &amp; superbikes, a flyable Sky Chopper, 16 adult (21+) social characters with consensual relationships, Beach Club nightlife, Metro Police Station, wanted pursuits, arrest &amp; jail processing.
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
