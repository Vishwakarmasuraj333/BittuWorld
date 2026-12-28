import * as THREE from 'three';
import { CharacterSpec } from '@/types/world';
import { createHawaiianShirtTex } from '@/game/textures/cityTextures';

export type CharacterAnimState = 'idle' | 'walk' | 'run' | 'sprint' | 'jump' | 'enter' | 'exit' | 'sit' | 'ride' | 'drive' | 'dance' | 'talk';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  pelvis: THREE.Group;
  chest: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  rightShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  rightHip: THREE.Group;
  leftKnee: THREE.Group;
  rightKnee: THREE.Group;
  update: (dt: number, time: number, mode: CharacterAnimState, clipProgress?: number) => void;
}

const hawaiianTexCache = new Map<string, THREE.CanvasTexture>();
function getHawaiianTex(base: string) {
  let t = hawaiianTexCache.get(base);
  if (!t) {
    t = createHawaiianShirtTex(base, '#14b8a6', '#fde68a');
    hawaiianTexCache.set(base, t);
  }
  return t;
}

/**
 * Builds a sculpted, realistically proportioned 3D human character:
 * - Tapered anatomical shoulders, waist, thighs, calves, forearms & rounded sneakers
 * - Detailed face with sculpted jaw, ears, nose, lips, brows, sclera/iris/pupil eyes
 * - Layered natural hair & optional sunglasses / wristwatch / collar
 * - Hawaiian tropical shirt on Alex (inspired by coastal reference #1)
 * - Smoothly blended idle (with subtle head look-around), walk, run, sprint, jump, sit & vehicle entry/exit animations
 */
export function buildCharacterModel(spec: CharacterSpec, isNpc = false): PlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({
    color: spec.skinColor,
    roughness: 0.56,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: spec.hairColor,
    roughness: 0.62,
    metalness: 0.08,
  });

  const isTropicalShirt = spec.id === 'alex_street';
  const isFemale = spec.variant === 'female';
  const isPolice = spec.variant === 'police';
  const hasSkirt = isFemale && (spec.outfit === 'summer_dress' || spec.outfit === 'party_dress' || spec.outfit === 'evening_dress' || spec.outfit === 'skirt_top');

  const shirtMat = new THREE.MeshStandardMaterial({
    color: isPolice ? '#1e3a5f' : isTropicalShirt ? '#ffffff' : spec.shirtColor,
    map: isTropicalShirt ? getHawaiianTex(spec.shirtColor) : null,
    roughness: isTropicalShirt ? 0.72 : 0.52,
    metalness: 0.04,
  });
  const shirtDarkMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(isPolice ? '#0f172a' : spec.shirtColor).offsetHSL(0, 0.04, -0.14),
    roughness: 0.58,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: isPolice ? '#0f172a' : spec.pantsColor,
    roughness: 0.78,
    metalness: 0.02,
  });
  const beltMat = new THREE.MeshStandardMaterial({ color: '#1b1613', roughness: 0.38, metalness: 0.2 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: isPolice ? '#09090b' : spec.shoeColor, roughness: 0.42 });
  const soleMat = new THREE.MeshStandardMaterial({ color: '#e5e7eb', roughness: 0.68 });
  const metalMat = new THREE.MeshStandardMaterial({ color: isPolice ? '#facc15' : '#d1d5db', metalness: 0.85, roughness: 0.2 });

  // Pelvis / Hips (sculpted rounded waist)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.9, 0);
  body.add(pelvis);

  const hipsMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.165, 0.14, 8, 14), pantsMat);
  hipsMesh.rotation.z = Math.PI / 2;
  hipsMesh.scale.set(isFemale ? 1.04 : 1.0, 1.0, isFemale ? 0.82 : 0.74);
  hipsMesh.castShadow = true;
  pelvis.add(hipsMesh);

  if (hasSkirt) {
    const skirtLen = spec.outfit === 'evening_dress' ? 0.58 : spec.outfit === 'summer_dress' ? 0.38 : 0.32;
    const skirtBot = spec.outfit === 'evening_dress' ? 0.32 : 0.29;
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.195, skirtBot, skirtLen, 16),
      new THREE.MeshStandardMaterial({ color: spec.pantsColor, roughness: 0.52 })
    );
    skirt.scale.set(1.04, 1.0, 0.86);
    skirt.position.y = -skirtLen * 0.32 + 0.06;
    skirt.castShadow = true;
    pelvis.add(skirt);
  }

  // Leather belt & metallic buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.212, 0.055, 16), beltMat);
  belt.scale.set(1.12, 1.0, 0.68);
  belt.position.y = 0.085;
  pelvis.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.048, 0.026), metalMat);
  buckle.position.set(0, 0.085, -0.145);
  pelvis.add(buckle);

  // Sculpted tapered Chest / Torso (broader shoulders tapering to waist)
  const chest = new THREE.Group();
  chest.position.set(0, 0.1, 0);
  pelvis.add(chest);

  const torsoGeo = new THREE.CylinderGeometry(0.235, 0.185, 0.54, 18, 4);
  torsoGeo.scale(1.08, 1.0, 0.68);
  const torso = new THREE.Mesh(torsoGeo, shirtMat);
  torso.position.y = 0.28;
  torso.castShadow = true;
  torso.receiveShadow = true;
  chest.add(torso);

  // Rounded anatomical shoulders blending into upper arms
  [-1, 1].forEach((side) => {
    const delt = new THREE.Mesh(new THREE.SphereGeometry(0.105, 14, 12), shirtMat);
    delt.scale.set(1.05, 0.92, 0.92);
    delt.position.set(side * 0.245, 0.485, 0);
    delt.castShadow = true;
    chest.add(delt);
  });

  // Shirt open collar + subtle chest V-neck skin triangle (natural resort/street shirt look)
  const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 8, 16), isTropicalShirt ? shirtMat : shirtDarkMat);
  collarRing.rotation.x = Math.PI / 2 - 0.18;
  collarRing.scale.set(1.05, 0.9, 1.0);
  collarRing.position.set(0, 0.545, 0.01);
  chest.add(collarRing);

  const vNeck = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 8), skinMat);
  vNeck.rotation.x = Math.PI;
  vNeck.position.set(0, 0.49, -0.145);
  vNeck.scale.set(1.0, 1.0, 0.4);
  chest.add(vNeck);

  // Optional courier backpack on Marcus / Hana
  if (spec.id === 'marcus_pro' || spec.id === 'hana_night') {
    const pack = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.14, 0.24, 6, 12),
      new THREE.MeshStandardMaterial({ color: spec.id === 'hana_night' ? '#0ea5e9' : '#1e293b', roughness: 0.62 })
    );
    pack.position.set(0, 0.3, 0.18);
    pack.scale.set(1.2, 1.0, 0.65);
    pack.castShadow = true;
    chest.add(pack);
  }

  // Sculpted Neck & Realistic Head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.14, 14), skinMat);
  neck.position.set(0, 0.605, 0);
  neck.castShadow = true;
  chest.add(neck);

  const head = new THREE.Group();
  head.position.set(0, 0.78, -0.01);
  chest.add(head);

  // Smooth oval skull with refined jaw taper
  const skullGeo = new THREE.SphereGeometry(0.165, 24, 20);
  const sp = skullGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < sp.count; i++) {
    let x = sp.getX(i);
    let y = sp.getY(i);
    let z = sp.getZ(i);
    if (y < 0) {
      const taper = 1 + y * 1.1; // narrow slightly toward chin
      x *= Math.max(0.68, taper);
      if (z < 0) z *= 1.06; // subtle forward chin projection
    }
    sp.setXYZ(i, x * 0.88, y * 1.08, z * 0.96);
  }
  skullGeo.computeVertexNormals();
  const skull = new THREE.Mesh(skullGeo, skinMat);
  skull.castShadow = true;
  head.add(skull);

  // Sculpted Nose, Ears & Subtle Lips
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.062, 8), skinMat);
  nose.rotation.x = -Math.PI * 0.5 + 0.3;
  nose.position.set(0, -0.012, -0.165);
  head.add(nose);

  const lips = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.011, 0.044, 4, 8),
    new THREE.MeshStandardMaterial({ color: new THREE.Color(spec.skinColor).offsetHSL(-0.02, 0.14, -0.16), roughness: 0.45 })
  );
  lips.rotation.z = Math.PI / 2;
  lips.position.set(0, -0.072, -0.146);
  head.add(lips);

  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), skinMat);
    ear.scale.set(0.42, 1.0, 0.65);
    ear.position.set(s * 0.145, 0.0, 0.01);
    head.add(ear);
  });

  // Realistic Eyes (white sclera, colored iris, dark pupil, brow ridge) + eyelid blink group!
  const scleraMat = new THREE.MeshBasicMaterial({ color: '#f8fafc' });
  const irisMat = new THREE.MeshBasicMaterial({ color: '#3b4d3e' });
  const pupilMat = new THREE.MeshBasicMaterial({ color: '#0b0e14' });
  const eyeGroups: THREE.Group[] = [];
  const showSunglasses = isNpc && spec.id.charCodeAt(spec.id.length - 1) % 3 === 0;
  if (showSunglasses) {
    const frameMat = new THREE.MeshStandardMaterial({ color: '#09090b', roughness: 0.12, metalness: 0.85 });
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.014), frameMat);
    bridge.position.set(0, 0.028, -0.162);
    head.add(bridge);
    [-1, 1].forEach((s) => {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.044, 0.016), frameMat);
      lens.position.set(s * 0.052, 0.026, -0.16);
      head.add(lens);
    });
  } else {
    [-1, 1].forEach((s) => {
      const eg = new THREE.Group();
      eg.position.set(s * 0.052, 0.028, -0.143);
      const scl = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 8), scleraMat);
      scl.scale.set(1.15, 0.72, 0.45);
      eg.add(scl);
      const iris = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), irisMat);
      iris.position.set(0, 0, -0.01);
      eg.add(iris);
      const pup = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), pupilMat);
      pup.position.set(0, 0, -0.017);
      eg.add(pup);
      head.add(eg);
      eyeGroups.push(eg);
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.013, 0.016), hairMat);
      brow.position.set(s * 0.052, 0.068, -0.148);
      brow.rotation.z = s * -0.06;
      head.add(brow);
    });
  }

  // Layered realistic hairstyle (swept back short hair, ponytail for Maya/Hana, varied NPC styles)
  const hairVolume = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    hairMat
  );
  hairVolume.scale.set(0.92, 1.06, 1.02);
  hairVolume.position.set(0, 0.022, 0.018);
  hairVolume.castShadow = true;
  head.add(hairVolume);

  // Side hairline fullness
  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 12), hairMat);
  backHair.scale.set(0.92, 0.92, 0.65);
  backHair.position.set(0, -0.01, 0.085);
  head.add(backHair);

  if (isPolice) {
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.16, 0.095, 16), shirtDarkMat);
    capCrown.position.set(0, 0.145, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.024, 0.15), beltMat);
    visor.position.set(0, 0.098, -0.15);
    visor.rotation.x = 0.18;
    const capBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), metalMat);
    capBadge.position.set(0, 0.15, -0.175);
    head.add(capCrown, visor, capBadge);
  } else if (spec.hairStyle === 'long') {
    const longHair = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.19, 0.38, 14), hairMat);
    longHair.scale.set(0.95, 1.0, 0.62);
    longHair.position.set(0, -0.12, 0.095);
    head.add(longHair);
  } else if (spec.hairStyle === 'bob') {
    const bobHair = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.175, 0.2, 14), hairMat);
    bobHair.scale.set(0.96, 1.0, 0.72);
    bobHair.position.set(0, -0.04, 0.065);
    head.add(bobHair);
  } else if (spec.hairStyle === 'ponytail' || spec.id === 'maya_racer' || spec.id === 'hana_night' || (isNpc && spec.id.charCodeAt(spec.id.length - 1) % 2 === 0)) {
    const ponytail = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.22, 6, 12), hairMat);
    ponytail.position.set(0, -0.03, 0.17);
    ponytail.rotation.x = 0.42;
    head.add(ponytail);
  } else {
    // Swept top quiff hair volume
    const quiff = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.12, 6, 10), hairMat);
    quiff.rotation.z = Math.PI / 2;
    quiff.rotation.y = 0.18;
    quiff.position.set(0, 0.145, -0.068);
    head.add(quiff);
  }

  // Articulated Arms (Shoulder -> Sleeve -> Elbow -> Forearm -> Wristwatch -> Hand)
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 0.47, 0);

    // Short sleeve shirt cuff for Alex / Marcus, full sleeve for others
    const upper = new THREE.Mesh(
      new THREE.CylinderGeometry(0.064, 0.056, 0.28, 12),
      isTropicalShirt ? shirtMat : shirtMat
    );
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.28, 0);
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.038, 0.26, 12), skinMat);
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    if (side === -1 && !isNpc) {
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.025, 12), metalMat);
      watch.position.y = -0.22;
      elbow.add(watch);
    }

    // Anatomically correct sculpted hand: palm + properly oriented inward thumb + fingers!
    // Facing -Z: character's LEFT is -X (side = -1), thumb points toward +X (inward);
    // character's RIGHT is +X (side = +1), thumb points toward -X (inward).
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.275, 0);
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.032), skinMat);
    palm.castShadow = true;
    const fingers = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.056, 0.026), skinMat);
    fingers.position.set(0, -0.054, -0.008);
    fingers.rotation.x = 0.22; // gentle natural forward curl
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.032, 4, 6), skinMat);
    thumb.position.set(-side * 0.044, -0.012, -0.016);
    thumb.rotation.z = side * 0.65;
    handGroup.add(palm, fingers, thumb);
    elbow.add(handGroup);

    return { shoulder, elbow };
  };
  // Facing -Z: -X is character's LEFT, +X is character's RIGHT!
  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);
  chest.add(leftArm.shoulder, rightArm.shoulder);

  // Articulated Legs (Hip -> Thigh -> Knee -> Calf -> Sculpted Sneaker)
  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, -0.05, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.072, 0.42, 14), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.42, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.054, 0.39, 14), pantsMat);
    shin.position.y = -0.195;
    shin.castShadow = true;
    knee.add(shin);

    // Rounded modern sneaker with white sole
    const shoeGroup = new THREE.Group();
    shoeGroup.position.set(0, -0.41, -0.045);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.14, 6, 10), shoeMat);
    upper.rotation.x = Math.PI / 2;
    upper.scale.set(1.08, 1.0, 0.85);
    upper.position.y = 0.032;
    upper.castShadow = true;
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.032, 0.255), soleMat);
    sole.position.y = 0.0;
    sole.castShadow = true;
    shoeGroup.add(upper, sole);
    knee.add(shoeGroup);

    return { hip, knee };
  };
  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);
  pelvis.add(leftLeg.hip, rightLeg.hip);

  const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, t);

  return {
    root,
    body,
    pelvis,
    chest,
    head,
    leftShoulder: leftArm.shoulder,
    rightShoulder: rightArm.shoulder,
    leftElbow: leftArm.elbow,
    rightElbow: rightArm.elbow,
    leftHip: leftLeg.hip,
    rightHip: rightLeg.hip,
    leftKnee: leftLeg.knee,
    rightKnee: rightLeg.knee,
    update(dt, time, mode, clipProgress = 0) {
      // Natural periodic eyelid blinking (~every 3.6–4.8s)
      if (eyeGroups.length > 0) {
        const blinkCycle = (time + spec.name.length * 0.73) % 4.1;
        const eyeScaleY = blinkCycle > 3.96 ? 0.14 : 1.0;
        for (const eg of eyeGroups) eg.scale.y = eyeScaleY;
      }
      // Right-hand rule for character facing -Z:
      //   rotation.x > 0 swings downward limb (-Y) FORWARD (-Z)
      //   rotation.x < 0 swings downward limb (-Y) BACKWARD (+Z)
      // Therefore: elbows ALWAYS bend forward (>= 0), knees ALWAYS bend backward (<= 0)!
      if (mode === 'walk' || mode === 'run' || mode === 'sprint') {
        const freq = mode === 'sprint' ? 13.8 : mode === 'run' ? 10.6 : 6.6;
        const amp = mode === 'sprint' ? 0.88 : mode === 'run' ? 0.68 : 0.4;
        const c = time * freq;
        body.position.y = Math.abs(Math.sin(c)) * (mode === 'sprint' ? 0.068 : mode === 'run' ? 0.045 : 0.022);
        // Subtle forward athletic lean (+X tilts torso forward toward -Z)
        chest.rotation.x = lerp(chest.rotation.x, mode === 'sprint' ? 0.16 : mode === 'run' ? 0.09 : 0.03, dt * 10);
        chest.rotation.y = Math.sin(c) * (mode === 'sprint' ? 0.11 : 0.07);
        head.rotation.y = lerp(head.rotation.y, -Math.sin(c) * 0.05, dt * 6);
        leftLeg.hip.rotation.x = Math.sin(c) * amp;
        rightLeg.hip.rotation.x = -Math.sin(c) * amp;
        // Knees flex BACKWARD (negative X) on leg recovery swing!
        leftLeg.knee.rotation.x = -Math.max(0, Math.sin(c + 0.55)) * amp * 0.88;
        rightLeg.knee.rotation.x = -Math.max(0, -Math.sin(c + 0.55)) * amp * 0.88;
        // Opposite arm swing (left arm swings opposite left leg)
        leftArm.shoulder.rotation.x = -Math.sin(c) * amp * 0.78;
        rightArm.shoulder.rotation.x = Math.sin(c) * amp * 0.78;
        // Elbows bend FORWARD (positive X)!
        leftArm.elbow.rotation.x = mode === 'walk' ? 0.24 : 0.85;
        rightArm.elbow.rotation.x = mode === 'walk' ? 0.24 : 0.85;
      } else if (mode === 'dance') {
        const b = time * 5.2;
        body.position.y = Math.abs(Math.sin(b)) * 0.085;
        pelvis.rotation.z = Math.sin(b * 0.5) * 0.08;
        chest.rotation.y = Math.sin(b * 0.5) * 0.2;
        chest.rotation.x = Math.sin(b) * 0.05;
        head.rotation.y = -Math.sin(b * 0.5) * 0.14;
        leftArm.shoulder.rotation.x = 0.75 + Math.sin(b) * 0.35;
        rightArm.shoulder.rotation.x = 0.75 - Math.sin(b) * 0.35;
        leftArm.shoulder.rotation.z = -0.25 + Math.sin(b * 0.5) * 0.2;
        rightArm.shoulder.rotation.z = 0.25 + Math.sin(b * 0.5) * 0.2;
        leftArm.elbow.rotation.x = 0.92;
        rightArm.elbow.rotation.x = 0.92;
        leftLeg.hip.rotation.x = Math.sin(b) * 0.2;
        rightLeg.hip.rotation.x = -Math.sin(b) * 0.2;
        leftLeg.knee.rotation.x = -Math.max(0, Math.sin(b)) * 0.26;
        rightLeg.knee.rotation.x = -Math.max(0, -Math.sin(b)) * 0.26;
      } else if (mode === 'talk') {
        body.position.y = Math.sin(time * 2.2) * 0.014;
        pelvis.rotation.z = lerp(pelvis.rotation.z, 0, dt * 8);
        chest.rotation.x = lerp(chest.rotation.x, 0.03, dt * 8);
        chest.rotation.y = Math.sin(time * 1.4) * 0.08;
        head.rotation.y = Math.sin(time * 1.8) * 0.1;
        head.rotation.x = Math.sin(time * 2.6) * 0.04;
        leftArm.shoulder.rotation.x = 0.32 + Math.sin(time * 2.8) * 0.14;
        rightArm.shoulder.rotation.x = 0.42 - Math.sin(time * 2.4) * 0.18;
        leftArm.elbow.rotation.x = 0.75;
        rightArm.elbow.rotation.x = 0.85;
        leftLeg.hip.rotation.x = lerp(leftLeg.hip.rotation.x, 0, dt * 10);
        rightLeg.hip.rotation.x = lerp(rightLeg.hip.rotation.x, 0, dt * 10);
        leftLeg.knee.rotation.x = lerp(leftLeg.knee.rotation.x, 0, dt * 10);
        rightLeg.knee.rotation.x = lerp(rightLeg.knee.rotation.x, 0, dt * 10);
      } else if (mode === 'ride') {
        // Real motorcycle/scooter/bicycle rider seated astride saddle, leaning forward with hands gripping handlebars tightly!
        body.position.y = -0.26;
        chest.rotation.x = lerp(chest.rotation.x, 0.42, dt * 10);
        head.rotation.x = lerp(head.rotation.x, -0.34, dt * 10);
        head.rotation.y = lerp(head.rotation.y, 0, dt * 8);
        leftLeg.hip.rotation.x = 1.24;
        rightLeg.hip.rotation.x = 1.24;
        leftLeg.hip.rotation.z = -0.18;
        rightLeg.hip.rotation.z = 0.18;
        leftLeg.knee.rotation.x = -1.48;
        rightLeg.knee.rotation.x = -1.48;
        // Hands reaching forward cleanly onto handlebar grips!
        leftArm.shoulder.rotation.x = 1.12;
        rightArm.shoulder.rotation.x = 1.12;
        leftArm.shoulder.rotation.z = -0.06;
        rightArm.shoulder.rotation.z = 0.06;
        leftArm.elbow.rotation.x = 0.26;
        rightArm.elbow.rotation.x = 0.26;
      } else if (mode === 'drive') {
        // Seated car driver inside cabin, hands raised holding steering wheel!
        body.position.y = -0.34;
        chest.rotation.x = lerp(chest.rotation.x, 0.08, dt * 10);
        head.rotation.x = lerp(head.rotation.x, 0, dt * 8);
        leftLeg.hip.rotation.x = 1.48;
        rightLeg.hip.rotation.x = 1.44;
        leftLeg.hip.rotation.z = 0;
        rightLeg.hip.rotation.z = 0;
        leftLeg.knee.rotation.x = -1.42;
        rightLeg.knee.rotation.x = -1.38;
        leftArm.shoulder.rotation.x = 0.98;
        rightArm.shoulder.rotation.x = 0.98;
        leftArm.shoulder.rotation.z = -0.1;
        rightArm.shoulder.rotation.z = 0.1;
        leftArm.elbow.rotation.x = 0.56;
        rightArm.elbow.rotation.x = 0.56;
      } else if (mode === 'sit') {
        // Seated facing -Z: thighs forward (+1.48), shins bent downward/backward (-1.45)!
        body.position.y = -0.34;
        chest.rotation.x = lerp(chest.rotation.x, 0.04 + Math.sin(time * 1.4) * 0.015, dt * 8);
        head.rotation.y = Math.sin(time * 0.65) * 0.25;
        leftLeg.hip.rotation.x = 1.48;
        rightLeg.hip.rotation.x = 1.44;
        leftLeg.knee.rotation.x = -1.45;
        rightLeg.knee.rotation.x = -1.4;
        leftArm.shoulder.rotation.x = 0.35;
        rightArm.shoulder.rotation.x = 0.28;
        leftArm.elbow.rotation.x = 0.58;
        rightArm.elbow.rotation.x = 0.62;
      } else if (mode === 'jump') {
        chest.rotation.x = lerp(chest.rotation.x, 0.08, dt * 10);
        leftLeg.hip.rotation.x = lerp(leftLeg.hip.rotation.x, 0.52, dt * 12);
        rightLeg.hip.rotation.x = lerp(rightLeg.hip.rotation.x, -0.32, dt * 12);
        leftLeg.knee.rotation.x = lerp(leftLeg.knee.rotation.x, -0.78, dt * 12);
        rightLeg.knee.rotation.x = lerp(rightLeg.knee.rotation.x, -0.45, dt * 12);
        leftArm.shoulder.rotation.x = lerp(leftArm.shoulder.rotation.x, 0.95, dt * 12);
        rightArm.shoulder.rotation.x = lerp(rightArm.shoulder.rotation.x, 0.82, dt * 12);
        leftArm.elbow.rotation.x = lerp(leftArm.elbow.rotation.x, 0.45, dt * 12);
        rightArm.elbow.rotation.x = lerp(rightArm.elbow.rotation.x, 0.45, dt * 12);
      } else if (mode === 'enter' || mode === 'exit') {
        const p = Math.sin(Math.min(1, Math.max(0, clipProgress)) * Math.PI);
        body.position.y = -0.26 * p;
        chest.rotation.x = 0.36 * p;
        leftLeg.hip.rotation.x = 0.56 * p;
        rightLeg.hip.rotation.x = 0.4 * p;
        leftLeg.knee.rotation.x = -0.82 * p;
        rightLeg.knee.rotation.x = -0.72 * p;
        leftArm.shoulder.rotation.x = 0.82 * p;
        leftArm.elbow.rotation.x = 0.35;
        rightArm.shoulder.rotation.x = -0.14 * p;
      } else {
        // Natural standing idle: breathing chest, slight weight shift, arms relaxed at sides, elbows gently forward!
        body.position.y = Math.sin(time * 2.0) * 0.012;
        pelvis.rotation.z = lerp(pelvis.rotation.z, 0, dt * 8);
        chest.rotation.x = lerp(chest.rotation.x, Math.sin(time * 2.0) * 0.016, dt * 8);
        chest.rotation.y = lerp(chest.rotation.y, Math.sin(time * 0.45) * 0.035, dt * 4);
        head.rotation.y = lerp(head.rotation.y, Math.sin(time * 0.55) * 0.16, dt * 4);
        head.rotation.x = lerp(head.rotation.x, Math.sin(time * 0.85) * 0.035, dt * 4);
        leftLeg.hip.rotation.x = lerp(leftLeg.hip.rotation.x, 0, dt * 10);
        rightLeg.hip.rotation.x = lerp(rightLeg.hip.rotation.x, 0, dt * 10);
        leftLeg.knee.rotation.x = lerp(leftLeg.knee.rotation.x, 0, dt * 10);
        rightLeg.knee.rotation.x = lerp(rightLeg.knee.rotation.x, 0, dt * 10);
        leftArm.shoulder.rotation.x = lerp(leftArm.shoulder.rotation.x, Math.sin(time * 2.0) * 0.028, dt * 8);
        rightArm.shoulder.rotation.x = lerp(rightArm.shoulder.rotation.x, -Math.sin(time * 2.0) * 0.028, dt * 8);
        leftArm.shoulder.rotation.z = lerp(leftArm.shoulder.rotation.z, -0.04, dt * 8);
        rightArm.shoulder.rotation.z = lerp(rightArm.shoulder.rotation.z, 0.04, dt * 8);
        leftArm.elbow.rotation.x = lerp(leftArm.elbow.rotation.x, 0.14, dt * 8);
        rightArm.elbow.rotation.x = lerp(rightArm.elbow.rotation.x, 0.14, dt * 8);
      }
    },
  };
}
