import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { ArrestRecord, CitySettings, RelationshipRecord, RelationshipStage, SaveState } from '@/types/world';
import { getVehicleById } from '@/data/catalog';

interface CityStore extends SaveState {
  addCash: (amount: number) => void;
  buyVehicle: (vehicleId: string) => boolean;
  selectVehicle: (vehicleId: string) => void;
  selectCharacter: (characterId: string) => void;
  completeMission: (missionId: string, reward: number) => void;
  collectItem: (collectibleId: string, value: number) => void;
  recordSocial: (npcId: string, delta: number, stage: RelationshipStage, outcome: 'accepted' | 'declined' | 'neutral') => void;
  recordArrest: (record: ArrestRecord) => void;
  setPosition: (x: number, z: number) => void;
  setHealth: (hp: number) => void;
  updateSettings: (partial: Partial<CitySettings>) => void;
  markSaved: () => void;
  resetSave: () => void;
}

const DEFAULT_SETTINGS: CitySettings = {
  musicVolume: 0.25,
  sfxVolume: 0.72,
  muted: false,
  quality: 'high',
  showTouchControls: false,
  autoDayNight: true,
  timeOfDay: 13.5,
  weather: 'sunny',
};

const INITIAL_SAVE: SaveState = {
  hasSave: false,
  cash: 2500,
  health: 100,
  ownedVehicleIds: ['apex_gt', 'civic_s', 'metro_bus', 'trail_jeep', 'city_auto', 'city_cycle'],
  selectedVehicleId: 'apex_gt',
  selectedCharacterId: 'alex_street',
  completedMissionIds: [],
  collectedIds: [],
  relationships: {},
  arrestHistory: [],
  lastX: -12,
  lastZ: 120,
  settings: DEFAULT_SETTINGS,
};

export const useCityStore = create<CityStore>()(
  persist(
    (set, get) => ({
      ...INITIAL_SAVE,

      addCash(amount) {
        if (!Number.isFinite(amount)) return;
        set((s) => ({ cash: Math.max(0, Math.round(s.cash + amount)), hasSave: true }));
      },

      buyVehicle(vehicleId) {
        const state = get();
        if (state.ownedVehicleIds.includes(vehicleId)) {
          set({ selectedVehicleId: vehicleId });
          return true;
        }
        const spec = getVehicleById(vehicleId);
        if (state.cash < spec.price) return false;
        set({
          cash: state.cash - spec.price,
          ownedVehicleIds: [...state.ownedVehicleIds, vehicleId],
          selectedVehicleId: vehicleId,
          hasSave: true,
        });
        return true;
      },

      selectVehicle(vehicleId) {
        if (!get().ownedVehicleIds.includes(vehicleId)) return;
        set({ selectedVehicleId: vehicleId, hasSave: true });
      },

      selectCharacter(characterId) {
        set({ selectedCharacterId: characterId, hasSave: true });
      },

      completeMission(missionId, reward) {
        const s = get();
        const firstTime = !s.completedMissionIds.includes(missionId);
        set({
          cash: s.cash + (firstTime ? reward : Math.round(reward * 0.4)),
          completedMissionIds: firstTime
            ? [...s.completedMissionIds, missionId]
            : s.completedMissionIds,
          hasSave: true,
        });
      },

      collectItem(collectibleId, value) {
        const s = get();
        if (s.collectedIds.includes(collectibleId)) return;
        set({
          cash: s.cash + value,
          collectedIds: [...s.collectedIds, collectibleId],
          hasSave: true,
        });
      },

      recordSocial(npcId, delta, stage, outcome) {
        const s = get();
        const prev: RelationshipRecord = s.relationships?.[npcId] ?? {
          npcId,
          points: 0,
          stage: 'Stranger',
          conversations: 0,
          lastOutcome: 'neutral',
        };
        const nextPts = Math.max(0, Math.min(100, prev.points + delta));
        set({
          relationships: {
            ...(s.relationships ?? {}),
            [npcId]: {
              npcId,
              points: nextPts,
              stage,
              conversations: prev.conversations + 1,
              lastOutcome: outcome,
            },
          },
          hasSave: true,
        });
      },

      recordArrest(record) {
        const s = get();
        set({
          arrestHistory: [record, ...(s.arrestHistory ?? [])].slice(0, 25),
          hasSave: true,
        });
      },

      setPosition(x, z) {
        set({ lastX: x, lastZ: z, hasSave: true });
      },

      setHealth(hp) {
        set({ health: Math.max(0, Math.min(100, hp)) });
      },

      updateSettings(partial) {
        set((s) => ({ settings: { ...s.settings, ...partial } }));
      },

      markSaved() {
        set({ hasSave: true });
      },

      resetSave() {
        set(INITIAL_SAVE);
      },
    }),
    {
      name: 'city-life-3d-save-v1',
    }
  )
);
