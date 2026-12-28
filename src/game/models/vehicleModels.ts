import * as THREE from 'three';
import { VehicleSpec } from '@/types/world';
import { isBikeCategory } from '@/data/catalog';
import { createGlowSpriteTex, createHeadlightPoolTex, createPlateTex } from '@/game/textures/cityTextures';

export type PaintFinish = 'glossy' | 'metallic' | 'matte';

export interface VehicleCustomOptions {
  paintColor?: string;
  finish?: PaintFinish;
}

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontPivots: THREE.Object3D[];
  headlights: THREE.Mesh[];
  brakelights: THREE.Mesh[];
  headlightCones: THREE.Mesh[];
  headlightFlares: THREE.Sprite[];
  steeringWheel?: THREE.Object3D;
  doorPivot?: THREE.Group;
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
}

const sharedTireMat = new THREE.MeshStandardMaterial({ color: '#111318', roughness: 0.82, metalness: 0.05 });
const sharedRimMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', metalness: 0.9, roughness: 0.16 });
const sharedCaliperMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.35, metalness: 0.4 });
const sharedInteriorMat = new THREE.MeshStandardMaterial({ color: '#161a22', roughness: 0.78 });
const sharedChromeMat = new THREE.MeshStandardMaterial({ color: '#f1f5f9', metalness: 0.94, roughness: 0.12 });
const sharedGlassMat = new THREE.MeshPhysicalMaterial({
  color: '#0e1f33',
  roughness: 0.05,
  metalness: 0.18,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
  transparent: true,
  opacity: 0.62,
});
const sharedPoolGeo = new THREE.PlaneGeometry(3.2, 11.5);
sharedPoolGeo.rotateX(-Math.PI / 2);

const warmFlareTex = createGlowSpriteTex('#ffffff', '#fde68a');
const redFlareTex = createGlowSpriteTex('#ffccd5', '#ef4444');
const headlightPoolTex = createHeadlightPoolTex();
const sharedPlateMat = new THREE.MeshBasicMaterial({ map: createPlateTex('SUN 402') });

/**
 * Generates a sleek beveled side-profile ExtrudeGeometry for sculpted cars
 * instead of boxy stacked cubes! Front faces -Z, rear faces +Z.
 */
function createSculptedCarBody(
  length: number,
  width: number,
  kind: 'sports' | 'supercar' | 'sedan' | 'suv'
): THREE.BufferGeometry {
  const hl = length / 2;
  const s = new THREE.Shape();
  if (kind === 'supercar') {
    s.moveTo(-hl, 0.24);
    s.lineTo(-hl + 0.15, 0.56);
    s.quadraticCurveTo(-hl + 0.85, 0.72, -hl + 1.45, 0.76);
    s.lineTo(-0.35, 1.18);
    s.quadraticCurveTo(0.45, 1.22, 1.15, 0.98);
    s.lineTo(hl - 0.18, 0.88);
    s.lineTo(hl, 0.72);
    s.lineTo(hl, 0.26);
    s.closePath();
  } else if (kind === 'sports') {
    s.moveTo(-hl, 0.28);
    s.lineTo(-hl + 0.12, 0.74);
    s.quadraticCurveTo(-hl + 0.7, 0.88, -hl + 1.4, 0.9);
    s.lineTo(-0.55, 1.38);
    s.quadraticCurveTo(0.25, 1.44, 0.95, 1.32);
    s.lineTo(hl - 0.82, 0.94);
    s.lineTo(hl - 0.08, 0.88);
    s.lineTo(hl, 0.42);
    s.lineTo(hl, 0.28);
    s.closePath();
  } else if (kind === 'suv') {
    s.moveTo(-hl, 0.36);
    s.lineTo(-hl + 0.1, 1.02);
    s.lineTo(-hl + 1.28, 1.08);
    s.lineTo(-hl + 1.85, 1.82);
    s.lineTo(hl - 0.28, 1.84);
    s.lineTo(hl, 1.12);
    s.lineTo(hl, 0.36);
    s.closePath();
  } else {
    // Classic coastal sedan / taxi / police cruiser (inspired by reference #1!)
    s.moveTo(-hl, 0.3);
    s.lineTo(-hl + 0.1, 0.78);
    s.lineTo(-hl + 1.35, 0.84);
    s.lineTo(-0.62, 1.44);
    s.lineTo(0.72, 1.44);
    s.lineTo(hl - 0.92, 0.92);
    s.lineTo(hl - 0.05, 0.88);
    s.lineTo(hl, 0.36);
    s.closePath();
  }

  const extrudeWidth = width - 0.18;
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: extrudeWidth,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 8,
  });
  // Center extrusion along Z, then rotate so profile length aligns with world Z (-Z front)
  geo.translate(0, 0, -extrudeWidth / 2);
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Builds a detailed multi-spoke alloy wheel with visible brake disc & red caliper */
function createAlloyWheel(radius: number, width: number): THREE.Group {
  const wheel = new THREE.Group();
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, sharedTireMat);
  tire.castShadow = true;
  wheel.add(tire);

  const rimGeo = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.02, 18);
  rimGeo.rotateZ(Math.PI / 2);
  const rimInner = new THREE.Mesh(rimGeo, sharedInteriorMat);
  wheel.add(rimInner);

  const hubGeo = new THREE.CylinderGeometry(radius * 0.19, radius * 0.19, width + 0.05, 12);
  hubGeo.rotateZ(Math.PI / 2);
  wheel.add(new THREE.Mesh(hubGeo, sharedRimMat));

  // Outer alloy lip ring
  const lipGeo = new THREE.TorusGeometry(radius * 0.64, radius * 0.055, 8, 22);
  lipGeo.rotateY(Math.PI / 2);
  [-width / 2 - 0.005, width / 2 + 0.005].forEach((ox) => {
    const lip = new THREE.Mesh(lipGeo, sharedRimMat);
    lip.position.x = ox;
    wheel.add(lip);
  });

  // 5 twin alloy spokes
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(width + 0.032, radius * 1.18, radius * 0.11), sharedRimMat);
    spoke.rotation.x = a;
    wheel.add(spoke);
  }

  // Brake caliper glimpse
  const caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.65, radius * 0.34, radius * 0.24), sharedCaliperMat);
  caliper.position.set(0, radius * 0.26, radius * 0.28);
  wheel.add(caliper);

  return wheel;
}

/**
 * Builds ultra-detailed clearcoat PBR vehicles:
 * - Sleek beveled ExtrudeGeometry bodies reflecting sunset sky dome via IBL
 * - Glowing projector headlights + lens flare sprites & LED taillight strips
 * - Chrome grilles, bumpers, rear diffusers, dual exhaust tips & spoilers
 * - Visible interior seats/dash/steering wheel through tinted curved glass
 * - License plate, side mirrors, hinged swinging driver door & alloy spoke rims
 */
export function buildVehicleModel(
  spec: VehicleSpec,
  isTraffic = false,
  custom?: VehicleCustomOptions
): VehicleRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Object3D[] = [];
  const headlights: THREE.Mesh[] = [];
  const brakelights: THREE.Mesh[] = [];
  const headlightCones: THREE.Mesh[] = [];
  const headlightFlares: THREE.Sprite[] = [];
  let steeringWheel: THREE.Object3D | undefined;
  let doorPivot: THREE.Group | undefined;
  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;

  const finish = custom?.finish ?? (spec.category === 'supercar' ? 'metallic' : 'glossy');
  // Clearcoat metallic / glossy / matte automotive paint!
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: custom?.paintColor ?? spec.color,
    roughness: finish === 'matte' ? 0.62 : finish === 'metallic' ? 0.14 : 0.22,
    metalness: finish === 'matte' ? 0.15 : finish === 'metallic' ? 0.8 : 0.42,
    clearcoat: finish === 'matte' ? 0.08 : 1.0,
    clearcoatRoughness: finish === 'matte' ? 0.65 : 0.06,
  });
  const accentMat = new THREE.MeshPhysicalMaterial({
    color: spec.accentColor,
    roughness: 0.25,
    metalness: 0.52,
    clearcoat: 0.85,
  });
  const hlMat = new THREE.MeshBasicMaterial({ color: '#fffef0' });
  const blMat = new THREE.MeshBasicMaterial({ color: '#b91c1c' });
  const coneMat = new THREE.MeshBasicMaterial({
    map: headlightPoolTex,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const isBike = isBikeCategory(spec.category);
  const isTruck = spec.category === 'truck';
  const isBus = spec.category === 'bus';
  const isJeep = spec.category === 'jeep';
  const isAuto = spec.category === 'auto';
  const isCycle = spec.category === 'cycle';
  const isSuv = spec.category === 'suv' || spec.category === 'offroad';

  if (isAuto) {
    // Classic Green & Yellow 3-Wheel Indian Auto Rickshaw (open sides so driver is clearly visible!)
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.72, 2.38), bodyMat);
    lowerBody.position.set(0, 0.62, 0.14);
    lowerBody.castShadow = true;
    group.add(lowerBody);

    const frontNose = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.74), bodyMat);
    frontNose.position.set(0, 0.62, -1.06);
    frontNose.castShadow = true;
    group.add(frontNose);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(1.46, 0.22, 2.52), accentMat);
    canopy.position.set(0, 1.72, 0.08);
    canopy.castShadow = true;
    group.add(canopy);

    const canopyCap = new THREE.Mesh(new THREE.CylinderGeometry(0.73, 0.73, 2.48, 12, 1, false, 0, Math.PI), accentMat);
    canopyCap.rotation.x = Math.PI / 2;
    canopyCap.rotation.z = Math.PI / 2;
    canopyCap.scale.set(1, 1, 0.24);
    canopyCap.position.set(0, 1.78, 0.08);
    group.add(canopyCap);

    // Open-sided corner pillars & slanted front windshield
    [[-0.66, -0.78], [0.66, -0.78], [-0.66, 1.24], [0.66, 1.24]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.96, 6), sharedInteriorMat);
      post.position.set(px, 1.28, pz);
      group.add(post);
    });
    const wGlass = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.64, 0.06), sharedGlassMat);
    wGlass.position.set(0, 1.32, -0.88);
    wGlass.rotation.x = -0.18;
    group.add(wGlass);

    // Front handlebars & driver seat
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.16, 0.56), sharedInteriorMat);
    seat.position.set(0, 0.88, -0.02);
    group.add(seat);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.62, 6), sharedChromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.06, -0.68);
    group.add(bar);

    // Iconic 3 wheels (1 front steerable + 2 rear!)
    const fw = createAlloyWheel(0.28, 0.16);
    fw.position.set(0, 0.28, -1.08);
    group.add(fw);
    wheels.push(fw);
    frontPivots.push(fw);
    [-0.68, 0.68].forEach((wx) => {
      const rw = createAlloyWheel(0.28, 0.18);
      rw.position.set(wx, 0.28, 0.86);
      group.add(rw);
      wheels.push(rw);
    });

    // Single round front headlight & twin red taillights
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), hlMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.72, -1.45);
    group.add(hl);
    headlights.push(hl);
    [-0.52, 0.52].forEach((x) => {
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.06), blMat);
      bl.position.set(x, 0.66, 1.35);
      group.add(bl);
      brakelights.push(bl);
    });
  } else if (isCycle) {
    // Lightweight realistic diamond-frame Road Bicycle with thin wheels, saddle & drop handlebars!
    const wheelR = 0.36;
    const makeThinWheel = (z: number) => {
      const wg = new THREE.Group();
      const tire = new THREE.Mesh(new THREE.TorusGeometry(wheelR, 0.032, 8, 24), sharedTireMat);
      tire.rotation.y = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(wheelR - 0.025, 0.014, 6, 24), sharedChromeMat);
      rim.rotation.y = Math.PI / 2;
      wg.add(tire, rim);
      for (let s = 0; s < 4; s++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.012, wheelR * 1.9, 0.012), sharedChromeMat);
        sp.rotation.x = (s / 4) * Math.PI;
        wg.add(sp);
      }
      wg.position.set(0, wheelR, z);
      return wg;
    };
    const fw = makeThinWheel(-0.56);
    const rw = makeThinWheel(0.56);
    group.add(fw, rw);
    wheels.push(fw, rw);
    frontPivots.push(fw);

    // Diamond steel tubes
    const topTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.68, 6), bodyMat);
    topTube.rotation.x = Math.PI / 2;
    topTube.position.set(0, 0.78, -0.05);
    const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.76, 6), bodyMat);
    downTube.rotation.x = Math.PI / 4 + 0.1;
    downTube.position.set(0, 0.58, -0.18);
    const seatTube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.6, 6), bodyMat);
    seatTube.position.set(0, 0.64, 0.22);
    seatTube.rotation.x = -0.18;
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 6), accentMat);
    fork.position.set(0, 0.62, -0.46);
    fork.rotation.x = -0.24;
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.26), sharedInteriorMat);
    saddle.position.set(0, 0.96, 0.26);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 6), sharedChromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.94, -0.38);
    group.add(topTube, downTube, seatTube, fork, saddle, bar);
  } else if (isBus) {
    // Full-length sleek coastal City Bus with panoramic windows, LED route sign & AC rooftop pods!
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.48, 2.55, 9.2), bodyMat);
    body.position.set(0, 1.72, 0);
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.52, 0.56, 9.22), accentMat);
    stripe.position.set(0, 0.96, 0);
    group.add(stripe);

    const lowerTrim = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.22, 9.24), sharedInteriorMat);
    lowerTrim.position.set(0, 0.56, 0);
    group.add(lowerTrim);

    // Wrap-around front windshield & glowing amber destination LED marquee
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(2.28, 1.24, 0.08), sharedGlassMat);
    windshield.position.set(0, 1.98, -4.61);
    group.add(windshield);

    const destSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.72, 0.26, 0.08),
      new THREE.MeshBasicMaterial({ color: '#f59e0b' })
    );
    destSign.position.set(0, 2.78, -4.61);
    group.add(destSign);

    // Side panoramic passenger windows (5 bays each side!)
    [-1.25, 1.25].forEach((sx) => {
      for (let w = 0; w < 5; w++) {
        const win = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.92, 1.38), sharedGlassMat);
        win.position.set(sx, 2.02, -3.2 + w * 1.6);
        group.add(win);
      }
      // Side mirror arms
      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.16), sharedInteriorMat);
      mirror.position.set(sx * 1.08, 2.0, -4.3);
      group.add(mirror);
    });

    // Twin AC rooftop pods
    [-1.8, 1.9].forEach((az) => {
      const pod = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.34, 1.9), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.55 }));
      pod.position.set(0, 3.16, az);
      group.add(pod);
    });

    // Steering wheel inside front driver area
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-0.68, 1.48, -3.9);
    wheelGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.028, 8, 16), sharedChromeMat));
    group.add(wheelGroup);
    steeringWheel = wheelGroup;

    // 6 Heavy-duty wheels (2 front steerable + 4 rear dual-axle!)
    [
      [-1.18, -3.1], [1.18, -3.1],
      [-1.18, 1.8], [1.18, 1.8],
      [-1.18, 3.1], [1.18, 3.1],
    ].forEach(([wx, wz]) => {
      const w = createAlloyWheel(0.52, 0.34);
      w.position.set(wx, 0.52, wz);
      group.add(w);
      wheels.push(w);
      if (wz < 0) frontPivots.push(w);
    });

    [-0.86, 0.86].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.08), hlMat);
      hl.position.set(x, 0.88, -4.62);
      group.add(hl);
      headlights.push(hl);
      const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: warmFlareTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      flare.position.set(x, 0.88, -4.72);
      flare.scale.set(1.5, 1.5, 1);
      group.add(flare);
      headlightFlares.push(flare);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.08), blMat);
      bl.position.set(x, 0.96, 4.62);
      group.add(bl);
      brakelights.push(bl);
    });
  } else if (isJeep) {
    // Classic rugged open-top 4x4 Trail Jeep with 7-slot grille, roll-cage & rear spare tire!
    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.68, 4.18), bodyMat);
    tub.position.set(0, 0.86, 0);
    tub.castShadow = true;
    tub.receiveShadow = true;
    group.add(tub);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.44, 1.48), bodyMat);
    hood.position.set(0, 1.24, -1.24);
    hood.castShadow = true;
    group.add(hood);

    // Flat rugged black fender flares & steel bumpers
    [-1.02, 1.02].forEach((fx) => {
      [-1.32, 1.32].forEach((fz) => {
        const fender = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 1.08), accentMat);
        fender.position.set(fx, 1.08, fz);
        group.add(fender);
      });
    });
    const frontBump = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.24, 0.28), accentMat);
    frontBump.position.set(0, 0.64, -2.14);
    const rearBump = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.24, 0.28), accentMat);
    rearBump.position.set(0, 0.64, 2.14);
    group.add(frontBump, rearBump);

    // Upright flat windshield frame & glass
    const wFrame = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.68, 0.1), bodyMat);
    wFrame.position.set(0, 1.56, -0.52);
    wFrame.rotation.x = -0.14;
    const wGlass = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.52, 0.12), sharedGlassMat);
    wGlass.position.set(0, 1.56, -0.52);
    wGlass.rotation.x = -0.14;
    group.add(wFrame, wGlass);

    // Open steel roll-cage (so driver sits visibly inside!)
    [-0.78, 0.78].forEach((rx) => {
      const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.2, 8), accentMat);
      topBar.rotation.x = Math.PI / 2;
      topBar.position.set(rx, 1.9, 0.55);
      const rearPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.85, 8), accentMat);
      rearPost.position.set(rx, 1.52, 1.62);
      const midPost = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.85, 8), accentMat);
      midPost.position.set(rx, 1.52, 0.45);
      group.add(topBar, rearPost, midPost);
    });
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.56, 8), accentMat);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.set(0, 1.9, 1.62);
    group.add(crossBar);

    // Visible interior seats & live-rotating steering wheel
    [-0.4, 0.4].forEach((sx) => {
      const seat = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.2), sharedInteriorMat);
      seat.position.set(sx, 1.18, 0.45);
      group.add(seat);
    });
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-0.4, 1.32, -0.22);
    wheelGroup.add(new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.024, 8, 16), sharedChromeMat));
    group.add(wheelGroup);
    steeringWheel = wheelGroup;

    // Iconic 7-slot vertical front grille
    for (let s = -3; s <= 3; s++) {
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.06), sharedInteriorMat);
      slot.position.set(s * 0.14, 1.02, -2.09);
      group.add(slot);
    }

    // Rear-mounted full-size spare tire!
    const spare = createAlloyWheel(0.46, 0.3);
    spare.rotation.y = Math.PI / 2;
    spare.rotation.z = Math.PI / 2;
    spare.position.set(0, 1.08, 2.24);
    group.add(spare);

    // Chunky 4x4 off-road wheels
    [
      [-1.02, -1.32], [1.02, -1.32],
      [-1.02, 1.32], [1.02, 1.32],
    ].forEach(([wx, wz]) => {
      const w = createAlloyWheel(0.48, 0.34);
      w.position.set(wx, 0.48, wz);
      group.add(w);
      wheels.push(w);
      if (wz < 0) frontPivots.push(w);
    });

    // Classic round headlights & square taillights
    [-0.56, 0.56].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.08, 14), hlMat);
      hl.rotation.x = Math.PI / 2;
      hl.position.set(x, 1.04, -2.11);
      group.add(hl);
      headlights.push(hl);
      const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: warmFlareTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      flare.position.set(x, 1.04, -2.22);
      flare.scale.set(1.2, 1.2, 1);
      group.add(flare);
      headlightFlares.push(flare);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.24, 0.08), blMat);
      bl.position.set(x * 1.4, 0.96, 2.11);
      group.add(bl);
      brakelights.push(bl);
    });
  } else if (isBike) {
    const isScooter = spec.category === 'scooter';
    const frame = new THREE.Mesh(
      new THREE.CapsuleGeometry(isScooter ? 0.18 : 0.22, spec.length * 0.48, 6, 12),
      bodyMat
    );
    frame.rotation.x = Math.PI / 2;
    frame.position.set(0, isScooter ? 0.58 : 0.76, 0);
    frame.castShadow = true;
    group.add(frame);

    if (!isScooter) {
      const tank = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), bodyMat);
      tank.scale.set(0.86, 0.74, 1.38);
      tank.position.set(0, 1.02, -0.2);
      group.add(tank);
    }
    const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.46, 6, 10), sharedInteriorMat);
    seat.rotation.x = Math.PI / 2;
    seat.scale.set(1.2, 1.0, 0.65);
    seat.position.set(0, isScooter ? 0.82 : 0.94, 0.28);
    group.add(seat);

    const forkPivot = new THREE.Group();
    forkPivot.position.set(0, 0.65, -spec.length * 0.34);
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.58), accentMat);
    fairing.position.set(0, 0.32, -0.05);
    fairing.rotation.x = 0.36;
    forkPivot.add(fairing);
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.86, 8), sharedChromeMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 0.52, 0.06);
    forkPivot.add(handle);
    [-0.4, 0.4].forEach((mx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.05), sharedInteriorMat);
      m.position.set(mx, 0.62, 0.08);
      forkPivot.add(m);
    });
    group.add(forkPivot);
    frontPivots.push(forkPivot);

    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.075, 0.88, 12), sharedChromeMat);
    exhaust.rotation.x = Math.PI / 2 - 0.14;
    exhaust.position.set(0.28, 0.48, 0.42);
    group.add(exhaust);

    const r = isScooter ? 0.26 : 0.36;
    [-spec.length * 0.36, spec.length * 0.36].forEach((z) => {
      const w = createAlloyWheel(r, 0.18);
      w.position.set(0, r, z);
      group.add(w);
      wheels.push(w);
    });

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 8), hlMat);
    hl.position.set(0, 0.94, -spec.length * 0.46);
    group.add(hl);
    headlights.push(hl);

    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: warmFlareTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    flare.position.set(0, 0.94, -spec.length * 0.52);
    flare.scale.set(1.5, 1.5, 1);
    group.add(flare);
    headlightFlares.push(flare);

    const cone = new THREE.Mesh(sharedPoolGeo, coneMat);
    cone.position.set(0, 0.08, -spec.length * 0.45 - 5.4);
    cone.visible = false;
    group.add(cone);
    headlightCones.push(cone);

    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.08), blMat);
    bl.position.set(0, 0.82, spec.length * 0.45);
    group.add(bl);
    brakelights.push(bl);
  } else if (isTruck) {
    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(2.38, 2.38, 4.4),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.45, metalness: 0.15 })
    );
    cargo.position.set(0, 1.88, 0.9);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    group.add(cargo);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.3, 4.38), accentMat);
    stripe.position.set(0, 1.25, 0.9);
    group.add(stripe);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.75, 1.98), bodyMat);
    cab.position.set(0, 1.4, -2.18);
    cab.castShadow = true;
    group.add(cab);

    const win = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.78, 0.08), sharedGlassMat);
    win.position.set(0, 1.78, -3.17);
    group.add(win);

    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.52, 0.1), sharedChromeMat);
    grille.position.set(0, 0.92, -3.18);
    group.add(grille);

    [-1.24, 1.24].forEach((mx) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.36, 0.14), sharedInteriorMat);
      m.position.set(mx, 1.72, -2.8);
      group.add(m);
    });

    [
      [-1.12, -2.1],
      [1.12, -2.1],
      [-1.12, 1.65],
      [1.12, 1.65],
    ].forEach(([wx, wz]) => {
      const p = createAlloyWheel(0.48, 0.34);
      p.position.set(wx, 0.48, wz);
      group.add(p);
      wheels.push(p);
      if (wz < 0) frontPivots.push(p);
    });

    [-0.78, 0.78].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), hlMat);
      hl.position.set(x, 0.82, -3.19);
      group.add(hl);
      headlights.push(hl);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.2, 0.08), blMat);
      bl.position.set(x, 0.78, 3.12);
      group.add(bl);
      brakelights.push(bl);
    });
  } else {
    // Sleek sculpted cars (sports, supercar, sedan, taxi, police, SUV)
    const bodyKind =
      spec.category === 'supercar'
        ? 'supercar'
        : spec.category === 'sports'
          ? 'sports'
          : isSuv
            ? 'suv'
            : 'sedan';

    const sculptedGeo = createSculptedCarBody(spec.length, spec.width, bodyKind);
    const chassis = new THREE.Mesh(sculptedGeo, bodyMat);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    // Tinted glass cabin greenhouse wrap
    const winH = isSuv ? 0.56 : spec.category === 'supercar' ? 0.36 : 0.44;
    const winLen = isSuv ? 2.55 : spec.category === 'supercar' ? 1.55 : 1.78;
    const winY = isSuv ? 1.44 : spec.category === 'supercar' ? 0.94 : 1.13;
    const glassWrap = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.94, winH, winLen),
      sharedGlassMat
    );
    glassWrap.position.set(0, winY, isSuv ? 0.14 : 0.08);
    group.add(glassWrap);

    // Subtle interior seats & live-rotating steering wheel!
    const dash = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.72, 0.2, 0.35), sharedInteriorMat);
    dash.position.set(0, winY - 0.16, -0.58);
    group.add(dash);
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-spec.width * 0.19, winY - 0.06, -0.36);
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.022, 8, 16), sharedChromeMat);
    const wheelSpoke = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.032, 0.03), sharedInteriorMat);
    wheelGroup.add(wheelRim, wheelSpoke);
    group.add(wheelGroup);
    steeringWheel = wheelGroup;

    // Chrome front grille & sculpted lower splitter/bumper
    const grilleY = isSuv ? 0.74 : 0.54;
    const grille = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.54, isSuv ? 0.32 : 0.2, 0.1), sharedChromeMat);
    grille.position.set(0, grilleY, -spec.length / 2 - 0.02);
    group.add(grille);

    const grilleBars = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.5, 0.08, 0.12), sharedInteriorMat);
    grilleBars.position.set(0, grilleY, -spec.length / 2 - 0.025);
    group.add(grilleBars);

    // Lower front lip / rear diffuser + dual chrome exhaust tips
    const frontLip = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.96, 0.12, 0.22), sharedInteriorMat);
    frontLip.position.set(0, 0.32, -spec.length / 2 + 0.04);
    group.add(frontLip);

    const rearDiffuser = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.96, 0.22, 0.24), sharedInteriorMat);
    rearDiffuser.position.set(0, 0.38, spec.length / 2 - 0.02);
    group.add(rearDiffuser);

    [-spec.width * 0.26, spec.width * 0.26].forEach((ex) => {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.22, 12), sharedChromeMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ex, 0.36, spec.length / 2 + 0.06);
      group.add(tip);
    });

    // Crisp license plate front & rear
    const plateRear = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.2), sharedPlateMat);
    plateRear.position.set(0, 0.58, spec.length / 2 + 0.06);
    group.add(plateRear);
    const plateFront = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), sharedPlateMat);
    plateFront.rotation.y = Math.PI;
    plateFront.position.set(0, 0.36, -spec.length / 2 - 0.08);
    group.add(plateFront);

    // Side mirrors
    [-spec.width * 0.52, spec.width * 0.52].forEach((mx) => {
      const mirror = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.1, 4, 8), bodyMat);
      mirror.rotation.z = Math.PI / 2;
      mirror.position.set(mx, winY - 0.08, -0.58);
      group.add(mirror);
    });

    // Hinged left driver door pivot (swings open on Enter/Exit!)
    doorPivot = new THREE.Group();
    doorPivot.position.set(-spec.width / 2 - 0.01, 0.65, -0.52);
    const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 1.05), bodyMat);
    doorMesh.position.set(0, 0, 0.52);
    doorPivot.add(doorMesh);
    group.add(doorPivot);

    // Sports rear wing / Police lightbar / Taxi glowing sign
    if (spec.category === 'sports' || spec.category === 'supercar') {
      const wingY = spec.category === 'supercar' ? 1.12 : 1.06;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.94, 0.065, 0.34), accentMat);
      wing.position.set(0, wingY, spec.length / 2 - 0.26);
      wing.castShadow = true;
      group.add(wing);
      [-spec.width * 0.32, spec.width * 0.32].forEach((sx) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.24, 0.22), sharedInteriorMat);
        strut.position.set(sx, wingY - 0.12, spec.length / 2 - 0.26);
        group.add(strut);
      });
    } else if (spec.category === 'police') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.1, 0.28), sharedInteriorMat);
      bar.position.set(0, 1.54, 0.08);
      group.add(bar);
      sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.26), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      sirenRed.position.set(-0.34, 1.62, 0.08);
      sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.14, 0.26), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      sirenBlue.position.set(0.34, 1.62, 0.08);
      group.add(sirenRed, sirenBlue);
    } else if (spec.category === 'taxi') {
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.32), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      sign.position.set(0, 1.58, 0.08);
      group.add(sign);
    }

    // Multi-spoke alloy wheels + brake calipers
    const r = isSuv ? 0.44 : 0.36;
    const wOffX = spec.width / 2 - 0.04;
    const wOffZ = spec.length * 0.31;
    [
      [-wOffX, -wOffZ],
      [wOffX, -wOffZ],
      [-wOffX, wOffZ],
      [wOffX, wOffZ],
    ].forEach(([wx, wz]) => {
      const wheel = createAlloyWheel(r, 0.28);
      wheel.position.set(wx, r, wz);
      group.add(wheel);
      wheels.push(wheel);
      if (wz < 0) frontPivots.push(wheel);
    });

    // Projector headlights + warm sunset lens flare sprites + beam cones
    const hlY = isSuv ? 0.82 : 0.62;
    [-spec.width * 0.35, spec.width * 0.35].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.08), hlMat);
      hl.position.set(x, hlY, -spec.length / 2 - 0.02);
      group.add(hl);
      headlights.push(hl);

      const flare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: warmFlareTex,
          transparent: true,
          opacity: 0.85,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      flare.position.set(x, hlY, -spec.length / 2 - 0.22);
      flare.scale.set(1.6, 1.1, 1);
      group.add(flare);
      headlightFlares.push(flare);

      const cone = new THREE.Mesh(sharedPoolGeo, coneMat);
      cone.position.set(x, 0.09, -spec.length / 2 - 5.5);
      cone.visible = false;
      group.add(cone);
      headlightCones.push(cone);

      // Glowing red taillight LED bar
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.08), blMat);
      bl.position.set(x, hlY + 0.12, spec.length / 2 + 0.04);
      group.add(bl);
      brakelights.push(bl);

      const tailFlare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: redFlareTex,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      tailFlare.position.set(x, hlY + 0.12, spec.length / 2 + 0.16);
      tailFlare.scale.set(0.95, 0.55, 1);
      group.add(tailFlare);
    });
  }

  if (!isTraffic) {
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.72 })
    );
    marker.position.y = spec.height + 1.05;
    marker.name = 'parkMarker';
    group.add(marker);
  }

  return { group, wheels, frontPivots, headlights, brakelights, headlightCones, headlightFlares, steeringWheel, doorPivot, sirenRed, sirenBlue };
}

export function buildCityBusModel(color = '#ef4444'): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 2.5, 8.2),
    new THREE.MeshPhysicalMaterial({ color, roughness: 0.28, metalness: 0.25, clearcoat: 0.7 })
  );
  body.position.y = 1.55;
  body.castShadow = true;
  g.add(body);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.9, 6.8),
    sharedGlassMat
  );
  glass.position.y = 2.0;
  g.add(glass);
  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(2.52, 0.22, 8.22),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
  );
  stripe.position.y = 1.05;
  g.add(stripe);
  [
    [-1.18, -2.6],
    [1.18, -2.6],
    [-1.18, 2.6],
    [1.18, 2.6],
  ].forEach(([wx, wz]) => {
    const w = createAlloyWheel(0.48, 0.32);
    w.position.set(wx, 0.48, wz);
    g.add(w);
  });
  return g;
}
