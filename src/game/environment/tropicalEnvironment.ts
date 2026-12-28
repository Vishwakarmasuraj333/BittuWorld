import * as THREE from 'three';
import { createPalmBarkTex, createPalmFrondTex } from '@/game/textures/cityTextures';

/**
 * Procedural GLSL Sky Dome with golden-hour Rayleigh/Mie sunset scattering,
 * glowing sun disc, animated drifting sunlit clouds, and night starfield!
 */
export interface SkySystem {
  mesh: THREE.Mesh;
  uniforms: {
    uTime: { value: number };
    uSunDir: { value: THREE.Vector3 };
    uTopColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uCloudOpacity: { value: number };
    uNightFactor: { value: number };
  };
  update: (time: number, sunDir: THREE.Vector3, top: THREE.Color, horizon: THREE.Color, sunCol: THREE.Color, cloudOpacity: number, nightFactor: number) => void;
}

export function createSkyDome(): SkySystem {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.14, 0.9).normalize() },
    uTopColor: { value: new THREE.Color('#1d4e78') },
    uHorizonColor: { value: new THREE.Color('#f7a259') },
    uSunColor: { value: new THREE.Color('#fff2c2') },
    uCloudOpacity: { value: 0.68 },
    uNightFactor: { value: 0.0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunColor;
      uniform float uCloudOpacity;
      uniform float uNightFactor;
      varying vec3 vWorldDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldDir);
        float h = clamp(dir.y, 0.0, 1.0);

        // Smooth zenith-to-horizon atmospheric gradient (safe pow clamp prevents NaN bloom blowout!)
        vec3 sky = mix(uHorizonColor, uTopColor, pow(max(h, 0.0001), 0.52));

        // Mie scattering warm glow around the sun
        float sunAmt = clamp(dot(dir, normalize(uSunDir)), 0.0001, 1.0);
        sky += uSunColor * pow(sunAmt, 6.0) * 0.42;
        sky += uSunColor * pow(sunAmt, 96.0) * 1.15;
        // Crisp glowing solar disc
        float disc = smoothstep(0.9982, 0.9994, sunAmt);
        sky += uSunColor * disc * 2.2;

        // Animated sunlit volumetric-feeling clouds
        if (dir.y > 0.02) {
          vec2 uv = dir.xz / (dir.y + 0.18) * 1.65;
          float c1 = fbm(uv + vec2(uTime * 0.012, uTime * 0.005));
          float c2 = fbm(uv * 2.1 - vec2(uTime * 0.018, -uTime * 0.004));
          float cloudMask = smoothstep(0.46, 0.82, c1 * 0.72 + c2 * 0.34);
          cloudMask *= smoothstep(0.02, 0.22, dir.y);
          vec3 cloudDark = mix(vec3(0.45, 0.42, 0.48), uTopColor * 0.75, 0.45);
          vec3 cloudLit = mix(vec3(1.0, 0.96, 0.9), uSunColor, 0.55) * (0.85 + pow(sunAmt, 4.0) * 0.55);
          vec3 cloudCol = mix(cloudDark, cloudLit, smoothstep(0.25, 0.85, c2 + pow(sunAmt, 3.0) * 0.5));
          sky = mix(sky, cloudCol, cloudMask * uCloudOpacity);
        }

        // Subtle crisp starfield at night
        if (uNightFactor > 0.05 && dir.y > 0.06) {
          vec2 sg = floor(dir.xz / (dir.y + 0.05) * 110.0);
          float star = step(0.994, hash(sg));
          float twinkle = 0.65 + 0.35 * sin(uTime * 3.0 + hash(sg + 4.1) * 20.0);
          sky += vec3(0.88, 0.94, 1.0) * star * twinkle * uNightFactor * smoothstep(0.06, 0.35, dir.y);
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(460, 32, 20), mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    uniforms,
    update(time, sunDir, top, horizon, sunCol, cloudOpacity, nightFactor) {
      uniforms.uTime.value = time;
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uTopColor.value.copy(top);
      uniforms.uHorizonColor.value.copy(horizon);
      uniforms.uSunColor.value.copy(sunCol);
      uniforms.uCloudOpacity.value = cloudOpacity;
      uniforms.uNightFactor.value = nightFactor;
    },
  };
}

/**
 * Custom GLSL animated Ocean Water with rolling waves, Fresnel sky reflection,
 * glittering golden sunset specular path, and gentle shoreline foam!
 */
export interface OceanSystem {
  mesh: THREE.Mesh;
  update: (time: number, sunDir: THREE.Vector3, horizon: THREE.Color, sunCol: THREE.Color, isNight: boolean) => void;
}

export function createOceanWater(): OceanSystem {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.3, 0.16, 0.9).normalize() },
    uSkyColor: { value: new THREE.Color('#f7a259') },
    uSunColor: { value: new THREE.Color('#ffe5a8') },
    uDeepColor: { value: new THREE.Color('#0c4a6e') },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying float vWave;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w = sin(wp.x * 0.08 + uTime * 1.4) * 0.22 + cos(wp.z * 0.11 + uTime * 1.1) * 0.18;
        wp.y += w;
        vWorldPos = wp.xyz;
        vWave = w;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform vec3 uSkyColor;
      uniform vec3 uSunColor;
      uniform vec3 uDeepColor;
      varying vec3 vWorldPos;
      varying float vWave;

      void main() {
        // Multi-directional animated ripple normal approximation
        float nx = cos(vWorldPos.x * 0.28 + uTime * 1.9) * 0.09 + sin(vWorldPos.z * 0.42 - uTime * 1.5) * 0.06;
        float nz = sin(vWorldPos.z * 0.31 + uTime * 1.6) * 0.09 + cos(vWorldPos.x * 0.38 + uTime * 1.2) * 0.06;
        vec3 N = normalize(vec3(nx, 1.0, nz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);
        vec3 H = normalize(L + V);

        float ndv = clamp(dot(N, V), 0.0, 0.9999);
        float ndh = clamp(dot(N, H), 0.0001, 1.0);
        float fresnel = pow(max(1.0 - ndv, 0.0001), 3.2);
        vec3 water = mix(uDeepColor, uSkyColor * 0.85, clamp(fresnel * 1.15, 0.08, 0.92));

        // Sparkling sun path reflection (clamped so HDR never NaNs)
        float spec = pow(ndh, 92.0) * 1.65;
        float specSoft = pow(ndh, 18.0) * 0.32;
        water += uSunColor * (spec + specSoft);

        // Subtle animated shoreline foam near beach (z ≈ 204)
        float shoreDist = vWorldPos.z - 202.0;
        float foam = smoothstep(7.5, 0.0, shoreDist) * (0.5 + 0.5 * sin(uTime * 2.1 + vWorldPos.x * 0.14));
        water = mix(water, vec3(0.95, 0.97, 0.99), clamp(foam * 0.58, 0.0, 0.6));

        gl_FragColor = vec4(water, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(880, 260, 64, 24), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -0.32, 330);

  return {
    mesh,
    update(time, sunDir, horizon, sunCol, isNight) {
      uniforms.uTime.value = time;
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uSkyColor.value.copy(horizon);
      uniforms.uSunColor.value.copy(sunCol);
      uniforms.uDeepColor.value.set(isNight ? '#041221' : '#084c6b');
    },
  };
}

/**
 * Builds realistic curved tropical palm trees with ringed bark trunks,
 * coconuts, and arched alpha-cutout feathery fronds that sway gently in the wind!
 */
export interface PalmManager {
  group: THREE.Group;
  addPalm: (x: number, z: number, height?: number, leanAngle?: number, leanDist?: number) => void;
  updateWind: (time: number) => void;
}

export function createPalmManager(): PalmManager {
  const group = new THREE.Group();
  const crowns: Array<{ crown: THREE.Group; phase: number }> = [];

  const bark = createPalmBarkTex();
  const trunkMat = new THREE.MeshStandardMaterial({
    map: bark.map,
    bumpMap: bark.bumpMap,
    bumpScale: 0.18,
    roughness: 0.88,
  });
  const frondTex = createPalmFrondTex();
  const frondMat = new THREE.MeshStandardMaterial({
    map: frondTex,
    alphaTest: 0.35,
    side: THREE.DoubleSide,
    roughness: 0.65,
  });
  const coconutMat = new THREE.MeshStandardMaterial({ color: '#4d331d', roughness: 0.8 });

  // Build one lush gracefully drooping arched palm frond geometry extending along +Z!
  const frondGeo = new THREE.PlaneGeometry(2.35, 5.2, 4, 10);
  const pos = frondGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    // y runs 0 (stem base at trunk crown) -> 5.2 (drooping outer leaf tip)
    const rawLen = Math.max(0, Math.min(5.2, pos.getY(i) + 2.6));
    const t = rawLen / 5.2;
    // Classic tropical coconut palm parabola: rises cleanly from crown, then arches smoothly downward!
    const zOut = t * 4.85;
    const yArch = Math.sin(t * Math.PI * 0.72) * 1.15 - t * t * 1.65;
    // Slight natural V-fold along leaflet centerline
    const vFold = -Math.abs(x) * (0.14 + t * 0.16);
    pos.setXYZ(i, x, yArch + vFold, zOut);
  }
  frondGeo.computeVertexNormals();

  const coconutGeo = new THREE.SphereGeometry(0.18, 8, 6);

  const addPalm = (x: number, z: number, height = 10.5, leanAngle = Math.random() * Math.PI * 2, leanDist = 1.4) => {
    const palm = new THREE.Group();
    palm.position.set(x, 0, z);

    // Curved segmented trunk via TubeGeometry along CatmullRomCurve3
    const dx = Math.cos(leanAngle) * leanDist;
    const dz = Math.sin(leanAngle) * leanDist;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(dx * 0.25, height * 0.34, dz * 0.25),
      new THREE.Vector3(dx * 0.7, height * 0.68, dz * 0.7),
      new THREE.Vector3(dx, height, dz),
    ]);
    const tubeGeo = new THREE.TubeGeometry(curve, 10, 0.28, 7, false);
    const tp = tubeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tp.count; i++) {
      const py = tp.getY(i);
      const frac = Math.max(0, Math.min(1, py / height));
      const c = curve.getPoint(frac);
      const scale = 1.28 - frac * 0.48;
      tp.setXYZ(
        i,
        c.x + (tp.getX(i) - c.x) * scale,
        py,
        c.z + (tp.getZ(i) - c.z) * scale
      );
    }
    tubeGeo.computeVertexNormals();
    const trunk = new THREE.Mesh(tubeGeo, trunkMat);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    palm.add(trunk);

    // Lush swaying crown with coconuts + 14 layered drooping fronds in 3 natural tiers!
    const crown = new THREE.Group();
    crown.position.set(dx, height - 0.12, dz);

    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2;
      const nut = new THREE.Mesh(coconutGeo, coconutMat);
      nut.position.set(Math.cos(ca) * 0.3, -0.22, Math.sin(ca) * 0.3);
      crown.add(nut);
    }

    const frondCount = 14;
    for (let i = 0; i < frondCount; i++) {
      const a = (i / frondCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
      const tier = i % 3; // 0 = drooping skirt, 1 = sweeping mid, 2 = airy top crest
      const frond = new THREE.Mesh(frondGeo, frondMat);
      frond.rotation.y = a;
      // Rotate around X so lower fronds droop further, top fronds arch gently upward
      frond.rotation.x = tier === 0 ? 0.34 : tier === 1 ? 0.06 : -0.26;
      frond.scale.setScalar(tier === 0 ? 1.08 : tier === 1 ? 1.0 : 0.78);
      frond.castShadow = true;
      crown.add(frond);
    }

    palm.add(crown);
    group.add(palm);
    crowns.push({ crown, phase: Math.random() * Math.PI * 2 });
  };

  return {
    group,
    addPalm,
    updateWind(time: number) {
      for (const item of crowns) {
        item.crown.rotation.z = Math.sin(time * 1.15 + item.phase) * 0.042;
        item.crown.rotation.x = Math.cos(time * 0.85 + item.phase) * 0.032;
      }
    },
  };
}

/** Flyable/Ambient detailed helicopter rig with landing skids, cockpit glass & spinning rotors */
export interface ChopperRig {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Mesh;
  navLight: THREE.Mesh;
  update: (time: number, dt: number) => void;
}

export function createCoastalChopper(color = '#0f172a', accent = '#38bdf8'): ChopperRig {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, metalness: 0.62, clearcoat: 0.9 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.3, metalness: 0.5 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0c233a', roughness: 0.06, metalness: 0.25, clearcoat: 1.0, transparent: true, opacity: 0.7 });
  const metalMat = new THREE.MeshStandardMaterial({ color: '#64748b', metalness: 0.85, roughness: 0.25 });

  // Streamlined fuselage & accent stripe
  const fuse = new THREE.Mesh(new THREE.CapsuleGeometry(0.95, 2.35, 10, 14), bodyMat);
  fuse.rotation.x = Math.PI / 2;
  fuse.castShadow = true;
  group.add(fuse);

  const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.22, 2.6), accentMat);
  stripe.position.set(0, -0.05, 0.15);
  group.add(stripe);

  // Tinted bubble cockpit canopy
  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.92, 16, 12), glassMat);
  canopy.position.set(0, 0.16, -1.12);
  canopy.scale.set(0.92, 0.78, 1.06);
  group.add(canopy);

  // Landing skids & cross-struts
  [-0.95, 0.95].forEach((sx) => {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), metalMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(sx, -1.18, -0.1);
    group.add(skid);
    [-0.85, 0.85].forEach((sz) => {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.65, 0.12), metalMat);
      strut.position.set(sx * 0.82, -0.86, sz);
      strut.rotation.z = sx > 0 ? -0.35 : 0.35;
      group.add(strut);
    });
  });

  // Tail boom & stabilizer fins
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.42, 4.8, 10), bodyMat);
  tail.rotation.x = Math.PI / 2;
  tail.position.set(0, 0.26, 3.35);
  tail.castShadow = true;
  group.add(tail);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.55, 0.95), accentMat);
  fin.position.set(0, 0.78, 5.4);
  group.add(fin);

  const hStab = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.55), bodyMat);
  hStab.position.set(0, 0.28, 4.2);
  group.add(hStab);

  // Rotor mast & spinning 4-blade main rotor
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.55, 10), metalMat);
  mast.position.set(0, 1.02, 0);
  group.add(mast);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 1.28, 0);
  const bladeMat = new THREE.MeshBasicMaterial({ color: '#0f172a', transparent: true, opacity: 0.78 });
  const b1 = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.05, 0.34), bladeMat);
  const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.05, 10.2), bladeMat);
  mainRotor.add(b1, b2);
  group.add(mainRotor);

  const tailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.55, 0.2), bladeMat);
  tailRotor.position.set(0.26, 0.78, 5.45);
  group.add(tailRotor);

  const navLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#ef4444' })
  );
  navLight.position.set(0, 1.58, 5.4);
  group.add(navLight);

  group.scale.setScalar(1.25);

  return {
    group,
    mainRotor,
    tailRotor,
    navLight,
    update(time, dt) {
      mainRotor.rotation.y += dt * 26;
      tailRotor.rotation.x += dt * 32;
      const a = time * 0.095;
      group.position.set(Math.cos(a) * 145, 52 + Math.sin(time * 0.6) * 2.5, 165 + Math.sin(a) * 48);
      group.rotation.y = -a + Math.PI / 2;
      group.rotation.z = 0.08;
      (navLight.material as THREE.MeshBasicMaterial).color.set(Math.floor(time * 2.5) % 2 === 0 ? '#ff3355' : '#450a0a');
    },
  };
}
