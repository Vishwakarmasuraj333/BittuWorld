import * as THREE from 'three';
import {
  CitySettings,
  GameMode,
  LiveHudSnapshot,
  MissionDef,
  VehicleSpec,
  WeatherType,
} from '@/types/world';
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
import { buildCityBusModel, buildVehicleModel, VehicleRig } from '@/game/models/vehicleModels';
import {
  createBuildingFacadeTex,
  createCrosswalkTex,
  createGrassTex,
  createRoadTexture,
  createSidewalkTex,
  createSignTex,
} from '@/game/textures/cityTextures';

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
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  pos: number;
  speed: number;
  halfLen: number;
  halfWid: number;
}

interface NpcActor {
  rig: PlayerRig;
  axis: 'x' | 'z';
  dir: 1 | -1;
  sidewalkCoord: number;
  pos: number;
  speed: number;
}

interface SmokeParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  active: boolean;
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
  onTogglePause: () => void;
}

export interface VirtualInputState {
  moveX: number; // -1..1
  moveY: number; // -1..1 (positive forward)
  sprint: boolean;
  jump: boolean;
  handbrake: boolean;
}

const CAMERA_MODES = ['Chase', 'Wide', 'Hood'] as const;

export class CityEngine {
  private container: HTMLElement;
  private cb: EngineCallbacks;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private ambientLight: THREE.AmbientLight;
  private lampBulbs: THREE.MeshBasicMaterial[] = [];
  private roadMaterials: THREE.MeshStandardMaterial[] = [];
  private rainPoints: THREE.LineSegments;
  private smokePool: SmokeParticle[] = [];

  private playerRig!: PlayerRig;
  private playerX = 0;
  private playerY = 0;
  private playerZ = 34;
  private playerVelY = 0;
  private playerHeading = 0;
  private health = 100;
  private stamina = 100;
  private cash = 2500;
  private footstepTimer = 0;

  private colliders: AABB[] = [];
  private vehicles: DrivableVehicle[] = [];
  private activeVehicle: DrivableVehicle | null = null;
  private traffic: TrafficActor[] = [];
  private npcs: NpcActor[] = [];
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

  // Camera
  private camYaw = 0;
  private camPitch = 0.28;
  private camDistOffset = 0;
  private camModeIdx = 0;
  private isDraggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // Mode & Settings
  private mode: GameMode = 'menu';
  private settings: CitySettings = {
    musicVolume: 0.25,
    sfxVolume: 0.72,
    muted: false,
    quality: 'high',
    showTouchControls: false,
    autoDayNight: true,
    timeOfDay: 14.5,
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
    this.scene.background = new THREE.Color('#7cc4ff');
    this.scene.fog = new THREE.Fog('#9cd3ff', 95, 290);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.25, 520);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Lighting
    this.ambientLight = new THREE.AmbientLight('#dbeafe', 0.65);
    this.scene.add(this.ambientLight);
    this.hemiLight = new THREE.HemisphereLight('#87cefa', '#4b5563', 0.65);
    this.scene.add(this.hemiLight);
    this.sunLight = new THREE.DirectionalLight('#fff7dc', 1.75);
    this.sunLight.position.set(80, 120, 60);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 360;
    this.sunLight.shadow.camera.left = -120;
    this.sunLight.shadow.camera.right = 120;
    this.sunLight.shadow.camera.top = 120;
    this.sunLight.shadow.camera.bottom = -120;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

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

    // Smoke pool (drift + damage smoke!)
    const sGeo = new THREE.SphereGeometry(0.45, 8, 6);
    for (let i = 0; i < 42; i++) {
      const mat = new THREE.MeshBasicMaterial({ color: '#e2e8f0', transparent: true, opacity: 0.6 });
      const mesh = new THREE.Mesh(sGeo, mat);
      mesh.visible = false;
      this.scene.add(mesh);
      this.smokePool.push({ mesh, vx: 0, vy: 0, vz: 0, life: 0, active: false });
    }

    // Build entire living open-world city
    this.buildCityWorld();
    this.buildCollectibles();
    this.spawnParkedVehicles();
    this.spawnTraffic();
    this.spawnNpcs();
    this.setCharacter('alex_street');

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
    const dpr = next.quality === 'low' ? 1 : next.quality === 'medium' ? 1.35 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = next.quality !== 'low';
    this.sunLight.castShadow = next.quality !== 'low';
    this.updateAtmosphere();
  }

  public setCharacter(characterId: string) {
    const spec = getCharacterById(characterId);
    if (this.playerRig) this.scene.remove(this.playerRig.root);
    this.playerRig = buildCharacterModel(spec);
    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.visible = !this.activeVehicle;
    this.scene.add(this.playerRig.root);
  }

  public spawnVehicleNearPlayer(vehicleId: string) {
    const spec = getVehicleById(vehicleId);
    const rig = buildVehicleModel(spec, false);
    const sx = this.playerX + Math.sin(this.playerHeading) * 4.5 + 3.5;
    const sz = this.playerZ + Math.cos(this.playerHeading) * 4.5;
    rig.group.position.set(sx, 0, sz);
    rig.group.rotation.y = this.playerHeading;
    this.scene.add(rig.group);
    const v: DrivableVehicle = {
      id: `spawn_${Date.now()}`,
      spec,
      rig,
      x: sx,
      z: sz,
      heading: this.playerHeading,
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
    if (this.activeVehicle) {
      this.exitVehicle();
    } else {
      const nearest = this.findNearestVehicle(5.6);
      if (nearest) this.enterVehicle(nearest);
    }
  }

  public setVirtualInput(input: Partial<VirtualInputState>) {
    this.virtualInput = { ...this.virtualInput, ...input };
  }

  public respawnPlayer() {
    if (this.activeVehicle) this.exitVehicle();
    this.playerX = 0;
    this.playerZ = 34;
    this.playerY = 0;
    this.health = 100;
    this.stamina = 100;
    this.cb.onHealthChange(100);
    this.showToast('Respawned at Central Park', '#22c55e');
  }

  public setCash(cash: number) {
    this.cash = cash;
  }

  private showToast(text: string, color = '#facc15') {
    this.toast = { id: this.toastSeq++, text, color };
    this.toastTimer = 2.8;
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
      new THREE.MeshStandardMaterial({ color: '#4b5563', roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.05;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Road grid
    const roadTexV = createRoadTexture(false);
    const roadTexH = createRoadTexture(true);
    const crossTex = createCrosswalkTex();
    const roadMatV = new THREE.MeshStandardMaterial({ map: roadTexV, roughness: 0.78, metalness: 0.08 });
    const roadMatH = new THREE.MeshStandardMaterial({ map: roadTexH, roughness: 0.78, metalness: 0.08 });
    const crossMat = new THREE.MeshStandardMaterial({ map: crossTex, roughness: 0.78, metalness: 0.08 });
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
    // Crosswalk intersections & real cycling Traffic Signals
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

    // City blocks between roads (-88, 0, 88)
    const sidewalkTex = createSidewalkTex();
    const grassTex = createGrassTex();
    const bColors = ['#475569', '#64748b', '#78716c', '#334155', '#52525b', '#4f46e5', '#0f766e'];
    const blockCenters = [-88, 0, 88];
    const swMat = new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.85 });

    blockCenters.forEach((bx) => {
      blockCenters.forEach((bz) => {
        // Sidewalk slab
        const sw = new THREE.Mesh(new THREE.BoxGeometry(72, 0.22, 72), swMat);
        sw.position.set(bx, 0.06, bz);
        sw.receiveShadow = true;
        this.scene.add(sw);

        if (bx === 0 && bz === 0) {
          this.buildCentralPark();
        } else if (bx === -88 && bz === 0) {
          this.buildAutoGarage(bx, bz);
        } else if (bx === 88 && bz === 0) {
          this.buildPetrolStation(bx, bz);
        } else {
          // 4 detailed buildings per block (skyscrapers / apartments / offices / shops)
          [
            [-17, -17],
            [17, -17],
            [-17, 17],
            [17, 17],
          ].forEach(([ox, oz], idx) => {
            const bw = 22 + (idx % 2) * 3;
            const bd = 22 + ((idx + 1) % 2) * 3;
            const isDowntown = bz === -88 || bx === 88;
            const bh = isDowntown ? 26 + Math.random() * 44 : 11 + Math.random() * 18;
            const kind = isDowntown ? 'glass' : idx % 2 === 0 ? 'apt' : 'office';
            const col = bColors[(Math.abs(bx + bz) + idx * 3) % bColors.length];
            const fTex = createBuildingFacadeTex(col, kind, false);
            const bMesh = new THREE.Mesh(
              new THREE.BoxGeometry(bw, bh, bd),
              new THREE.MeshStandardMaterial({ map: fTex, roughness: kind === 'glass' ? 0.28 : 0.65, metalness: kind === 'glass' ? 0.35 : 0.05 })
            );
            const wx = bx + ox;
            const wz = bz + oz;
            bMesh.position.set(wx, bh / 2 + 0.16, wz);
            bMesh.castShadow = true;
            bMesh.receiveShadow = true;
            this.scene.add(bMesh);
            this.colliders.push({ minX: wx - bw / 2, maxX: wx + bw / 2, minZ: wz - bd / 2, maxZ: wz + bd / 2 });

            // Roof trim cap
            const cap = new THREE.Mesh(
              new THREE.BoxGeometry(bw + 0.8, 0.7, bd + 0.8),
              new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 })
            );
            cap.position.set(wx, bh + 0.5, wz);
            this.scene.add(cap);
          });

          // Corner decorative trees
          [
            [-31, -31],
            [31, -31],
            [-31, 31],
            [31, 31],
          ].forEach(([tx, tz]) => this.addTree(bx + tx, bz + tz));
        }
      });
    });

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

    // Sunset Beach & Sparkling Ocean at South Edge (z > 144)
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(CITY_SIZE + 80, 62),
      new THREE.MeshStandardMaterial({ color: '#e9cfa0', roughness: 0.92 })
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, 0.02, 175);
    sand.receiveShadow = true;
    this.scene.add(sand);

    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(CITY_SIZE + 260, 180),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.16, metalness: 0.45 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -0.25, 294);
    this.scene.add(ocean);

    for (let px = -140; px <= 140; px += 28) {
      this.addTree(px, 162, '#16a34a');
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

    // Park trees
    [
      [-22, -22],
      [22, -22],
      [-22, 22],
      [22, 22],
      [-22, 0],
      [22, 0],
      [0, -22],
    ].forEach(([x, z]) => this.addTree(x, z, '#22c55e'));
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
    const mat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.72 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(12, 1.5, 28), mat);
    deck.position.set(x, 8.2, z);
    deck.castShadow = true;
    this.scene.add(deck);
    [-11, 11].forEach((oz) => {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 8.2, 2.6), mat);
      pillar.position.set(x, 4.1, z + oz);
      this.scene.add(pillar);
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

  private addTree(x: number, z: number, color = '#2f9e44') {
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.44, 3.2, 8),
      new THREE.MeshStandardMaterial({ color: '#6c4829', roughness: 0.88 })
    );
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    const crown = new THREE.Mesh(
      new THREE.SphereGeometry(2.15, 10, 8),
      new THREE.MeshStandardMaterial({ color, roughness: 0.72 })
    );
    crown.position.y = 4.2;
    crown.castShadow = true;
    g.add(trunk, crown);
    g.position.set(x, 0.12, z);
    this.scene.add(g);
  }

  private addStreetlight(x: number, z: number) {
    const poleMat = new THREE.MeshStandardMaterial({ color: '#1e293b', metalness: 0.6, roughness: 0.35 });
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7.2, 8), poleMat);
    pole.position.set(x, 3.6, z);
    this.scene.add(pole);
    const bulbMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), bulbMat);
    bulb.position.set(x, 7.3, z);
    this.scene.add(bulb);
    this.lampBulbs.push(bulbMat);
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
      { id: 'apex_gt', x: 6, z: 38, h: Math.PI / 2 },
      { id: 'interceptor_pd', x: -8, z: 38, h: Math.PI / 2 },
      { id: 'yellow_cab', x: 22, z: 38, h: Math.PI / 2 },
      { id: 'street_hawk', x: 14, z: 38, h: Math.PI / 2 },
      { id: 'ridge_mx', x: -16, z: 38, h: Math.PI / 2 },
      { id: 'zippo_ev', x: -22, z: 38, h: Math.PI / 2 },
      { id: 'aero_r1', x: -76, z: -26, h: 0 },
      { id: 'solaris_x', x: -88, z: -26, h: 0 },
      { id: 'viper_rr', x: -82, z: -26, h: 0 },
      { id: 'nomad_suv', x: 88, z: -22, h: Math.PI },
      { id: 'dune_4x4', x: 16, z: 164, h: 0 },
      { id: 'titan_hauler', x: 44, z: 108, h: 0 },
    ];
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
          const spec = VEHICLES[Math.floor(Math.random() * VEHICLES.length)];
          const mesh = isBus
            ? buildCityBusModel(color)
            : buildVehicleModel({ ...spec, color }, true).group;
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
            axis,
            dir,
            laneCoord: coord,
            pos: startPos,
            speed: isBus ? 9 : 11 + Math.random() * 6,
            halfLen: isBus ? 4.1 : spec.length / 2,
            halfWid: isBus ? 1.25 : spec.width / 2,
          });
        }
      });
    });
  }

  private spawnNpcs() {
    const outfits = ['#ef4444', '#3b82f6', '#eab308', '#a855f7', '#10b981', '#ec4899'];
    for (let i = 0; i < 20; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const road = ROAD_COORDS[i % ROAD_COORDS.length];
      const sw = road + (Math.random() > 0.5 ? 10.6 : -10.6);
      const pos = (Math.random() - 0.5) * 260;
      const rig = buildCharacterModel({
        id: `npc_${i}`,
        name: 'Citizen',
        role: 'NPC',
        skinColor: i % 3 === 0 ? '#d9a07b' : i % 3 === 1 ? '#f1c29b' : '#8d5d3d',
        hairColor: '#1f1b18',
        shirtColor: outfits[i % outfits.length],
        pantsColor: '#1e293b',
        shoeColor: '#e2e8f0',
      });
      rig.root.position.set(axis === 'x' ? pos : sw, 0.14, axis === 'z' ? pos : sw);
      this.scene.add(rig.root);
      this.npcs.push({ rig, axis, dir, sidewalkCoord: sw, pos, speed: 2.2 + Math.random() * 1.4 });
    }
  }

  // --- CONTROLS ---
  private bindEvents() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onWheel = (e: WheelEvent) => {
    this.camDistOffset = Math.max(-2.5, Math.min(8, this.camDistOffset + e.deltaY * 0.004));
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === 'escape') {
      this.cb.onTogglePause();
      return;
    }
    if (this.mode !== 'playing') return;
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    this.keys.add(k);

    if (k === 'e') this.toggleEnterExit();
    else if (k === 'c') {
      this.camModeIdx = (this.camModeIdx + 1) % CAMERA_MODES.length;
      this.showToast(`Camera: ${CAMERA_MODES[this.camModeIdx]}`, '#38bdf8');
    } else if (k === 'h' && this.activeVehicle) cityAudio.playHorn();
    else if (k === 'r' && this.activeVehicle) this.resetVehicle();
    else if (k === 'm') this.cb.onOpenMap();
    else if (k === 'f') this.handleInteract();
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase());
  };

  private onPointerDown = (e: PointerEvent) => {
    if (this.mode !== 'playing') return;
    this.isDraggingCam = true;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (this.mode !== 'playing' || !this.isDraggingCam) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    this.camYaw -= dx * 0.0055;
    this.camPitch = Math.max(0.08, Math.min(0.85, this.camPitch + dy * 0.004));
  };

  private onPointerUp = () => {
    this.isDraggingCam = false;
  };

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
    this.playerRig.root.visible = false;
    const marker = v.rig.group.getObjectByName('parkMarker');
    if (marker) marker.visible = false;
    this.camYaw = v.heading;
    cityAudio.playDoor();
    this.showToast(`Driving ${v.spec.name}`, '#facc15');
    this.emitHud();
  }

  private exitVehicle() {
    const v = this.activeVehicle;
    if (!v) return;
    v.speed *= 0.25;
    const marker = v.rig.group.getObjectByName('parkMarker');
    if (marker) marker.visible = true;
    this.playerX = v.x + Math.cos(v.heading) * (v.spec.width * 0.9 + 1.2);
    this.playerZ = v.z - Math.sin(v.heading) * (v.spec.width * 0.9 + 1.2);
    this.playerHeading = v.heading;
    this.playerRig.root.position.set(this.playerX, 0, this.playerZ);
    this.playerRig.root.visible = true;
    this.activeVehicle = null;
    cityAudio.updateEngine(false, 0);
    cityAudio.playDoor();
    this.emitHud();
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
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = 0.65;
      p.mesh.visible = true;
      break;
    }
  }

  private resolveCollisions(x: number, z: number, r: number): { x: number; z: number; hit: boolean } {
    let nx = Math.max(-205, Math.min(205, x));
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
    const duskFactor = Math.max(0, 1 - Math.abs(Math.sin(sunAngle)) * 2.2) * (h > 5 && h < 20 ? 1 : 0);

    const skyCol = new THREE.Color('#090d1f');
    const dayCol = isRain ? new THREE.Color('#475569') : isCloudy ? new THREE.Color('#94a3b8') : isFog ? new THREE.Color('#cbd5e1') : new THREE.Color('#6dbdff');
    const duskCol = new THREE.Color('#f97316');
    skyCol.lerp(dayCol, dayFactor);
    skyCol.lerp(duskCol, duskFactor * 0.48);

    this.scene.background = skyCol;
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(skyCol);
    fog.near = isFog ? 26 : isRain ? 48 : 105;
    fog.far = isFog ? 115 : isRain ? 185 : 310;

    this.sunLight.position.set(Math.cos(sunAngle) * 110, Math.max(18, Math.sin(sunAngle) * 140), 70);
    this.sunLight.intensity = isRain ? 0.55 : isCloudy ? 0.85 : 0.25 + dayFactor * 1.65;
    this.ambientLight.intensity = 0.28 + dayFactor * 0.42;

    const lightsOn = dayFactor < 0.35 || isRain || isFog;
    this.lampBulbs.forEach((m) => m.color.set(lightsOn ? '#fde047' : '#e2e8f0'));

    // Wet reflective roads during rain!
    this.roadMaterials.forEach((rm) => {
      rm.roughness = isRain ? 0.16 : 0.78;
      rm.metalness = isRain ? 0.56 : 0.08;
    });
    this.rainPoints.visible = isRain;
  }

  private getDistrict(x: number, z: number): string {
    if (z > 148) return 'Sunset Beach';
    if (Math.hypot(x, z) < 38) return 'Central Park';
    if (x < -44 && Math.abs(z) < 44) return 'Auto Garage District';
    if (x > 44 && Math.abs(z) < 44) return 'Fuel & Industrial';
    if (z < -60) return 'Downtown Skyscrapers';
    return 'City Boulevard';
  }

  private loop = (ts: number) => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);
    const dt = Math.min((ts - this.lastTs) / 1000, 0.05);
    this.lastTs = ts;
    this.elapsed += dt;

    // Gentle living city orbit camera on Main Menu
    if (this.mode === 'menu') {
      const a = this.elapsed * 0.14;
      this.camera.position.set(Math.sin(a) * 58, 28, Math.cos(a) * 58);
      this.camera.lookAt(0, 6, 0);
      this.updateTraffic(dt);
      this.updateNpcs(dt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    if (this.mode === 'paused') {
      this.renderer.render(this.scene, this.camera);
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

    // Police cruiser siren flashing lightbar!
    const flashOn = Math.floor(this.elapsed * 7) % 2 === 0;
    this.vehicles.forEach((v) => {
      if (v.rig.sirenRed && v.rig.sirenBlue) {
        (v.rig.sirenRed.material as THREE.MeshBasicMaterial).color.set(flashOn ? '#ff2244' : '#450a0a');
        (v.rig.sirenBlue.material as THREE.MeshBasicMaterial).color.set(flashOn ? '#0c4a6e' : '#38bdf8');
      }
    });

    if (this.missionBannerTimer > 0) {
      this.missionBannerTimer -= dt;
      if (this.missionBannerTimer <= 0) this.missionBanner = null;
    }

    // Active gameplay updates
    if (this.activeVehicle) {
      this.updateVehicleControl(dt);
    } else {
      this.updatePlayerWalk(dt);
    }

    this.updateTraffic(dt);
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

    this.renderer.render(this.scene, this.camera);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.07) {
      this.hudTimer = 0;
      this.emitHud();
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
    const moving = Math.hypot(fwd, strafe) > 0.12;
    const sprinting = moving && wantSprint && this.stamina > 6;

    if (sprinting) this.stamina = Math.max(0, this.stamina - dt * 22);
    else this.stamina = Math.min(100, this.stamina + dt * 16);

    const speed = sprinting ? 11.5 : 6.2;
    if (moving) {
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const mx = (-sinY * fwd + cosY * strafe);
      const mz = (-cosY * fwd - sinY * strafe);
      const len = Math.hypot(mx, mz) || 1;
      const nx = this.playerX + (mx / len) * speed * dt;
      const nz = this.playerZ + (mz / len) * speed * dt;
      const res = this.resolveCollisions(nx, nz, 0.75);
      this.playerX = res.x;
      this.playerZ = res.z;
      this.playerHeading = Math.atan2(-mx, -mz);

      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0 && this.playerY <= 0.05) {
        cityAudio.playFootstep();
        this.footstepTimer = sprinting ? 0.25 : 0.42;
      }
    }

    // Jump
    if ((this.keys.has(' ') || this.virtualInput.jump) && this.playerY <= 0.02) {
      this.playerVelY = 9.8;
      cityAudio.playJump();
    }
    this.playerVelY -= 26 * dt;
    this.playerY += this.playerVelY * dt;
    if (this.playerY < 0) {
      this.playerY = 0;
      this.playerVelY = 0;
    }

    this.playerRig.root.position.set(this.playerX, this.playerY, this.playerZ);
    this.playerRig.root.rotation.y = this.playerHeading;
    const mode = this.playerY > 0.15 ? 'jump' : sprinting ? 'run' : moving ? 'walk' : 'idle';
    this.playerRig.update(dt, this.elapsed, mode);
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

    // Acceleration / Braking / Reverse
    if (accelInput > 0.08 && hasFuel) {
      v.speed += v.spec.accel * accelInput * dt;
      if (Math.random() < dt * 8) {
        this.spawnSmoke(v.x + Math.sin(v.heading) * (v.spec.length * 0.48), 0.35, v.z + Math.cos(v.heading) * (v.spec.length * 0.48), '#cbd5e1');
      }
    } else if (accelInput < -0.08 && hasFuel) {
      if (v.speed > 1.5) v.speed -= v.spec.braking * dt;
      else v.speed += v.spec.accel * 0.6 * accelInput * dt;
    } else {
      v.speed *= Math.max(0, 1 - dt * 1.45);
    }
    if (!hasFuel && Math.abs(v.speed) < 1) {
      this.showToast('Low Fuel! Visit Fuel Station (88, -24) or Press R', '#ef4444');
    }

    if (handbrake) {
      v.speed *= Math.max(0, 1 - dt * 2.8);
      if (Math.abs(v.speed) > 9) {
        if (!v.drifting) cityAudio.playBrakeScreech();
        v.drifting = true;
        this.spawnSmoke(v.x, 0.25, v.z, '#e2e8f0');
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
    // Realistic bike lean while turning & car suspension pitch/roll!
    const targetTilt = isBike ? steerInput * speedFactor * 0.42 : steerInput * speedFactor * -0.055;
    const targetPitch = accelInput > 0.1 ? -0.032 : accelInput < -0.1 ? 0.04 : 0;
    v.tiltZ += (targetTilt - v.tiltZ) * Math.min(1, dt * 8);
    v.pitchX += (targetPitch - v.pitchX) * Math.min(1, dt * 7);
    v.rig.group.position.set(v.x, 0, v.z);
    v.rig.group.rotation.set(v.pitchX, v.heading, v.tiltZ);

    // Front wheel steering turn + wheel spin & brake lights
    v.rig.frontPivots.forEach((fp) => {
      fp.rotation.y = steerInput * 0.34;
    });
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

    // Keep player coordinates synced with vehicle
    this.playerX = v.x;
    this.playerZ = v.z;

    cityAudio.updateEngine(true, Math.abs(v.speed) / v.spec.maxSpeed, isBike);
    if (!this.isDraggingCam) {
      this.camYaw += (v.heading - this.camYaw) * Math.min(1, dt * 4.5);
    }
  }

  private updateTraffic(dt: number) {
    for (const t of this.traffic) {
      // Obey cycling red lights near intersections!
      let stoppedAtLight = false;
      if (t.axis !== this.greenAxis) {
        for (const rc of ROAD_COORDS) {
          const dAhead = (rc - t.pos) * t.dir;
          if (dAhead > 10 && dAhead < 19) {
            stoppedAtLight = true;
            break;
          }
        }
      }
      if (!stoppedAtLight) {
        t.pos += t.dir * t.speed * dt;
        if (t.pos > 180) t.pos = -180;
        if (t.pos < -180) t.pos = 180;
      }
      if (t.axis === 'x') t.mesh.position.set(t.pos, 0, t.laneCoord + t.dir * 4.1);
      else t.mesh.position.set(t.laneCoord - t.dir * 4.1, 0, t.pos);

      // Gentle bumper collision against active vehicle
      if (this.mode === 'playing' && this.activeVehicle) {
        const d = Math.hypot(t.mesh.position.x - this.activeVehicle.x, t.mesh.position.z - this.activeVehicle.z);
        if (d < t.halfWid + this.activeVehicle.spec.width * 0.72 + 1.2) {
          this.activeVehicle.speed *= -0.35;
          cityAudio.playCrash(false);
        }
      }
    }
  }

  private updateNpcs(dt: number) {
    const vx = this.activeVehicle ? this.activeVehicle.x : -9999;
    const vz = this.activeVehicle ? this.activeVehicle.z : -9999;
    for (const n of this.npcs) {
      const nx = n.axis === 'x' ? n.pos : n.sidewalkCoord;
      const nz = n.axis === 'z' ? n.pos : n.sidewalkCoord;
      const carNear = Math.hypot(nx - vx, nz - vz) < 8;
      if (!carNear) {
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
      n.rig.update(dt, this.elapsed, carNear ? 'idle' : 'walk');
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

  private updateEffects(dt: number) {
    // Smoke particles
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
      p.mesh.scale.addScalar(dt * 1.4);
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = p.life * 0.85;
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
    }
  }

  private updateCamera(dt: number) {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const py = this.activeVehicle ? 1.5 : this.playerY + 1.85;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;

    if (this.activeVehicle && CAMERA_MODES[this.camModeIdx] === 'Hood') {
      const fx = -Math.sin(this.activeVehicle.heading);
      const fz = -Math.cos(this.activeVehicle.heading);
      this.camera.position.set(px + fx * 0.4, py + 0.65, pz + fz * 0.4);
      this.camera.lookAt(px + fx * 30, py + 0.4, pz + fz * 30);
    } else {
      const dist = Math.max(
        4.5,
        (this.activeVehicle ? (CAMERA_MODES[this.camModeIdx] === 'Wide' ? 14.5 : 9.8) : 6.8) + this.camDistOffset
      );
      const height = this.activeVehicle ? (CAMERA_MODES[this.camModeIdx] === 'Wide' ? 6.2 : 3.9) : 2.9;
      const tx = px + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist;
      const tz = pz + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist;
      const ty = py + height + Math.sin(this.camPitch) * 2.2;
      this.camera.position.lerp(new THREE.Vector3(tx, ty, tz), Math.min(1, dt * 8));
      this.camera.lookAt(px, py + 0.3, pz);
    }

    // Dynamic FOV boost at high driving speed
    const targetFov = this.activeVehicle
      ? 62 + (Math.abs(this.activeVehicle.speed) / this.activeVehicle.spec.maxSpeed) * 16
      : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.15) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }
  }

  private emitHud() {
    const px = this.activeVehicle ? this.activeVehicle.x : this.playerX;
    const pz = this.activeVehicle ? this.activeVehicle.z : this.playerZ;
    const nearest = !this.activeVehicle ? this.findNearestVehicle(5.6) : null;

    let promptText: string | null = null;
    if (nearest) promptText = `Press E to drive ${nearest.spec.name}`;
    else if (Math.hypot(px - -88, pz - -26) < 22) promptText = 'Press F for Auto Garage / Repair';
    else if (Math.hypot(px - 88, pz - -24) < 20 && this.activeVehicle) promptText = 'Press F to Refuel & Repair';

    const speedKmh = this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0;
    const gear = !this.activeVehicle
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
      inVehicle: Boolean(this.activeVehicle),
      isBike: Boolean(this.activeVehicle && isBikeCategory(this.activeVehicle.spec.category)),
      vehicleName: this.activeVehicle?.spec.name ?? null,
      vehicleHealth: this.activeVehicle ? Math.round(this.activeVehicle.health) : 100,
      vehicleFuel: this.activeVehicle ? Math.round(this.activeVehicle.fuel) : 100,
      cameraLabel: CAMERA_MODES[this.camModeIdx],
      promptText,
      district: this.getDistrict(px, pz),
      weather: this.settings.weather,
      timeLabel,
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
  }

  public dispose() {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    this.ro.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    cityAudio.updateEngine(false, 0);
    cityAudio.setRain(false);
    this.renderer.dispose();
  }
}
