import * as THREE from 'three';

function mk(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function tex(c: HTMLCanvasElement, rx = 1, ry = 1): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function createRoadTexture(horizontal = false): THREE.CanvasTexture {
  const [c, ctx] = mk(512, 512);
  ctx.fillStyle = '#363b45';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.07)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  if (!horizontal) {
    ctx.fillRect(10, 0, 10, 512);
    ctx.fillRect(492, 0, 10, 512);
    ctx.fillStyle = '#facc15';
    for (let y = 16; y < 512; y += 96) {
      ctx.fillRect(248, y, 6, 52);
      ctx.fillRect(258, y, 6, 52);
    }
  } else {
    ctx.fillRect(0, 10, 512, 10);
    ctx.fillRect(0, 492, 512, 10);
    ctx.fillStyle = '#facc15';
    for (let x = 16; x < 512; x += 96) {
      ctx.fillRect(x, 248, 52, 6);
      ctx.fillRect(x, 258, 52, 6);
    }
  }
  return tex(c, 1, 1);
}

export function createCrosswalkTex(): THREE.CanvasTexture {
  const [c, ctx] = mk(256, 256);
  ctx.fillStyle = '#363b45';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 20; i < 236; i += 34) {
    ctx.fillRect(i, 12, 18, 42);
    ctx.fillRect(i, 202, 18, 42);
    ctx.fillRect(12, i, 42, 18);
    ctx.fillRect(202, i, 42, 18);
  }
  return tex(c, 1, 1);
}

export function createSidewalkTex(): THREE.CanvasTexture {
  const [c, ctx] = mk(256, 256);
  ctx.fillStyle = '#9aa3b2';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = 'rgba(30,41,59,0.22)';
  ctx.lineWidth = 4;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return tex(c, 4, 4);
}

export function createBuildingFacadeTex(
  baseColor: string,
  kind: 'glass' | 'apt' | 'office',
  isNight = false
): THREE.CanvasTexture {
  const [c, ctx] = mk(256, 512);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 512);

  const cols = kind === 'glass' ? 5 : 4;
  const rows = kind === 'glass' ? 12 : 8;
  const px = kind === 'glass' ? 10 : 14;
  const py = kind === 'glass' ? 8 : 14;
  const ww = (256 - px * (cols + 1)) / cols;
  const wh = (512 - py * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      const x = px + col * (ww + px);
      const y = py + r * (wh + py);
      const lit = Math.random() > 0.42;
      if (isNight) {
        ctx.fillStyle = lit ? (Math.random() > 0.35 ? '#fde68a' : '#7dd3fc') : '#0f172a';
      } else if (kind === 'glass') {
        const g = ctx.createLinearGradient(x, y, x + ww, y + wh);
        g.addColorStop(0, '#bae6fd');
        g.addColorStop(1, '#3b82f6');
        ctx.fillStyle = g;
      } else {
        ctx.fillStyle = lit ? '#7dd3fc' : '#334155';
      }
      ctx.fillRect(x, y, ww, wh);
      ctx.strokeStyle = isNight ? '#1e293b' : 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, ww, wh);
    }
  }
  return tex(c, 1, 1);
}

export function createGrassTex(): THREE.CanvasTexture {
  const [c, ctx] = mk(256, 256);
  ctx.fillStyle = '#3f8f45';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? '#4ca353' : '#357a3a';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 6);
  }
  return tex(c, 6, 6);
}

export function createSignTex(text: string, bg: string, fg: string): THREE.CanvasTexture {
  const [c, ctx] = mk(512, 128);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = fg;
  ctx.font = '800 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 66);
  return tex(c, 1, 1);
}
