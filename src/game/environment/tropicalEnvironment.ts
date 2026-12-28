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
    uDayFactor: { value: number };
  };
  update: (time: number, sunDir: THREE.Vector3, top: THREE.Color, horizon: THREE.Color, sunCol: THREE.Color, cloudOpacity: number, nightFactor: number, dayFactor?: number) => void;
}

export function createSkyDome(): SkySystem {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.4, 0.14, 0.9).normalize() },
    uTopColor: { value: new THREE.Color('#0f6fde') },
    uHorizonColor: { value: new THREE.Color('#bae6fd') },
    uSunColor: { value: new THREE.Color('#fff6e0') },
    uCloudOpacity: { value: 0.56 },
    uNightFactor: { value: 0.0 },
    uDayFactor: { value: 1.0 },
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
      uniform float uDayFactor;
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
        float gradExp = mix(0.52, 0.44, uDayFactor);
        vec3 sky = mix(uHorizonColor, uTopColor, pow(max(h, 0.0001), gradExp));
        // Subtle crisp coastal horizon atmospheric glow in daylight
        sky += vec3(0.18, 0.28, 0.36) * exp(-h * 9.0) * 0.28 * uDayFactor;

        // Mie scattering warm glow around the sun
        float sunAmt = clamp(dot(dir, normalize(uSunDir)), 0.0001, 1.0);
        sky += uSunColor * pow(sunAmt, 6.0) * mix(0.42, 0.26, uDayFactor);
        sky += uSunColor * pow(sunAmt, 96.0) * mix(1.15, 0.85, uDayFactor);
        // Crisp glowing solar disc
        float disc = smoothstep(0.9982, 0.9994, sunAmt);
        sky += uSunColor * disc * mix(2.2, 1.85, uDayFactor);

        // Animated sunlit volumetric-feeling cumulus clouds (crisp bright white in daylight, warm golden at sunset!)
        if (dir.y > 0.02) {
          vec2 uv = dir.xz / (dir.y + 0.18) * 1.65;
          float c1 = fbm(uv + vec2(uTime * 0.014, uTime * 0.005));
          float c2 = fbm(uv * 2.1 - vec2(uTime * 0.020, -uTime * 0.004));
          float cloudMask = smoothstep(mix(0.46, 0.52, uDayFactor), 0.84, c1 * 0.72 + c2 * 0.34);
          cloudMask *= smoothstep(0.02, 0.20, dir.y);
          vec3 sunsetShadow = mix(vec3(0.45, 0.42, 0.48), uTopColor * 0.75, 0.45);
          vec3 dayShadow = vec3(0.68, 0.78, 0.91);
          vec3 cloudDark = mix(sunsetShadow, dayShadow, uDayFactor);
          vec3 cloudLit = mix(vec3(1.0, 0.97, 0.92), uSunColor, mix(0.55, 0.18, uDayFactor)) * (0.94 + pow(sunAmt, 4.0) * 0.38);
          vec3 cloudCol = mix(cloudDark, cloudLit, smoothstep(0.22, 0.80, c2 + pow(sunAmt, 3.0) * 0.35));
          sky = mix(sky, cloudCol, cloudMask * uCloudOpacity);
        }

        // Subtle crisp starfield, glowing Moon disc & emerald Aurora Borealis ribbon at night!
        if (uNightFactor > 0.05 && dir.y > 0.04) {
          vec2 sg = floor(dir.xz / (dir.y + 0.05) * 110.0);
          float star = step(0.994, hash(sg));
          float twinkle = 0.65 + 0.35 * sin(uTime * 3.0 + hash(sg + 4.1) * 20.0);
          sky += vec3(0.88, 0.94, 1.0) * star * twinkle * uNightFactor * smoothstep(0.06, 0.35, dir.y);
          vec3 moonDir = normalize(vec3(-0.35, 0.42, -0.84));
          float mAmt = clamp(dot(dir, moonDir), 0.0001, 1.0);
          sky += vec3(0.75, 0.86, 1.0) * pow(mAmt, 14.0) * 0.35 * uNightFactor;
          sky += vec3(0.96, 0.98, 1.0) * smoothstep(0.9985, 0.9993, mAmt) * 1.45 * uNightFactor;

          // Undulating emerald-cyan-teal Aurora Borealis sky ribbon
          vec2 auv = dir.xz / (dir.y + 0.28);
          float wave = sin(auv.x * 1.85 + uTime * 0.22) * 0.38 + cos(auv.x * 0.9 - uTime * 0.14) * 0.22;
          float band = exp(-pow(abs(auv.y - wave - 0.15) * 2.9, 2.0));
          float curtain = 0.55 + 0.45 * sin(auv.x * 9.5 + uTime * 0.55);
          float auroraMask = band * curtain * smoothstep(0.08, 0.32, dir.y) * smoothstep(0.95, 0.45, dir.y) * uNightFactor;
          vec3 auroraCol = mix(vec3(0.05, 0.95, 0.62), vec3(0.18, 0.72, 1.0), smoothstep(0.15, 0.65, dir.y));
          sky += auroraCol * auroraMask * 0.62;
        }

        gl_FragColor = vec4(sky, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(680, 32, 20), mat);
  mesh.frustumCulled = false;

  return {
    mesh,
    uniforms,
    update(time, sunDir, top, horizon, sunCol, cloudOpacity, nightFactor, dayFactor = 0.5) {
      uniforms.uTime.value = time;
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uTopColor.value.copy(top);
      uniforms.uHorizonColor.value.copy(horizon);
      uniforms.uSunColor.value.copy(sunCol);
      uniforms.uCloudOpacity.value = cloudOpacity;
      uniforms.uNightFactor.value = nightFactor;
      uniforms.uDayFactor.value = dayFactor;
    },
  };
}

/**
 * Custom GLSL animated Ocean Water with rolling waves, Fresnel sky reflection,
 * glittering golden sunset specular path, and gentle shoreline foam!
 */
export interface OceanSystem {
  mesh: THREE.Mesh;
  update: (time: number, sunDir: THREE.Vector3, horizon: THREE.Color, sunCol: THREE.Color, isNight: boolean, dayFactor?: number) => void;
}

export function createOceanWater(): OceanSystem {
  const uniforms = {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.3, 0.16, 0.9).normalize() },
    uSkyColor: { value: new THREE.Color('#bae6fd') },
    uSunColor: { value: new THREE.Color('#fff6e0') },
    uDeepColor: { value: new THREE.Color('#0284c7') },
    uShallowColor: { value: new THREE.Color('#22d3ee') },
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
      uniform vec3 uShallowColor;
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

        float shoreDist = vWorldPos.z - 202.0;
        float shallowMask = smoothstep(42.0, 2.0, shoreDist);
        vec3 baseWater = mix(uDeepColor, uShallowColor, shallowMask * 0.65);

        float ndv = clamp(dot(N, V), 0.0, 0.9999);
        float ndh = clamp(dot(N, H), 0.0001, 1.0);
        float fresnel = pow(max(1.0 - ndv, 0.0001), 3.2);
        vec3 water = mix(baseWater, uSkyColor * 0.88, clamp(fresnel * 1.05, 0.08, 0.86));

        // Sparkling sun path reflection (clamped so HDR never NaNs)
        float spec = pow(ndh, 96.0) * 1.55;
        float specSoft = pow(ndh, 20.0) * 0.28;
        water += uSunColor * (spec + specSoft);

        // Animated turquoise crest & crisp shoreline surf foam near beach (z ≈ 204)
        float foam = smoothstep(8.2, 0.0, shoreDist) * (0.55 + 0.45 * sin(uTime * 2.2 + vWorldPos.x * 0.14));
        water = mix(water, vec3(0.96, 0.98, 1.0), clamp(foam * 0.68, 0.0, 0.72));

        gl_FragColor = vec4(water, 1.0);
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(880, 260, 64, 24), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, -0.32, 330);

  return {
    mesh,
    update(time, sunDir, horizon, sunCol, isNight, dayFactor = 0.5) {
      uniforms.uTime.value = time;
      uniforms.uSunDir.value.copy(sunDir).normalize();
      uniforms.uSkyColor.value.copy(horizon);
      uniforms.uSunColor.value.copy(sunCol);
      if (isNight) {
        uniforms.uDeepColor.value.set('#041221');
        uniforms.uShallowColor.value.set('#0a324d');
      } else {
        uniforms.uDeepColor.value.set('#084c6b').lerp(new THREE.Color('#0369a1'), dayFactor);
        uniforms.uShallowColor.value.set('#0e7490').lerp(new THREE.Color('#22d3ee'), dayFactor);
      }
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

/** Natural atmospheric double rainbow arc that softly fades in after rainfall under sunlight */
export interface RainbowSystem {
  group: THREE.Group;
  setOpacity: (opacity: number) => void;
}

export function createRainbowArc(): RainbowSystem {
  const group = new THREE.Group();
  const makeArc = (innerR: number, outerR: number, reverse = false) => {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uOpacity: { value: 0 },
        uInner: { value: innerR },
        uOuter: { value: outerR },
        uReverse: { value: reverse ? 1.0 : 0.0 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vLocal;
        void main() {
          vLocal = position.xy;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uOpacity;
        uniform float uInner;
        uniform float uOuter;
        uniform float uReverse;
        varying vec2 vLocal;

        vec3 spectrum(float t) {
          // True smooth natural ROYGBIV rainbow (violet -> indigo -> blue -> cyan -> green -> yellow -> orange -> red)
          vec3 v = vec3(0.56, 0.24, 0.96);
          vec3 b = vec3(0.18, 0.48, 0.98);
          vec3 c = vec3(0.12, 0.85, 0.95);
          vec3 g = vec3(0.20, 0.90, 0.36);
          vec3 y = vec3(1.00, 0.92, 0.16);
          vec3 o = vec3(1.00, 0.54, 0.08);
          vec3 r = vec3(0.98, 0.18, 0.22);
          if (t < 0.17) return mix(v, b, t / 0.17);
          if (t < 0.34) return mix(b, c, (t - 0.17) / 0.17);
          if (t < 0.52) return mix(c, g, (t - 0.34) / 0.18);
          if (t < 0.68) return mix(g, y, (t - 0.52) / 0.16);
          if (t < 0.84) return mix(y, o, (t - 0.68) / 0.16);
          return mix(o, r, (t - 0.84) / 0.16);
        }

        void main() {
          float rad = length(vLocal);
          float t = clamp((rad - uInner) / max(0.001, uOuter - uInner), 0.0, 1.0);
          float colorT = uReverse > 0.5 ? 1.0 - t : t;
          vec3 col = spectrum(colorT);
          // Soft natural feathered inner & outer edges + atmospheric horizon fade
          float edge = smoothstep(0.0, 0.22, t) * smoothstep(1.0, 0.78, t);
          float heightFade = smoothstep(-2.0, 48.0, vLocal.y);
          gl_FragColor = vec4(col, edge * heightFade * uOpacity);
        }
      `,
    });
    const mesh = new THREE.Mesh(new THREE.RingGeometry(innerR, outerR, 96, 2, 0, Math.PI), mat);
    return { mesh, mat };
  };

  // Concentric vivid primary rainbow + soft outer secondary inverted rainbow arching over coastal sky & ocean!
  const primary = makeArc(148, 178, false);
  const secondary = makeArc(192, 212, true);
  group.add(primary.mesh, secondary.mesh);
  // Placed right across Sunset Boulevard / Ocean vista so both Main Menu & gameplay showcase it beautifully!
  group.position.set(165, -26, 175);
  group.rotation.y = -Math.PI * 0.42;
  group.visible = false;

  return {
    group,
    setOpacity(opacity: number) {
      const o = Math.max(0, Math.min(0.62, opacity));
      group.visible = o > 0.01;
      primary.mat.uniforms.uOpacity.value = o;
      secondary.mat.uniforms.uOpacity.value = o * 0.42;
    },
  };
}

/** Ambient/Flyable detailed helicopter rig with landing skids, cockpit glass & spinning rotors */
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

/**
 * Multi-Species Realistic Tree System:
 *  - Pink Sakura Cherry Blossom trees (curved bark trunk, spreading branches, multi-shade blossom canopy + drifting petals!)
 *  - Tiered Evergreen Pines with optional colorful twinkling fairy lights & golden star topper!
 *  - Branching Shade Oaks & Golden Autumn Maples (layered organic foliage clusters, never lollipop spheres!)
 */
export interface DiverseTreeManager {
  group: THREE.Group;
  addSakura: (x: number, z: number, scale?: number) => void;
  addPine: (x: number, z: number, scale?: number, withLights?: boolean) => void;
  addLeafTree: (x: number, z: number, kind: 'oak' | 'maple', scale?: number) => void;
  update: (time: number, dt: number, nightGlow: number) => void;
}

export function createDiverseTreeManager(): DiverseTreeManager {
  const group = new THREE.Group();
  const swayingCrowns: Array<{ obj: THREE.Object3D; phase: number; amp: number }> = [];
  const fairyBulbs: Array<{ mat: THREE.MeshBasicMaterial; base: THREE.Color; phase: number }> = [];

  const bark = createPalmBarkTex();
  const darkBarkMat = new THREE.MeshStandardMaterial({
    color: '#4a3528',
    bumpMap: bark.bumpMap,
    bumpScale: 0.22,
    roughness: 0.94,
  });
  const oakBarkMat = new THREE.MeshStandardMaterial({
    color: '#5c4030',
    bumpMap: bark.bumpMap,
    bumpScale: 0.16,
    roughness: 0.9,
  });
  const sakuraMats = [
    new THREE.MeshStandardMaterial({ color: '#ec4899', roughness: 0.68 }),
    new THREE.MeshStandardMaterial({ color: '#f472b6', roughness: 0.64 }),
    new THREE.MeshStandardMaterial({ color: '#fb7185', roughness: 0.66 }),
    new THREE.MeshStandardMaterial({ color: '#fda4af', roughness: 0.6 }),
    new THREE.MeshStandardMaterial({ color: '#fce7f3', roughness: 0.58 }),
  ];
  const pineMats = [
    new THREE.MeshStandardMaterial({ color: '#0d3b26', roughness: 0.85 }),
    new THREE.MeshStandardMaterial({ color: '#14532d', roughness: 0.82 }),
    new THREE.MeshStandardMaterial({ color: '#166534', roughness: 0.8 }),
  ];
  const oakMats = [
    new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.78 }),
    new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.74 }),
    new THREE.MeshStandardMaterial({ color: '#4d7c0f', roughness: 0.78 }),
  ];
  const mapleMats = [
    new THREE.MeshStandardMaterial({ color: '#d97706', roughness: 0.74 }),
    new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.7 }),
    new THREE.MeshStandardMaterial({ color: '#ea580c', roughness: 0.76 }),
  ];

  const puffGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const pineConeGeo = new THREE.ConeGeometry(1.0, 1.0, 9);
  const bulbGeo = new THREE.SphereGeometry(0.12, 6, 5);
  const fairyPalette = ['#fde047', '#38bdf8', '#f472b6', '#34d399', '#fb923c', '#ffffff'];

  const addSakura = (x: number, z: number, scale = 1.0) => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.72, 1.1, 8), darkBarkMat);
    base.position.y = 0.55;
    base.castShadow = true;
    tree.add(base);

    const mainTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.8, 8), darkBarkMat);
    mainTrunk.position.set(0.08, 2.2, 0);
    mainTrunk.rotation.z = -0.06;
    mainTrunk.castShadow = true;
    tree.add(mainTrunk);

    const crown = new THREE.Group();
    crown.position.set(0.1, 3.2, 0);

    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2 + Math.random() * 0.4;
      const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 2.8, 7), darkBarkMat);
      limb.position.set(Math.cos(a) * 1.15, 1.05, Math.sin(a) * 1.15);
      limb.rotation.z = -Math.cos(a) * 0.68;
      limb.rotation.x = Math.sin(a) * 0.68;
      limb.castShadow = true;
      crown.add(limb);

      for (let p = 0; p < 3; p++) {
        const pa = a + (p - 1) * 0.52;
        const rad = 1.6 + Math.random() * 1.15;
        const puff = new THREE.Mesh(puffGeo, sakuraMats[(b + p) % sakuraMats.length]);
        puff.position.set(Math.cos(pa) * rad, 1.65 + (Math.random() - 0.3) * 0.9, Math.sin(pa) * rad);
        const sx = 1.15 + Math.random() * 0.55;
        puff.scale.set(sx, sx * (0.62 + Math.random() * 0.2), sx * 0.95);
        puff.castShadow = true;
        crown.add(puff);
      }
    }

    for (let c = 0; c < 4; c++) {
      const ca = (c / 4) * Math.PI * 2 + 0.3;
      const cap = new THREE.Mesh(puffGeo, sakuraMats[(c + 2) % sakuraMats.length]);
      cap.position.set(Math.cos(ca) * 0.85, 2.55 + Math.random() * 0.45, Math.sin(ca) * 0.85);
      cap.scale.set(1.55, 0.92, 1.45);
      cap.castShadow = true;
      crown.add(cap);
    }

    tree.add(crown);
    group.add(tree);
    swayingCrowns.push({ obj: crown, phase: Math.random() * Math.PI * 2, amp: 0.028 });
  };

  const addPine = (x: number, z: number, scale = 1.0, withLights = false) => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 3.2, 8), darkBarkMat);
    trunk.position.y = 1.6;
    trunk.castShadow = true;
    tree.add(trunk);

    const foliage = new THREE.Group();
    const tiers = 5;
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1);
      const radius = 3.2 - frac * 1.95;
      const height = 2.6 - frac * 0.65;
      const y = 2.4 + t * 1.48;
      const cone = new THREE.Mesh(pineConeGeo, pineMats[t % pineMats.length]);
      cone.position.y = y;
      cone.scale.set(radius, height, radius);
      cone.rotation.y = t * 0.55;
      cone.castShadow = true;
      cone.receiveShadow = true;
      foliage.add(cone);

      if (withLights && t < tiers - 1) {
        const bulbCount = 10 - t * 2;
        for (let b = 0; b < bulbCount; b++) {
          const ba = (b / bulbCount) * Math.PI * 2 + t * 0.4;
          const colHex = fairyPalette[(b + t * 2) % fairyPalette.length];
          const mat = new THREE.MeshBasicMaterial({ color: colHex });
          const bulb = new THREE.Mesh(bulbGeo, mat);
          bulb.position.set(Math.cos(ba) * (radius * 0.88), y - height * 0.34, Math.sin(ba) * (radius * 0.88));
          foliage.add(bulb);
          fairyBulbs.push({ mat, base: new THREE.Color(colHex), phase: Math.random() * Math.PI * 2 });
        }
      }
    }

    if (withLights) {
      const starMat = new THREE.MeshBasicMaterial({ color: '#fef08a' });
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), starMat);
      star.position.y = 9.55;
      foliage.add(star);
      fairyBulbs.push({ mat: starMat, base: new THREE.Color('#fef08a'), phase: 0 });
    }

    tree.add(foliage);
    group.add(tree);
    swayingCrowns.push({ obj: foliage, phase: Math.random() * Math.PI * 2, amp: 0.014 });
  };

  const addLeafTree = (x: number, z: number, kind: 'oak' | 'maple', scale = 1.0) => {
    const tree = new THREE.Group();
    tree.position.set(x, 0, z);
    tree.scale.setScalar(scale);

    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.46, 3.0, 8), oakBarkMat);
    trunk.position.y = 1.5;
    trunk.castShadow = true;
    tree.add(trunk);

    const crown = new THREE.Group();
    crown.position.y = 3.2;
    const mats = kind === 'maple' ? mapleMats : oakMats;

    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.3;
      const dist = i === 0 ? 0 : 1.05 + Math.random() * 0.5;
      const puff = new THREE.Mesh(puffGeo, mats[i % mats.length]);
      puff.position.set(Math.cos(a) * dist, (i === 0 ? 1.85 : 0.9 + Math.random() * 0.65), Math.sin(a) * dist);
      const sz = i === 0 ? 1.55 : 1.15 + Math.random() * 0.35;
      puff.scale.set(sz, sz * 0.78, sz);
      puff.castShadow = true;
      crown.add(puff);
    }

    tree.add(crown);
    group.add(tree);
    swayingCrowns.push({ obj: crown, phase: Math.random() * Math.PI * 2, amp: 0.022 });
  };

  const petalCount = 120;
  const petalPos = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    const inPark = i < 80;
    petalPos[i * 3] = inPark ? (Math.random() - 0.5) * 68 : (Math.random() - 0.5) * 140;
    petalPos[i * 3 + 1] = 1.2 + Math.random() * 11;
    petalPos[i * 3 + 2] = inPark ? (Math.random() - 0.5) * 68 : 118 + Math.random() * 26;
  }
  const petalGeo = new THREE.BufferGeometry();
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalPos, 3));
  const petalMat = new THREE.PointsMaterial({
    color: '#fda4af',
    size: 0.44,
    transparent: true,
    opacity: 0.88,
  });
  const petals = new THREE.Points(petalGeo, petalMat);
  group.add(petals);

  return {
    group,
    addSakura,
    addPine,
    addLeafTree,
    update(time, dt, nightGlow) {
      for (const s of swayingCrowns) {
        s.obj.rotation.z = Math.sin(time * 1.1 + s.phase) * s.amp;
        s.obj.rotation.x = Math.cos(time * 0.85 + s.phase) * (s.amp * 0.7);
      }
      const glowMult = 0.6 + nightGlow * 1.1;
      for (const b of fairyBulbs) {
        const pulse = 0.66 + 0.34 * Math.sin(time * 3.4 + b.phase);
        b.mat.color.copy(b.base).multiplyScalar(pulse * glowMult);
      }
      const attr = petalGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < petalCount; i++) {
        let px = attr.getX(i) + Math.sin(time * 0.9 + i) * dt * 0.65;
        let py = attr.getY(i) - dt * (0.55 + (i % 3) * 0.22);
        if (py < 0.35) py = 10.5 + (i % 4) * 0.8;
        if (px > 75) px = -75;
        attr.setXY(i, px, py);
      }
      attr.needsUpdate = true;
    },
  };
}
