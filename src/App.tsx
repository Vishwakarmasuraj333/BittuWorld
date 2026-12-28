import { useEffect, useRef, useState } from 'react';
import { CityEngine } from '@/game/engine/CityEngine';
import { useCityStore } from '@/store/useCityStore';
import { LiveHudSnapshot, MissionDef } from '@/types/world';
import { COLLECTIBLE_SPOTS, MISSIONS } from '@/data/catalog';
import { MainMenu } from '@/components/MainMenu';
import { Hud } from '@/components/Hud';
import { GarageModal } from '@/components/GarageModal';
import { MissionsModal } from '@/components/MissionsModal';
import { CharactersModal } from '@/components/CharactersModal';
import { MapModal } from '@/components/MapModal';
import { PauseModal } from '@/components/PauseModal';
import { SettingsModal } from '@/components/SettingsModal';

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
  district: 'Central Park',
  weather: 'sunny',
  timeLabel: '14:30',
  gpsLabel: null,
  gpsDistanceM: null,
  gpsAngleDeg: null,
  activeMission: null,
  missionBanner: null,
  collectiblesFound: 0,
  collectiblesTotal: COLLECTIBLE_SPOTS.length,
  toast: null,
  minimap: {
    playerX: 0,
    playerZ: 34,
    heading: 0,
    inVehicle: false,
    vehicles: [],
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

  const [hud, setHud] = useState<LiveHudSnapshot>(INITIAL_HUD);
  const [modal, setModal] = useState<null | 'garage' | 'missions' | 'characters' | 'map' | 'settings'>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const engine = new CityEngine(el, {
      onHud: setHud,
      onCashGain: (amt) => useCityStore.getState().addCash(amt),
      onCollect: (id, val) => useCityStore.getState().collectItem(id, val),
      onMissionComplete: (id, reward) => useCityStore.getState().completeMission(id, reward),
      onSavePosition: (x, z) => useCityStore.getState().setPosition(x, z),
      onHealthChange: (hp) => useCityStore.getState().setHealth(hp),
      onOpenMap: () => setModal((m) => (m === 'map' ? null : 'map')),
      onOpenGarage: () => setModal('garage'),
      onTogglePause: () => {
        setModal((m) => {
          if (m) return null;
          const eng = engineRef.current;
          if (!eng) return null;
          setHud((prev) => {
            if (prev.mode === 'playing') eng.setMode('paused');
            else if (prev.mode === 'paused') eng.setMode('playing');
            return prev;
          });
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
      x: st.hasSave ? st.lastX : 0,
      z: st.hasSave ? st.lastZ : 34,
      settings: st.settings,
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Keep engine cash synced when buying vehicles
  useEffect(() => {
    engineRef.current?.setCash(store.cash);
  }, [store.cash]);

  const startNewGame = () => {
    setModal(null);
    engineRef.current?.respawnPlayer();
    engineRef.current?.setMode('playing');
  };

  const continueGame = () => {
    setModal(null);
    engineRef.current?.setMode('playing');
  };

  const startMission = (m: MissionDef) => {
    engineRef.current?.startMission(m);
    engineRef.current?.setMode('playing');
  };

  return (
    <div className="touch-surface relative h-full w-full overflow-hidden bg-slate-950">
      {/* Live Fullscreen 3D Open World */}
      <div ref={containerRef} className="fixed inset-0 h-full w-full" />

      {hud.mode === 'menu' && !modal && (
        <MainMenu
          hasSave={store.hasSave}
          cash={store.cash}
          completedCount={store.completedMissionIds.length}
          totalMissions={MISSIONS.length}
          onStart={startNewGame}
          onContinue={continueGame}
          onGarage={() => setModal('garage')}
          onMissions={() => setModal('missions')}
          onMap={() => setModal('map')}
          onCharacters={() => setModal('characters')}
          onSettings={() => setModal('settings')}
        />
      )}

      {hud.mode === 'playing' && (
        <Hud
          hud={hud}
          showTouchControls={store.settings.showTouchControls}
          onPause={() => engineRef.current?.setMode('paused')}
          onOpenMap={() => setModal('map')}
          onOpenGarage={() => setModal('garage')}
          onOpenMissions={() => setModal('missions')}
          onEnterExit={() => engineRef.current?.toggleEnterExit()}
          onResetVehicle={() => engineRef.current?.resetVehicle()}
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
          onSpawn={(id) => {
            engineRef.current?.spawnVehicleNearPlayer(id);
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
          onSetWaypoint={(x, z) => engineRef.current?.setWaypoint(x, z)}
          onClearWaypoint={() => engineRef.current?.clearWaypoint()}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'settings' && (
        <SettingsModal
          onClose={() => setModal(null)}
          onApply={(next) => engineRef.current?.applySettings(next)}
        />
      )}
    </div>
  );
}
