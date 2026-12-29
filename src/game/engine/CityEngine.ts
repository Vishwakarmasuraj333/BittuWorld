import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import {
  ArrestRecord,
  CitySettings,
  FemaleNpcProfile,
  GameMode,
  JailState,
  LiveHudSnapshot,
  MissionDef,
  VehicleSpec,
  WeaponId,
  WeatherType,
} from '@/types/world';
import { FEMALE_NPCS } from '@/data/socialCatalog';
import {
  CITY_POIS,
  CITY_SIZE,
  COLLECTIBLE_SPOTS,
  getCharacterById,
  getVehicleById,
  isBikeCategory,
  MISSIONS,
  ROAD_COORDS,
  ROAD_WIDTH,
  VEHICLES,
} from '@/data/catalog';
import { cityAudio } from '@/game/audio/CityAudio';
import { buildCharacterModel, PlayerRig } from '@/game/models/characterModel';
import { buildCityBusModel, buildVehicleModel, VehicleCustomOptions, VehicleRig } from '@/game/models/vehicleModels';
import {
  createBuildingFacadeTex,
  createCrosswalkTex,
  createGlowSpriteTex,
  createGrassTex,
  createRoadTextureSet,
  createSandTex,
  createSidewalkTextureSet,
  createSignTex,
} from '@/game/textures/cityTextures';
import {
  ChopperRig,
  createCoastalChopper,
  createDiverseTreeManager,
  createOceanWater,
  createPalmManager,
  createRainbowArc,
  createSkyDome,
  DiverseTreeManager,
  OceanSystem,
  PalmManager,
  RainbowSystem,
  SkySystem,
} from '@/game/environment/tropicalEnvironment';
import {
  createWildlifeSystem,
  WildlifeSystem,
  WorldEventName,
} from '@/game/environment/wildlifeSystem';

interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

interface DrivableVehicle {
  id: string;
  spec: VehicleSpec;
  rig: VehicleRig;
  x: number;
  z: number;
  heading: number;
  speed: number;
  steerAngle: number;
  health: number;
  fuel: number;
  tiltZ: number;
  pitchX: number;
  drifting: boolean;
}

interface TrafficActor {
  mesh: THREE.Object3D;
  rig?: VehicleRig;
  spec: VehicleSpec;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  pos: number;
  speed: number;
  halfLen: number;
  halfWid: number;
}

interface EjectedDriver {
  rig: PlayerRig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  vy: number;
  heading: number;
  life: number;
}

interface NpcActor {
  rig: PlayerRig;
  axis: 'x' | 'z';
  dir: 1 | -1;
  sidewalkCoord: number;
  pos: number;
  speed: number;
  hp: number;
  downTimer: number;
}

const WEAPON_DEFS: Record<WeaponId, { label: string; range: number; damage: number; maxAmmo: number; cooldown: number; color: string }> = {
  fist: { label: 'FIST', range: 4.8, damage: 40, maxAmmo: 0, cooldown: 0.36, color: '#facc15' },
  pistol: { label: 'PISTOL', range: 38, damage: 48, maxAmmo: 15, cooldown: 0.25, color: '#38bdf8' },
  smg: { label: 'SMG', range: 32, damage: 28, maxAmmo: 30, cooldown: 0.11, color: '#fb923c' },
  shotgun: { label: 'SHOTGUN', range: 22, damage: 95, maxAmmo: 6, cooldown: 0.58, color: '#ef4444' },
};
const WEAPON_ORDER: WeaponId[] = ['fist', 'pistol', 'smg', 'shotgun'];

interface SmokeParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  active: boolean;
}

interface PoliceUnit {
  rig: VehicleRig;
  x: number;
  z: number;
  heading: number;
  speed: number;
  patrolTargetIdx: number;
  chasing: boolean;
}

export interface EngineCallbacks {
  onHud: (snapshot: LiveHudSnapshot) => void;
  onCashGain: (amount: number) => void;
  onCollect: (id: string, value: number) => void;
  onMissionComplete: (missionId: string, reward: number) => void;
  onSavePosition: (x: number, z: number) => void;
  onHealthChange: (hp: number) => void;
  onOpenMap: () => void;
  onOpenGarage: () => void;
  onOpenSocial: (npc: FemaleNpcProfile) => void;
  onArrest: (record: ArrestRecord) => void;
  onTogglePause: () => void;
}

export interface VirtualInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (positive forward)
  sprint: boolean;
  jump: boolean;
  handbrake: boolean;
}

const CAMERA_MODES = ['Chase', 'Wide', 'Hood', 'Cockpit', 'Orbit'] as const;

function wrapAngle(a: number): number {
  let d = a % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  return current + wrapAngle(target - current) * Math.min(1, alpha);
}

export class CityEngine {
  private container: HTMLElement;
  private cb: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private pmremGenerator: THREE.PMREMGenerator;
  private envRenderTarget: THREE.WebGLRenderTarget | null = null;
  private lastEnvBucket = -1;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private skySystem: SkySystem;
  private oceanSystem: OceanSystem;
  private palmManager: PalmManager;
  private treeManager: DiverseTreeManager;
  private rainbow: RainbowSystem;
  private wildlife: WildlifeSystem;
  private chopper: ChopperRig;
  private roadWetness = 0; // 0 = dry, 1 = soaked (smoothly wets in rain & dries afterward!)
  private windStrength = 0.35; // 0..1 dynamic wind coupled to weather
  private lastDayPhase: 'day' | 'sunset' | 'night' = 'sunset';
  private lastWeatherEv: WeatherType = 'sunny';
  private worldEventLog: Array<{ event: WorldEventName; at: string }> = [];
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;
  private lampBulbs: THREE.MeshBasicMaterial[] = [];
  private lampFlares: THREE.Sprite[] = [];
  private lampPools: THREE.Mesh[] = [];
  private lampPoolGeo = new THREE.PlaneGeometry(14, 14);
  private lampPoolMat = new THREE.MeshBasicMaterial({
    map: createGlowSpriteTex('#fef3c7', '#f59e0b'),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  private nightReflectors: THREE.MeshBasicMaterial[] = [];
  private windowMaterials: THREE.MeshStandardMaterial[] = [];
  private roadMaterials: THREE.MeshStandardMaterial[] = [];
  private rainPoints: THREE.LineSegments;
  private splashPool: Array<{ mesh: THREE.Mesh; life: number }> = [];
  private dustMotes: THREE.Points;
  private smokePool: SmokeParticle[] = [];

  private playerRig!: PlayerRig;
  private playerX = -24;
  private playerY = 0.14;
  private playerZ = 121.8;
  private playerVelX = 0;
  private playerVelY = 0;
  private playerVelZ = 0;
  private landTimer = 0;
  private wasAirborne = false;
  private playerHeading = -Math.PI * 0.48;
  private health = 100;
  private stamina = 100;
  private cash = 2500;
  private footstepTimer = 0;

  private colliders: AABB[] = [];
  private vehicles: DrivableVehicle[] = [];
  private activeVehicle: DrivableVehicle | null = null;
  private traffic: TrafficActor[] = [];
  private npcs: NpcActor[] = [];
  private cyclists: Array<{ group: THREE.Group; rider: PlayerRig; wheels: THREE.Object3D[]; pos: number; laneZ: number; dir: 1 | -1; speed: number }> = [];
  private ejectedDrivers: EjectedDriver[] = [];
  private seatedNpcs: PlayerRig[] = [];
  private femaleNpcs: Array<{ profile: FemaleNpcProfile; rig: PlayerRig; x: number; z: number; baseHeading: number; walkOffset: number }> = [];
  private policeOfficers: Array<{ rig: PlayerRig; x: number; z: number; baseX: number; baseZ: number; phase: number; isFemale: boolean; hp: number; downTimer: number }> = [];
  // Weapon & combat state
  private weapon: WeaponId = 'pistol';
  private weaponAmmo: Record<WeaponId, number> = { fist: 0, pistol: 15, smg: 30, shotgun: 6 };
  private fireCooldown = 0;
  private reloadTimer = 0;
  private kills = 0;
  private tracers: Array<{ line: THREE.Line; life: number }> = [];
  private muzzleFlash!: THREE.Mesh;
  private muzzleTimer = 0;
  private ptrDownTime = 0;
  private ptrDownX = 0;
  private ptrDownY = 0;
  private danceTiles: THREE.MeshBasicMaterial[] = [];
  private activeSocialNpcId: string | null = null;
  private jailState: JailState | null = null;
  private lastCrime = 'Reckless Driving';
  private policeStatus: string | null = null;
  private lastKnownPlayerX = 0;
  private lastKnownPlayerZ = 0;
  private policeSearching = false;
  private speedWarnCooldown = 0;
  private npcEventTimer = 24;
  private collectibleMeshes = new Map<string, THREE.Mesh>();
  private collectedIds = new Set<string>();

  // Mission state
  private activeMission: MissionDef | null = null;
  private missionStep = 0;
  private missionTimeLeft: number | null = null;
  private beaconGroup: THREE.Group;
  private waypoint: { x: number; z: number } | null = null;
  private waypointGroup: THREE.Group;
  private missionBanner: LiveHudSnapshot['missionBanner'] = null;
  private missionBannerTimer = 0;
  private trafficSignalBulbs: Array<{ red: THREE.MeshBasicMaterial; green: THREE.MeshBasicMaterial; axis: 'x' | 'z' }> = [];
  private signalTimer = 0;
  private greenAxis: 'x' | 'z' = 'x';
  private stormFlash = 0;
  private stormTimer = 6.5;

  // V2 Police Pursuit, Doors, Skid Pool, Showroom & Instanced Trees
  private policeUnits: PoliceUnit[] = [];
  private wantedLevel = 0;
  private evadeTimer = 0;
  private bustTimer = 0;
  private busted = false;
  private doorAnimTimer = 0;
  private doorAnimVehicle: DrivableVehicle | null = null;
  private entryClipTimer = 0;
  private entryClipKind: 'enter' | 'exit' = 'enter';
  private skidPool: THREE.Mesh[] = [];
  private skidIdx = 0;
  private showroomSpinner: THREE.Group | null = null;
  private treeCoords: Array<{ x: number; z: number; color: string; s: number }> = [];
  private oceanMesh: THREE.Mesh | null = null;
  private headlightsOverride: boolean | null = null;
  private contextLost = false;
  private useComposerFallback = false;

  // V4 Flyable Helicopter on Beachfront Helipad!
  private flyHeli!: ChopperRig;
  private heliX = 36;
  private heliY = 1.5;
  private heliZ = 166;
  private heliHeading = Math.PI;
  private heliSpeed = 0;
  private heliVertSpeed = 0;
  private heliRpm = 0;
  private inHeli = false;

  // Smooth 360° GTA-style Camera State
  private camYaw = -Math.PI * 0.56;
  private camPitch = 0.08;
  private targetCamYaw = -Math.PI * 0.56;
  private targetCamPitch = 0.08;
  private camDistOffset = 0;
  private targetCamDistOffset = 0;
  private camHoldTimer = 0; // keeps camera where player aimed after dragging!
  private camModeIdx = 0;
  private lastEnterExitMs = 0;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private camLookPos = new THREE.Vector3(-24, 1.8, 121.2);

  // Mode & Settings
  private mode: GameMode = 'menu';
  private settings: CitySettings = {
    musicVolume: 0.25,
    sfxVolume: 0.72,
    muted: false,
    quality: 'high',
    showTouchControls: false,
    autoDayNight: true,
    timeOfDay: 13.5,
    weather: 'sunny',
  };
  private toast: LiveHudSnapshot['toast'] = null;
  private toastTimer = 0;
  private toastSeq = 1;

  // Input
  private keys = new Set<string>();
  private virtualInput: VirtualInputState = {
    moveX: 0,
    moveY: 0,
    sprint: false,
    jump: false,
    handbrake: false,
  };

  // Loop
  private rafId: number | null = null;
  private lastTs = 0;
  private elapsed = 0;
  private hudTimer = 0;
  private saveTimer = 0;
  private disposed = false;
  private ro: ResizeObserver;

  constructor(container: HTMLElement, cb: EngineCallbacks) {
    this.container = container;
    this.cb = cb;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f7a259');
    this.scene.fog = new THREE.Fog('#e69d67', 85, 320);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 950);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Post-processing cinematic Bloom + Tone Mapping (half-res bloom keeps high FPS!)
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(256, Math.floor(w / 2)), Math.max(256, Math.floor(h / 2))),
      0.22,
      0.48,
      0.9
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // WebGL context-loss recovery (prevents permanent black screen!)
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
      this.lastEnvBucket = -1;
      this.updateAtmosphere();
    });

    // PMREM generator for realistic sunset/sky reflections on car paint, glass & wet asphalt!
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.pmremGenerator.compileEquirectangularShader();

    // Realistic GLSL Sky Dome, Animated Ocean Shader, Swaying Palms & Coastal Chopper
    this.skySystem = createSkyDome();
    this.scene.add(this.skySystem.mesh);

    this.oceanSystem = createOceanWater();
    this.scene.add(this.oceanSystem.mesh);
    this.oceanMesh = this.oceanSystem.mesh;

    this.palmManager = createPalmManager();
    this.scene.add(this.palmManager.group);

    this.treeManager = createDiverseTreeManager();
    this.scene.add(this.treeManager.group);

    this.rainbow = createRainbowArc();
    this.scene.add(this.rainbow.group);

    this.wildlife = createWildlifeSystem();
    this.scene.add(this.wildlife.group);

    this.chopper = createCoastalChopper('#1e293b', '#f97316');
    this.scene.add(this.chopper.group);

    // V4 Flyable Civilian Helicopter parked on Sunset Beach Helipad!
    this.flyHeli = createCoastalChopper('#0284c7', '#fef08a');
    this.flyHeli.group.position.set(this.heliX, this.heliY, this.heliZ);
    this.flyHeli.group.rotation.y = this.heliHeading;
    this.scene.add(this.flyHeli.group);

    const helipad = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.6, 0.32, 32),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.78 })
    );
    helipad.position.set(36, 0.14, 166);
    helipad.receiveShadow = true;
    const hRing = new THREE.Mesh(
      new THREE.RingGeometry(5.6, 6.2, 32),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
    );
    hRing.rotation.x = -Math.PI / 2;
    hRing.position.set(36, 0.32, 166);
    this.scene.add(helipad, hRing);

    // Warm Golden-Hour Lighting
    this.ambientLight = new THREE.AmbientLight('#ffdcb8', 0.42);
    this.scene.add(this.ambientLight);
    this.hemiLight = new THREE.HemisphereLight('#78a8d8', '#7d5738', 0.72);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight('#ffd199', 2.25);
    this.sunLight.position.set(120, 38, 95);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.bias = -0.0004;
    this.sunLight.shadow.normalBias = 0.04;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 520;
    this.sunLight.shadow.camera.left = -185;
    this.sunLight.shadow.camera.right = 185;
    this.sunLight.shadow.camera.top = 185;
    this.sunLight.shadow.camera.bottom = -185;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Warm floating coastal sunset dust motes / sunlit air particles
    const dustCount = 240;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 160;
      dustPos[i * 3 + 1] = 0.8 + Math.random() * 14;
      dustPos[i * 3 + 2] = 60 + Math.random() * 120;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    this.dustMotes = new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: '#fde68a', size: 0.24, transparent: true, opacity: 0.42, depthWrite: false })
    );
    this.scene.add(this.dustMotes);

    // Mission beacon pillar
    this.beaconGroup = new THREE.Group();
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 3.2, 42, 20, 1, true),
      new THREE.MeshBasicMaterial({
        color: '#facc15',
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    beam.position.y = 21;
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.6, 0.25, 10, 32),
      new THREE.MeshBasicMaterial({ color: '#fef08a' })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.35;
    this.beaconGroup.add(beam, ring);
    this.beaconGroup.visible = false;
    this.scene.add(this.beaconGroup);

    // Custom GPS Waypoint pillar (neon cyan!)
    this.waypointGroup = new THREE.Group();
    const wpBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.4, 38, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
    );
    wpBeam.position.y = 19;
    this.waypointGroup.add(wpBeam);
    this.waypointGroup.visible = false;
    this.scene.add(this.waypointGroup);

    // Pooled rain streaks
    const rainCount = 650;
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 40;
      const rz = (Math.random() - 0.5) * 90;
      rainPos[i * 6] = rx;
      rainPos[i * 6 + 1] = ry;
      rainPos[i * 6 + 2] = rz;
      rainPos[i * 6 + 3] = rx - 0.2;
      rainPos[i * 6 + 4] = ry - 1.6;
      rainPos[i * 6 + 5] = rz;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainPoints = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.55 })
    );
    this.rainPoints.visible = false;
    this.scene.add(this.rainPoints);

    // Pooled expanding rain splash rings on ground during rainfall
    const spGeo = new THREE.RingGeometry(0.18, 0.28, 12);
    spGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(
        spGeo,
        new THREE.MeshBasicMaterial({ color: '#bae6fd', transparent: true, opacity: 0.45, depthWrite: false })
      );
      m.visible = false;
      this.scene.add(m);
      this.splashPool.push({ mesh: m, life: 0 });
    }

    // Smoke pool (drift + damage smoke!)
    const sGeo = new THREE.SphereGeometry(0.45, 8, 6);
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.6 });
      const mesh = new THREE.Mesh(sGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.smokePool.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, active: false });
    }

    // Tire skid mark pool (reusable flat asphalt quads laid down when drifting!)
    const skidGeo = new THREE.PlaneGeometry(0.42, 1.5);
    const skidMat = new THREE.MeshBasicMaterial({ color: '#0b0e14', transparent: true, opacity: 0.45, depthWrite: false });
    for (let i = 0; i < 36; i++) {
      const sm = new THREE.Mesh(skidGeo, skidMat);
      sm.rotation.x = -Math.PI / 2;
      sm.visible = false;
      this.scene.add(sm);
      this.skidPool.push(sm);
    }

    // Build entire living open-world city
    this.buildCityWorld();
    this.flushInstancedTrees();
    this.buildCollectibles();
    this.spawnParkedVehicles();
    this.spawnTraffic();
    this.spawnPolicePatrols();
    this.spawnNpcs();
    this.buildCoastalProps();
    this.buildBeachClubAndPoliceStation();
    this.spawnFemaleNpcs();
    this.spawnPoliceOfficers();
    this.setCharacter('alex_street');
    this.updateAtmosphere();
    this.dispatchWorldEvent('WORLD_START');

    this.bindEvents();
    this.ro = new ResizeObserver(() => this.onResize());
    this.ro.observe(container);

    this.lastTs = performance.now();
    this.loop(this.lastTs);
  }

  public hydrateState(data: {
    cash: number;
    health: number;
    characterId: string;
    collectedIds: string[];
    x?: number;
    z?: number;
    settings: CitySettings;
  }) {
    this.cash = data.cash;
    this.health = data.health;
    this.collectedIds = new Set(data.collectedIds);
    this.collectibleMeshes.forEach((m, id) => {
      m.visible = !this.collectedIds.has(id);
    });
    this.setCharacter(data.characterId);
    if (typeof data.x === 'number' && typeof data.z === 'number') {
      this.playerX = data.x;
      this.playerZ = data.z;
    }
    this.applySettings(data.settings);
  }

  public setMode(mode: GameMode) {
    this.mode = mode;
    if (mode !== 'playing') {
      this.keys.clear();
      cityAudio.updateEngine(false, 0);
      cityAudio.setRain(false);
      cityAudio.setSiren(false);
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock();
      }
    } else {
      cityAudio.unlock();
      cityAudio.setRain(this.settings.weather === 'rain');
    }
    this.emitHud();
  }

  public applySettings(next: CitySettings) {
    this.settings = { ...next };
    cityAudio.setPrefs(next.sfxVolume, next.muted);
    cityAudio.setRain(this.mode === 'playing' && next.weather === 'rain');
    const baseDpr = window.devicePixelRatio || 1;
    const dpr =
      next.quality === 'low'
        ? 0.9
        : next.quality === 'medium'
          ? Math.min(baseDpr, 1.25)
          : next.quality === 'high'
            ? Math.min(baseDpr, 1.85)
            : Math.min(baseDpr, 2.25);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = next.quality !== 'low';
    this.sunLight.castShadow = next.quality !== 'low';
    this.bloomPass.enabled = next.quality !== 'low';
    this.bloomPass.strength = next.quality === 'ultra' ? 0.3 : next.quality === 'high' ? 0.22 : 0.14;
    this.renderer.toneMappingExposure = next.quality === 'ultra' ? 1.1 : 1.05;
    this.updateAtmosphere();
    this.emitHud();
  }

  public setCharacter(characterId: string) {
    const spec = getCharacterById(characterId);
    if (this.playerRig && this.playerRig.root.parent) {
      this.playerRig.root.parent.remove(this.playerRig.root);
    }
    this.playerRig = buildCharacterModel(spec);
    if (this.activeVehicle) {
      this.mountRiderOnVehicle(this.activeVehicle);
    } else {
      this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
      this.playerRig.root.visible = !this.inHeli;
      this.scene.add(this.playerRig.root);
    }
  }

  private mountRiderOnVehicle(v: DrivableVehicle) {
    const isBike = isBikeCategory(v.spec.category);
    const isCycle = v.spec.category === 'cycle';
    const isAuto = v.spec.category === 'auto';
    const isScooter = v.spec.category === 'scooter';
    const isBus = v.spec.category === 'bus';
    const isJeep = v.spec.category === 'jeep';
    const isSuv = v.spec.category === 'suv' || v.spec.category === 'offroad';
    const isTruck = v.spec.category === 'truck';
    if (this.playerRig.root.parent) this.playerRig.root.parent.remove(this.playerRig.root);
    v.rig.group.add(this.playerRig.root);
    this.playerRig.root.visible = true;
    if (isBike) {
      // Positioned cleanly astride saddle so hands grip bike/scooter/cycle handlebars directly!
      this.playerRig.root.position.set(0, isCycle ? 0.56 : isScooter ? 0.48 : 0.58, isCycle ? 0.16 : isScooter ? 0.14 : 0.18);
      this.playerRig.root.rotation.set(0, 0, 0);
      this.playerRig.root.scale.setScalar(isCycle ? 0.86 : 0.92);
    } else if (isAuto) {
      this.playerRig.root.position.set(0, 0.42, -0.04);
      this.playerRig.root.rotation.set(0, 0, 0);
      this.playerRig.root.scale.setScalar(0.82);
    } else if (isBus) {
      this.playerRig.root.position.set(-0.68, 0.72, -3.72);
      this.playerRig.root.rotation.set(0, 0, 0);
      this.playerRig.root.scale.setScalar(0.84);
    } else if (isJeep) {
      // Open-top Jeep: driver sits clearly visible behind the roll-cage & steering wheel!
      this.playerRig.root.position.set(-0.4, 0.44, 0.2);
      this.playerRig.root.rotation.set(0, 0, 0);
      this.playerRig.root.scale.setScalar(0.82);
    } else {
      // Lowered cleanly INSIDE cabin so head never pokes through low sports car roofs!
      this.playerRig.root.position.set(-0.36, isTruck ? 0.62 : isSuv ? 0.32 : 0.02, isTruck ? -2.02 : 0.16);
      this.playerRig.root.rotation.set(0, 0, 0);
      this.playerRig.root.scale.setScalar(isTruck ? 0.8 : isSuv ? 0.78 : 0.7);
    }
  }

  public spawnVehicleNearPlayer(vehicleId: string, custom?: VehicleCustomOptions) {
    const spec = getVehicleById(vehicleId);
    const rig = buildVehicleModel(spec, false, custom);
    // Snap garage deliveries cleanly onto the nearest road lane so cars never spawn on sidewalk curbs!
    const nearestRoadZ = ROAD_COORDS.reduce((a, b) => (Math.abs(b - this.playerZ) < Math.abs(a - this.playerZ) ? b : a));
    const sx = this.playerX + Math.sin(this.playerHeading) * 2.5;
    const sz = Math.abs(this.playerZ - nearestRoadZ) < 16 ? nearestRoadZ - 3.6 : this.playerZ + 4.5;
    const spawnHeading = Math.abs(this.playerZ - nearestRoadZ) < 16 ? -Math.PI / 2 : this.playerHeading;
    rig.group.position.set(sx, 0, sz);
    rig.group.rotation.y = spawnHeading;
    this.scene.add(rig.group);
    const v: DrivableVehicle = {
      id: `spawn_${Date.now()}`,
      spec,
      rig,
      x: sx,
      z: sz,
      heading: spawnHeading,
      speed: 0,
      steerAngle: 0,
      health: 100,
      fuel: 100,
      tiltZ: 0,
      pitchX: 0,
      drifting: false,
    };
    this.vehicles.push(v);
    if (this.activeVehicle) this.exitVehicle();
    this.enterVehicle(v);
    this.updateAtmosphere();
    this.showToast(`Delivered ${spec.name}!`, '#facc15');
  }

  public startMission(mission: MissionDef) {
    this.activeMission = mission;
    this.missionStep = 0;
    this.missionTimeLeft = mission.timeLimit ?? null;
    this.updateBeacon();
    this.showToast(`Mission Started: ${mission.title}`, '#38bdf8');
    this.emitHud();
  }

  public cancelMission() {
    this.activeMission = null;
    this.missionTimeLeft = null;
    this.beaconGroup.visible = false;
    this.emitHud();
  }

  public setWaypoint(x: number, z: number) {
    this.waypoint = { x, z };
    this.waypointGroup.position.set(x, 0, z);
    this.waypointGroup.visible = true;
    this.showToast('GPS Waypoint Set', '#38bdf8');
    this.emitHud();
  }

  public clearWaypoint() {
    this.waypoint = null;
    this.waypointGroup.visible = false;
    this.emitHud();
  }

  public resetVehicle() {
    if (!this.activeVehicle) return;
    // Snap cleanly onto nearest road coordinate!
    const nearestX = ROAD_COORDS.reduce((a, b) => (Math.abs(b - this.activeVehicle!.x) < Math.abs(a - this.activeVehicle!.x) ? b : a));
    this.activeVehicle.x = nearestX;
    this.activeVehicle.speed = 0;
    this.activeVehicle.health = Math.max(this.activeVehicle.health, 60);
    this.showToast('Vehicle reset to road', '#38bdf8');
  }

  public toggleEnterExit() {
    const now = performance.now();
    if (now - this.lastEnterExitMs < 550) return;
    if (this.inHeli) {
      this.lastEnterExitMs = now;
      this.exitHeli();
      return;
    }
    if (this.activeVehicle) {
      this.lastEnterExitMs = now;
      this.exitVehicle();
      return;
    }
    if (Math.hypot(this.playerX - this.heliX, this.playerZ - this.heliZ) < 9 && this.heliY < 4) {
      this.lastEnterExitMs = now;
      this.enterHeli();
      return;
    }
    const nearestCar = this.findNearestVehicle(7.2);
    if (nearestCar) {
      this.lastEnterExitMs = now;
      this.enterVehicle(nearestCar);
      return;
    }
    // Let player also hijack ANY moving/stopped AI traffic car or bus — opens door & ejects NPC driver!
    const nearTrafficIdx = this.findNearestTrafficIdx(7.4);
    if (nearTrafficIdx >= 0) {
      this.lastEnterExitMs = now;
      this.hijackTrafficVehicle(nearTrafficIdx);
      return;
    }
    const nearestNpc = this.findNearestFemaleNpc(4.8);
    if (nearestNpc) {
      this.lastEnterExitMs = now;
      this.activeSocialNpcId = nearestNpc.id;
      this.cb.onOpenSocial(nearestNpc);
    }
  }

  private enterHeli() {
    this.inHeli = true;
    this.playerRig.root.visible = false;
    this.camYaw = this.heliHeading;
    cityAudio.playDoor();
    this.showToast('Helicopter: Space Ascend • Ctrl Descend • WASD Fly • E Exit', '#38bdf8');
    this.emitHud();
  }

  private exitHeli() {
    this.inHeli = false;
    this.heliSpeed = 0;
    this.heliVertSpeed = 0;
    this.playerX = this.heliX + 3.4;
    this.playerZ = this.heliZ;
    this.playerY = Math.max(0.14, this.heliY - 1.3);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.visible = true;
    cityAudio.updateEngine(false, 0);
    cityAudio.playDoor();
    this.emitHud();
  }

  private updateHeliControl(dt: number) {
    const pitchIn = (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) - (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0);
    const yawIn = (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0) - (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0);
    const up = this.keys.has(' ') ? 1 : 0;
    const down = this.keys.has('control') ? 1 : 0;

    this.heliRpm = Math.min(1, this.heliRpm + dt * 1.4);
    this.flyHeli.mainRotor.rotation.y += dt * (8 + 26 * this.heliRpm);
    this.flyHeli.tailRotor.rotation.x += dt * (10 + 30 * this.heliRpm);

    this.heliVertSpeed += ((up - down) * 14 - this.heliVertSpeed) * Math.min(1, dt * 4);
    this.heliY = Math.max(1.5, Math.min(110, this.heliY + this.heliVertSpeed * dt));

    if (this.heliY > 2.2) {
      this.heliSpeed += (pitchIn * 36 - this.heliSpeed) * Math.min(1, dt * 2.6);
      this.heliHeading += yawIn * 1.55 * dt;
    } else {
      this.heliSpeed *= Math.max(0, 1 - dt * 4);
    }

    this.heliX -= Math.sin(this.heliHeading) * this.heliSpeed * dt;
    this.heliZ -= Math.cos(this.heliHeading) * this.heliSpeed * dt;
    this.heliX = Math.max(-240, Math.min(240, this.heliX));
    this.heliZ = Math.max(-220, Math.min(250, this.heliZ));

    this.flyHeli.group.position.set(this.heliX, this.heliY, this.heliZ);
    this.flyHeli.group.rotation.set(pitchIn * -0.14, this.heliHeading, yawIn * 0.16);
    this.playerX = this.heliX;
    this.playerZ = this.heliZ;
    this.playerY = this.heliY;
    cityAudio.updateEngine(true, 0.35 + (this.heliY / 110) * 0.4 + Math.abs(this.heliSpeed) / 60, true);
    if (!this.isDraggingCam && this.camHoldTimer <= 0 && CAMERA_MODES[this.camModeIdx] !== 'Orbit') {
      this.targetCamYaw = lerpAngle(this.targetCamYaw, this.heliHeading, dt * 3.5);
    }
  }

  public setVirtualInput(input: Partial<VirtualInputState>) {
    this.virtualInput = { ...this.virtualInput, ...input };
  }

  public teleportTo(x: number, z: number, heading = 0, label?: string) {
    if (this.inHeli) this.exitHeli();
    if (this.activeVehicle) this.exitVehicle();
    this.playerX = x;
    this.playerZ = z;
    this.playerY = 0.14;
    this.playerHeading = heading;
    this.camYaw = heading;
    this.targetCamYaw = heading;
    this.camPitch = 0.1;
    this.targetCamPitch = 0.1;
    this.playerRig.root.position.set(x, 0.14, z);
    this.playerRig.root.rotation.y = heading;
    if (label) this.showToast(label, '#48D8FF');
    this.emitHud();
  }

  public setSocialActive(npcId: string | null) {
    this.activeSocialNpcId = npcId;
  }

  public releaseFromJail(payBail = false) {
    if (payBail && this.jailState && this.jailState.remainingSec > 0) {
      this.cash = Math.max(0, this.cash - 150);
      this.cb.onCashGain(-150);
      this.showToast('Bail paid ($150) — Released!', '#38bdf8');
    } else {
      this.showToast('Sentence complete — Released from Metro PD!', '#22c55e');
    }
    this.jailState = null;
    this.busted = false;
    this.wantedLevel = 0;
    this.evadeTimer = 0;
    this.bustTimer = 0;
    this.policeStatus = null;
    // Release cleanly outside Metro Police Station!
    if (this.activeVehicle) this.exitVehicle();
    if (this.inHeli) this.exitHeli();
    this.playerX = -88;
    this.playerZ = -68;
    this.playerY = 0.14;
    this.playerHeading = Math.PI;
    this.camYaw = Math.PI;
    this.targetCamYaw = Math.PI;
    cityAudio.setSiren(false);
    this.emitHud();
  }

  public respawnPlayer() {
    if (this.inHeli) this.exitHeli();
    if (this.activeVehicle) this.exitVehicle();
    this.playerX = -24;
    this.playerZ = 121.2;
    this.playerY = 0.14;
    this.playerHeading = -Math.PI * 0.48;
    this.camYaw = -Math.PI * 0.56;
    this.targetCamYaw = -Math.PI * 0.56;
    this.camPitch = 0.08;
    this.targetCamPitch = 0.08;
    this.camHoldTimer = 0;
    this.health = 100;
    this.stamina = 100;
    this.wantedLevel = 0;
    this.evadeTimer = 0;
    this.bustTimer = 0;
    this.busted = false;
    cityAudio.setSiren(false);
    this.cb.onHealthChange(100);
  }

  public setCash(cash: number) {
    this.cash = cash;
  }

  private showToast(text: string, color = '#facc15') {
    this.toast = { id: this.toastSeq++, text, color };
    this.toastTimer = 1.9;
  }

  private updateBeacon() {
    if (!this.activeMission) {
      this.beaconGroup.visible = false;
      return;
    }
    const cp = this.activeMission.checkpoints[this.missionStep];
    if (cp) {
      this.beaconGroup.position.set(cp.x, 0, cp.z);
      this.beaconGroup.visible = true;
    }
  }

  // --- WORLD CONSTRUCTION ---
  private buildCityWorld() {
    // Base city ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(CITY_SIZE + 80, CITY_SIZE + 80),
      new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Road grid with realistic weathered grey-charcoal PBR asphalt, bump cracks & wet puddle sheen!
    const roadSetV = createRoadTextureSet(false);
    const roadSetH = createRoadTextureSet(true);
    const crossTex = createCrosswalkTex();
    const roadMatV = new THREE.MeshStandardMaterial({
      map: roadSetV.map,
      bumpMap: roadSetV.bumpMap,
      bumpScale: 0.06,
      roughnessMap: roadSetV.roughnessMap,
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const roadMatH = new THREE.MeshStandardMaterial({
      map: roadSetH.map,
      bumpMap: roadSetH.bumpMap,
      bumpScale: 0.06,
      roughnessMap: roadSetH.roughnessMap,
      roughness: 0.72,
      metalness: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const crossMat = new THREE.MeshStandardMaterial({
      map: crossTex,
      roughness: 0.68,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.roadMaterials.push(roadMatV, roadMatH, crossMat);

    // Vertical & Horizontal road segments
    ROAD_COORDS.forEach((rx) => {
      for (let seg = -176; seg <= 132; seg += 88) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, 72), roadMatV);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(rx, 0.01, seg + 44);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
      }
    });
    ROAD_COORDS.forEach((rz) => {
      for (let seg = -176; seg <= 132; seg += 88) {
        const mesh = new THREE.Mesh(new THREE.PlaneGeometry(72, ROAD_WIDTH), roadMatH);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(seg + 44, 0.012, rz);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
      }
    });
    // Crosswalk intersections, cycling Traffic Signals & rich mid-block Night Road Streetlights!
    ROAD_COORDS.forEach((rx) => {
      ROAD_COORDS.forEach((rz) => {
        const inter = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_WIDTH, ROAD_WIDTH), crossMat);
        inter.rotation.x = -Math.PI / 2;
        inter.position.set(rx, 0.02, rz);
        inter.receiveShadow = true;
        this.scene.add(inter);

        this.addStreetlight(rx + ROAD_WIDTH * 0.5 + 1.5, rz + ROAD_WIDTH * 0.5 + 1.5);
        this.addTrafficLight(rx - ROAD_WIDTH * 0.5 - 1.4, rz - ROAD_WIDTH * 0.5 - 1.4, 'x');
        this.addTrafficLight(rx + ROAD_WIDTH * 0.5 + 1.4, rz - ROAD_WIDTH * 0.5 - 1.4, 'z');
      });
    });

    // Mid-block streetlights & glowing amber/cyan road-stud reflectors along ALL roads (epic Night lighting!)
    const studGeo = new THREE.BoxGeometry(0.28, 0.05, 0.28);
    const studAmberMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });
    const studCyanMat = new THREE.MeshBasicMaterial({ color: '#38bdf8' });
    this.nightReflectors.push(studAmberMat, studCyanMat);
    ROAD_COORDS.forEach((r) => {
      [-88, 0, 88].forEach((m) => {
        // Horizontal mid-block lamps (north & south curb)
        this.addStreetlight(m - 14, r - ROAD_WIDTH * 0.5 - 1.3);
        this.addStreetlight(m + 14, r + ROAD_WIDTH * 0.5 + 1.3);
        // Vertical mid-block lamps
        this.addStreetlight(r + ROAD_WIDTH * 0.5 + 1.3, m);
      });
      // Glowing cat's-eye road reflectors every 14m along main lanes
      for (let p = -140; p <= 140; p += 16) {
        if (ROAD_COORDS.some((rc) => Math.abs(p - rc) < 9)) continue;
        const sH = new THREE.Mesh(studGeo, r === 132 ? studCyanMat : studAmberMat);
        sH.position.set(p, 0.045, r);
        this.scene.add(sH);
        const sV = new THREE.Mesh(studGeo, studAmberMat);
        sV.position.set(r, 0.045, p);
        this.scene.add(sV);
      }
    });

    // City blocks between roads (-88, 0, 88)
    const sidewalkSet = createSidewalkTextureSet();
    const grassTex = createGrassTex();
    const modernColors = ['#5c718a', '#68798a', '#7c7268', '#4f6278', '#657282', '#4e657d'];
    const decoPalettes = [
      { base: '#f7d1b0', trim: '#14b8a6' },
      { base: '#fde4c7', trim: '#f43f5e' },
      { base: '#c7efe5', trim: '#fb923c' },
      { base: '#f9c6c9', trim: '#0ea5e9' },
      { base: '#fef3c7', trim: '#2dd4bf' },
    ];
    const blockCenters = [-88, 0, 88];
    const swMat = new THREE.MeshStandardMaterial({
      map: sidewalkSet.map,
      bumpMap: sidewalkSet.bumpMap,
      bumpScale: 0.06,
      roughnessMap: sidewalkSet.roughnessMap,
      roughness: 0.88,
      metalness: 0.08,
    });

    blockCenters.forEach((bx) => {
      blockCenters.forEach((bz) => {
        // Sidewalk slab with crisp limestone curb feel
        const sw = new THREE.Mesh(new THREE.BoxGeometry(72, 0.28, 72), swMat);
        sw.position.set(bx, 0.04, bz);
        sw.receiveShadow = true;
        this.scene.add(sw);

        if (bx === 0 && bz === 0) {
          this.buildCentralPark();
        } else if (bx === -88 && bz === 0) {
          this.buildAutoGarage(bx, bz);
        } else if (bx === 88 && bz === 0) {
          this.buildPetrolStation(bx, bz);
        } else if (bx === -88 && bz === 88) {
          this.buildShowroom(bx, bz);
        } else if (bx === -88 && bz === -88) {
          // Dedicated open plaza block reserved cleanly for Metro Police Station!
        } else {
          // 4 architecturally rich buildings per block (Art Deco pastel hotels on south coast, glass skyscrapers downtown!)
          const isCoastalStrip = bz === 88;
          const isDowntown = bz === -88 || bx === 88;
          [
            [-17, -17],
            [17, -17],
            [-17, 17],
            [17, 17],
          ].forEach(([ox, oz], idx) => {
            const bw = 22 + (idx % 2) * 3;
            const bd = 22 + ((idx + 1) % 2) * 3;
            const bh = isDowntown ? 28 + Math.random() * 46 : isCoastalStrip ? 14 + Math.random() * 14 : 14 + Math.random() * 20;
            const kind = isCoastalStrip ? 'artdeco' : isDowntown ? 'glass' : idx % 2 === 0 ? 'apt' : 'office';
            const pal = decoPalettes[(Math.abs(bx + bz) + idx * 3) % decoPalettes.length];
            const col = isCoastalStrip ? pal.base : modernColors[(Math.abs(bx + bz) + idx * 3) % modernColors.length];
            const facade = createBuildingFacadeTex(col, kind, false, pal.trim);
            const bMat = new THREE.MeshStandardMaterial({
              map: facade.map,
              emissiveMap: facade.emissiveMap,
              emissive: new THREE.Color('#ffcf87'),
              emissiveIntensity: 0.45,
              roughness: kind === 'glass' ? 0.16 : 0.62,
              metalness: kind === 'glass' ? 0.62 : 0.08,
            });
            this.windowMaterials.push(bMat);
            const bMesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), bMat);
            const wx = bx + ox;
            const wz = bz + oz;
            bMesh.position.set(wx, bh / 2 + 0.16, wz);
            bMesh.castShadow = true;
            bMesh.receiveShadow = true;
            this.scene.add(bMesh);
            this.colliders.push({ minX: wx - bw / 2, maxX: wx + bw / 2, minZ: wz - bd / 2, maxZ: wz + bd / 2 });

            // Roof parapet & AC unit / penthouse detail
            const cap = new THREE.Mesh(
              new THREE.BoxGeometry(bw + 0.9, 0.85, bd + 0.9),
              new THREE.MeshStandardMaterial({ color: isCoastalStrip ? pal.trim : '#1e293b', roughness: 0.5 })
            );
            cap.position.set(wx, bh + 0.55, wz);
            this.scene.add(cap);

            const ac = new THREE.Mesh(
              new THREE.BoxGeometry(bw * 0.34, 2.2, bd * 0.34),
              new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.72 })
            );
            ac.position.set(wx + (idx % 2 === 0 ? -3 : 3), bh + 1.9, wz);
            this.scene.add(ac);

            // Tall downtown skyscrapers get slender rooftop spire + glowing red aviation beacon!
            if (isDowntown && bh > 42) {
              const spire = new THREE.Mesh(
                new THREE.CylinderGeometry(0.12, 0.32, 11, 8),
                new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.8, roughness: 0.25 })
              );
              spire.position.set(wx, bh + 6.4, wz);
              const beacon = new THREE.Mesh(
                new THREE.SphereGeometry(0.36, 8, 6),
                new THREE.MeshBasicMaterial({ color: '#ef4444' })
              );
              beacon.position.set(wx, bh + 12.0, wz);
              this.scene.add(spire, beacon);
            }

            // Coastal storefront awnings raised clear of third-person camera + glowing marquee signs!
            if (isCoastalStrip && oz > 0) {
              const awning = new THREE.Mesh(
                new THREE.BoxGeometry(bw * 0.84, 0.24, 2.2),
                new THREE.MeshStandardMaterial({ color: pal.trim, roughness: 0.45 })
              );
              awning.position.set(wx, 5.1, wz + bd / 2 + 1.0);
              awning.castShadow = true;
              this.scene.add(awning);

              // Glowing Art Deco rooftop hotel marquee sign
              const signTitles = ['OCEAN VIEW', 'PALM HOTEL', 'SUNSET CLUB', 'MIAMI CAFE'];
              const marquee = new THREE.Mesh(
                new THREE.BoxGeometry(11.5, 2.2, 0.45),
                new THREE.MeshBasicMaterial({ map: createSignTex(signTitles[idx % signTitles.length], '#0f172a', pal.trim, true) })
              );
              marquee.position.set(wx, bh + 2.3, wz + bd / 2 - 0.5);
              this.scene.add(marquee);
            }
          });

          // Corner swaying tropical palms along coastal strip, shade trees elsewhere
          [
            [-31, -31],
            [31, -31],
            [-31, 31],
            [31, 31],
          ].forEach(([tx, tz]) => {
            if (bz === 88 || bx === 0) {
              this.palmManager.addPalm(bx + tx, bz + tz, 9.5 + Math.random() * 3.5);
            } else {
              this.addTree(bx + tx, bz + tz);
            }
          });
        }
      });
    });

    // Iconic palm tree avenue lining BOTH sides of Sunset Boulevard (clear of spawn camera framing!)
    for (let px = -140; px <= 140; px += 22) {
      if (ROAD_COORDS.some((rc) => Math.abs(px - rc) < 12)) continue;
      if (px < -16 && px > -42) continue; // keep opening camera unobstructed!
      this.palmManager.addPalm(px, 122.4, 10.5 + (Math.abs(px) % 3) * 1.4, -Math.PI / 2 + (Math.random() - 0.5) * 0.5, 1.4);
      this.palmManager.addPalm(px + 6, 143.5, 11.2 + (Math.abs(px + 5) % 4) * 1.3, Math.PI / 2 + (Math.random() - 0.5) * 0.5, 1.6);
    }

    // Highway Overpass Bridge framing northern ring (z = -132)
    this.buildOverpassBridge(0, -132);
    // Tunnel Arch framing eastern boulevard
    this.buildTunnelArch(132, -44);

    // Scenic distant Mountain Range framing North/West/East horizons
    const mtMat = new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.92 });
    const snowMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.78 });
    for (let i = 0; i < 18; i++) {
      const a = -Math.PI * 0.1 + (i / 17) * Math.PI * 1.2;
      const dist = 290 + (i % 3) * 32;
      const mh = 55 + (i % 4) * 24;
      const mr = 38 + (i % 3) * 14;
      const mt = new THREE.Mesh(new THREE.ConeGeometry(mr, mh, 6), mtMat);
      mt.position.set(Math.cos(a) * dist, mh / 2 - 4, -Math.sin(a) * dist - 10);
      this.scene.add(mt);
      if (mh > 80) {
        const cap = new THREE.Mesh(new THREE.ConeGeometry(mr * 0.34, mh * 0.32, 6), snowMat);
        cap.position.set(mt.position.x, mh * 0.82 - 4, mt.position.z);
        this.scene.add(cap);
      }
    }

    // Sunset Beach with textured sand, wooden boardwalk, umbrellas & swaying coastal palms!
    const sandTex = createSandTex();
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(CITY_SIZE + 260, 68),
      new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.94 })
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, 0.02, 175);
    sand.receiveShadow = true;
    this.scene.add(sand);

    // Beach wooden boardwalk & colorful umbrellas
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(140, 0.35, 10),
      new THREE.MeshStandardMaterial({ color: '#9c6644', roughness: 0.82 })
    );
    deck.position.set(0, 0.18, 152);
    deck.receiveShadow = true;
    this.scene.add(deck);
    [-48, -24, 0, 24, 48].forEach((ux, i) => {
      const cols = ['#ef4444', '#14b8a6', '#facc15', '#ec4899', '#38bdf8'];
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), new THREE.MeshStandardMaterial({ color: '#f8fafc' }));
      pole.position.set(ux, 1.6, 172);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.6, 0.85, 8), new THREE.MeshStandardMaterial({ color: cols[i % cols.length] }));
      canopy.position.set(ux, 3.25, 172);
      canopy.castShadow = true;
      this.scene.add(pole, canopy);
    });

    // New V2 Districts: Countryside Meadows (West) & Industrial Dockyard (East)
    this.buildCountryside();
    this.buildIndustrialDockyard();

    for (let px = -168; px <= 168; px += 20) {
      this.palmManager.addPalm(px, 162 + (Math.random() - 0.5) * 4, 10.5 + Math.random() * 4, Math.random() * Math.PI * 2, 1.9);
    }

    // Lush lawn under Central Park
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(66, 66),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.9 })
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(0, 0.19, 0);
    grass.receiveShadow = true;
    this.scene.add(grass);
  }

  private buildCentralPark() {
    // Central water fountain
    const basin = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 6.0, 0.8, 24),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.5 })
    );
    basin.position.set(0, 0.55, 0);
    this.scene.add(basin);
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(4.8, 4.8, 0.84, 24),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', roughness: 0.12, metalness: 0.5 })
    );
    water.position.set(0, 0.58, 0);
    this.scene.add(water);
    this.colliders.push({ minX: -5.5, maxX: 5.5, minZ: -5.5, maxZ: 5.5 });

    // Central Park diverse showcase: blooming Sakura Cherry Blossom grove + grand glowing Evergreen Pine!
    this.treeManager.addSakura(-20, -18, 1.18);
    this.treeManager.addSakura(20, -18, 1.12);
    this.treeManager.addSakura(-20, 18, 1.22);
    this.treeManager.addSakura(20, 18, 1.14);
    this.treeManager.addSakura(-22, 0, 1.08);
    this.treeManager.addSakura(22, 0, 1.1);
    this.treeManager.addPine(0, -22, 1.28, true);
    this.treeManager.addPine(-12, 24, 0.96, true);
    this.treeManager.addLeafTree(12, 24, 'maple', 1.08);

    // Coastal Sunset Boulevard accent Sakura & illuminated Evergreen Pines right in frame!
    this.treeManager.addSakura(20, 146, 1.05);
    this.treeManager.addSakura(-36, 146, 1.08);
    this.treeManager.addPine(34, 148, 1.02, true);
    this.treeManager.addLeafTree(-52, 147, 'maple', 1.02);
  }

  private buildAutoGarage(bx: number, bz: number) {
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(56, 0.28, 56),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.72 })
    );
    pad.position.set(bx, 0.14, bz);
    pad.receiveShadow = true;
    this.scene.add(pad);

    const bldg = new THREE.Mesh(
      new THREE.BoxGeometry(36, 9, 20),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 })
    );
    bldg.position.set(bx, 4.6, bz + 12);
    bldg.castShadow = true;
    this.scene.add(bldg);
    this.colliders.push({ minX: bx - 18, maxX: bx + 18, minZ: bz + 2, maxZ: bz + 22 });

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(20, 4, 0.5),
      new THREE.MeshBasicMaterial({ map: createSignTex('AUTO GARAGE', '#facc15', '#0f172a') })
    );
    sign.position.set(bx, 9.8, bz + 1.8);
    this.scene.add(sign);

    // Repair bay ring
    const bay = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.9, 28),
      new THREE.MeshBasicMaterial({ color: '#facc15', side: THREE.DoubleSide })
    );
    bay.rotation.x = -Math.PI / 2;
    bay.position.set(bx, 0.3, bz - 16);
    this.scene.add(bay);
  }

  private buildPetrolStation(bx: number, bz: number) {
    const canopy = new THREE.Mesh(
      new THREE.BoxGeometry(34, 1.2, 18),
      new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35 })
    );
    canopy.position.set(bx, 7.2, bz - 10);
    canopy.castShadow = true;
    this.scene.add(canopy);

    [-12, 12].forEach((ox) => {
      const p = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.45, 7.2, 10),
        new THREE.MeshStandardMaterial({ color: '#f8fafc' })
      );
      p.position.set(bx + ox, 3.6, bz - 10);
      this.scene.add(p);

      const pump = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 2.2, 1.1),
        new THREE.MeshStandardMaterial({ color: '#facc15' })
      );
      pump.position.set(bx + ox * 0.4, 1.2, bz - 10);
      this.scene.add(pump);
    });

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(16, 3.4, 0.5),
      new THREE.MeshBasicMaterial({ map: createSignTex('FUEL & REPAIR', '#ef4444', '#fef08a') })
    );
    sign.position.set(bx, 8.6, bz - 0.8);
    this.scene.add(sign);
  }

  private buildOverpassBridge(x: number, z: number) {
    // Grand Elevated Cable-Stayed Coastal Highway Bridge stretching cleanly across the skyline!
    const concMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.72 });
    const deckMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 });
    const steelMat = new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.78, roughness: 0.28 });
    const railMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45 });
    const cableMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.7, roughness: 0.35 });

    const spanLen = 220;
    const deckY = 11.2;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 1.4, 15.5), deckMat);
    deck.position.set(x, deckY, z);
    deck.castShadow = true;
    deck.receiveShadow = true;
    this.scene.add(deck);

    // Yellow highway divider & guardrails
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(spanLen - 4, 0.08, 0.35),
      new THREE.MeshBasicMaterial({ color: '#facc15' })
    );
    stripe.position.set(x, deckY + 0.74, z);
    this.scene.add(stripe);
    [-7.5, 7.5].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 0.9, 0.36), railMat);
      rail.position.set(x, deckY + 1.15, z + rz);
      this.scene.add(rail);
    });

    // Concrete piers + sloped approach ramps
    [-90, -52, 0, 52, 90].forEach((ox) => {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(3.4, deckY, 12.2), concMat);
      pier.position.set(x + ox, deckY / 2, z);
      pier.castShadow = true;
      this.scene.add(pier);
    });

    // Twin iconic cable-stayed steel pylon towers + diagonal tension cables + aviation beacons!
    [-52, 52].forEach((tx) => {
      [-7.2, 7.2].forEach((tz) => {
        const tower = new THREE.Mesh(new THREE.BoxGeometry(2.2, 34, 1.8), steelMat);
        tower.position.set(x + tx, 17, z + tz);
        tower.castShadow = true;
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.45, 8, 6),
          new THREE.MeshBasicMaterial({ color: '#ef4444' })
        );
        beacon.position.set(x + tx, 34.4, z + tz);
        this.scene.add(tower, beacon);

        // Diagonal stay cables
        [-28, -18, 18, 28].forEach((dx) => {
          const cableLen = Math.hypot(dx, 20);
          const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, cableLen, 6), cableMat);
          cable.position.set(x + tx + dx / 2, deckY + 10.5, z + tz);
          cable.rotation.z = Math.atan2(dx, 20);
          this.scene.add(cable);
        });
      });
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 16.0), steelMat);
      crossBeam.position.set(x + tx, 27.5, z);
      this.scene.add(crossBeam);
    });
  }

  private buildTunnelArch(x: number, z: number) {
    const mat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.68 });
    [-9.5, 9.5].forEach((ox) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(2.6, 8.2, 12), mat);
      wall.position.set(x + ox, 4.1, z);
      wall.castShadow = true;
      this.scene.add(wall);
    });
    const roof = new THREE.Mesh(new THREE.BoxGeometry(21.6, 1.8, 12), mat);
    roof.position.set(x, 8.8, z);
    this.scene.add(roof);
  }

  private addTree(x: number, z: number, color = '#2f9e44', s = 1) {
    this.treeCoords.push({ x, z, color, s });
  }

  private flushInstancedTrees() {
    // Replace old lollipop-sphere trees with diverse branching Sakura, Evergreen Pines, Golden Maples & Shade Oaks!
    this.treeCoords.forEach((t, i) => {
      const mod = i % 5;
      if (mod === 0) this.treeManager.addSakura(t.x, t.z, 0.85 * t.s);
      else if (mod === 1) this.treeManager.addPine(t.x, t.z, 0.88 * t.s, t.x < -140 || i % 10 === 1);
      else if (mod === 2) this.treeManager.addLeafTree(t.x, t.z, 'maple', 0.92 * t.s);
      else this.treeManager.addLeafTree(t.x, t.z, 'oak', 0.92 * t.s);
    });
  }

  private buildShowroom(bx: number, bz: number) {
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(58, 0.28, 58),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.22, metalness: 0.45 })
    );
    floor.position.set(bx, 0.14, bz);
    this.scene.add(floor);

    const backWall = new THREE.Mesh(
      new THREE.BoxGeometry(44, 11, 14),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45 })
    );
    backWall.position.set(bx, 5.6, bz + 16);
    this.scene.add(backWall);
    this.colliders.push({ minX: bx - 22, maxX: bx + 22, minZ: bz + 9, maxZ: bz + 23 });

    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(24, 4, 0.5),
      new THREE.MeshBasicMaterial({ map: createSignTex('AUTO SHOWROOM', '#0284c7', '#e0f2fe') })
    );
    sign.position.set(bx, 11.4, bz + 8.8);
    this.scene.add(sign);

    // Spinning flagship supercar display turntable
    const ped = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 6.2, 0.45, 28),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.25, roughness: 0.2 })
    );
    ped.position.set(bx, 0.35, bz - 6);
    this.scene.add(ped);

    const heroCar = buildVehicleModel(getVehicleById('solaris_x'), true).group;
    heroCar.position.set(bx, 0.56, bz - 6);
    this.scene.add(heroCar);
    this.showroomSpinner = heroCar;
  }

  private buildCountryside() {
    const meadow = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 290),
      new THREE.MeshStandardMaterial({ color: '#4d7c3f', roughness: 0.92 })
    );
    meadow.rotation.x = -Math.PI / 2;
    meadow.position.set(-196, 0.0, 0);
    meadow.receiveShadow = true;
    this.scene.add(meadow);

    // Rustic cottages & trees along countryside lane
    [-85, -15, 55].forEach((cz, idx) => {
      const cottage = new THREE.Mesh(
        new THREE.BoxGeometry(12, 6, 10),
        new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? '#a16207' : '#b45309', roughness: 0.85 })
      );
      cottage.position.set(-198, 3, cz);
      const roof = new THREE.Mesh(
        new THREE.ConeGeometry(9, 4.5, 4),
        new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.78 })
      );
      roof.position.set(-198, 8.2, cz);
      roof.rotation.y = Math.PI / 4;
      this.scene.add(cottage, roof);
      this.addTree(-178, cz - 14, '#65a30d', 1.15);
      this.addTree(-214, cz + 12, '#3f6212', 1.3);
    });
  }

  private buildIndustrialDockyard() {
    const concrete = new THREE.Mesh(
      new THREE.PlaneGeometry(110, 290),
      new THREE.MeshStandardMaterial({ color: '#3f4552', roughness: 0.88 })
    );
    concrete.rotation.x = -Math.PI / 2;
    concrete.position.set(196, 0.0, 0);
    concrete.receiveShadow = true;
    this.scene.add(concrete);

    const colors = ['#dc2626', '#0284c7', '#f59e0b', '#16a34a'];
    for (let i = 0; i < 6; i++) {
      const cont = new THREE.Mesh(
        new THREE.BoxGeometry(5.5, 4.2, 14),
        new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.55, metalness: 0.2 })
      );
      cont.position.set(184 + (i % 2) * 8, 2.1, -90 + i * 32);
      cont.castShadow = true;
      this.scene.add(cont);
    }

    // Tall yellow dockyard crane
    const mast = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 34, 2.4),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.4, roughness: 0.4 })
    );
    mast.position.set(174, 17, 68);
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(28, 2.2, 2.2),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.4, roughness: 0.4 })
    );
    arm.position.set(184, 33, 68);
    this.scene.add(mast, arm);
  }

  private spawnPolicePatrols() {
    const pts = [
      { x: -44, z: -44 },
      { x: 44, z: 44 },
      { x: 132, z: -44 },
    ];
    const policeSpec = getVehicleById('interceptor_pd');
    pts.forEach((p, idx) => {
      const rig = buildVehicleModel(policeSpec, true);
      rig.group.position.set(p.x, 0, p.z);
      this.scene.add(rig.group);
      this.policeUnits.push({
        rig,
        x: p.x,
        z: p.z,
        heading: 0,
        speed: 14,
        patrolTargetIdx: idx % ROAD_COORDS.length,
        chasing: false,
      });
    });
  }

  private addStreetlight(x: number, z: number) {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.65, roughness: 0.32 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 7.6, 10), poleMat);
    pole.position.set(x, 3.8, z);
    pole.castShadow = true;
    this.scene.add(pole);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.14), poleMat);
    arm.position.set(x - 0.5, 7.5, z);
    this.scene.add(arm);
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), bulbMat);
    bulb.position.set(x - 1.05, 7.36, z);
    this.scene.add(bulb);
    this.lampBulbs.push(bulbMat);

    // Soft additive warm streetlamp flare halo (blooms cinematically at sunset/night!)
    const flare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: createGlowSpriteTex('#fffbeb', '#f59e0b'),
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    flare.position.set(x - 1.05, 7.36, z);
    flare.scale.set(6.2, 6.2, 1);
    this.scene.add(flare);
    this.lampFlares.push(flare);

    // Warm golden light-pool decal cast onto asphalt road beneath every streetlight (zero FPS cost!)
    const pool = new THREE.Mesh(this.lampPoolGeo, this.lampPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(x - 1.05, 0.055, z);
    pool.visible = false;
    this.scene.add(pool);
    this.lampPools.push(pool);
  }

  /** Populates Sunset Boulevard with benches, seated NPCs, potted tropical plants, hydrants & bus stops */
  private buildCoastalProps() {
    const woodMat = new THREE.MeshStandardMaterial({ color: '#784421', roughness: 0.82 });
    const ironMat = new THREE.MeshStandardMaterial({ color: '#18181b', metalness: 0.75, roughness: 0.32 });
    const potMat = new THREE.MeshStandardMaterial({ color: '#8b4513', roughness: 0.8 });
    const bushMat = new THREE.MeshStandardMaterial({ color: '#2b7a38', roughness: 0.72 });
    const hydrantMat = new THREE.MeshStandardMaterial({ color: '#eab308', roughness: 0.36, metalness: 0.3 });

    // Boulevard benches + seated relaxed NPCs!
    const benchXs = [-32, -8, 18, 66, -68];
    const seatShirts = ['#0284c7', '#e11d48', '#f59e0b', '#10b981', '#8b5cf6'];
    benchXs.forEach((bx, i) => {
      const bench = new THREE.Group();
      bench.position.set(bx, 0.18, 120.2);
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 0.65), woodMat);
      seat.position.y = 0.48;
      seat.castShadow = true;
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.56, 0.1), woodMat);
      back.position.set(0, 0.86, -0.28);
      back.rotation.x = -0.18;
      [-0.88, 0.88].forEach((lx) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.48, 0.58), ironMat);
        leg.position.set(lx, 0.24, 0);
        bench.add(leg);
      });
      bench.add(seat, back);
      this.scene.add(bench);

      // Seated NPC enjoying the sunset boulevard!
      if (i % 2 === 0) {
        const sitter = buildCharacterModel({
          id: `sitter_${i}`,
          name: 'Local',
          role: 'NPC',
          skinColor: i === 0 ? '#d9a07b' : '#f1c29b',
          hairColor: '#1f1713',
          shirtColor: seatShirts[i % seatShirts.length],
          pantsColor: '#1e293b',
          shoeColor: '#e2e8f0',
        }, true);
        sitter.root.position.set(bx - 0.35, 0.22, 120.42);
        sitter.root.rotation.y = Math.PI;
        sitter.update(0.016, i * 1.2, 'sit');
        this.scene.add(sitter.root);
        this.seatedNpcs.push(sitter);
      }
    });

    // Beach resort cabanas with white curtains & sun loungers!
    const cabanaWood = new THREE.MeshStandardMaterial({ color: '#7c4d2b', roughness: 0.8 });
    const whiteCloth = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.72, side: THREE.DoubleSide });
    [-64, -40, -16, 8].forEach((cx) => {
      const cab = new THREE.Group();
      cab.position.set(cx, 0.05, 178);
      [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]].forEach(([px, pz]) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.8, 0.14), cabanaWood);
        post.position.set(px, 1.4, pz);
        cab.add(post);
      });
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 3.6), whiteCloth);
      roof.position.y = 2.82;
      const bed = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.42, 2.2), whiteCloth);
      bed.position.y = 0.24;
      cab.add(roof, bed);
      this.scene.add(cab);
    });

    // Potted layered tropical fern planters & yellow fire hydrants along the curb
    for (let x = -72; x <= 72; x += 24) {
      if (ROAD_COORDS.some((rc) => Math.abs(x - rc) < 12)) continue;
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.42, 0.72, 10), potMat);
      pot.position.set(x + 4, 0.5, 119.5);
      const fernGroup = new THREE.Group();
      fernGroup.position.set(x + 4, 0.84, 119.5);
      for (let f = 0; f < 7; f++) {
        const fa = (f / 7) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.26, 1.25, 5), bushMat);
        leaf.position.set(Math.cos(fa) * 0.34, 0.42, Math.sin(fa) * 0.34);
        leaf.rotation.set(Math.sin(fa) * 0.65, fa, -Math.cos(fa) * 0.65);
        leaf.castShadow = true;
        fernGroup.add(leaf);
      }
      this.scene.add(pot, fernGroup);

      const hyd = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.78, 10), hydrantMat);
      hyd.position.set(x - 6, 0.55, 123.3);
      const hydCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), hydrantMat);
      hydCap.position.set(x - 6, 0.96, 123.3);
      this.scene.add(hyd, hydCap);
    }

    // Coastal bus stop shelter
    const stop = new THREE.Group();
    stop.position.set(28, 0.16, 122.0);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 2.2), new THREE.MeshStandardMaterial({ color: '#0f766e', roughness: 0.4 }));
    roof.position.y = 3.0;
    const glassBack = new THREE.Mesh(new THREE.BoxGeometry(5.0, 2.4, 0.08), new THREE.MeshStandardMaterial({ color: '#7dd3fc', transparent: true, opacity: 0.35, roughness: 0.1 }));
    glassBack.position.set(0, 1.5, -0.95);
    [-2.4, 2.4].forEach((px) => {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.0, 8), ironMat);
      p.position.set(px, 1.5, -0.95);
      stop.add(p);
    });
    stop.add(roof, glassBack);
    this.scene.add(stop);
  }

  /** V7 Beach Club LED dance floor & V8 Metro Police Station with holding cells */
  private buildBeachClubAndPoliceStation() {
    // 1. Sunset Beach Club & animated LED Dance Floor (0, 151)
    const clubBase = new THREE.Mesh(
      new THREE.BoxGeometry(20, 0.24, 14),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.3, metalness: 0.4 })
    );
    clubBase.position.set(0, 0.26, 152);
    this.scene.add(clubBase);

    const tileColors = ['#ec4899', '#38bdf8', '#a855f7', '#f59e0b', '#14b8a6'];
    for (let ix = 0; ix < 4; ix++) {
      for (let iz = 0; iz < 3; iz++) {
        const mat = new THREE.MeshBasicMaterial({ color: tileColors[(ix + iz) % tileColors.length] });
        const tile = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.0), mat);
        tile.rotation.x = -Math.PI / 2;
        tile.position.set(-4.8 + ix * 3.25, 0.39, 148.8 + iz * 3.15);
        this.scene.add(tile);
        this.danceTiles.push(mat);
      }
    }
    const clubSign = new THREE.Mesh(
      new THREE.BoxGeometry(12, 2.2, 0.45),
      new THREE.MeshBasicMaterial({ map: createSignTex('BEACH CLUB', '#1e1b4b', '#f472b6', true) })
    );
    clubSign.position.set(0, 5.2, 145.6);
    this.scene.add(clubSign);
    [-8, 8].forEach((px) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 5.2, 8), new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.7 }));
      pole.position.set(px, 2.6, 145.6);
      this.scene.add(pole);
    });

    // 2. Metro Police Station with reception hall, cells & glowing signage (-88, -96)
    const pdPad = new THREE.Mesh(
      new THREE.BoxGeometry(46, 0.26, 36),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75 })
    );
    pdPad.position.set(-88, 0.14, -96);
    this.scene.add(pdPad);
    const pdBldg = new THREE.Mesh(
      new THREE.BoxGeometry(34, 11, 18),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.55 })
    );
    pdBldg.position.set(-88, 5.6, -101);
    pdBldg.castShadow = true;
    this.scene.add(pdBldg);
    this.colliders.push({ minX: -105, maxX: -71, minZ: -110, maxZ: -92 });

    const pdSign = new THREE.Mesh(
      new THREE.BoxGeometry(20, 3.6, 0.5),
      new THREE.MeshBasicMaterial({ map: createSignTex('METRO POLICE', '#0f172a', '#60a5fa', true) })
    );
    pdSign.position.set(-88, 12.2, -91.8);
    this.scene.add(pdSign);
    const cellBarsMat = new THREE.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.85, roughness: 0.25 });
    for (let i = -3; i <= 3; i++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.2, 6), cellBarsMat);
      bar.position.set(-88 + i * 0.9, 2.2, -91.9);
      this.scene.add(bar);
    }
  }

  /** Spawns all 16 unique adult (21+) female NPCs with fashionable outfits & activities */
  private spawnFemaleNpcs() {
    FEMALE_NPCS.forEach((profile, i) => {
      const rig = buildCharacterModel(
        {
          id: profile.id,
          name: profile.name,
          role: profile.role,
          skinColor: profile.skinColor,
          hairColor: profile.hairColor,
          shirtColor: profile.topColor,
          pantsColor: profile.bottomColor,
          shoeColor: profile.shoeColor,
          variant: 'female',
          outfit: profile.outfit,
          hairStyle: profile.hairStyle,
        },
        true
      );
      const baseHeading = profile.activity === 'dance' ? Math.PI : (i * 0.7) % (Math.PI * 2);
      rig.root.position.set(profile.homeX, profile.activity === 'dance' ? 0.39 : 0.14, profile.homeZ);
      rig.root.rotation.y = baseHeading;
      this.scene.add(rig.root);
      this.femaleNpcs.push({ profile, rig, x: profile.homeX, z: profile.homeZ, baseHeading, walkOffset: i * 0.9 });
    });
  }

  /** Spawns 4 uniformed adult male & female police officers patrolling the city & station */
  private spawnPoliceOfficers() {
    const posts = [
      { x: -82, z: -84, isFemale: false },
      { x: -94, z: -84, isFemale: true },
      { x: 26, z: 121.2, isFemale: true },
      { x: -6, z: -42, isFemale: false },
    ];
    posts.forEach((p, idx) => {
      const rig = buildCharacterModel(
        {
          id: `officer_${idx}`,
          name: p.isFemale ? 'Officer Kapoor' : 'Officer Miller',
          role: 'Police Officer',
          skinColor: idx % 2 === 0 ? '#e0b090' : '#c68a63',
          hairColor: '#171110',
          shirtColor: '#1e3a5f',
          pantsColor: '#0f172a',
          shoeColor: '#09090b',
          variant: 'police',
          hairStyle: p.isFemale ? 'ponytail' : undefined,
        },
        true
      );
      rig.root.position.set(p.x, 0.14, p.z);
      this.scene.add(rig.root);
      this.policeOfficers.push({ rig, x: p.x, z: p.z, baseX: p.x, baseZ: p.z, phase: idx * 1.4, isFemale: p.isFemale, hp: 100, downTimer: 0 });
    });
  }

  private findNearestFemaleNpc(maxDist: number): FemaleNpcProfile | null {
    let best: FemaleNpcProfile | null = null;
    let bestD = maxDist;
    for (const f of this.femaleNpcs) {
      const d = Math.hypot(f.x - this.playerX, f.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = f.profile;
      }
    }
    return best;
  }

  private addTrafficLight(x: number, z: number, axis: 'x' | 'z') {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.15, 5.2, 8),
      new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.55 })
    );
    pole.position.set(x, 2.6, z);
    this.scene.add(pole);
    const box = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 1.35, 0.55),
      new THREE.MeshStandardMaterial({ color: '#0f172a' })
    );
    box.position.set(x, 5.4, z);
    this.scene.add(box);
    const redMat = new THREE.MeshBasicMaterial({ color: axis === 'x' ? '#3f1212' : '#ff3b5c' });
    const greenMat = new THREE.MeshBasicMaterial({ color: axis === 'x' ? '#22c55e' : '#123822' });
    const rBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), redMat);
    rBulb.position.set(x, 5.72, z + 0.3);
    const gBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), greenMat);
    gBulb.position.set(x, 5.08, z + 0.3);
    this.scene.add(rBulb, gBulb);
    this.trafficSignalBulbs.push({ red: redMat, green: greenMat, axis });
  }

  private buildCollectibles() {
    const geo = new THREE.OctahedronGeometry(0.75, 0);
    const mat = new THREE.MeshStandardMaterial({
      color: '#facc15',
      emissive: '#f59e0b',
      emissiveIntensity: 0.55,
      metalness: 0.8,
      roughness: 0.15,
    });
    COLLECTIBLE_SPOTS.forEach((c) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(c.x, 1.35, c.z);
      m.visible = !this.collectedIds.has(c.id);
      this.scene.add(m);
      this.collectibleMeshes.set(c.id, m);
    });
  }

  private spawnParkedVehicles() {
    const spawns: Array<{ id: string; x: number; z: number; h: number }> = [
      // Hero glossy crimson sports car parked right beside the player on Sunset Boulevard!
      { id: 'apex_gt', x: -17.5, z: 126.2, h: -Math.PI / 2 },
      { id: 'yellow_cab', x: 6, z: 126.5, h: -Math.PI / 2 },
      { id: 'nomad_suv', x: -58, z: 126.5, h: -Math.PI / 2 },
      { id: 'civic_s', x: 6, z: 38, h: Math.PI / 2 },
      { id: 'interceptor_pd', x: -8, z: 38, h: Math.PI / 2 },
      { id: 'street_hawk', x: 14, z: 38, h: Math.PI / 2 },
      { id: 'ridge_mx', x: -16, z: 38, h: Math.PI / 2 },
      { id: 'zippo_ev', x: -22, z: 38, h: Math.PI / 2 },
      { id: 'aero_r1', x: -76, z: -26, h: 0 },
      { id: 'solaris_x', x: -88, z: -26, h: 0 },
      { id: 'viper_rr', x: -82, z: -26, h: 0 },
      { id: 'dune_4x4', x: 16, z: 164, h: 0 },
      { id: 'titan_hauler', x: 44, z: 108, h: 0 },
      // New real drivable City Bus, Open-Top 4x4 Jeep, Green/Yellow Auto Rickshaw & Road Bicycle!
      { id: 'metro_bus', x: -34, z: 126.5, h: -Math.PI / 2 },
      { id: 'trail_jeep', x: -4, z: 126.5, h: -Math.PI / 2 },
      { id: 'city_auto', x: -24, z: 126.5, h: -Math.PI / 2 },
      { id: 'city_cycle', x: -11, z: 126.5, h: -Math.PI / 2 },
    ];
    // Live AI cyclists pedaling smoothly along Sunset Boulevard!
    const cycleSpec = getVehicleById('city_cycle');
    const cycleColors = ['#ef4444', '#0ea5e9', '#10b981'];
    const riderShirts = ['#f59e0b', '#ec4899', '#3b82f6'];
    [-65, 24, 92].forEach((sx, idx) => {
      const cRig = buildVehicleModel({ ...cycleSpec, color: cycleColors[idx] }, false);
      const rider = buildCharacterModel({
        id: `cyc_${idx}`,
        name: 'Cyclist',
        shirtColor: riderShirts[idx],
        pantsColor: '#1e293b',
        skinColor: '#d9a77e',
        hairColor: '#1e1b18',
        shoeColor: '#f8fafc',
        role: 'Cyclist',
      }, true);
      rider.root.position.set(0, 0.56, 0.16);
      rider.root.scale.setScalar(0.86);
      cRig.group.add(rider.root);
      const dir: 1 | -1 = idx % 2 === 0 ? 1 : -1;
      const laneZ = dir > 0 ? 139.2 : 124.2;
      cRig.group.position.set(sx, 0, laneZ);
      cRig.group.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.scene.add(cRig.group);
      this.cyclists.push({ group: cRig.group, rider, wheels: cRig.wheels, pos: sx, laneZ, dir, speed: 6.2 + idx * 0.9 });
    });
    spawns.forEach((sp, i) => {
      const spec = getVehicleById(sp.id);
      const rig = buildVehicleModel(spec, false);
      rig.group.position.set(sp.x, 0, sp.z);
      rig.group.rotation.y = sp.h;

      this.scene.add(rig.group);
      this.vehicles.push({
        id: `parked_${i}_${sp.id}`,
        spec,
        rig,
        x: sp.x,
        z: sp.z,
        heading: sp.h,
        speed: 0,
        steerAngle: 0,
        health: 100,
        fuel: 100,
        tiltZ: 0,
        pitchX: 0,
        drifting: false,
      });
    });
  }

  private spawnTraffic() {
    const trafficPalette = ['#e11d48', '#2563eb', '#16a34a', '#f59e0b', '#64748b', '#06b6d4'];
    ROAD_COORDS.forEach((coord, i) => {
      (['x', 'z'] as const).forEach((axis) => {
        for (const dir of [1, -1] as const) {
          const isBus = (i + (dir > 0 ? 1 : 0)) % 4 === 0;
          const color = trafficPalette[Math.floor(Math.random() * trafficPalette.length)];
          const busSpec = getVehicleById('metro_bus');
          const baseSpec = VEHICLES[Math.floor(Math.random() * VEHICLES.length)];
          const spec = isBus ? { ...busSpec, color } : { ...baseSpec, color };
          const rig = buildVehicleModel(spec, false);
          const mesh = rig.group;
          const laneOffset = dir * 4.1;
          const startPos = (Math.random() - 0.5) * 280;
          if (axis === 'x') {
            mesh.position.set(startPos, 0, coord + laneOffset);
            mesh.rotation.y = dir > 0 ? -Math.PI / 2 : Math.PI / 2;
          } else {
            mesh.position.set(coord - laneOffset, 0, startPos);
            mesh.rotation.y = dir > 0 ? Math.PI : 0;
          }
          this.scene.add(mesh);
          this.traffic.push({
            mesh,
            rig,
            spec,
            axis,
            dir,
            laneCoord: coord,
            pos: startPos,
            speed: isBus ? 9 : 11 + Math.random() * 6,
            halfLen: spec.length / 2,
            halfWid: spec.width / 2,
          });
        }
      });
    });
  }

  private spawnNpcs() {
    const outfits = ['#e11d48', '#0284c7', '#f59e0b', '#14b8a6', '#f97316', '#ec4899', '#64748b', '#10b981'];
    const skins = ['#f1c29b', '#d9a07b', '#c68a63', '#8d5d3d'];
    const hairs = ['#1a1412', '#3d281c', '#5c3c24', '#0f0f12'];
    for (let i = 0; i < 32; i++) {
      // Cluster extra lively walkers right along Sunset Boulevard (z = 132)!
      const isBoulevard = i < 12;
      const axis: 'x' | 'z' = isBoulevard ? 'x' : i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const road = isBoulevard ? 132 : ROAD_COORDS[i % ROAD_COORDS.length];
      const sw = isBoulevard ? (i % 2 === 0 ? 121.1 : 142.8) : road + (Math.random() > 0.5 ? 10.6 : -10.6);
      const pos = isBoulevard ? -70 + (i / 12) * 140 : (Math.random() - 0.5) * 260;
      const rig = buildCharacterModel({
        id: `npc_${i}`,
        name: 'Citizen',
        role: 'NPC',
        skinColor: skins[i % skins.length],
        hairColor: hairs[i % hairs.length],
        shirtColor: outfits[i % outfits.length],
        pantsColor: i % 3 === 0 ? '#1e3a5f' : i % 3 === 1 ? '#374151' : '#78716c',
        shoeColor: i % 2 === 0 ? '#f8fafc' : '#1f2937',
      }, true);
      rig.root.position.set(axis === 'x' ? pos : sw, 0.14, axis === 'z' ? pos : sw);
      this.scene.add(rig.root);
      this.npcs.push({ rig, axis, dir, sidewalkCoord: sw, pos, speed: 1.7 + Math.random() * 1.4, hp: 60, downTimer: 0 });
    }
  }

  // --- CONTROLS ---
  private onWindowBlur = () => {
    this.keys.clear();
    this.isDraggingCam = false;
  };

  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onWheel = (e: WheelEvent) => {
    this.targetCamDistOffset = Math.max(-3.0, Math.min(10.0, this.targetCamDistOffset + e.deltaY * 0.006));
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    // Ignore typing inside inputs and prevent key-hold auto-repeat from accidentally exiting vehicles!
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (k === 'escape') {
      if (e.repeat) return;
      this.cb.onTogglePause();
      return;
    }
    if (this.mode !== 'playing') return;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    this.keys.add(k);

    if (e.repeat) return;
    if (k === 'e') this.toggleEnterExit();
    else if (k === 'l') {
      this.headlightsOverride = this.headlightsOverride === null ? true : !this.headlightsOverride;
      this.updateAtmosphere();
      this.showToast(`Headlights: ${this.headlightsOverride ? 'ON' : 'OFF'}`, '#fde047');
    } else if (k === 'c') {
      this.camModeIdx = (this.camModeIdx + 1) % CAMERA_MODES.length;
      this.showToast(`Camera: ${CAMERA_MODES[this.camModeIdx]}`, '#38bdf8');
    } else if (k === 'h' && this.activeVehicle) cityAudio.playHorn();
    else if (k === 'r' && this.activeVehicle) this.resetVehicle();
    else if (k === 'm') this.cb.onOpenMap();
    else if (k === 'f') this.handleInteract();
    else if (k === 'q') this.cycleWeapon();
    else if (k === 'g' || k === 'x') this.fireWeapon();
    else if (k === '1') this.selectWeapon('fist');
    else if (k === '2') this.selectWeapon('pistol');
    else if (k === '3') this.selectWeapon('smg');
    else if (k === '4') this.selectWeapon('shotgun');
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.mode !== 'playing') return;
    this.isDraggingCam = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.ptrDownX = e.clientX;
    this.ptrDownY = e.clientY;
    this.ptrDownTime = performance.now();
    this.camHoldTimer = 1.9;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.mode !== 'playing') return;
    // Supports smooth drag OR Pointer Lock free 360° mouse look!
    const locked = document.pointerLockElement === this.renderer.domElement;
    if (!this.isDraggingCam && !locked) return;
    const dx = locked ? e.movementX : e.clientX - this.lastPointerX;
    const dy = locked ? e.movementY : e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.targetCamYaw -= dx * (locked ? 0.0038 : 0.0065);
    this.targetCamPitch = Math.max(-0.22, Math.min(1.08, this.targetCamPitch + dy * (locked ? 0.003 : 0.0052)));
    this.camHoldTimer = 1.9;
  };

  private onPointerUp = (e: PointerEvent) => {
    if (this.mode === 'playing' && this.isDraggingCam) {
      const moved = Math.hypot(e.clientX - this.ptrDownX, e.clientY - this.ptrDownY);
      const heldMs = performance.now() - this.ptrDownTime;
      if (moved < 6 && heldMs < 180 && e.pointerType === 'mouse' && e.button === 0) {
        this.fireWeapon();
      }
    }
    this.isDraggingCam = false;
  };

  public selectWeapon(id: WeaponId) {
    this.weapon = id;
    this.reloadTimer = 0;
    this.showToast(`Weapon: ${WEAPON_DEFS[id].label}`, WEAPON_DEFS[id].color);
    this.emitHud();
  }

  public cycleWeapon() {
    const nextIdx = (WEAPON_ORDER.indexOf(this.weapon) + 1) % WEAPON_ORDER.length;
    this.selectWeapon(WEAPON_ORDER[nextIdx]);
  }

  private playShotSound(kind: WeaponId) {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctx || this.settings.muted) return;
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'fist' ? 'sine' : kind === 'shotgun' ? 'sawtooth' : 'square';
      const now = ctx.currentTime;
      osc.frequency.setValueAtTime(kind === 'fist' ? 140 : kind === 'shotgun' ? 190 : kind === 'smg' ? 420 : 340, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + (kind === 'shotgun' ? 0.16 : 0.08));
      gain.gain.setValueAtTime(Math.min(0.28, this.settings.sfxVolume * 0.25), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'shotgun' ? 0.17 : 0.09));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
      window.setTimeout(() => ctx.close().catch(() => {}), 260);
    } catch {
      /* ignore Web Audio restrictions */
    }
  }

  public fireWeapon() {
    if (this.mode !== 'playing' || this.busted || this.jailState?.active || this.activeSocialNpcId) return;
    if (this.fireCooldown > 0 || this.reloadTimer > 0) return;

    const def = WEAPON_DEFS[this.weapon];
    if (def.maxAmmo > 0) {
      if (this.weaponAmmo[this.weapon] <= 0) {
        this.reloadTimer = 1.0;
        this.showToast(`Reloading ${def.label}...`, '#facc15');
        return;
      }
      this.weaponAmmo[this.weapon]--;
      if (this.weaponAmmo[this.weapon] === 0) {
        this.reloadTimer = 1.05;
        this.showToast(`Reloading ${def.label}...`, '#facc15');
      }
    }
    this.fireCooldown = def.cooldown;
    this.playShotSound(this.weapon);

    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const py = this.activeVehicle ? 1.35 : this.playerY + 1.25;
    const h = this.activeVehicle ? this.activeVehicle.heading : this.playerHeading;
    const fwdX = -Math.sin(h);
    const fwdZ = -Math.cos(h);

    let hitPolice: (typeof this.policeOfficers)[number] | null = null;
    let hitNpc: NpcActor | null = null;
    let bestScore = Infinity;

    for (const o of this.policeOfficers) {
      if (o.downTimer > 0) continue;
      const dx = o.x - px;
      const dz = o.z - pz;
      const d = Math.hypot(dx, dz);
      if (d > def.range) continue;
      const dot = (dx / (d || 1)) * fwdX + (dz / (d || 1)) * fwdZ;
      if (dot > 0.35 || d < 5.5) {
        if (d < bestScore) { bestScore = d; hitPolice = o; hitNpc = null; }
      }
    }
    for (const n of this.npcs) {
      if (n.downTimer > 0) continue;
      const nx = n.rig.root.position.x;
      const nz = n.rig.root.position.z;
      const dx = nx - px;
      const dz = nz - pz;
      const d = Math.hypot(dx, dz);
      if (d > def.range) continue;
      const dot = (dx / (d || 1)) * fwdX + (dz / (d || 1)) * fwdZ;
      if (dot > 0.45 || d < 4.5) {
        if (d < bestScore) { bestScore = d; hitNpc = n; hitPolice = null; }
      }
    }

    const endX = hitPolice ? hitPolice.x : hitNpc ? hitNpc.rig.root.position.x : px + fwdX * def.range;
    const endZ = hitPolice ? hitPolice.z : hitNpc ? hitNpc.rig.root.position.z : pz + fwdZ * def.range;
    const endY = hitPolice || hitNpc ? 1.15 : py;

    if (this.weapon !== 'fist') {
      if (!this.muzzleFlash) {
        this.muzzleFlash = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 8, 6),
          new THREE.MeshBasicMaterial({ color: '#fef08a' })
        );
        this.scene.add(this.muzzleFlash);
      }
      this.muzzleFlash.position.set(px + fwdX * 0.9, py, pz + fwdZ * 0.9);
      this.muzzleFlash.visible = true;
      this.muzzleTimer = 0.08;

      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(px + fwdX * 0.85, py, pz + fwdZ * 0.85),
        new THREE.Vector3(endX, endY, endZ),
      ]);
      const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: def.color, transparent: true, opacity: 0.95 }));
      this.scene.add(line);
      this.tracers.push({ line, life: 0.14 });
    }

    if (hitPolice) {
      hitPolice.hp -= def.damage;
      this.spawnSmoke(hitPolice.x, 1.1, hitPolice.z, '#ef4444');
      this.bustTimer = Math.max(0, this.bustTimer - 1.2);
      if (hitPolice.hp <= 0) {
        hitPolice.downTimer = 14;
        hitPolice.rig.root.rotation.z = Math.PI / 2;
        hitPolice.rig.root.position.y = 0.28;
        this.kills++;
        this.cash += 120;
        this.cb.onCollect(`kill_pd_${Date.now()}`, 120);
        this.showToast('Officer Eliminated • +$120', '#ef4444');
        this.raiseWanted('Officer Down');
      } else {
        this.showToast(`Officer Hit (${Math.max(0, Math.round(hitPolice.hp))} HP)`, '#fb923c');
        if (this.wantedLevel < 2) this.raiseWanted('Attacking Officer');
      }
    } else if (hitNpc) {
      hitNpc.hp -= def.damage;
      this.spawnSmoke(hitNpc.rig.root.position.x, 1.1, hitNpc.rig.root.position.z, '#f87171');
      if (hitNpc.hp <= 0) {
        hitNpc.downTimer = 12;
        hitNpc.rig.root.rotation.z = Math.PI / 2;
        hitNpc.rig.root.position.y = 0.28;
        this.kills++;
        this.cash += 60;
        this.cb.onCollect(`kill_npc_${Date.now()}`, 60);
        this.showToast('Target Eliminated • +$60', '#f59e0b');
        this.raiseWanted('Public Disturbance');
      }
    } else if (this.weapon !== 'fist') {
      this.spawnSmoke(endX, endY, endZ, '#fde047');
    }
    this.emitHud();
  }

  private handleInteract() {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    // Near Auto Garage? Open garage or repair/refuel!
    if (Math.hypot(px - -88, pz - -26) < 22) {
      if (this.activeVehicle && (this.activeVehicle.health < 100 || this.activeVehicle.fuel < 100)) {
        this.activeVehicle.health = 100;
        this.activeVehicle.fuel = 100;
        this.showToast('Vehicle Repaired & Refueled!', '#22c55e');
      } else {
        this.cb.onOpenGarage();
      }
      return;
    }
    // Near Fuel Station? Free top-up repair & fuel!
    if (Math.hypot(px - 88, pz - -24) < 20 && this.activeVehicle) {
      this.activeVehicle.health = 100;
      this.activeVehicle.fuel = 100;
      this.showToast('Refueled & Repaired (100%)!', '#22c55e');
      return;
    }
    this.toggleEnterExit();
  }

  private findNearestTrafficIdx(maxDist: number): number {
    let bestIdx = -1;
    let bestDist = maxDist;
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      const d = Math.hypot(t.mesh.position.x - this.playerX, t.mesh.position.z - this.playerZ);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }

  /** Ejects the NPC driver out the swinging car door, tumbles briefly, runs away, & puts player at the wheel! */
  private hijackTrafficVehicle(idx: number) {
    const t = this.traffic[idx];
    if (!t || !t.rig) return;
    this.traffic.splice(idx, 1);

    const vx = t.mesh.position.x;
    const vz = t.mesh.position.z;
    const vh = t.mesh.rotation.y;

    // Spawn ejected NPC driver stumbling out the driver-side door!
    const driverColors = ['#f59e0b', '#3b82f6', '#ef4444', '#10b981', '#a855f7'];
    const driverRig = buildCharacterModel({
      id: `drv_${Date.now()}`,
      name: 'Driver',
      shirtColor: driverColors[Math.floor(Math.random() * driverColors.length)],
      pantsColor: '#1e293b',
      skinColor: '#d9a77e',
      hairColor: '#1e1b18',
      shoeColor: '#1e293b',
      role: 'Civilian',
    }, true);
    const outX = vx + Math.cos(vh) * (t.spec.width * 0.72 + 1.0);
    const outZ = vz - Math.sin(vh) * (t.spec.width * 0.72 + 1.0);
    driverRig.root.position.set(outX, 0.35, outZ);
    driverRig.root.rotation.y = vh + Math.PI / 2;
    this.scene.add(driverRig.root);
    this.ejectedDrivers.push({
      rig: driverRig,
      x: outX,
      y: 0.35,
      z: outZ,
      vx: Math.cos(vh) * 4.8,
      vz: -Math.sin(vh) * 4.8,
      vy: 3.4,
      heading: vh + Math.PI / 2,
      life: 4.5,
    });

    const dv: DrivableVehicle = {
      id: `hijacked_${Date.now()}`,
      spec: t.spec,
      rig: t.rig,
      x: vx,
      z: vz,
      heading: vh,
      speed: 0,
      steerAngle: 0,
      health: 100,
      fuel: 100,
      tiltZ: 0,
      pitchX: 0,
      drifting: false,
    };
    this.vehicles.push(dv);
    this.enterVehicle(dv);
    this.doorAnimTimer = 0.75; // wider visible door swing open -> close!
    this.raiseWanted('Vehicle Theft');
  }

  private findNearestVehicle(maxDist: number): DrivableVehicle | null {
    let best: DrivableVehicle | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  private enterVehicle(v: DrivableVehicle) {
    this.activeVehicle = v;
    this.doorAnimVehicle = v;
    this.doorAnimTimer = 0.72;
    this.entryClipKind = 'enter';
    this.entryClipTimer = 0.45;
    this.mountRiderOnVehicle(v);
    const marker = v.rig.group.getObjectByName('parkMarker');
    if (marker) marker.visible = false;
    this.camYaw = v.heading;
    this.dispatchWorldEvent('VEHICLE_ENTERED');
    cityAudio.playDoor();
    this.showToast(`${v.spec.name}`, '#38bdf8');
    this.emitHud();
  }

  private exitVehicle() {
    const v = this.activeVehicle;
    if (!v) return;
    v.speed *= 0.25;
    // Realistic step-out door animation on exit: door swings open wide while player steps beside the door & closes behind!
    this.doorAnimVehicle = v;
    this.doorAnimTimer = 0.75;
    this.entryClipKind = 'exit';
    this.entryClipTimer = 0.45;
    const marker = v.rig.group.getObjectByName('parkMarker');
    if (marker) marker.visible = true;
    this.playerX = v.x + Math.cos(v.heading) * (v.spec.width * 0.9 + 1.2);
    this.playerZ = v.z - Math.sin(v.heading) * (v.spec.width * 0.9 + 1.2);
    this.playerHeading = v.heading;
    if (this.playerRig.root.parent) this.playerRig.root.parent.remove(this.playerRig.root);
    this.scene.add(this.playerRig.root);
    this.playerRig.root.scale.setScalar(1);
    this.playerRig.root.position.set(this.playerX, 0.14, this.playerZ);
    this.playerRig.root.rotation.set(0, this.playerHeading, 0);
    this.playerRig.root.visible = true;
    this.activeVehicle = null;
    this.dispatchWorldEvent('VEHICLE_EXITED');
    cityAudio.updateEngine(false, 0);
    cityAudio.playDoor();
    this.emitHud();
  }

  private dropSkidMark(x: number, z: number, heading: number) {
    const sm = this.skidPool[this.skidIdx % this.skidPool.length];
    this.skidIdx++;
    sm.position.set(x, 0.032, z);
    sm.rotation.set(-Math.PI / 2, 0, heading);
    sm.visible = true;
  }

  private spawnSmoke(x: number, y: number, z: number, color = '#e2e8f0') {
    for (const p of this.smokePool) {
      if (p.active) continue;
      p.active = true;
      p.life = 0.7;
      p.vx = (Math.random() - 0.5) * 1.4;
      p.vy = 1.6 + Math.random() * 1.2;
      p.vz = (Math.random() - 0.5) * 1.4;
      p.mesh.position.set(x, y, z);
      p.mesh.scale.setScalar(0.5);
      (p.mesh.material as THREE.MeshBasicMaterial).color.set(color);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.26;
      p.mesh.scale.setScalar(0.28);
      p.mesh.visible = true;
      break;
    }
  }

  private resolveCollisions(x: number, z: number, r: number): { x: number; z: number; hit: boolean } {
    let nx = Math.max(-242, Math.min(242, x));
    let nz = Math.max(-205, Math.min(198, z));
    let hit = nx !== x || nz !== z;
    for (const b of this.colliders) {
      const cx = Math.max(b.minX, Math.min(nx, b.maxX));
      const cz = Math.max(b.minZ, Math.min(nz, b.maxZ));
      const dx = nx - cx;
      const dz = nz - cz;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        hit = true;
        const dist = Math.sqrt(distSq) || 0.001;
        nx = cx + (dx / dist) * r;
        nz = cz + (dz / dist) * r;
      }
    }
    return { x: nx, z: nz, hit };
  }

  private updateAtmosphere() {
    const h = this.settings.timeOfDay;
    const isRain = this.settings.weather === 'rain';
    const isCloudy = this.settings.weather === 'cloudy';
    const isFog = this.settings.weather === 'fog';

    const sunAngle = ((h - 6) / 12) * Math.PI;
    const dayFactor = Math.max(0, Math.sin(sunAngle));
    const goldenFactor = Math.max(0, 1 - Math.abs(Math.sin(sunAngle)) * 2.1) * (h > 4.8 && h < 20.2 ? 1 : 0);
    const nightFactor = Math.max(0, Math.min(1, 1 - dayFactor * 2.4 - goldenFactor * 0.5));

    // Sky dome zenith, horizon & solar disc color blends
    const topColor = new THREE.Color('#060b1d');
    const horizonColor = new THREE.Color('#111827');
    const sunColor = new THREE.Color('#fff2cc');

    if (isRain) {
      topColor.set('#2c3a4c');
      horizonColor.set('#5a6778');
      sunColor.set('#cbd5e1');
    } else if (isFog) {
      topColor.set('#8094a8');
      horizonColor.set('#cfd8df');
      sunColor.set('#e2e8f0');
    } else if (isCloudy) {
      topColor.set('#466282');
      horizonColor.set('#9fb2c7');
      sunColor.set('#fef3c7');
    } else {
      topColor.lerp(new THREE.Color('#0f6fde'), dayFactor);
      topColor.lerp(new THREE.Color('#274d7a'), goldenFactor * 0.72);
      horizonColor.lerp(new THREE.Color('#bae6fd'), dayFactor);
      horizonColor.lerp(new THREE.Color('#f79d52'), goldenFactor * 0.92);
      sunColor.lerp(new THREE.Color('#fff7e0'), dayFactor * 0.65);
      sunColor.lerp(new THREE.Color('#ffcf78'), goldenFactor * 0.75);
    }

    const sunDir = new THREE.Vector3(Math.cos(sunAngle) * 1.1, Math.max(0.08, Math.sin(sunAngle) * 0.95), 0.35).normalize();
    this.skySystem.update(this.elapsed, sunDir, topColor, horizonColor, sunColor, isRain ? 0.95 : isCloudy ? 0.85 : 0.56 + goldenFactor * 0.14, nightFactor, dayFactor);
    this.oceanSystem.update(this.elapsed, sunDir, horizonColor, sunColor, nightFactor > 0.6, dayFactor);

    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(horizonColor);
    fog.near = isFog ? 28 : isRain ? 65 : isCloudy ? 110 : 145 + dayFactor * 65;
    fog.far = isFog ? 125 : isRain ? 225 : isCloudy ? 365 : 440 + dayFactor * 110;

    // Crisp sunlit daytime shadows vs warm golden directional light at sunset!
    this.sunLight.position.set(sunDir.x * 165, Math.max(20, sunDir.y * 165), sunDir.z * 165);
    this.sunLight.color.copy(sunColor);
    this.sunLight.intensity = isRain ? 0.55 : isCloudy ? 1.05 : 0.28 + dayFactor * 2.05 + goldenFactor * 1.1;
    this.ambientLight.color.copy(horizonColor).lerp(new THREE.Color(nightFactor > 0.5 ? '#93c5fd' : '#ffffff'), 0.42);
    this.ambientLight.intensity = 0.36 + dayFactor * 0.34 + goldenFactor * 0.14;
    this.hemiLight.color.copy(topColor).lerp(new THREE.Color(nightFactor > 0.5 ? '#38bdf8' : '#e0f2fe'), dayFactor * 0.3 + nightFactor * 0.18);
    this.hemiLight.groundColor.set(goldenFactor > 0.3 ? '#8c5e3c' : dayFactor > 0.45 ? '#8a7a64' : '#334155');
    this.hemiLight.intensity = 0.72 + dayFactor * 0.24;

    // Restrain bloom in bright sunny daylight so whites stay crisp, glow richer at sunset/night!
    if (this.settings.quality !== 'low') {
      const qBoost = this.settings.quality === 'ultra' ? 0.08 : this.settings.quality === 'high' ? 0.0 : -0.06;
      this.bloomPass.strength = Math.max(0.08, (dayFactor > 0.55 && !isRain ? 0.14 : nightFactor > 0.5 ? 0.32 : 0.24) + qBoost);
    }

    const lightsOn = this.headlightsOverride !== null ? this.headlightsOverride : dayFactor < 0.48 || isRain || isFog;
    this.lampBulbs.forEach((m) => m.color.set(lightsOn ? '#fde047' : '#e2e8f0'));
    this.lampFlares.forEach((sp) => (sp.visible = lightsOn));
    this.lampPools.forEach((pl) => (pl.visible = lightsOn));
    this.lampPoolMat.opacity = nightFactor > 0.5 ? 0.52 : 0.34;
    this.nightReflectors.forEach((rm, i) => {
      rm.color.set(lightsOn ? (i === 1 ? '#38bdf8' : '#fbbf24') : '#64748b');
    });
    this.windowMaterials.forEach((wm) => {
      wm.emissiveIntensity = lightsOn ? 0.88 : 0.16;
    });
    this.vehicles.forEach((v) => {
      v.rig.headlightCones.forEach((c) => (c.visible = lightsOn));
      v.rig.headlightFlares.forEach((f) => (f.material.opacity = lightsOn ? 0.85 : 0.0));
    });
    this.policeUnits.forEach((p) => {
      p.rig.headlightCones.forEach((c) => (c.visible = lightsOn));
      p.rig.headlightFlares.forEach((f) => (f.material.opacity = lightsOn ? 0.85 : 0.0));
    });

    // Realistic sunlit asphalt dry vs smoothly wet/drying road sheen coupled to roadWetness!
    this.roadMaterials.forEach((rm) => {
      rm.roughness = 0.72 - this.roadWetness * 0.52;
      rm.metalness = 0.04 + this.roadWetness * 0.34;
    });
    this.rainPoints.visible = isRain;
    this.dustMotes.visible = false;

    // Dispatch centralized day-phase & weather events cleanly on state transitions
    const dayPhase: 'day' | 'sunset' | 'night' = nightFactor > 0.55 ? 'night' : goldenFactor > 0.35 ? 'sunset' : 'day';
    if (dayPhase !== this.lastDayPhase) {
      this.lastDayPhase = dayPhase;
      this.dispatchWorldEvent(dayPhase === 'night' ? 'NIGHT_STARTED' : dayPhase === 'sunset' ? 'SUNSET_STARTED' : 'SUNRISE_STARTED');
    }
    if (this.settings.weather !== this.lastWeatherEv) {
      const prev = this.lastWeatherEv;
      this.lastWeatherEv = this.settings.weather;
      if (this.settings.weather === 'rain') {
        this.dispatchWorldEvent('RAIN_STARTED');
        this.dispatchWorldEvent('STORM_STARTED');
      } else if (prev === 'rain') {
        this.dispatchWorldEvent('RAIN_STOPPED');
      }
      this.dispatchWorldEvent('WIND_CHANGED');
    }

    // Re-bake PMREM IBL environment map when lighting mood changes significantly (for real sky reflections on cars & glass!)
    const bucket = Math.round(h * 2) * 10 + (isRain ? 1 : isCloudy ? 2 : isFog ? 3 : 0);
    if (bucket !== this.lastEnvBucket) {
      this.lastEnvBucket = bucket;
      const envScene = new THREE.Scene();
      const envDome = new THREE.Mesh(
        new THREE.SphereGeometry(20, 16, 12),
        new THREE.MeshBasicMaterial({ color: horizonColor, side: THREE.BackSide })
      );
      const envTop = new THREE.Mesh(
        new THREE.SphereGeometry(18, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.45),
        new THREE.MeshBasicMaterial({ color: topColor, side: THREE.BackSide })
      );
      envScene.add(envDome, envTop);
      // Add crisp glowing sun highlight inside IBL env dome so car paint & glass show live specular reflections!
      if (!isRain && !isFog && dayFactor > 0.08) {
        const sunGlint = new THREE.Mesh(
          new THREE.SphereGeometry(2.8, 12, 8),
          new THREE.MeshBasicMaterial({ color: sunColor })
        );
        sunGlint.position.copy(sunDir).multiplyScalar(15);
        envScene.add(sunGlint);
      }
      if (this.envRenderTarget) this.envRenderTarget.dispose();
      this.envRenderTarget = this.pmremGenerator.fromScene(envScene, 0.04);
      this.scene.environment = this.envRenderTarget.texture;
    }
  }

  private getDistrict(x: number, z: number): string {
    if (x < -150) return 'Countryside Hills';
    if (x > 150) return 'Industrial Dockyard';
    if (z > 148) return 'Sunset Beach';
    if (z >= 108 && z <= 148) return 'Sunset Boulevard';
    if (Math.hypot(x, z) < 38) return 'Central Park';
    if (x < -44 && z > 44) return 'Auto Showroom';
    if (x < -44 && Math.abs(z) < 44) return 'Auto Garage District';
    if (x > 44 && Math.abs(z) < 44) return 'Fuel & Industrial';
    if (z < -60) return 'Downtown Skyscrapers';
    return 'City Boulevard';
  }

  private loop = (ts: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    try {
    const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
    this.lastTs = ts;
    this.elapsed += dt;

    // Smooth living world wetness (wets quickly in rain, dries slowly after!) & dynamic wind intensity
    const targetWet = this.settings.weather === 'rain' ? 1 : 0;
    const wetRate = targetWet > this.roadWetness ? 0.22 : 0.04;
    this.roadWetness += (targetWet - this.roadWetness) * Math.min(1, dt * wetRate);
    const targetWind = this.settings.weather === 'rain' ? 1.0 : this.settings.weather === 'cloudy' ? 0.55 : 0.28;
    this.windStrength += (targetWind - this.windStrength) * Math.min(1, dt * 0.6);

    // Natural vivid double rainbow arcs across the coastal sky during Day, Sunset, Cloudy & post-rain!
    const daySun = this.skySystem.uniforms.uNightFactor.value < 0.42;
    const rainbowOpacity = daySun && this.settings.weather !== 'fog'
      ? this.settings.weather === 'rain'
        ? 0.28
        : Math.max(0.46, this.roadWetness * 0.62, this.settings.weather === 'cloudy' ? 0.56 : 0.46)
      : 0;
    this.rainbow.setOpacity(rainbowOpacity);

    // Animate living palms (wind-scaled!), ocean waves, sky clouds, flocking birds, seated locals & coastal chopper!
    this.skySystem.uniforms.uTime.value = this.elapsed * (0.85 + this.windStrength * 0.7);
    this.oceanSystem.update(
      this.elapsed * (0.85 + this.windStrength * 0.55),
      this.skySystem.uniforms.uSunDir.value,
      this.skySystem.uniforms.uHorizonColor.value,
      this.skySystem.uniforms.uSunColor.value,
      this.skySystem.uniforms.uNightFactor.value > 0.6,
      this.skySystem.uniforms.uDayFactor.value
    );
    this.palmManager.updateWind(this.elapsed * (0.85 + this.windStrength * 1.15));
    this.treeManager.update(this.elapsed * (0.85 + this.windStrength * 0.75), dt, this.skySystem.uniforms.uNightFactor.value);
    this.wildlife.update(dt, this.elapsed, this.windStrength, this.playerX, this.playerZ, (ev) => this.dispatchWorldEvent(ev));
    this.chopper.update(this.elapsed, dt);
    this.seatedNpcs.forEach((s, i) => s.update(dt, this.elapsed + i, 'sit'));

    // Gentle cinematic glide along palm-lined Sunset Boulevard on Main Menu!
    // Subtle living city atmosphere polish on sunset coastal sidewalk
    this.dustMotes.position.y = Math.sin(this.elapsed * 0.4) * 0.6;
    this.dustMotes.position.x = Math.cos(this.elapsed * 0.25) * 1.4;

    if (this.mode === 'menu') {
      const sway = Math.sin(this.elapsed * 0.18) * 3.5;
      this.camera.position.set(-34 + sway * 0.4, 3.8 + Math.sin(this.elapsed * 0.22) * 0.45, 130.5);
      this.camera.lookAt(14, 3.2, 128);
      this.updateTraffic(dt);
      this.updateNpcs(dt);
      this.renderFrame();
      return;
    }

    if (this.mode === 'paused') {
      this.renderFrame();
      return;
    }

    // Dynamic Day/Night clock advance (slow realistic cycle)
    if (this.settings.autoDayNight) {
      this.settings.timeOfDay = (this.settings.timeOfDay + dt * 0.06) % 24;
      this.updateAtmosphere();
    }

    // Real cycling traffic light signals (switches every 10 seconds!)
    this.signalTimer += dt;
    if (this.signalTimer >= 10) {
      this.signalTimer = 0;
      this.greenAxis = this.greenAxis === 'x' ? 'z' : 'x';
      this.trafficSignalBulbs.forEach((b) => {
        const isGreen = b.axis === this.greenAxis;
        b.green.color.set(isGreen ? '#22c55e' : '#123822');
        b.red.color.set(isGreen ? '#3f1212' : '#ff3b5c');
      });
    }

    // Thunder & lightning flash during rain storm!
    if (this.settings.weather === 'rain') {
      this.stormTimer -= dt;
      if (this.stormTimer <= 0) {
        this.stormFlash = 1;
        this.stormTimer = 7 + Math.random() * 8;
        cityAudio.playThunder();
      }
    }
    if (this.stormFlash > 0) {
      this.stormFlash = Math.max(0, this.stormFlash - dt * 3.5);
      this.sunLight.intensity = 0.55 + this.stormFlash * 2.8;
    }

    // Police cruiser siren flashing lightbar (both player cruisers & AI patrol units!)
    const flashOn = Math.floor(this.elapsed * 7) % 2 === 0;
    this.vehicles.forEach((v) => {
      if (v.rig.sirenRed && v.rig.sirenBlue) {
        (v.rig.sirenRed.material as THREE.MeshBasicMaterial).color.set(flashOn ? '#ff2244' : '#450a0a');
        (v.rig.sirenBlue.material as THREE.MeshBasicMaterial).color.set(flashOn ? '#0c4a6e' : '#38bdf8');
      }
    });
    if (this.showroomSpinner) this.showroomSpinner.rotation.y += dt * 0.55;
    // Ambient surf audio grows richer closer to Sunset Beach!
    const beachProx = Math.max(0, Math.min(1, (this.playerZ - 110) / 70));
    cityAudio.updateAmbience(this.mode === 'playing', beachProx);

    // Hinged driver door swing animation
    // Animate swinging vehicle door (open smoothly -> close smoothly!)
    if (this.doorAnimTimer > 0 && this.doorAnimVehicle?.rig.doorPivot) {
      this.doorAnimTimer = Math.max(0, this.doorAnimTimer - dt);
      const swing = Math.sin((this.doorAnimTimer / 0.75) * Math.PI) * 1.25;
      this.doorAnimVehicle.rig.doorPivot.rotation.y = swing;
    } else if (this.doorAnimVehicle?.rig.doorPivot) {
      this.doorAnimVehicle.rig.doorPivot.rotation.y = 0;
    }

    // Animate ejected NPC drivers tumbling out the car door & running safely away!
    for (let i = this.ejectedDrivers.length - 1; i >= 0; i--) {
      const ed = this.ejectedDrivers[i];
      ed.life -= dt;
      if (ed.life <= 0) {
        this.scene.remove(ed.rig.root);
        this.ejectedDrivers.splice(i, 1);
        continue;
      }
      ed.x += ed.vx * dt;
      ed.z += ed.vz * dt;
      if (ed.y > 0.14 || ed.vy > 0) {
        ed.vy -= 14 * dt;
        ed.y = Math.max(0.14, ed.y + ed.vy * dt);
        if (ed.y <= 0.14) ed.vy = 0;
      }
      if (ed.life > 3.6) {
        // Brief tumble out the door onto pavement
        ed.vx *= Math.max(0, 1 - dt * 2.2);
        ed.vz *= Math.max(0, 1 - dt * 2.2);
        ed.rig.root.rotation.z = Math.sin(ed.life * 8) * 0.65;
        ed.rig.update(dt, this.elapsed, 'jump');
      } else {
        // Gets back up & sprints away!
        ed.rig.root.rotation.z = 0;
        const mag = Math.hypot(ed.vx, ed.vz);
        if (mag < 3.6) {
          ed.vx = Math.sin(ed.heading) * 4.4;
          ed.vz = Math.cos(ed.heading) * 4.4;
        }
        ed.rig.update(dt, this.elapsed, 'run');
      }
      ed.rig.root.position.set(ed.x, ed.y, ed.z);
    }

    if (this.entryClipTimer > 0) this.entryClipTimer = Math.max(0, this.entryClipTimer - dt);

    if (this.missionBannerTimer > 0) {
      this.missionBannerTimer -= dt;
      if (this.missionBannerTimer <= 0) this.missionBanner = null;
    }

    // Tick active Jail sentence countdown smoothly
    if (this.jailState && this.jailState.active && this.jailState.remainingSec > 0) {
      this.jailState = {
        ...this.jailState,
        remainingSec: Math.max(0, this.jailState.remainingSec - dt),
      };
    }

    // Animate Beach Club glowing LED floor tiles
    if (this.danceTiles.length > 0) {
      const palette = ['#ec4899', '#38bdf8', '#a855f7', '#f59e0b', '#14b8a6'];
      const beat = Math.floor(this.elapsed * 2.5);
      this.danceTiles.forEach((m, i) => m.color.set(palette[(i + beat) % palette.length]));
    }

    // Animate 16 adult female NPCs (walk, dance, sit, talk toward player!)
    for (const f of this.femaleNpcs) {
      const distP = Math.hypot(f.x - this.playerX, f.z - this.playerZ);
      if (this.activeSocialNpcId === f.profile.id) {
        f.rig.root.rotation.y = Math.atan2(-(this.playerX - f.x), -(this.playerZ - f.z));
        f.rig.update(dt, this.elapsed + f.walkOffset, 'talk');
      } else if (f.profile.activity === 'dance') {
        f.rig.update(dt, this.elapsed + f.walkOffset, 'dance');
      } else if (f.profile.activity === 'sit') {
        f.rig.update(dt, this.elapsed + f.walkOffset, 'sit');
      } else if (f.profile.activity === 'walk' && distP > 4) {
        f.x = f.profile.homeX + Math.sin(this.elapsed * 0.45 + f.walkOffset) * 7.5;
        f.rig.root.position.set(f.x, 0.14, f.z);
        f.rig.root.rotation.y = Math.cos(this.elapsed * 0.45 + f.walkOffset) >= 0 ? -Math.PI / 2 : Math.PI / 2;
        f.rig.update(dt, this.elapsed + f.walkOffset, 'walk');
      } else {
        if (distP < 7) {
          f.rig.root.rotation.y = Math.atan2(-(this.playerX - f.x), -(this.playerZ - f.z));
        }
        f.rig.update(dt, this.elapsed + f.walkOffset, 'idle');
      }
    }

    if (this.fireCooldown > 0) this.fireCooldown = Math.max(0, this.fireCooldown - dt);
    if (this.reloadTimer > 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.weaponAmmo[this.weapon] = WEAPON_DEFS[this.weapon].maxAmmo;
        this.showToast(`${WEAPON_DEFS[this.weapon].label} Reloaded!`, '#22c55e');
      }
    }
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0 && this.muzzleFlash) this.muzzleFlash.visible = false;
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.scene.remove(tr.line);
        tr.line.geometry.dispose();
        (tr.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }

    // Animate uniformed male/female police officers on patrol (+ eliminated respawn timer!)
    for (const o of this.policeOfficers) {
      if (o.downTimer > 0) {
        o.downTimer -= dt;
        if (o.downTimer <= 0) {
          o.hp = 100;
          o.x = o.baseX;
          o.z = o.baseZ;
          o.rig.root.rotation.z = 0;
          o.rig.root.position.set(o.x, 0.14, o.z);
        }
        continue;
      }
      if (this.wantedLevel > 0 && !this.busted && Math.hypot(this.playerX - o.x, this.playerZ - o.z) < 42) {
        const dx = this.playerX - o.x;
        const dz = this.playerZ - o.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > 2.4) {
          o.x += (dx / d) * 6.5 * dt;
          o.z += (dz / d) * 6.5 * dt;
          o.rig.root.position.set(o.x, 0.14, o.z);
          o.rig.root.rotation.y = Math.atan2(-dx, -dz);
          o.rig.update(dt, this.elapsed + o.phase, 'sprint');
        } else {
          o.rig.update(dt, this.elapsed + o.phase, 'talk');
        }
      } else {
        o.x = o.baseX + Math.sin(this.elapsed * 0.35 + o.phase) * 4.5;
        o.rig.root.position.set(o.x, 0.14, o.z);
        o.rig.root.rotation.y = Math.cos(this.elapsed * 0.35 + o.phase) >= 0 ? -Math.PI / 2 : Math.PI / 2;
        o.rig.update(dt, this.elapsed + o.phase, 'walk');
      }
    }

    // Active gameplay updates
    if (!this.busted && !this.jailState && !this.activeSocialNpcId) {
      if (this.inHeli) {
        this.updateHeliControl(dt);
      } else if (this.activeVehicle) {
        this.updateVehicleControl(dt);
      } else {
        this.updatePlayerWalk(dt);
      }
    }

    // Speeding traffic-rule warning & periodic autonomous NPC dispatch event
    if (this.speedWarnCooldown > 0) this.speedWarnCooldown -= dt;
    if (this.mode === 'playing' && this.activeVehicle && !this.busted) {
      const kmh = Math.abs(this.activeVehicle.speed) * 3.6;
      if (kmh > 120 && this.speedWarnCooldown <= 0) {
        this.speedWarnCooldown = 14;
        this.raiseWanted('Speeding Violation');
      }
    }
    this.npcEventTimer -= dt;
    if (this.mode === 'playing' && this.npcEventTimer <= 0) {
      this.npcEventTimer = 38 + Math.random() * 20;
      if (this.wantedLevel === 0) {
        this.policeStatus = 'Dispatch: Patrol checking NPC disturbance near Downtown Plaza';
        this.showToast('Dispatch: Police unit responding to NPC incident', '#60a5fa');
      }
    }

    this.updateTraffic(dt);
    this.updatePolicePursuit(dt, flashOn);
    this.updateNpcs(dt);
    this.updateCollectiblesAndMission(dt);
    this.updateEffects(dt);
    this.updateCamera(dt);

    // Subtle parked vehicle marker bobbing
    this.vehicles.forEach((v, i) => {
      const mk = v.rig.group.getObjectByName('parkMarker');
      if (mk && mk.visible) {
        mk.rotation.y += dt * 2.5;
        mk.position.y = v.spec.height + 1.15 + Math.sin(this.elapsed * 3.5 + i) * 0.2;
      }
    });

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toast = null;
    }

    this.saveTimer += dt;
    if (this.saveTimer > 6) {
      this.saveTimer = 0;
      const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
      const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
      this.cb.onSavePosition(px, pz);
    }

    this.renderFrame();

    this.hudTimer += dt;
    if (this.hudTimer >= 0.07) {
      this.hudTimer = 0;
      this.emitHud();
    }
    } catch (err) {
      console.warn('Frame recovered safely:', err);
    }
  };

  private updatePlayerWalk(dt: number) {
    const fwd =
      (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) -
      (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0) +
      this.virtualInput.moveY;
    const strafe =
      (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) -
      (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0) +
      this.virtualInput.moveX;
    const wantSprint = this.keys.has('shift') || this.virtualInput.sprint;
    const inputLen = Math.hypot(fwd, strafe);
    const moving = inputLen > 0.1;
    const sprinting = moving && wantSprint && this.stamina > 6;

    if (sprinting) this.stamina = Math.max(0, this.stamina - dt * 20);
    else this.stamina = Math.min(100, this.stamina + dt * 18);

    // Smooth inertial velocity: Idle → Walk → Run → Sprint → Natural deceleration stop!
    const targetSpeed = moving ? (sprinting ? 11.4 : 6.4) : 0;
    let targetVx = 0;
    let targetVz = 0;
    if (moving) {
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const mx = -sinY * fwd + cosY * strafe;
      const mz = -cosY * fwd - sinY * strafe;
      const len = Math.hypot(mx, mz) || 1;
      targetVx = (mx / len) * targetSpeed;
      targetVz = (mz / len) * targetSpeed;
      const desiredHeading = Math.atan2(-mx, -mz);
      this.playerHeading = lerpAngle(this.playerHeading, desiredHeading, dt * (sprinting ? 10 : 12.5));
    }

    const accelRate = moving ? 10.5 : 13.0;
    this.playerVelX += (targetVx - this.playerVelX) * Math.min(1, dt * accelRate);
    this.playerVelZ += (targetVz - this.playerVelZ) * Math.min(1, dt * accelRate);

    const curSpeed = Math.hypot(this.playerVelX, this.playerVelZ);
    if (curSpeed > 0.08) {
      const res = this.resolveCollisions(
        this.playerX + this.playerVelX * dt,
        this.playerZ + this.playerVelZ * dt,
        0.72
      );
      if (res.hit) {
        this.playerVelX *= 0.45;
        this.playerVelZ *= 0.45;
      }
      this.playerX = res.x;
      this.playerZ = res.z;

      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0 && this.playerY <= 0.05) {
        cityAudio.playFootstep();
        this.footstepTimer = Math.max(0.22, Math.min(0.46, 2.55 / Math.max(4, curSpeed)));
      }
    }

    // Jump takeoff, air fall & soft landing cushion bounce!
    if ((this.keys.has(' ') || this.virtualInput.jump) && this.playerY <= 0.04) {
      this.playerVelY = 9.8;
      this.wasAirborne = true;
      cityAudio.playJump();
    }
    this.playerVelY -= 26 * dt;
    this.playerY += this.playerVelY * dt;
    if (this.playerY < 0) {
      if (this.wasAirborne) {
        this.wasAirborne = false;
        this.landTimer = 0.22;
        cityAudio.playFootstep();
      }
      this.playerY = 0;
      this.playerVelY = 0;
    }
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);

    // Subtle soft landing cushion offset so jump→land feels weighty & human
    const landDip = this.landTimer > 0 ? Math.sin((this.landTimer / 0.22) * Math.PI) * -0.14 : 0;
    this.playerRig.root.position.set(this.playerX, this.playerY + landDip, this.playerZ);
    this.playerRig.root.rotation.y = this.playerHeading;
    const mode =
      this.entryClipTimer > 0
        ? this.entryClipKind
        : this.playerY > 0.16
          ? 'jump'
          : curSpeed > 8.6
            ? 'sprint'
            : curSpeed > 4.6
              ? 'run'
              : curSpeed > 0.45
                ? 'walk'
                : 'idle';
    this.playerRig.update(dt, this.elapsed, mode, 1 - this.entryClipTimer / 0.45);
  }

  private updateVehicleControl(dt: number) {
    const v = this.activeVehicle!;
    const accelInput =
      (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) -
      (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0) +
      this.virtualInput.moveY;
    const steerInput =
      (this.keys.has('a') || this.keys.has('arrowleft') ? 1 : 0) -
      (this.keys.has('d') || this.keys.has('arrowright') ? 1 : 0) -
      this.virtualInput.moveX;
    const handbrake = this.keys.has(' ') || this.virtualInput.handbrake;
    const isBike = isBikeCategory(v.spec.category);

    // Fuel consumption while driving (auto-refuel at Fuel Station or Auto Garage!)
    if (Math.abs(accelInput) > 0.1 && v.fuel > 0) {
      v.fuel = Math.max(0, v.fuel - dt * 0.55);
    }
    const hasFuel = v.fuel > 0.1;

    // Realistic weather-coupled tire grip & braking distance!
    const gripFactor = 1 - this.roadWetness * 0.32;
    if (accelInput > 0.08 && hasFuel) {
      v.speed += v.spec.accel * accelInput * (0.88 + 0.12 * gripFactor) * dt;
      if (Math.random() < dt * 5) {
        this.spawnSmoke(v.x + Math.sin(v.heading) * (v.spec.length * 0.48), 0.32, v.z + Math.cos(v.heading) * (v.spec.length * 0.48), '#cbd5e1');
      }
    } else if (accelInput < -0.08 && hasFuel) {
      if (v.speed > 1.5) v.speed -= v.spec.braking * gripFactor * dt;
      else v.speed += v.spec.accel * 0.6 * accelInput * dt;
    } else {
      v.speed *= Math.max(0, 1 - dt * 1.45);
    }
    if (!hasFuel && Math.abs(v.speed) < 1) {
      this.showToast('Low Fuel! Visit Fuel Station (88, -24) or Press R', '#ef4444');
    }

    if (handbrake) {
      v.speed *= Math.max(0, 1 - dt * 2.8);
      if (Math.abs(v.speed) > 8) {
        if (!v.drifting) cityAudio.playBrakeScreech();
        v.drifting = true;
        this.spawnSmoke(v.x, 0.25, v.z, '#e2e8f0');
        if (!isBike) {
          this.dropSkidMark(v.x - Math.cos(v.heading) * 0.72, v.z + Math.sin(v.heading) * 0.72, v.heading);
          this.dropSkidMark(v.x + Math.cos(v.heading) * 0.72, v.z - Math.sin(v.heading) * 0.72, v.heading);
        }
      }
    } else {
      v.drifting = false;
    }

    v.speed = Math.max(-v.spec.maxSpeed * 0.35, Math.min(v.spec.maxSpeed, v.speed));

    // Steering response scales realistically with speed
    const speedFactor = Math.min(1, Math.abs(v.speed) / 8);
    const dirSign = v.speed >= 0 ? 1 : -1;
    const driftBonus = v.drifting ? 1.42 : 1.0;
    v.heading += steerInput * v.spec.handling * speedFactor * dirSign * driftBonus * dt;

    const nx = v.x - Math.sin(v.heading) * v.speed * dt;
    const nz = v.z - Math.cos(v.heading) * v.speed * dt;
    const res = this.resolveCollisions(nx, nz, v.spec.width * 0.72);
    if (res.hit && Math.abs(v.speed) > 7) {
      v.health = Math.max(10, v.health - Math.abs(v.speed) * 0.22);
      cityAudio.playCrash(Math.abs(v.speed) > 18);
      v.speed *= -0.32;
    }
    v.x = res.x;
    v.z = res.z;

    // Solid vehicle-to-vehicle collision against ALL parked/spawned cars & bikes (zero pass-through!)
    const myRad = Math.max(v.spec.width, v.spec.length * 0.42) * 0.72;
    for (const o of this.vehicles) {
      if (o === v) continue;
      const oRad = Math.max(o.spec.width, o.spec.length * 0.42) * 0.72;
      const minDist = myRad + oRad;
      const dx = v.x - o.x;
      const dz = v.z - o.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.001 && dist < minDist) {
        const push = minDist - dist;
        v.x += (dx / dist) * push;
        v.z += (dz / dist) * push;
        if (Math.abs(v.speed) > 4.5) {
          v.health = Math.max(10, v.health - Math.abs(v.speed) * 0.14);
          cityAudio.playCrash(Math.abs(v.speed) > 15);
          v.speed *= -0.22;
        } else {
          v.speed *= 0.25;
        }
      }
    }

    // Solid push-out against police cruisers too
    for (const p of this.policeUnits) {
      const minDist = myRad + 1.95;
      const dx = v.x - p.x;
      const dz = v.z - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.001 && dist < minDist) {
        const push = minDist - dist;
        v.x += (dx / dist) * push;
        v.z += (dz / dist) * push;
        if (Math.abs(v.speed) > 8) this.raiseWanted('Ramming Police Vehicle');
        if (Math.abs(v.speed) > 4) {
          cityAudio.playCrash(Math.abs(v.speed) > 14);
          v.speed *= -0.28;
        } else {
          v.speed *= 0.2;
        }
      }
    }
    // Realistic bike lean while turning & car suspension pitch/roll!
    const targetTilt = isBike ? steerInput * speedFactor * 0.42 : steerInput * speedFactor * -0.055;
    const targetPitch = accelInput > 0.1 ? -0.032 : accelInput < -0.1 ? 0.04 : 0;
    v.tiltZ += (targetTilt - v.tiltZ) * Math.min(1, dt * 8);
    v.pitchX += (targetPitch - v.pitchX) * Math.min(1, dt * 7);
    v.rig.group.position.set(v.x, 0, v.z);
    v.rig.group.rotation.set(v.pitchX, v.heading, v.tiltZ);

    // Front wheel steering turn + wheel spin + LIVE steering wheel rotation + brake lights!
    v.rig.frontPivots.forEach((fp) => {
      fp.rotation.y = steerInput * 0.34;
    });
    if (v.rig.steeringWheel) {
      v.rig.steeringWheel.rotation.z = steerInput * 1.15;
    }
    v.rig.wheels.forEach((w) => {
      w.rotation.x -= v.speed * dt * 2.1;
    });
    v.rig.brakelights.forEach((bl) => {
      (bl.material as THREE.MeshBasicMaterial).color.set(accelInput < -0.08 || handbrake ? '#ff2244' : '#7f1d1d');
    });

    // Off-road beach/park dust trail!
    if ((v.z > 146 || Math.hypot(v.x, v.z) < 32) && Math.abs(v.speed) > 6 && Math.random() < dt * 10) {
      this.spawnSmoke(v.x, 0.2, v.z, '#d6b989');
    }

    // Damage smoke when vehicle is hurt
    if (v.health < 48 && Math.random() < dt * 8) {
      this.spawnSmoke(v.x, 1.35, v.z, '#475569');
    }

    // Keep player coordinates synced & animate the real seated rider/driver live!
    this.playerX = v.x;
    this.playerZ = v.z;
    this.playerRig.update(dt, this.elapsed, isBike ? 'ride' : 'drive');
    this.playerRig.head.rotation.y = steerInput * 0.28;

    const audioProfile = isBike
      ? 'bike'
      : v.spec.category === 'supercar' || v.spec.category === 'sports'
        ? 'supercar'
        : v.spec.category === 'suv' || v.spec.category === 'offroad' || v.spec.category === 'truck'
          ? 'suv'
          : v.spec.category === 'sedan'
            ? 'luxury'
            : 'default';
    cityAudio.updateEngine(true, Math.abs(v.speed) / v.spec.maxSpeed, isBike, audioProfile);
    // Smooth shortest-angle follow behind vehicle when moving (respecting free mouse-look hold timer!)
    if (!this.isDraggingCam && this.camHoldTimer <= 0 && CAMERA_MODES[this.camModeIdx] !== 'Orbit') {
      const followYaw = v.speed < -1.8 ? v.heading + Math.PI : v.heading;
      const followRate = Math.abs(v.speed) > 1.2 ? 4.2 : 1.2;
      this.targetCamYaw = lerpAngle(this.targetCamYaw, followYaw, dt * followRate);
    }
  }

  private updateTraffic(dt: number) {
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      // Obey cycling red lights near intersections!
      let mustStop = false;
      if (t.axis !== this.greenAxis) {
        for (const rc of ROAD_COORDS) {
          const dAhead = (rc - t.pos) * t.dir;
          if (dAhead > 9.5 && dAhead < 19.5) {
            mustStop = true;
            break;
          }
        }
      }
      // Keep realistic following distance behind cars in the same lane (no overlapping!)
      const tx = t.axis === 'x' ? t.pos : t.laneCoord - t.dir * 4.1;
      const tz = t.axis === 'x' ? t.laneCoord + t.dir * 4.1 : t.pos;
      if (!mustStop) {
        for (let j = 0; j < this.traffic.length; j++) {
          if (i === j) continue;
          const o = this.traffic[j];
          if (o.axis === t.axis && o.laneCoord === t.laneCoord && o.dir === t.dir) {
            const gap = (o.pos - t.pos) * t.dir;
            if (gap > 0 && gap < 12.2) {
              mustStop = true;
              break;
            }
          } else if (o.axis !== t.axis) {
            // Stop before perpendicular cross-traffic so cars NEVER cross through each other in intersections!
            const ox = o.mesh.position.x;
            const oz = o.mesh.position.z;
            const dToOther = Math.hypot(ox - tx, oz - tz);
            if (dToOther < 11.2) {
              const fwdToOther = t.axis === 'x' ? (ox - tx) * t.dir : (oz - tz) * t.dir;
              if (fwdToOther > 0.5 && fwdToOther < 10.5) {
                mustStop = true;
                break;
              }
            }
          }
        }
      }
      // Stop smoothly if player character, player car, or any parked car is right ahead in lane!
      if (!mustStop) {
        for (const pv of this.vehicles) {
          const fwdDist = t.axis === 'x' ? (pv.x - tx) * t.dir : (pv.z - tz) * t.dir;
          const latDist = t.axis === 'x' ? Math.abs(pv.z - tz) : Math.abs(pv.x - tx);
          if (fwdDist > 1.5 && fwdDist < 10.8 && latDist < 3.1) {
            mustStop = true;
            break;
          }
        }
      }
      if (!mustStop && this.mode === 'playing' && !this.activeVehicle) {
        const fwdDist = t.axis === 'x' ? (this.playerX - tx) * t.dir : (this.playerZ - tz) * t.dir;
        const latDist = t.axis === 'x' ? Math.abs(this.playerZ - tz) : Math.abs(this.playerX - tx);
        if (fwdDist > 2 && fwdDist < 10.5 && latDist < 2.6) {
          mustStop = true;
        }
      }
      if (!mustStop) {
        t.pos += t.dir * t.speed * dt;
        if (t.pos > 180) t.pos = -180;
        if (t.pos < -180) t.pos = 180;
      }
      if (t.axis === 'x') t.mesh.position.set(t.pos, 0, t.laneCoord + t.dir * 4.1);
      else t.mesh.position.set(t.laneCoord - t.dir * 4.1, 0, t.pos);

      // Solid bumper push-out collision against active vehicle (+ raises Wanted Level on hard rams!)
      if (this.mode === 'playing' && this.activeVehicle) {
        const av = this.activeVehicle;
        const minDist = t.halfWid + Math.max(av.spec.width, av.spec.length * 0.42) * 0.72 + 0.5;
        const dx = av.x - t.mesh.position.x;
        const dz = av.z - t.mesh.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < minDist) {
          const push = minDist - d;
          av.x += (dx / d) * push;
          av.z += (dz / d) * push;
          if (Math.abs(av.speed) > 14) {
            this.raiseWanted();
          }
          av.speed *= -0.3;
          cityAudio.playCrash(Math.abs(av.speed) > 8);
        }
      }
    }
  }

  public triggerCrimeEvent(crime = 'Speeding Violation') {
    this.raiseWanted(crime);
    this.emitHud();
  }

  public getPoliceDebugState() {
    return {
      wantedLevel: this.wantedLevel,
      busted: this.busted,
      jailActive: Boolean(this.jailState?.active),
      jailRemainingSec: this.jailState?.remainingSec ?? 0,
      policeStatus: this.policeStatus,
      policeSearching: this.policeSearching,
      playerX: Number(this.playerX.toFixed(1)),
      playerZ: Number(this.playerZ.toFixed(1)),
      policeUnits: this.policeUnits.map((u) => ({
        x: Number(u.x.toFixed(1)),
        z: Number(u.z.toFixed(1)),
        chasing: u.chasing,
        doorOpen: Number((u.rig.doorPivot?.rotation.y ?? 0).toFixed(2)),
      })),
    };
  }

  private raiseWanted(crime = 'Vehicle Collision') {
    this.lastCrime = crime;
    if (this.wantedLevel < 5) {
      this.wantedLevel++;
      this.evadeTimer = 0;
      this.policeStatus = this.wantedLevel === 1
        ? `Warning: ${crime} — Officer approaching`
        : `Pursuit ★${this.wantedLevel}: ${crime}`;
      this.showToast(`WANTED ★${this.wantedLevel}: ${crime}`, '#ef4444');
    } else {
      this.evadeTimer = 0;
    }
  }

  private updatePolicePursuit(dt: number, flashOn: boolean) {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    let closestDist = 9999;

    for (const p of this.policeUnits) {
      p.chasing = this.wantedLevel > 0 && !this.busted;
      if (p.rig.sirenRed && p.rig.sirenBlue) {
        const active = p.chasing;
        (p.rig.sirenRed.material as THREE.MeshBasicMaterial).color.set(
          active && flashOn ? '#ff2244' : '#3f0a0a'
        );
        (p.rig.sirenBlue.material as THREE.MeshBasicMaterial).color.set(
          active && !flashOn ? '#38bdf8' : active ? '#0c4a6e' : '#1e3a8a'
        );
      }

      const dToPlayer = Math.hypot(px - p.x, pz - p.z);
      if (dToPlayer < closestDist) closestDist = dToPlayer;

      let tx: number;
      let tz: number;
      if (p.chasing) {
        if (dToPlayer < 62) {
          // Live line-of-sight: update last known suspect coordinates!
          this.lastKnownPlayerX = px;
          this.lastKnownPlayerZ = pz;
          this.policeSearching = false;
          tx = px;
          tz = pz;
          p.speed = dToPlayer < 8.5 ? 0 : Math.min(34, 15 + this.wantedLevel * 3.8);
          if (p.rig.doorPivot) {
            p.rig.doorPivot.rotation.y += ((dToPlayer < 8.5 ? 0.95 : 0) - p.rig.doorPivot.rotation.y) * Math.min(1, dt * 6);
          }
        } else {
          // Out of sight: search player's last known location instead of teleporting/cheating!
          this.policeSearching = true;
          tx = this.lastKnownPlayerX;
          tz = this.lastKnownPlayerZ;
          p.speed = 18;
          if (p.rig.doorPivot) p.rig.doorPivot.rotation.y *= Math.max(0, 1 - dt * 6);
        }
      } else {
        const rc = ROAD_COORDS[p.patrolTargetIdx % ROAD_COORDS.length];
        tx = rc;
        tz = ROAD_COORDS[(p.patrolTargetIdx + 1) % ROAD_COORDS.length];
        p.speed = 11.5;
        if (p.rig.doorPivot) p.rig.doorPivot.rotation.y *= Math.max(0, 1 - dt * 6);
        if (Math.hypot(tx - p.x, tz - p.z) < 8) {
          p.patrolTargetIdx = (p.patrolTargetIdx + 1) % ROAD_COORDS.length;
        }
      }

      const desiredH = Math.atan2(-(tx - p.x), -(tz - p.z));
      let dh = desiredH - p.heading;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      p.heading += Math.max(-2.4 * dt, Math.min(2.4 * dt, dh));

      const nx = p.x - Math.sin(p.heading) * p.speed * dt;
      const nz = p.z - Math.cos(p.heading) * p.speed * dt;
      const col = this.resolveCollisions(nx, nz, 1.8);
      p.x = col.x;
      p.z = col.z;
      // Separate police units from each other so cruisers never overlap during pursuits!
      for (const op of this.policeUnits) {
        if (op === p) continue;
        const dx = p.x - op.x;
        const dz = p.z - op.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < 5.8) {
          const push = (5.8 - d) * 0.5;
          p.x += (dx / d) * push;
          p.z += (dz / d) * push;
        }
      }
      p.rig.group.position.set(p.x, 0, p.z);
      p.rig.group.rotation.y = p.heading;
      p.rig.wheels.forEach((w) => {
        w.rotation.x -= p.speed * dt * 1.9;
      });
    }

    cityAudio.setSiren(this.mode === 'playing' && this.wantedLevel > 0 && closestDist < 95);

    if (this.wantedLevel > 0 && this.mode === 'playing' && !this.busted) {
      const playerSpeed = this.activeVehicle ? Math.abs(this.activeVehicle.speed) : 0;
      if (this.policeSearching) {
        this.policeStatus = `Searching last known location • Evading ★${this.wantedLevel}`;
      }
      if (closestDist > 56) {
        this.evadeTimer += dt;
        if (this.evadeTimer >= 8) {
          this.evadeTimer = 0;
          this.wantedLevel--;
          if (this.wantedLevel === 0) {
            this.policeSearching = false;
            this.policeStatus = null;
            this.cash += 300;
            this.cb.onCashGain(300);
            this.showToast('ESCAPED POLICE! +$300', '#22c55e');
          }
        }
      } else {
        this.evadeTimer = Math.max(0, this.evadeTimer - dt * 1.5);
      }

      if (closestDist < 7.5 && playerSpeed < 2.2) {
        this.bustTimer += dt;
        if (this.bustTimer >= 2.4) {
          const fine = 150 + this.wantedLevel * 100;
          const sentenceSec = 6 + this.wantedLevel * 3;
          const wl = this.wantedLevel;
          this.busted = true;
          this.bustTimer = 0;
          this.cash = Math.max(0, this.cash - fine);
          this.cb.onCashGain(-fine);
          const rec: ArrestRecord = {
            id: `arr_${Date.now()}`,
            crime: this.lastCrime,
            wantedLevel: wl,
            fine,
            sentenceSec,
            at: new Date().toISOString(),
          };
          this.cb.onArrest(rec);
          this.jailState = {
            active: true,
            crime: this.lastCrime,
            wantedLevel: wl,
            fine,
            remainingSec: sentenceSec,
            totalSec: sentenceSec,
          };
          this.policeStatus = 'Suspect booked at Metro Police Station';
          cityAudio.setSiren(false);
          cityAudio.playBusted();
          this.emitHud();
        }
      } else {
        this.bustTimer = Math.max(0, this.bustTimer - dt);
      }
    }
  }

  private updateNpcs(dt: number) {
    // Live AI cyclists pedaling along Sunset Boulevard!
    for (const c of this.cyclists) {
      c.pos += c.dir * c.speed * dt;
      if (c.pos > 165) c.pos = -165;
      if (c.pos < -165) c.pos = 165;
      c.group.position.set(c.pos, 0, c.laneZ);
      c.group.rotation.y = c.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      c.wheels.forEach((w) => { w.rotation.x -= c.speed * dt * 2.4; });
      c.rider.update(dt, this.elapsed, 'ride');
    }

    const vx = this.activeVehicle ? this.activeVehicle.x : -9999;
    const vz = this.activeVehicle ? this.activeVehicle.z : -9999;
    for (const n of this.npcs) {
      if (n.downTimer > 0) {
        n.downTimer -= dt;
        if (n.downTimer <= 0) {
          n.hp = 60;
          n.rig.root.rotation.z = 0;
          n.rig.root.position.y = 0.14;
        }
        continue;
      }
      const nx = n.axis === 'x' ? n.pos : n.sidewalkCoord;
      const nz = n.axis === 'z' ? n.pos : n.sidewalkCoord;
      const playerCarNear = Math.hypot(nx - vx, nz - vz) < 10.5;

      // Stop safely at curb before road crossings if cross-traffic has green OR any car is close!
      let waitAtCurb = false;
      for (const rc of ROAD_COORDS) {
        const dAhead = (rc - n.pos) * n.dir;
        if (dAhead > 8.2 && dAhead < 11.4) {
          const crossAxis = n.axis === 'x' ? 'z' : 'x';
          if (this.greenAxis === crossAxis) {
            waitAtCurb = true;
            break;
          }
          // Check if any moving traffic car is approaching this crossing
          for (const t of this.traffic) {
            const tx = t.mesh.position.x;
            const tz = t.mesh.position.z;
            if (Math.hypot(tx - nx, tz - nz) < 18) {
              waitAtCurb = true;
              break;
            }
          }
          if (waitAtCurb) break;
        }
      }

      // Also stop if standing very close to an active vehicle anywhere
      const shouldWait = playerCarNear || waitAtCurb;
      if (!shouldWait) {
        n.pos += n.dir * n.speed * dt;
        if (n.pos > 140 || n.pos < -140) n.dir = (n.dir * -1) as 1 | -1;
      }
      if (n.axis === 'x') {
        n.rig.root.position.set(n.pos, 0.14, n.sidewalkCoord);
        n.rig.root.rotation.y = n.dir > 0 ? -Math.PI / 2 : Math.PI / 2;
      } else {
        n.rig.root.position.set(n.sidewalkCoord, 0.14, n.pos);
        n.rig.root.rotation.y = n.dir > 0 ? Math.PI : 0;
      }
      n.rig.update(dt, this.elapsed, shouldWait ? 'idle' : 'walk');
    }
  }

  private updateCollectiblesAndMission(dt: number) {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    // Spinning cash collectibles
    COLLECTIBLE_SPOTS.forEach((c) => {
      const m = this.collectibleMeshes.get(c.id);
      if (!m || !m.visible) return;
      m.rotation.y += dt * 2.8;
      m.position.y = 1.35 + Math.sin(this.elapsed * 3.5 + c.x) * 0.2;
      if (Math.hypot(px - c.x, pz - c.z) < 3.4) {
        m.visible = false;
        this.collectedIds.add(c.id);
        this.cash += c.value;
        this.cb.onCollect(c.id, c.value);
        cityAudio.playCash();
        this.showToast(`+$${c.value} Collected!`, '#22c55e');
      }
    });

    // Active Mission checkpoint & countdown
    if (this.activeMission) {
      if (this.missionTimeLeft !== null) {
        this.missionTimeLeft -= dt;
        if (this.missionTimeLeft <= 0) {
          this.missionBanner = { title: 'MISSION FAILED', subtitle: 'Time ran out — retry from Missions!', success: false };
          this.missionBannerTimer = 3.2;
          this.cancelMission();
          return;
        }
      }
      const cp = this.activeMission.checkpoints[this.missionStep];
      if (cp && Math.hypot(px - cp.x, pz - cp.z) < 8.2) {
        this.missionStep++;
        if (this.missionStep >= this.activeMission.checkpoints.length) {
          const reward = this.activeMission.reward;
          const id = this.activeMission.id;
          const title = this.activeMission.title;
          this.cash += reward;
          this.cb.onMissionComplete(id, reward);
          cityAudio.playMissionComplete();
          this.missionBanner = { title: 'MISSION COMPLETE!', subtitle: `${title} • +$${reward}`, success: true };
          this.missionBannerTimer = 3.6;
          this.cancelMission();
        } else {
          cityAudio.playCheckpoint();
          this.updateBeacon();
          this.showToast(`Checkpoint ${this.missionStep}/${this.activeMission.checkpoints.length}`, '#38bdf8');
        }
      }
    }
  }

  private dispatchWorldEvent(event: WorldEventName) {
    const entry = { event, at: new Date().toISOString() };
    this.worldEventLog.push(entry);
    if (this.worldEventLog.length > 50) this.worldEventLog.shift();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('citylife:event', { detail: entry }));
    }
  }

  private updateEffects(dt: number) {
    // Wispy realistic smoke particles
    for (const p of this.smokePool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.mesh.visible = false;
        continue;
      }
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.addScalar(dt * 0.85);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = p.life * 0.32;
    }

    // Rain falling relative to player/vehicle
    if (this.rainPoints.visible) {
      const attr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
      const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
      for (let i = 0; i < attr.count; i += 2) {
        let x = attr.getX(i);
        let y = attr.getY(i) - 32 * dt;
        let z = attr.getZ(i);
        if (y < 0 || Math.abs(x - px) > 48 || Math.abs(z - pz) > 48) {
          x = px + (Math.random() - 0.5) * 90;
          y = 26 + Math.random() * 14;
          z = pz + (Math.random() - 0.5) * 90;
        }
        attr.setXYZ(i, x, y, z);
        attr.setXYZ(i + 1, x - 0.18, y - 1.5, z);
      }
      attr.needsUpdate = true;
      // Expanding ground splash ripples during rain
      for (const sp of this.splashPool) {
        if (sp.life <= 0) {
          if (Math.random() < dt * 6) {
            sp.life = 0.42;
            sp.mesh.position.set(px + (Math.random() - 0.5) * 32, 0.06, pz + (Math.random() - 0.5) * 32);
            sp.mesh.scale.setScalar(0.35);
            sp.mesh.visible = true;
          }
        } else {
          sp.life -= dt;
          sp.mesh.scale.addScalar(dt * 3.8);
          (sp.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, sp.life * 0.9);
          if (sp.life <= 0) sp.mesh.visible = false;
        }
      }
    } else {
      for (const sp of this.splashPool) if (sp.mesh.visible) sp.mesh.visible = false;
    }
  }

  private updateCamera(dt: number) {
    // Tick free-look grace timer & apply silky-smooth damped angular + zoom interpolation!
    if (!this.isDraggingCam && this.camHoldTimer > 0) {
      this.camHoldTimer = Math.max(0, this.camHoldTimer - dt);
    }
    // Optional gentle slow orbit in 'Orbit' cinematic camera mode (C key)
    if (CAMERA_MODES[this.camModeIdx] === 'Orbit' && !this.isDraggingCam && this.camHoldTimer <= 0) {
      this.targetCamYaw += dt * 0.32;
    }

    // Hold 'V' for instant smooth 180° look-back rear view while driving or walking!
    const lookBack = this.keys.has('v');
    const desiredYaw = lookBack ? this.targetCamYaw + Math.PI : this.targetCamYaw;

    this.camYaw = lerpAngle(this.camYaw, desiredYaw, dt * 11);
    this.camPitch += (this.targetCamPitch - this.camPitch) * Math.min(1, dt * 11);
    this.camDistOffset += (this.targetCamDistOffset - this.camDistOffset) * Math.min(1, dt * 10);

    const px = this.inHeli ? this.heliX : this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const py = this.inHeli ? this.heliY + 1.2 : this.activeVehicle ? 1.5 : this.playerY + 1.75;
    const pz = this.inHeli ? this.heliZ : this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    if ((this.activeVehicle || this.inHeli) && CAMERA_MODES[this.camModeIdx] === 'Hood') {
      const h = this.inHeli ? this.heliHeading : this.activeVehicle!.heading;
      const yaw = lookBack ? h + Math.PI : h;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      this.camera.position.set(px + fx * 0.6, py + 0.55, pz + fz * 0.6);
      this.camera.lookAt(px + fx * 30, py + (this.inHeli ? -1.5 : 0.4), pz + fz * 30);
    } else if ((this.activeVehicle || this.inHeli) && CAMERA_MODES[this.camModeIdx] === 'Cockpit') {
      // Interior driver-seat cockpit camera showing dashboard & rotating steering wheel!
      const h = this.inHeli ? this.heliHeading : this.activeVehicle!.heading;
      const yaw = lookBack ? h + Math.PI : h;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const rx = Math.cos(yaw);
      const rz = -Math.sin(yaw);
      const seatOffset = this.inHeli ? 0 : -0.36;
      this.camera.position.set(px + rx * seatOffset - fx * 0.12, py - 0.15, pz + rz * seatOffset - fz * 0.12);
      this.camera.lookAt(px + rx * seatOffset + fx * 22, py - 0.1, pz + rz * seatOffset + fz * 22);
    } else {
      const isWide = CAMERA_MODES[this.camModeIdx] === 'Wide' || CAMERA_MODES[this.camModeIdx] === 'Orbit';
      const baseDist = this.inHeli ? 15.5 : this.activeVehicle ? (isWide ? 14.2 : 9.4) : (isWide ? 9.5 : 6.2);
      const dist = Math.max(3.6, baseDist + this.camDistOffset);
      const baseHeight = this.inHeli ? 4.8 : this.activeVehicle ? (isWide ? 5.2 : 2.9) : 1.75;

      const cosP = Math.cos(this.camPitch);
      let tx = px + Math.sin(this.camYaw) * cosP * dist;
      let tz = pz + Math.cos(this.camYaw) * cosP * dist;

      // Wall-collision camera ray-march so orbiting near buildings never clips inside walls!
      const raySteps = 8;
      for (let s = 1; s <= raySteps; s++) {
        const f = s / raySteps;
        const sx = px + (tx - px) * f;
        const sz = pz + (tz - pz) * f;
        const blocked = this.colliders.some(
          (b) => sx > b.minX - 0.5 && sx < b.maxX + 0.5 && sz > b.minZ - 0.5 && sz < b.maxZ + 0.5
        );
        if (blocked) {
          const safe = Math.max(0.28, (s - 1) / raySteps);
          tx = px + (tx - px) * safe;
          tz = pz + (tz - pz) * safe;
          break;
        }
      }

      // Ground-safe camera floor clamp so looking up at sunset/sky never clips underground!
      const ty = Math.max(0.68, py + baseHeight + Math.sin(this.camPitch) * dist * 0.52);

      this.camera.position.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 10));
      this.camLookPos.lerp(new THREE.Vector3(px, py + (this.activeVehicle ? 0.35 : 0.12), pz), Math.min(1, dt * 12));
      this.camera.lookAt(this.camLookPos);
    }

    // Dynamic FOV boost at high driving speed OR sprinting on foot!
    const footSpeed = !this.activeVehicle && !this.inHeli ? Math.hypot(this.playerVelX, this.playerVelZ) : 0;
    const targetFov = this.activeVehicle
      ? 60 + (Math.abs(this.activeVehicle.speed) / this.activeVehicle.spec.maxSpeed) * 16
      : 60 + Math.min(1, Math.max(0, (footSpeed - 5.5) / 6.0)) * 7.5;
    if (Math.abs(this.camera.fov - targetFov) > 0.15) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }
  }

  private renderFrame() {
    if (this.contextLost) return;
    if (this.useComposerFallback) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    try {
      this.composer.render();
    } catch (err) {
      console.warn('EffectComposer failed, switching to direct WebGL renderer:', err);
      this.useComposerFallback = true;
      this.renderer.render(this.scene, this.camera);
    }
  }

  private emitHud() {
    const px = this.inHeli ? this.heliX : this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.inHeli ? this.heliZ : this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const nearest = !this.activeVehicle && !this.inHeli ? this.findNearestVehicle(7.2) : null;
    const nearTrafficIdx = !this.activeVehicle && !this.inHeli && !nearest ? this.findNearestTrafficIdx(7.4) : -1;
    const nearTraffic = nearTrafficIdx >= 0 ? this.traffic[nearTrafficIdx] : null;
    const nearestNpc = !this.activeVehicle && !this.inHeli && !nearest && !nearTraffic && !this.activeSocialNpcId ? this.findNearestFemaleNpc(4.8) : null;
    const nearHeli = !this.activeVehicle && !this.inHeli && Math.hypot(px - this.heliX, pz - this.heliZ) < 9 && this.heliY < 4;

    // Immediately hide the upper GET IN/OUT prompt once inside a vehicle or helicopter!
    let promptText: string | null = null;
    if (!this.activeVehicle && !this.inHeli) {
      if (nearHeli) promptText = 'E|FLY • Sky Chopper';
      else if (nearest) promptText = `E|${isBikeCategory(nearest.spec.category) ? 'GET ON' : 'GET IN'} • ${nearest.spec.name}`;
      else if (nearTraffic) promptText = `E|GET IN • ${nearTraffic.spec.name}`;
      else if (nearestNpc) promptText = `E|TALK • ${nearestNpc.name}`;
      else if (Math.hypot(px - -88, pz - -26) < 22) promptText = 'F|Auto Garage';
    } else if (Math.hypot(px - 88, pz - -24) < 20 && this.activeVehicle) {
      promptText = 'F|Refuel & Repair';
    }

    const speedKmh = this.inHeli
      ? Math.round(Math.abs(this.heliSpeed) * 3.6)
      : this.activeVehicle
        ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6)
        : 0;
    const gear = this.inHeli
      ? `ALT ${Math.round(this.heliY)}m`
      : !this.activeVehicle
        ? '—'
        : this.activeVehicle.speed < -0.6
          ? 'R'
          : speedKmh < 2
            ? 'N'
            : speedKmh < 32
              ? '1'
              : speedKmh < 60
                ? '2'
                : speedKmh < 92
                  ? '3'
                  : speedKmh < 126
                    ? '4'
                    : '5';

    const hh = Math.floor(this.settings.timeOfDay) % 24;
    const mm = Math.floor((this.settings.timeOfDay % 1) * 60);
    const timeLabel = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;

    const activeTarget = this.activeMission
      ? this.activeMission.checkpoints[this.missionStep] ?? null
      : null;
    const gpsGoal = activeTarget ?? this.waypoint;
    const heading = this.activeVehicle ? this.activeVehicle.heading : this.playerHeading;
    let gpsDistanceM: number | null = null;
    let gpsAngleDeg: number | null = null;
    if (gpsGoal) {
      gpsDistanceM = Math.round(Math.hypot(gpsGoal.x - px, gpsGoal.z - pz));
      const worldAngle = Math.atan2(-(gpsGoal.x - px), -(gpsGoal.z - pz));
      gpsAngleDeg = Math.round(((heading - worldAngle) * 180) / Math.PI);
    }

    this.cb.onHud({
      mode: this.mode,
      health: Math.round(this.health),
      stamina: Math.round(this.stamina),
      cash: this.cash,
      speedKmh,
      gear,
      inVehicle: Boolean(this.activeVehicle || this.inHeli),
      isBike: Boolean(this.activeVehicle && isBikeCategory(this.activeVehicle.spec.category)),
      vehicleName: this.inHeli ? 'Sky Chopper' : (this.activeVehicle?.spec.name ?? null),
      vehicleHealth: this.activeVehicle ? Math.round(this.activeVehicle.health) : 100,
      vehicleFuel: this.activeVehicle ? Math.round(this.activeVehicle.fuel) : 100,
      cameraLabel: CAMERA_MODES[this.camModeIdx],
      promptText,
      district: this.getDistrict(px, pz),
      weather: this.settings.weather,
      timeLabel,
      wantedLevel: this.wantedLevel,
      evadeProgress: Math.min(1, this.evadeTimer / 8),
      policeAlert: this.wantedLevel > 0,
      policeStatus: this.policeStatus,
      arrestProgress: Math.min(1, this.bustTimer / 2.4),
      busted: this.busted,
      jail: this.jailState,
      gpsLabel: activeTarget ? 'MISSION' : this.waypoint ? 'WAYPOINT' : null,
      gpsDistanceM,
      gpsAngleDeg,
      activeMission: this.activeMission
        ? {
            id: this.activeMission.id,
            title: this.activeMission.title,
            step: this.missionStep + 1,
            totalSteps: this.activeMission.checkpoints.length,
            distanceM: activeTarget ? Math.round(Math.hypot(px - activeTarget.x, pz - activeTarget.z)) : 0,
            timeLeft: this.missionTimeLeft !== null ? Math.max(0, Math.ceil(this.missionTimeLeft)) : null,
            reward: this.activeMission.reward,
          }
        : null,
      missionBanner: this.missionBanner,
      collectiblesFound: this.collectedIds.size,
      collectiblesTotal: COLLECTIBLE_SPOTS.length,
      weapon: this.weapon,
      weaponLabel: WEAPON_DEFS[this.weapon].label,
      ammo: this.weaponAmmo[this.weapon],
      maxAmmo: WEAPON_DEFS[this.weapon].maxAmmo,
      reloading: this.reloadTimer > 0,
      kills: this.kills,
      toast: this.toast,
      minimap: {
        playerX: px,
        playerZ: pz,
        heading,
        inVehicle: Boolean(this.activeVehicle),
        vehicles: [
          ...this.vehicles.map((v) => ({ x: v.x, z: v.z, isTraffic: false, isCurrent: v === this.activeVehicle })),
          ...this.traffic.map((t) => ({ x: t.mesh.position.x, z: t.mesh.position.z, isTraffic: true, isCurrent: false })),
        ],
        police: this.policeUnits.map((p) => ({ x: p.x, z: p.z, chasing: p.chasing })),
        npcs: this.npcs.map((n) => ({ x: n.rig.root.position.x, z: n.rig.root.position.z })),
        collectibles: COLLECTIBLE_SPOTS.filter((c) => !this.collectedIds.has(c.id)).map((c) => ({ x: c.x, z: c.z })),
        activeTarget,
        waypoint: this.waypoint,
      },
    });
  }

  private onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.bloomPass.setSize(Math.max(256, Math.floor(w / 2)), Math.max(256, Math.floor(h / 2)));
  }

  public dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.ro.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    cityAudio.updateEngine(false, 0);
    cityAudio.setRain(false);
    cityAudio.setSiren(false);
    cityAudio.updateAmbience(false, 0);
    if (this.envRenderTarget) this.envRenderTarget.dispose();
    this.pmremGenerator.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
