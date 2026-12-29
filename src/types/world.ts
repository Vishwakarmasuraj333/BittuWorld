export type GameMode = 'menu' | 'playing' | 'paused';

export type WeatherType = 'sunny' | 'cloudy' | 'rain' | 'fog';

export type WeaponId = 'fist' | 'pistol' | 'smg' | 'shotgun';

export type VehicleCategory =
  | 'sports'
  | 'supercar'
  | 'suv'
  | 'sedan'
  | 'police'
  | 'taxi'
  | 'offroad'
  | 'truck'
  | 'bus'
  | 'jeep'
  | 'auto'
  | 'cycle'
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

export type RelationshipStage =
  | 'Stranger'
  | 'Acquaintance'
  | 'Friend'
  | 'Close Friend'
  | 'Romantic Interest';

export type OutfitStyle =
  | 'summer_dress'
  | 'party_dress'
  | 'beachwear'
  | 'evening_dress'
  | 'skirt_top'
  | 'denim_casual';

export type PersonalityType =
  | 'Warm'
  | 'Playful'
  | 'Stylish'
  | 'Chill'
  | 'Creative'
  | 'Adventurous';

export interface FemaleNpcProfile {
  id: string;
  name: string;
  age: number; // Always 21+
  role: string;
  personality: PersonalityType;
  outfit: OutfitStyle;
  outfitLabel: string;
  skinColor: string;
  hairColor: string;
  hairStyle: 'ponytail' | 'long' | 'bob';
  topColor: string;
  bottomColor: string;
  shoeColor: string;
  homeX: number;
  homeZ: number;
  activity: 'walk' | 'dance' | 'idle' | 'sit';
  greeting: string;
  bio: string;
}

export interface RelationshipRecord {
  npcId: string;
  points: number;
  stage: RelationshipStage;
  conversations: number;
  lastOutcome: 'accepted' | 'declined' | 'neutral';
}

export interface ArrestRecord {
  id: string;
  crime: string;
  wantedLevel: number;
  fine: number;
  sentenceSec: number;
  at: string;
}

export interface JailState {
  active: boolean;
  crime: string;
  wantedLevel: number;
  fine: number;
  remainingSec: number;
  totalSec: number;
}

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
  variant?: 'default' | 'female' | 'police';
  outfit?: OutfitStyle;
  hairStyle?: 'ponytail' | 'long' | 'bob';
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
  icon: 'garage' | 'petrol' | 'park' | 'beach' | 'shop' | 'cafe' | 'police' | 'club';
}

export interface CitySettings {
  musicVolume: number;
  sfxVolume: number;
  muted: boolean;
  quality: 'low' | 'medium' | 'high' | 'ultra';
  showTouchControls: boolean;
  autoDayNight: boolean;
  timeOfDay: number; // 0..24
  weather: WeatherType;
  reducedMotion?: boolean;
}

export interface MinimapSnapshot {
  playerX: number;
  playerZ: number;
  heading: number;
  inVehicle: boolean;
  vehicles: Array<{ x: number; z: number; isTraffic: boolean; isCurrent: boolean }>;
  police: Array<{ x: number; z: number; chasing: boolean }>;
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
  wantedLevel: number; // 0..5
  evadeProgress: number; // 0..1 when out of sight
  policeAlert: boolean;
  policeStatus: string | null;
  arrestProgress: number; // 0..1 while officer approaches
  busted: boolean;
  jail: JailState | null;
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
  weapon: WeaponId;
  weaponLabel: string;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  kills: number;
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
  relationships: Record<string, RelationshipRecord>;
  arrestHistory: ArrestRecord[];
  lastX: number;
  lastZ: number;
  settings: CitySettings;
}
