export type GameMode = 'menu' | 'playing' | 'paused';

export type WeatherType = 'sunny' | 'cloudy' | 'rain' | 'fog';

export type VehicleCategory =
  | 'sports'
  | 'supercar'
  | 'suv'
  | 'sedan'
  | 'police'
  | 'taxi'
  | 'offroad'
  | 'truck'
  | 'sport_bike'
  | 'race_bike'
  | 'street_bike'
  | 'dirt_bike'
  | 'scooter';

export type MissionKind =
  | 'driving'
  | 'race'
  | 'checkpoints'
  | 'delivery'
  | 'explore'
  | 'time_trial'
  | 'parking'
  | 'collect';

export interface VehicleSpec {
  id: string;
  name: string;
  category: VehicleCategory;
  price: number;
  color: string;
  accentColor: string;
  maxSpeed: number; // m/s
  accel: number;
  handling: number;
  braking: number;
  length: number;
  width: number;
  height: number;
  description: string;
}

export interface CharacterSpec {
  id: string;
  name: string;
  role: string;
  skinColor: string;
  hairColor: string;
  shirtColor: string;
  pantsColor: string;
  shoeColor: string;
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface MissionDef {
  id: string;
  title: string;
  kind: MissionKind;
  description: string;
  reward: number;
  timeLimit?: number; // seconds
  checkpoints: Vec2[];
  requiresVehicle?: boolean;
}

export interface PoiDef {
  id: string;
  label: string;
  x: number;
  z: number;
  color: string;
  icon: 'garage' | 'petrol' | 'park' | 'beach' | 'shop' | 'cafe';
}

export interface CitySettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  quality: 'low' | 'medium' | 'high';
  showTouchControls: boolean;
  autoDayNight: boolean;
  timeOfDay: number; // 0..24
  weather: WeatherType;
}

export interface MinimapSnapshot {
  playerX: number;
  playerZ: number;
  heading: number;
  inVehicle: boolean;
  vehicles: Array<{ x: number; z: number; isTraffic: boolean; isCurrent: boolean }>;
  npcs: Array<{ x: number; z: number }>;
  collectibles: Array<{ x: number; z: number }>;
  activeTarget: Vec2 | null;
  waypoint: Vec2 | null;
}

export interface LiveHudSnapshot {
  mode: GameMode;
  health: number;
  stamina: number;
  cash: number;
  speedKmh: number;
  gear: string;
  inVehicle: boolean;
  isBike: boolean;
  vehicleName: string | null;
  vehicleHealth: number;
  vehicleFuel: number;
  cameraLabel: string;
  promptText: string | null;
  district: string;
  weather: WeatherType;
  timeLabel: string;
  gpsLabel: string | null;
  gpsDistanceM: number | null;
  gpsAngleDeg: number | null;
  activeMission: {
    id: string;
    title: string;
    step: number;
    totalSteps: number;
    distanceM: number;
    timeLeft: number | null;
    reward: number;
  } | null;
  missionBanner: { title: string; subtitle: string; success: boolean } | null;
  collectiblesFound: number;
  collectiblesTotal: number;
  toast: { id: number; text: string; color: string } | null;
  minimap: MinimapSnapshot;
}

export interface SaveState {
  hasSave: boolean;
  cash: number;
  health: number;
  ownedVehicleIds: string[];
  selectedVehicleId: string;
  selectedCharacterId: string;
  completedMissionIds: string[];
  collectedIds: string[];
  lastX: number;
  lastZ: number;
  settings: CitySettings;
}
