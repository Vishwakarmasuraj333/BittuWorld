import * as THREE from 'three';

function mk(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tex(
  c: HTMLCanvasElement,
  rx = 1,
  ry = 1,
  isColor = true
): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

export interface MaterialMapSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/** Deterministic pseudo-random for rich repeatable texture detail */
function hash2(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * High-res realistic asphalt road texture set with aggregate noise, tire wear,
 * subtle patched cracks, wet reflective puddles (via roughnessMap), edge shoulders,
 * and double-yellow center divider.
 */
export function createRoadTextureSet(horizontal = false): MaterialMapSet {
  const S = 1024;
  const [c, ctx] = mk(S, S);
  const [bc, bctx] = mk(S, S);
  const [rc, rctx] = mk(S, S);

  // Base weathered coastal asphalt (warm neutral grey-slate so sunset light shines naturally!)
  ctx.fillStyle = '#5a5f6b';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, S, S);

  // Subtle asphalt aggregate speckles & bump grain
  for (let i = 0; i < 24000; i++) {
    const x = hash2(i * 1.13) * S;
    const y = hash2(i * 2.71) * S;
    const sz = 1 + (hash2(i * 3.17) > 0.85 ? 2 : 0);
    const bright = hash2(i * 4.31) > 0.5;
    ctx.fillStyle = bright ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.09)';
    ctx.fillRect(x, y, sz, sz);
    bctx.fillStyle = bright ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.16)';
    bctx.fillRect(x, y, sz, sz);
  }

  // Realistic darker worn tire tracks along both lanes
  const tirePositions = [0.2, 0.34, 0.66, 0.8];
  tirePositions.forEach((p) => {
    if (!horizontal) {
      const g = ctx.createLinearGradient(p * S - 36, 0, p * S + 36, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, 'rgba(12,14,18,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(p * S - 36, 0, 72, S);

      const rg = rctx.createLinearGradient(p * S - 36, 0, p * S + 36, 0);
      rg.addColorStop(0, 'rgba(200,200,200,0)');
      rg.addColorStop(0.5, 'rgba(95,95,95,0.65)');
      rg.addColorStop(1, 'rgba(200,200,200,0)');
      rctx.fillStyle = rg;
      rctx.fillRect(p * S - 36, 0, 72, S);
    } else {
      const g = ctx.createLinearGradient(0, p * S - 36, 0, p * S + 36);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.5, 'rgba(12,14,18,0.22)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, p * S - 36, S, 72);

      const rg = rctx.createLinearGradient(0, p * S - 36, 0, p * S + 36);
      rg.addColorStop(0, 'rgba(200,200,200,0)');
      rg.addColorStop(0.5, 'rgba(95,95,95,0.65)');
      rg.addColorStop(1, 'rgba(200,200,200,0)');
      rctx.fillStyle = rg;
      rctx.fillRect(0, p * S - 36, S, 72);
    }
  });

  // Subtle realistic hairline cracks
  ctx.strokeStyle = 'rgba(10,12,16,0.45)';
  bctx.strokeStyle = 'rgba(30,30,30,0.65)';
  for (let cIdx = 0; cIdx < 8; cIdx++) {
    let cx = hash2(cIdx * 17.3) * S;
    let cy = hash2(cIdx * 29.7) * S;
    ctx.lineWidth = 1.6;
    bctx.lineWidth = 2.2;
    ctx.beginPath();
    bctx.beginPath();
    ctx.moveTo(cx, cy);
    bctx.moveTo(cx, cy);
    for (let s = 0; s < 10; s++) {
      cx += (hash2(cIdx * 99 + s * 7.1) - 0.5) * 44;
      cy += (hash2(cIdx * 71 + s * 5.3) - 0.5) * 44;
      ctx.lineTo(cx, cy);
      bctx.lineTo(cx, cy);
    }
    ctx.stroke();
    bctx.stroke();
  }

  // Subtle damp/glossy patches for cinematic sunset specular reflections!
  for (let i = 0; i < 6; i++) {
    const px = 140 + hash2(i * 41.2) * (S - 280);
    const py = 120 + hash2(i * 53.7) * (S - 240);
    const pr = 55 + hash2(i * 19.9) * 85;
    const rg = rctx.createRadialGradient(px, py, 8, px, py, pr);
    rg.addColorStop(0, 'rgba(38,38,38,0.85)'); // slick mirror puddle spot
    rg.addColorStop(1, 'rgba(200,200,200,0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(px, py, pr, 0, Math.PI * 2);
    rctx.fill();

    const dg = ctx.createRadialGradient(px, py, 8, px, py, pr);
    dg.addColorStop(0, 'rgba(10,12,18,0.22)');
    dg.addColorStop(1, 'rgba(10,12,18,0)');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp edge lines & double yellow center markings
  if (!horizontal) {
    ctx.fillStyle = 'rgba(241,245,249,0.84)';
    ctx.fillRect(22, 0, 14, S);
    ctx.fillRect(S - 36, 0, 14, S);
    ctx.fillStyle = '#e8b931';
    ctx.fillRect(S / 2 - 14, 0, 10, S);
    ctx.fillRect(S / 2 + 4, 0, 10, S);
    // Slight weathered paint wear
    ctx.fillStyle = 'rgba(45,49,56,0.22)';
    for (let y = 0; y < S; y += 36) {
      if (hash2(y) > 0.55) ctx.fillRect(S / 2 - 15, y, 30, 6);
    }
  } else {
    ctx.fillStyle = 'rgba(241,245,249,0.84)';
    ctx.fillRect(0, 22, S, 14);
    ctx.fillRect(0, S - 36, S, 14);
    ctx.fillStyle = '#e8b931';
    ctx.fillRect(0, S / 2 - 14, S, 10);
    ctx.fillRect(0, S / 2 + 4, S, 10);
    ctx.fillStyle = 'rgba(45,49,56,0.22)';
    for (let x = 0; x < S; x += 36) {
      if (hash2(x) > 0.55) ctx.fillRect(x, S / 2 - 15, 6, 30);
    }
  }

  return {
    map: tex(c, 1, 1, true),
    bumpMap: tex(bc, 1, 1, false),
    roughnessMap: tex(rc, 1, 1, false),
  };
}

export function createRoadTexture(horizontal = false): THREE.CanvasTexture {
  return createRoadTextureSet(horizontal).map;
}

export function createCrosswalkTex(): THREE.CanvasTexture {
  const S = 512;
  const [c, ctx] = mk(S, S);
  // Match road base asphalt (#5a5f6b) seamlessly so intersections never show a dark square patch!
  ctx.fillStyle = '#5a5f6b';
  ctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 9500; i++) {
    ctx.fillStyle = hash2(i * 3.1) > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.085)';
    ctx.fillRect(hash2(i * 1.9) * S, hash2(i * 2.3) * S, 2, 2);
  }
  // Subtle worn sheen across intersection center
  const cg = ctx.createRadialGradient(S / 2, S / 2, 24, S / 2, S / 2, S * 0.42);
  cg.addColorStop(0, 'rgba(20,24,32,0.14)');
  cg.addColorStop(1, 'rgba(20,24,32,0)');
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, S, S);
  // Crisp white crosswalk zebra stripes & subtle edge wear
  ctx.fillStyle = 'rgba(245,248,252,0.92)';
  for (let i = 42; i < S - 42; i += 64) {
    ctx.fillRect(i, 18, 34, 78);
    ctx.fillRect(i, S - 96, 34, 78);
    ctx.fillRect(18, i, 78, 34);
    ctx.fillRect(S - 96, i, 78, 34);
  }
  // Thin painted stop bars just before crosswalks
  ctx.fillStyle = 'rgba(245,248,252,0.68)';
  ctx.fillRect(36, 4, S / 2 - 48, 8);
  ctx.fillRect(S / 2 + 12, S - 12, S / 2 - 48, 8);
  ctx.fillRect(4, S / 2 + 12, 8, S / 2 - 48);
  ctx.fillRect(S - 12, 36, 8, S / 2 - 48);
  return tex(c, 1, 1, true);
}

/** High-detail concrete sidewalk tiles with expansion joints, aggregate wear, and bump/roughness maps */
export function createSidewalkTextureSet(): MaterialMapSet {
  const S = 512;
  const [c, ctx] = mk(S, S);
  const [bc, bctx] = mk(S, S);
  const [rc, rctx] = mk(S, S);

  ctx.fillStyle = '#b4aca1';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, S, S);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, S, S);

  // Subtle tile-to-tile tonal variation (coastal limestone concrete)
  for (let gx = 0; gx < 4; gx++) {
    for (let gy = 0; gy < 4; gy++) {
      const shade = (hash2(gx * 7 + gy * 13) - 0.5) * 18;
      ctx.fillStyle = `rgb(${182 + shade}, ${174 + shade}, ${163 + shade})`;
      ctx.fillRect(gx * 128 + 3, gy * 128 + 3, 122, 122);
      const rShade = 195 + (hash2(gx * 19 + gy * 3) - 0.5) * 45;
      rctx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
      rctx.fillRect(gx * 128 + 3, gy * 128 + 3, 122, 122);
    }
  }

  // Fine sand/concrete grain
  for (let i = 0; i < 12000; i++) {
    const x = hash2(i * 2.13) * S;
    const y = hash2(i * 3.79) * S;
    const light = hash2(i * 5.01) > 0.5;
    ctx.fillStyle = light ? 'rgba(255,250,240,0.06)' : 'rgba(60,50,40,0.06)';
    ctx.fillRect(x, y, 2, 2);
    bctx.fillStyle = light ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)';
    bctx.fillRect(x, y, 2, 2);
  }

  // Subtle coastal damp sheen patches on sidewalks (inspired by golden boardwalk reference!)
  for (let i = 0; i < 4; i++) {
    const px = 80 + hash2(i * 31.1) * 352;
    const py = 80 + hash2(i * 47.2) * 352;
    const rg = rctx.createRadialGradient(px, py, 6, px, py, 75);
    rg.addColorStop(0, 'rgba(72,72,72,0.7)');
    rg.addColorStop(1, 'rgba(200,200,200,0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(px, py, 75, 0, Math.PI * 2);
    rctx.fill();
  }

  // Expansion joint grooves
  ctx.strokeStyle = 'rgba(55,48,42,0.38)';
  ctx.lineWidth = 4;
  bctx.strokeStyle = '#181818';
  bctx.lineWidth = 6;
  for (let i = 0; i <= S; i += 128) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();

    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i, S);
    bctx.stroke();
    bctx.beginPath();
    bctx.moveTo(0, i);
    bctx.lineTo(S, i);
    bctx.stroke();
  }

  return {
    map: tex(c, 5, 5, true),
    bumpMap: tex(bc, 5, 5, false),
    roughnessMap: tex(rc, 5, 5, false),
  };
}

export function createSidewalkTex(): THREE.CanvasTexture {
  return createSidewalkTextureSet().map;
}

/**
 * Detailed architectural building facade textures:
 * - 'artdeco': Miami/tropical pastel hotels with horizontal speed-lines, aqua/coral trim, warm lit windows
 * - 'glass': Reflective curtain-wall skyscraper with mullions, sky reflections, interior blinds
 * - 'apt': Coastal stucco apartment block with balcony bands & shuttered windows
 * - 'office': Modern stone-and-glass commercial plaza
 */
export function createBuildingFacadeTex(
  baseColor: string,
  kind: 'glass' | 'apt' | 'office' | 'artdeco',
  isNight = false,
  trimColor = '#2dd4bf'
): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const W = 512;
  const H = 1024;
  const [c, ctx] = mk(W, H);
  const [ec, ectx] = mk(W, H);

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, W, H);
  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, W, H);

  // Subtle architectural stucco/concrete noise
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = hash2(i * 1.7) > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
    ctx.fillRect(hash2(i * 2.9) * W, hash2(i * 3.3) * H, 2, 2);
  }

  if (kind === 'artdeco') {
    // Classic tropical coastal bands & vertical pilasters
    ctx.fillStyle = trimColor;
    ctx.fillRect(0, 0, W, 24);
    ctx.fillRect(0, H - 150, W, 14);
    ctx.fillRect(14, 24, 16, H);
    ctx.fillRect(W - 30, 24, 16, H);
    for (let y = 80; y < H - 160; y += 116) {
      ctx.fillStyle = trimColor;
      ctx.fillRect(28, y + 84, W - 56, 8);
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.fillRect(28, y + 80, W - 56, 4);
    }
    // Ground-floor warm illuminated shop windows
    for (let col = 0; col < 3; col++) {
      const gx = 36 + col * 150;
      const gy = H - 122;
      const g = ctx.createLinearGradient(gx, gy, gx, gy + 104);
      g.addColorStop(0, '#ffd89b');
      g.addColorStop(1, '#3b2b20');
      ctx.fillStyle = g;
      ctx.fillRect(gx, gy, 128, 104);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.strokeRect(gx, gy, 128, 104);
      ectx.fillStyle = '#d97706';
      ectx.fillRect(gx + 6, gy + 6, 116, 92);
    }
  }

  const cols = kind === 'glass' ? 6 : 4;
  const rows = kind === 'glass' ? 14 : kind === 'artdeco' ? 7 : 9;
  const px = kind === 'glass' ? 12 : 26;
  const py = kind === 'glass' ? 10 : 28;
  const bottomReserve = kind === 'artdeco' ? 170 : 60;
  const availH = H - bottomReserve;
  const ww = (W - px * (cols + 1)) / cols;
  const wh = (availH - py * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = px + col * (ww + px);
      const y = (kind === 'artdeco' ? 34 : 18) + py + r * (wh + py);
      const seed = r * 31 + col * 17 + baseColor.charCodeAt(1);
      const lit = hash2(seed) > (isNight ? 0.42 : 0.62);

      // Subtle window recess shadow
      ctx.fillStyle = 'rgba(0,0,0,0.32)';
      ctx.fillRect(x - 3, y - 3, ww + 6, wh + 8);

      if (kind === 'glass') {
        const g = ctx.createLinearGradient(x, y, x + ww, y + wh);
        if (lit) {
          g.addColorStop(0, '#ffe4b5');
          g.addColorStop(1, '#475569');
        } else {
          g.addColorStop(0, '#60a5fa');
          g.addColorStop(0.55, '#1e3a5f');
          g.addColorStop(1, '#fbbf24');
        }
        ctx.fillStyle = g;
      } else {
        const g = ctx.createLinearGradient(x, y, x, y + wh);
        if (lit) {
          g.addColorStop(0, '#fed7aa');
          g.addColorStop(1, '#7c5328');
        } else {
          g.addColorStop(0, '#3b5875');
          g.addColorStop(1, '#1e293b');
        }
        ctx.fillStyle = g;
      }
      ctx.fillRect(x, y, ww, wh);

      // Interior blinds highlight
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(x, y, ww, wh * 0.25);

      // Emissive warm window glow for dusk & night bloom
      if (lit) {
        ectx.fillStyle = hash2(seed * 3.1) > 0.3 ? '#f59e0b' : '#fde68a';
        ectx.fillRect(x + 2, y + 2, ww - 4, wh - 4);
      }

      // Window frame & central mullion
      ctx.strokeStyle = kind === 'artdeco' ? '#fef3c7' : '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, ww, wh);
      ctx.fillStyle = 'rgba(203,213,225,0.6)';
      ctx.fillRect(x + ww / 2 - 1, y, 2, wh);
    }
  }

  return {
    map: tex(c, 1, 1, true),
    emissiveMap: tex(ec, 1, 1, true),
  };
}

/** Realistic ringed tropical palm trunk bark texture */
export function createPalmBarkTex(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const [c, ctx] = mk(256, 512);
  const [bc, bctx] = mk(256, 512);
  ctx.fillStyle = '#6f5c4a';
  ctx.fillRect(0, 0, 256, 512);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 512);

  for (let y = 0; y < 512; y += 22) {
    const shade = (hash2(y) - 0.5) * 24;
    ctx.fillStyle = `rgb(${108 + shade}, ${88 + shade}, ${70 + shade})`;
    ctx.fillRect(0, y, 256, 16);
    ctx.fillStyle = 'rgba(35,28,22,0.55)';
    ctx.fillRect(0, y + 16, 256, 6);

    bctx.fillStyle = '#d4d4d4';
    bctx.fillRect(0, y + 4, 256, 10);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, y + 16, 256, 6);
  }
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = hash2(i * 4.3) > 0.5 ? 'rgba(255,240,210,0.06)' : 'rgba(20,14,10,0.08)';
    ctx.fillRect(hash2(i * 1.7) * 256, hash2(i * 2.9) * 512, 2, 12);
  }
  return {
    map: tex(c, 1, 2, true),
    bumpMap: tex(bc, 1, 2, false),
  };
}

/** Realistic alpha-cutout feathery palm frond texture */
export function createPalmFrondTex(): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const [c, ctx] = mk(W, H);
  ctx.clearRect(0, 0, W, H);

  // Central stem (rachis)
  const stemGrad = ctx.createLinearGradient(0, H, 0, 0);
  stemGrad.addColorStop(0, '#6b7e37');
  stemGrad.addColorStop(1, '#3d6321');
  ctx.fillStyle = stemGrad;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 6, H);
  ctx.lineTo(W / 2 + 6, H);
  ctx.lineTo(W / 2 + 1.5, 16);
  ctx.lineTo(W / 2 - 1.5, 16);
  ctx.closePath();
  ctx.fill();

  // Individual sweeping leaflets on left and right
  const count = 28;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1); // 0 bottom -> 1 tip
    const y = H - 20 - t * (H - 42);
    const len = Math.sin(Math.pow(t, 0.72) * Math.PI) * 116 + 10;
    const droop = 18 + (1 - t) * 26;
    [-1, 1].forEach((side) => {
      const hueShift = (hash2(i * 11 + side) - 0.5) * 14;
      const g = ctx.createLinearGradient(W / 2, y, W / 2 + side * len, y - droop);
      g.addColorStop(0, `rgb(${62 + hueShift}, ${106 + hueShift}, ${38 + hueShift})`);
      g.addColorStop(0.7, `rgb(${44 + hueShift}, ${88 + hueShift}, ${30 + hueShift})`);
      g.addColorStop(1, `rgb(${84 + hueShift}, ${112 + hueShift}, ${42 + hueShift})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(W / 2, y + 4);
      ctx.quadraticCurveTo(
        W / 2 + side * len * 0.55,
        y - droop * 0.85 - 8,
        W / 2 + side * len,
        y - droop * 0.4
      );
      ctx.quadraticCurveTo(
        W / 2 + side * len * 0.55,
        y - droop * 0.4 + 6,
        W / 2,
        y - 4
      );
      ctx.closePath();
      ctx.fill();
    });
  }

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Realistic soft radial headlight / streetlamp lens flare sprite */
export function createGlowSpriteTex(inner = '#fffbeb', outer = '#f59e0b'): THREE.CanvasTexture {
  const S = 128;
  const [c, ctx] = mk(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.28, outer);
  g.addColorStop(0.65, 'rgba(255,190,90,0.16)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Hawaiian palm-leaf shirt pattern texture for the protagonist */
export function createHawaiianShirtTex(base = '#0f766e', leaf = '#14b8a6', accent = '#fde68a'): THREE.CanvasTexture {
  const [c, ctx] = mk(256, 256);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 24; i++) {
    const x = hash2(i * 13.7) * 256;
    const y = hash2(i * 23.1) * 256;
    const rot = hash2(i * 7.3) * Math.PI * 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = i % 3 === 0 ? accent : leaf;
    ctx.globalAlpha = 0.55;
    for (let f = -2; f <= 2; f++) {
      ctx.beginPath();
      ctx.ellipse(f * 6, 0, 4, 16, f * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.globalAlpha = 1;
  return tex(c, 1, 1, true);
}

/** Crisp vehicle license plate texture */
export function createPlateTex(text = 'SUN 402'): THREE.CanvasTexture {
  const [c, ctx] = mk(256, 96);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 96);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 256, 18);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(0, 78, 256, 18);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 90);
  ctx.fillStyle = '#0f172a';
  ctx.font = '900 44px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 50);
  return tex(c, 1, 1, true);
}

export function createGrassTex(): THREE.CanvasTexture {
  const [c, ctx] = mk(512, 512);
  ctx.fillStyle = '#3a7d39';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = hash2(i * 3.1) > 0.45 ? '#4c9443' : '#2d662d';
    ctx.fillRect(hash2(i * 1.9) * 512, hash2(i * 2.7) * 512, 3, 7);
  }
  return tex(c, 7, 7, true);
}

export function createSignTex(text: string, bg: string, fg: string, glowBorder = false): THREE.CanvasTexture {
  const [c, ctx] = mk(512, 128);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = glowBorder ? '#38bdf8' : fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fg;
  ctx.font = '800 50px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  return tex(c, 1, 1, true);
}

/** Soft ground-projected headlight light pool gradient (replaces ugly opaque grey cones!) */
export function createHeadlightPoolTex(): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const [c, ctx] = mk(W, H);
  ctx.clearRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H * 0.92, 6, W / 2, H * 0.45, H * 0.52);
  g.addColorStop(0, 'rgba(255, 248, 220, 0.72)');
  g.addColorStop(0.32, 'rgba(255, 234, 180, 0.34)');
  g.addColorStop(0.7, 'rgba(255, 210, 140, 0.08)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  // Soft fan triangle mask
  ctx.beginPath();
  ctx.moveTo(W * 0.36, H);
  ctx.lineTo(W * 0.64, H);
  ctx.lineTo(W, 0);
  ctx.lineTo(0, 0);
  ctx.closePath();
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Realistic sandy beach texture with subtle wind ripples */
export function createSandTex(): THREE.CanvasTexture {
  const [c, ctx] = mk(512, 512);
  ctx.fillStyle = '#dfc190';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 16) {
    ctx.fillStyle = 'rgba(180,140,85,0.12)';
    ctx.fillRect(0, y, 512, 6);
  }
  for (let i = 0; i < 12000; i++) {
    ctx.fillStyle = hash2(i * 2.1) > 0.5 ? 'rgba(255,244,214,0.12)' : 'rgba(140,105,60,0.09)';
    ctx.fillRect(hash2(i * 1.3) * 512, hash2(i * 3.7) * 512, 2, 2);
  }
  return tex(c, 12, 4, true);
}
