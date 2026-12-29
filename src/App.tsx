import { useEffect, useRef, useState } from 'react';
import { CityEngine } from '@/game/engine/CityEngine';
import { useCityStore } from '@/store/useCityStore';
import { LiveHudSnapshot, MissionDef, FemaleNpcProfile } from '@/types/world';
import { COLLECTIBLE_SPOTS, isBikeCategory, MISSIONS, VEHICLES } from '@/data/catalog';
import { MainMenu, GameStartMode } from '@/components/MainMenu';
import { CinematicIntro } from '@/components/CinematicIntro';
import { VideoLoadingScreen } from '@/components/VideoLoadingScreen';
import { BittuLogo } from '@/components/BittuLogo';
import { Hud } from '@/components/Hud';
import { GarageModal } from '@/components/GarageModal';
import { MissionsModal } from '@/components/MissionsModal';
import { CharactersModal } from '@/components/CharactersModal';
import { MapModal } from '@/components/MapModal';
import { PauseModal } from '@/components/PauseModal';
import { SettingsModal } from '@/components/SettingsModal';
import { SocialModal } from '@/components/SocialModal';
import { JailModal } from '@/components/JailModal';

const INITIAL_HUD: LiveHudSnapshot = {
  mode: 'menu',
  health: 100,
  stamina: 100,
  cash: 2500,
  speedKmh: 0,
  gear: '—',
  inVehicle: false,
  isBike: false,
  vehicleName: null,
  vehicleHealth: 100,
  vehicleFuel: 100,
  cameraLabel: 'Chase',
  promptText: null,
  district: 'Sunset Boulevard',
  weather: 'sunny',
  timeLabel: '13:30',
  wantedLevel: 0,
  evadeProgress: 0,
  policeAlert: false,
  policeStatus: null,
  arrestProgress: 0,
  busted: false,
  jail: null,
  gpsLabel: null,
  gpsDistanceM: null,
  gpsAngleDeg: null,
  activeMission: null,
  missionBanner: null,
  collectiblesFound: 0,
  collectiblesTotal: COLLECTIBLE_SPOTS.length,
  weapon: 'pistol',
  weaponLabel: 'PISTOL',
  ammo: 15,
  maxAmmo: 15,
  reloading: false,
  kills: 0,
  toast: null,
  minimap: {
    playerX: -24,
    playerZ: 121.8,
    heading: -1.5,
    inVehicle: false,
    vehicles: [],
    police: [],
    npcs: [],
    collectibles: [],
    activeTarget: null,
    waypoint: null,
  },
};

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<CityEngine | null>(null);
  const store = useCityStore();

  const modeRef = useRef(INITIAL_HUD.mode);
  const socialNpcRef = useRef<FemaleNpcProfile | null>(null);
  const [hud, setHud] = useState<LiveHudSnapshot>(INITIAL_HUD);
  const [modal, setModal] = useState<null | 'garage' | 'missions' | 'characters' | 'map' | 'settings'>(null);
  const [socialNpc, setSocialNpc] = useState<FemaleNpcProfile | null>(null);
  const [bootPct, setBootPct] = useState(0);
  const [showIntro, setShowIntro] = useState(() => {
    try {
      return !sessionStorage.getItem('bittu-intro-seen');
    } catch {
      return false;
    }
  });
  const [isTouchDevice, setIsTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 820;
  });
  const [installPrompt, setInstallPrompt] = useState<{ prompt: () => Promise<void> } | null>(null);
  const [pendingStartAction, setPendingStartAction] = useState<(() => void) | null>(null);

  useEffect(() => {
    const onResize = () => {
      setIsTouchDevice(window.matchMedia?.('(pointer: coarse)').matches || window.innerWidth <= 820);
    };
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as unknown as { prompt: () => Promise<void> });
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('beforeinstallprompt', onInstall);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('beforeinstallprompt', onInstall);
    };
  }, []);

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      setInstallPrompt(null);
    } catch {
      /* ignored */
    }
  };
  const finishIntro = () => {
    try {
      sessionStorage.setItem('bittu-intro-seen', '1');
    } catch {
      /* ignore */
    }
    setShowIntro(false);
  };
  const tips = [
    'Drag anywhere to orbit 360° smoothly • Hold V to look behind you.',
    'Press C to switch between Chase, Wide, Hood, Cockpit & Orbit cameras.',
    'Visit Sunset Beach Helipad to fly the Sky Chopper (Space/Ctrl).',
    'Walk up to adult NPCs on Sunset Boulevard or the Beach Club and press E to chat.',
    'Customize metallic, glossy, or matte paint in the 23-vehicle Showroom.',
  ];
  const tipText = tips[Math.floor((bootPct / 34) % tips.length)];

  useEffect(() => {
    socialNpcRef.current = socialNpc;
  }, [socialNpc]);

  useEffect(() => {
    const t = window.setInterval(() => {
      setBootPct((p) => {
        if (p >= 100) {
          window.clearInterval(t);
          return 100;
        }
        return Math.min(100, p + 50);
      });
    }, 110);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const engine = new CityEngine(el, {
      onHud: (snap) => {
        modeRef.current = snap.mode;
        setHud(snap);
      },
      onCashGain: (amt) => useCityStore.getState().addCash(amt),
      onCollect: (id, val) => useCityStore.getState().collectItem(id, val),
      onMissionComplete: (id, reward) => useCityStore.getState().completeMission(id, reward),
      onSavePosition: (x, z) => useCityStore.getState().setPosition(x, z),
      onHealthChange: (hp) => useCityStore.getState().setHealth(hp),
      onOpenMap: () => setModal((m) => (m === 'map' ? null : 'map')),
      onOpenGarage: () => setModal('garage'),
      onOpenSocial: (npc) => setSocialNpc(npc),
      onArrest: (rec) => useCityStore.getState().recordArrest(rec),
      onTogglePause: () => {
        if (socialNpcRef.current) {
          setSocialNpc(null);
          engineRef.current?.setSocialActive(null);
          return;
        }
        setModal((m) => {
          if (m) return null;
          if (modeRef.current === 'playing') engineRef.current?.setMode('paused');
          else if (modeRef.current === 'paused') engineRef.current?.setMode('playing');
          return null;
        });
      },
    });
    const st = useCityStore.getState();
    engine.hydrateState({
      cash: st.cash,
      health: st.health,
      characterId: st.selectedCharacterId,
      collectedIds: st.collectedIds,
      x: st.hasSave ? st.lastX : -24,
      z: st.hasSave ? st.lastZ : 121.8,
      settings: st.settings,
    });
    engineRef.current = engine;
    (window as unknown as { __bittuEngine?: CityEngine }).__bittuEngine = engine;
    return () => {
      delete (window as unknown as { __bittuEngine?: CityEngine }).__bittuEngine;
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep engine cash synced when buying vehicles
  useEffect(() => {
    engineRef.current?.setCash(store.cash);
  }, [store.cash]);

  // Warn before accidentally closing/refreshing tab while actively playing!
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (modeRef.current === 'playing') {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, []);

  const launchWithVideoLoading = (afterLoad: () => void) => {
    setModal(null);
    setPendingStartAction(() => afterLoad);
  };

  const startNewGame = () => {
    launchWithVideoLoading(() => {
      engineRef.current?.respawnPlayer();
      engineRef.current?.setMode('playing');
    });
  };

  const continueGame = () => {
    launchWithVideoLoading(() => {
      engineRef.current?.setMode('playing');
    });
  };

  const startMission = (m: MissionDef) => {
    engineRef.current?.startMission(m);
    engineRef.current?.setMode('playing');
  };

  const handleSelectMode = (mode: GameStartMode) => {
    launchWithVideoLoading(() => {
      if (mode === 'social') {
        engineRef.current?.teleportTo(0, 146, Math.PI, 'Beach Club & Social District');
      } else if (mode === 'police') {
        engineRef.current?.teleportTo(-88, -72, 0, 'Metro Police Station HQ');
      } else {
        engineRef.current?.respawnPlayer();
      }
      engineRef.current?.setMode('playing');
    });
  };

  const toggleMute = () => {
    const next = { ...store.settings, muted: !store.settings.muted };
    useCityStore.getState().updateSettings({ muted: next.muted });
    engineRef.current?.applySettings(next);
  };

  return (
    <div className="touch-surface relative h-full w-full overflow-hidden bg-slate-950">
      {/* Live Fullscreen 3D Open World */}
      <div ref={containerRef} className="fixed inset-0 h-full w-full" />

      {bootPct < 100 && (
        <div className="fixed inset-0 z-[75] flex flex-col items-center justify-center bg-gradient-to-b from-[#071426] via-[#0B1730] to-[#040a16] px-6 text-white">
          <BittuLogo showTagline />
          <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.25em] text-[#48D8FF]">
            Loading World Systems • {bootPct}%
          </p>
          <div className="mt-2.5 h-1.5 w-72 overflow-hidden rounded-full bg-slate-800">
            <div className="h-full bg-gradient-to-r from-[#287BFF] via-[#48D8FF] to-[#00C875] transition-all duration-150" style={{ width: `${bootPct}%` }} />
          </div>
          <p className="mt-4 max-w-sm text-center text-xs text-[#A9B8CC]">{tipText}</p>
        </div>
      )}

      {bootPct >= 100 && showIntro && hud.mode === 'menu' && (
        <CinematicIntro onDone={finishIntro} />
      )}

      {pendingStartAction && (
        <VideoLoadingScreen
          onComplete={() => {
            const run = pendingStartAction;
            setPendingStartAction(null);
            run();
          }}
        />
      )}

      {hud.mode === 'menu' && !modal && !showIntro && !pendingStartAction && (
        <MainMenu
          hasSave={store.hasSave}
          cash={store.cash}
          ownedCars={store.ownedVehicleIds.filter((id) => {
            const v = VEHICLES.find((x) => x.id === id);
            return v && !isBikeCategory(v.category);
          }).length}
          ownedBikes={store.ownedVehicleIds.filter((id) => {
            const v = VEHICLES.find((x) => x.id === id);
            return v && isBikeCategory(v.category);
          }).length}
          completedCount={store.completedMissionIds.length}
          totalMissions={MISSIONS.length}
          collectiblesFound={store.collectedIds.length}
          collectiblesTotal={COLLECTIBLE_SPOTS.length}
          friendsCount={Object.keys(store.relationships ?? {}).length}
          arrestsCount={store.arrestHistory?.length ?? 0}
          district={hud.district}
          timeLabel={hud.timeLabel}
          weather={store.settings.weather}
          muted={store.settings.muted}
          quality={store.settings.quality}
          onStart={startNewGame}
          onContinue={continueGame}
          onSelectMode={handleSelectMode}
          onGarage={() => setModal('garage')}
          onMissions={() => setModal('missions')}
          onMap={() => setModal('map')}
          onCharacters={() => setModal('characters')}
          onSettings={() => setModal('settings')}
          onToggleMute={toggleMute}
          onSetTimePreset={(hour) => {
            const cur = useCityStore.getState().settings;
            const next = { ...cur, timeOfDay: hour, autoDayNight: false };
            useCityStore.getState().updateSettings({ timeOfDay: hour, autoDayNight: false });
            engineRef.current?.applySettings(next);
          }}
          onSetWeather={(weather) => {
            const cur = useCityStore.getState().settings;
            const next = { ...cur, weather };
            useCityStore.getState().updateSettings({ weather });
            engineRef.current?.applySettings(next);
          }}
          canInstallApp={Boolean(installPrompt)}
          onInstallApp={handleInstallApp}
        />
      )}

      {hud.mode === 'playing' && (
        <Hud
          hud={hud}
          showTouchControls={store.settings.showTouchControls || isTouchDevice}
          onPause={() => engineRef.current?.setMode('paused')}
          onExitToMenu={() => {
            useCityStore.getState().markSaved();
            engineRef.current?.setMode('menu');
          }}
          onOpenMap={() => setModal('map')}
          onOpenGarage={() => setModal('garage')}
          onOpenMissions={() => setModal('missions')}
          onEnterExit={() => engineRef.current?.toggleEnterExit()}
          onResetVehicle={() => engineRef.current?.resetVehicle()}
          onRespawn={() => engineRef.current?.respawnPlayer()}
          onFire={() => engineRef.current?.fireWeapon()}
          onCycleWeapon={() => engineRef.current?.cycleWeapon()}
          onVirtualInput={(inp) => engineRef.current?.setVirtualInput(inp)}
        />
      )}

      {hud.mode === 'paused' && !modal && (
        <PauseModal
          onResume={() => engineRef.current?.setMode('playing')}
          onSave={() => {
            useCityStore.getState().markSaved();
            engineRef.current?.setMode('playing');
          }}
          onGarage={() => setModal('garage')}
          onMissions={() => setModal('missions')}
          onSettings={() => setModal('settings')}
          onRespawn={() => {
            engineRef.current?.respawnPlayer();
            engineRef.current?.setMode('playing');
          }}
          onMainMenu={() => engineRef.current?.setMode('menu')}
        />
      )}

      {modal === 'garage' && (
        <GarageModal
          onClose={() => setModal(null)}
          onSpawn={(id, custom) => {
            engineRef.current?.spawnVehicleNearPlayer(id, custom);
            engineRef.current?.setMode('playing');
          }}
        />
      )}
      {modal === 'missions' && (
        <MissionsModal
          activeMissionId={hud.activeMission?.id ?? null}
          onStart={startMission}
          onCancel={() => engineRef.current?.cancelMission()}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'characters' && (
        <CharactersModal
          onClose={() => setModal(null)}
          onSelect={(id) => engineRef.current?.setCharacter(id)}
        />
      )}
      {modal === 'map' && (
        <MapModal
          minimap={hud.minimap}
          timeOfDay={store.settings.timeOfDay}
          weather={store.settings.weather}
          onSetWaypoint={(x, z) => engineRef.current?.setWaypoint(x, z)}
          onClearWaypoint={() => engineRef.current?.clearWaypoint()}
          onTeleport={(x, z, label) => {
            setModal(null);
            engineRef.current?.setMode('playing');
            engineRef.current?.teleportTo(x, z, 0, label);
          }}
          onSetTimePreset={(hour) => {
            const cur = useCityStore.getState().settings;
            const next = { ...cur, timeOfDay: hour, autoDayNight: false };
            useCityStore.getState().updateSettings({ timeOfDay: hour, autoDayNight: false });
            engineRef.current?.applySettings(next);
          }}
          onSetWeather={(weather) => {
            const cur = useCityStore.getState().settings;
            const next = { ...cur, weather };
            useCityStore.getState().updateSettings({ weather });
            engineRef.current?.applySettings(next);
          }}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'settings' && (
        <SettingsModal
          onClose={() => setModal(null)}
          onApply={(next) => engineRef.current?.applySettings(next)}
        />
      )}
      {socialNpc && (
        <SocialModal
          npc={socialNpc}
          onClose={() => {
            setSocialNpc(null);
            engineRef.current?.setSocialActive(null);
          }}
        />
      )}
      {hud.jail && hud.jail.active && (
        <JailModal
          jail={hud.jail}
          arrestCount={store.arrestHistory?.length ?? 0}
          onReleaseNow={() => engineRef.current?.releaseFromJail(hud.jail!.remainingSec > 0)}
        />
      )}
    </div>
  );
}
