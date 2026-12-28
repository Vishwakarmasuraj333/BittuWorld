import * as THREE from 'three';
import { VehicleSpec } from '@/types/world';
import { isBikeCategory } from '@/data/catalog';

export interface VehicleRig {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontPivots: THREE.Object3D[];
  headlights: THREE.Mesh[];
  brakelights: THREE.Mesh[];
  sirenRed?: THREE.Mesh;
  sirenBlue?: THREE.Mesh;
}

export function buildVehicleModel(spec: VehicleSpec, isTraffic = false): VehicleRig {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const frontPivots: THREE.Object3D[] = [];
  const headlights: THREE.Mesh[] = [];
  const brakelights: THREE.Mesh[] = [];
  let sirenRed: THREE.Mesh | undefined;
  let sirenBlue: THREE.Mesh | undefined;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: spec.color,
    roughness: spec.category === 'supercar' || spec.category === 'sports' ? 0.2 : 0.32,
    metalness: spec.category === 'supercar' ? 0.65 : 0.38,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.28,
    metalness: 0.45,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#38bdf8',
    roughness: 0.08,
    metalness: 0.72,
    transparent: true,
    opacity: 0.86,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.72 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.8, roughness: 0.18 });
  const hlMat = new THREE.MeshBasicMaterial({ color: '#fef9c3' });
  const blMat = new THREE.MeshBasicMaterial({ color: '#dc2626' });

  const isBike = isBikeCategory(spec.category);
  const isTruck = spec.category === 'truck';
  const isSuv = spec.category === 'suv' || spec.category === 'offroad';

  if (isBike) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 1.9), bodyMat);
    body.position.set(0, 0.72, 0);
    body.castShadow = true;
    group.add(body);

    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.44, 0.7), accentMat);
    fairing.position.set(0, 0.96, -0.58);
    fairing.rotation.x = 0.38;
    group.add(fairing);

    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.88, 8), rimMat);
    handle.rotation.z = Math.PI / 2;
    handle.position.set(0, 1.15, -0.58);
    group.add(handle);

    const wheelGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.2, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    [-0.78, 0.78].forEach((z) => {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(0, 0.36, z);
      group.add(w);
      wheels.push(w);
    });

    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), hlMat);
    hl.position.set(0, 0.92, -0.96);
    group.add(hl);
    headlights.push(hl);

    const bl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.08), blMat);
    bl.position.set(0, 0.84, 0.96);
    group.add(bl);
    brakelights.push(bl);
  } else if (isTruck) {
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.3, 4.4), new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.48 }));
    cargo.position.set(0, 1.85, 0.85);
    cargo.castShadow = true;
    cargo.receiveShadow = true;
    group.add(cargo);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.42, 0.26, 4.38), accentMat);
    stripe.position.set(0, 1.25, 0.85);
    group.add(stripe);

    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.26, 1.75, 1.95), bodyMat);
    cab.position.set(0, 1.4, -2.18);
    cab.castShadow = true;
    group.add(cab);

    const win = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.76, 0.08), glassMat);
    win.position.set(0, 1.78, -3.16);
    group.add(win);

    const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.34, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    [
      [-1.12, -2.1],
      [1.12, -2.1],
      [-1.12, 1.65],
      [1.12, 1.65],
    ].forEach(([wx, wz]) => {
      const w = new THREE.Mesh(wheelGeo, tireMat);
      w.position.set(wx, 0.48, wz);
      group.add(w);
      wheels.push(w);
    });

    [-0.78, 0.78].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.08), hlMat);
      hl.position.set(x, 0.82, -3.16);
      group.add(hl);
      headlights.push(hl);
      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), blMat);
      bl.position.set(x, 0.78, 3.06);
      group.add(bl);
      brakelights.push(bl);
    });
  } else {
    const chH = isSuv ? 0.92 : spec.category === 'supercar' ? 0.52 : 0.66;
    const cabH = isSuv ? 0.78 : spec.category === 'supercar' ? 0.48 : 0.62;
    const cabLen = isSuv ? 3.1 : 2.35;

    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width, chH, spec.length),
      bodyMat
    );
    chassis.position.set(0, 0.36 + chH / 2, 0);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    group.add(chassis);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.86, cabH, cabLen),
      bodyMat
    );
    cabin.position.set(0, 0.36 + chH + cabH / 2 - 0.04, isSuv ? 0.12 : 0.18);
    cabin.castShadow = true;
    group.add(cabin);

    const glass = new THREE.Mesh(
      new THREE.BoxGeometry(spec.width * 0.82, cabH * 0.82, cabLen + 0.06),
      glassMat
    );
    glass.position.copy(cabin.position);
    group.add(glass);

    if (spec.category === 'sports' || spec.category === 'supercar') {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(spec.width * 0.92, 0.1, 0.38), accentMat);
      wing.position.set(0, 0.36 + chH + 0.34, spec.length / 2 - 0.25);
      group.add(wing);
    } else if (spec.category === 'police') {
      // Flashing red/blue police lightbar!
      const bar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: '#111827' }));
      bar.position.set(0, 0.36 + chH + cabH + 0.05, 0.08);
      group.add(bar);
      sirenRed = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.28), new THREE.MeshBasicMaterial({ color: '#ef4444' }));
      sirenRed.position.set(-0.34, 0.36 + chH + cabH + 0.14, 0.08);
      sirenBlue = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.28), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      sirenBlue.position.set(0.34, 0.36 + chH + cabH + 0.14, 0.08);
      group.add(sirenRed, sirenBlue);
    } else if (spec.category === 'taxi') {
      // Glowing yellow TAXI roof sign
      const sign = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.26, 0.36), new THREE.MeshBasicMaterial({ color: '#fef08a' }));
      sign.position.set(0, 0.36 + chH + cabH + 0.12, 0.1);
      group.add(sign);
    }

    const r = isSuv ? 0.44 : 0.36;
    const wheelGeo = new THREE.CylinderGeometry(r, r, 0.28, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(r * 0.56, r * 0.56, 0.31, 10);
    rimGeo.rotateZ(Math.PI / 2);
    const wOffX = spec.width / 2 - 0.04;
    const wOffZ = spec.length * 0.31;
    [
      [-wOffX, -wOffZ],
      [wOffX, -wOffZ],
      [-wOffX, wOffZ],
      [wOffX, wOffZ],
    ].forEach(([wx, wz]) => {
      const pivot = new THREE.Group();
      pivot.position.set(wx, r, wz);
      const w = new THREE.Mesh(wheelGeo, tireMat);
      const rim = new THREE.Mesh(rimGeo, rimMat);
      pivot.add(w, rim);
      group.add(pivot);
      wheels.push(pivot);
      if (wz < 0) frontPivots.push(pivot);
    });

    [-spec.width * 0.32, spec.width * 0.32].forEach((x) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), hlMat);
      hl.position.set(x, 0.36 + chH * 0.62, -spec.length / 2 - 0.01);
      group.add(hl);
      headlights.push(hl);

      const bl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.08), blMat);
      bl.position.set(x, 0.36 + chH * 0.62, spec.length / 2 + 0.01);
      group.add(bl);
      brakelights.push(bl);
    });
  }

  if (!isTraffic) {
    // Subtle overhead arrow marker when parked empty so player spots drivable rides easily
    const marker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshBasicMaterial({ color: '#facc15', transparent: true, opacity: 0.72 })
    );
    marker.position.y = spec.height + 1.15;
    marker.name = 'parkMarker';
    group.add(marker);
  }

  return { group, wheels, frontPivots, headlights, brakelights, sirenRed, sirenBlue };
}

export function buildCityBusModel(color = '#ef4444'): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(2.45, 2.5, 8.2),
    new THREE.MeshStandardMaterial({ color, roughness: 0.32 })
  );
  body.position.y = 1.55;
  body.castShadow = true;
  g.add(body);
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 0.9, 6.8),
    new THREE.MeshStandardMaterial({ color: '#7dd3fc', roughness: 0.1, metalness: 0.5 })
  );
  glass.position.y = 2.0;
  g.add(glass);
  const wheelGeo = new THREE.CylinderGeometry(0.48, 0.48, 0.32, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({ color: '#111827' });
  [
    [-1.18, -2.6],
    [1.18, -2.6],
    [-1.18, 2.6],
    [1.18, 2.6],
  ].forEach(([wx, wz]) => {
    const w = new THREE.Mesh(wheelGeo, tireMat);
    w.position.set(wx, 0.48, wz);
    g.add(w);
  });
  return g;
}
