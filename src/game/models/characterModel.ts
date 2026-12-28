import * as THREE from 'three';
import { CharacterSpec } from '@/types/world';

export interface PlayerRig {
  root: THREE.Group;
  body: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  head: THREE.Group;
  update: (dt: number, time: number, mode: 'idle' | 'walk' | 'run' | 'jump') => void;
}

export function buildCharacterModel(spec: CharacterSpec): PlayerRig {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skinMat = new THREE.MeshStandardMaterial({ color: spec.skinColor, roughness: 0.65 });
  const hairMat = new THREE.MeshStandardMaterial({ color: spec.hairColor, roughness: 0.58 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: spec.shirtColor, roughness: 0.52 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: spec.pantsColor, roughness: 0.62 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: spec.shoeColor, roughness: 0.38 });

  // Torso
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.72, 0.3), shirtMat);
  torso.position.y = 1.18;
  torso.castShadow = true;
  body.add(torso);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 1.78, 0);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 16), skinMat);
  skull.scale.set(0.95, 1.05, 0.96);
  skull.castShadow = true;
  head.add(skull);

  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.255, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    hairMat
  );
  hair.position.y = 0.03;
  head.add(hair);

  // Eyes facing -Z
  const eyeMat = new THREE.MeshBasicMaterial({ color: '#111827' });
  [-0.08, 0.08].forEach((ex) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), eyeMat);
    e.position.set(ex, 0.02, -0.22);
    head.add(e);
  });
  body.add(head);

  // Limbs
  const armGeo = new THREE.CapsuleGeometry(0.085, 0.46, 6, 10);
  const buildArm = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 1.44, 0);
    const sleeve = new THREE.Mesh(armGeo, shirtMat);
    sleeve.position.y = -0.24;
    sleeve.castShadow = true;
    g.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), skinMat);
    hand.position.y = -0.52;
    g.add(hand);
    return g;
  };
  const leftArm = buildArm(-0.37);
  const rightArm = buildArm(0.37);
  body.add(leftArm, rightArm);

  const legGeo = new THREE.CapsuleGeometry(0.1, 0.52, 6, 10);
  const buildLeg = (x: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0.82, 0);
    const leg = new THREE.Mesh(legGeo, pantsMat);
    leg.position.y = -0.34;
    leg.castShadow = true;
    g.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.34), shoeMat);
    shoe.position.set(0, -0.72, -0.06);
    shoe.castShadow = true;
    g.add(shoe);
    return g;
  };
  const leftLeg = buildLeg(-0.16);
  const rightLeg = buildLeg(0.16);
  body.add(leftLeg, rightLeg);

  return {
    root,
    body,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    head,
    update(dt, time, mode) {
      const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, t);
      if (mode === 'run' || mode === 'walk') {
        const freq = mode === 'run' ? 12.5 : 7.5;
        const amp = mode === 'run' ? 0.92 : 0.48;
        const c = time * freq;
        body.position.y = Math.abs(Math.sin(c)) * (mode === 'run' ? 0.08 : 0.035);
        body.rotation.x = lerp(body.rotation.x, mode === 'run' ? 0.14 : 0.04, dt * 10);
        leftLeg.rotation.x = Math.sin(c) * amp;
        rightLeg.rotation.x = -Math.sin(c) * amp;
        leftArm.rotation.x = -Math.sin(c) * amp * 0.85;
        rightArm.rotation.x = Math.sin(c) * amp * 0.85;
      } else if (mode === 'jump') {
        body.rotation.x = lerp(body.rotation.x, -0.1, dt * 10);
        leftLeg.rotation.x = lerp(leftLeg.rotation.x, -0.5, dt * 12);
        rightLeg.rotation.x = lerp(rightLeg.rotation.x, 0.45, dt * 12);
        leftArm.rotation.x = lerp(leftArm.rotation.x, -1.1, dt * 12);
        rightArm.rotation.x = lerp(rightArm.rotation.x, -0.9, dt * 12);
      } else {
        body.position.y = Math.sin(time * 2.2) * 0.025;
        body.rotation.x = lerp(body.rotation.x, 0, dt * 8);
        leftLeg.rotation.x = lerp(leftLeg.rotation.x, 0, dt * 10);
        rightLeg.rotation.x = lerp(rightLeg.rotation.x, 0, dt * 10);
        leftArm.rotation.x = lerp(leftArm.rotation.x, Math.sin(time * 2.2) * 0.06, dt * 8);
        rightArm.rotation.x = lerp(rightArm.rotation.x, -Math.sin(time * 2.2) * 0.06, dt * 8);
      }
    },
  };
}
