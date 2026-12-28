import * as THREE from 'three';

export type WorldEventName =
  | 'WORLD_START'
  | 'SUNSET_STARTED'
  | 'NIGHT_STARTED'
  | 'SUNRISE_STARTED'
  | 'RAIN_STARTED'
  | 'STORM_STARTED'
  | 'RAIN_STOPPED'
  | 'WIND_CHANGED'
  | 'BIRD_TAKEOFF'
  | 'PLAYER_NEAR_BIRDS'
  | 'VEHICLE_ENTERED'
  | 'VEHICLE_EXITED';

interface BirdActor {
  group: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  centerX: number;
  centerZ: number;
  orbitRadius: number;
  angle: number;
  speed: number;
  baseY: number;
  y: number;
  flapPhase: number;
  glideTimer: number;
  scaredTimer: number;
}

export interface WildlifeSystem {
  group: THREE.Group;
  birdCount: number;
  update: (
    dt: number,
    time: number,
    windStrength: number,
    playerX: number,
    playerZ: number,
    onEvent?: (ev: WorldEventName) => void
  ) => void;
}

/**
 * Animated flocking coastal seagulls (Sunset Beach & ocean) + park birds (Central Park)
 * with articulated flapping wings, gliding phases, banking turns, wind drift,
 * and realistic takeoff reactions when the player approaches!
 */
export function createWildlifeSystem(): WildlifeSystem {
  const group = new THREE.Group();
  const birds: BirdActor[] = [];

  // Realistic natural bird flock: mostly Black, Charcoal & Gray, with just 2 crisp white accent birds!
  const blackBodyMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.72 });
  const blackWingMat = new THREE.MeshStandardMaterial({ color: '#1f2937', roughness: 0.68, side: THREE.DoubleSide });
  const grayBodyMat = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.68 });
  const grayWingMat = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.64, side: THREE.DoubleSide });
  const whiteBodyMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.62 });
  const whiteWingMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.58, side: THREE.DoubleSide });
  const beakMat = new THREE.MeshBasicMaterial({ color: '#f59e0b' });

  const bodyGeo = new THREE.CapsuleGeometry(0.11, 0.34, 4, 8);
  bodyGeo.rotateX(Math.PI / 2);
  const wingGeo = new THREE.PlaneGeometry(0.85, 0.28);
  wingGeo.rotateX(-Math.PI / 2);
  const beakGeo = new THREE.ConeGeometry(0.04, 0.14, 5);
  beakGeo.rotateX(-Math.PI / 2);

  const count = 16;
  let lastScareEvent = -10;

  for (let i = 0; i < count; i++) {
    const isBeach = i < 11;
    const isWhiteAccent = i === 2 || i === 9;
    const isBlack = !isWhiteAccent && i % 2 === 0;
    const bird = new THREE.Group();
    const bMat = isWhiteAccent ? whiteBodyMat : isBlack ? blackBodyMat : grayBodyMat;
    const wMat = isWhiteAccent ? whiteWingMat : isBlack ? blackWingMat : grayWingMat;
    const body = new THREE.Mesh(bodyGeo, bMat);
    const beak = new THREE.Mesh(beakGeo, beakMat);
    beak.position.set(0, 0.01, -0.26);

    const leftWing = new THREE.Mesh(wingGeo, wMat);
    leftWing.position.set(-0.42, 0.04, 0);
    const rightWing = new THREE.Mesh(wingGeo, wMat);
    rightWing.position.set(0.42, 0.04, 0);

    bird.add(body, beak, leftWing, rightWing);
    const scale = isBeach ? 1.15 + Math.random() * 0.45 : 0.78 + Math.random() * 0.32;
    bird.scale.setScalar(scale);

    const cx = isBeach ? (Math.random() - 0.5) * 90 : (Math.random() - 0.5) * 40;
    const cz = isBeach ? 168 + Math.random() * 48 : (Math.random() - 0.5) * 35;
    const baseY = isBeach ? 14 + Math.random() * 14 : 11 + Math.random() * 9;
    const orbitRadius = 12 + Math.random() * 24;
    const angle = Math.random() * Math.PI * 2;
    bird.position.set(cx + Math.cos(angle) * orbitRadius, baseY, cz + Math.sin(angle) * orbitRadius);

    group.add(bird);
    birds.push({
      group: bird,
      leftWing,
      rightWing,
      centerX: cx,
      centerZ: cz,
      orbitRadius,
      angle,
      speed: 0.28 + Math.random() * 0.22,
      baseY,
      y: baseY,
      flapPhase: Math.random() * Math.PI * 2,
      glideTimer: Math.random() * 4,
      scaredTimer: 0,
    });
  }

  return {
    group,
    birdCount: count,
    update(dt, time, windStrength, playerX, playerZ, onEvent) {
      for (const b of birds) {
        const speedBoost = 1 + windStrength * 0.45 + (b.scaredTimer > 0 ? 0.85 : 0);
        b.angle += b.speed * speedBoost * dt;

        const targetX = b.centerX + Math.cos(b.angle) * b.orbitRadius;
        const targetZ = b.centerZ + Math.sin(b.angle) * b.orbitRadius;

        // Player proximity disturbance reaction (soar higher & flap harder!)
        const dist = Math.hypot(targetX - playerX, targetZ - playerZ);
        if (dist < 18 && b.scaredTimer <= 0) {
          b.scaredTimer = 3.2;
          if (time - lastScareEvent > 6) {
            lastScareEvent = time;
            onEvent?.('PLAYER_NEAR_BIRDS');
            onEvent?.('BIRD_TAKEOFF');
          }
        }
        if (b.scaredTimer > 0) b.scaredTimer = Math.max(0, b.scaredTimer - dt);

        const targetY = b.baseY + Math.sin(time * 0.8 + b.flapPhase) * 1.4 + (b.scaredTimer > 0 ? 6.5 : 0);
        b.y += (targetY - b.y) * Math.min(1, dt * 2.4);

        b.group.position.set(targetX, b.y, targetZ);
        // Face tangent direction along orbit with smooth banking roll
        b.group.rotation.y = -b.angle;
        b.group.rotation.z = -0.24 - (b.scaredTimer > 0 ? 0.12 : 0);

        // Alternate flapping & smooth gliding phases
        b.glideTimer -= dt;
        const gliding = b.scaredTimer <= 0 && b.glideTimer > 0 && b.glideTimer < 2.2;
        if (b.glideTimer < -2.4) b.glideTimer = 3.6 + Math.random() * 2.5;

        const flap = gliding ? Math.sin(time * 2.0 + b.flapPhase) * 0.08 : Math.sin(time * (b.scaredTimer > 0 ? 15 : 9.5) + b.flapPhase) * 0.62;
        b.leftWing.rotation.z = flap;
        b.rightWing.rotation.z = -flap;
      }
    },
  };
}
