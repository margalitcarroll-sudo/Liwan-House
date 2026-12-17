import * as THREE from 'three';
import { StoneFinish } from '../types/liwan';

function configureColorTexture(canvas: HTMLCanvasElement, anisotropy: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(canvas: HTMLCanvasElement, anisotropy: number, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  // Data maps (bump/roughness) remain in linear space (NoColorSpace)
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface StoneTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

export function createStoneTextureSet(finish: StoneFinish, anisotropy: number): StoneTextureSet {
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = 512;
  colorCanvas.height = 512;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = 512;
  bumpCanvas.height = 512;
  const bctx = bumpCanvas.getContext('2d')!;

  // Deep recessed lime mortar joints
  ctx.fillStyle = finish === 'ablaq' ? '#A79E91' : finish === 'galilee' ? '#BDB29C' : '#B9AA8E';
  ctx.fillRect(0, 0, 512, 512);

  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, 512, 512);

  const rows = 8;
  const rowH = 512 / rows;

  for (let r = 0; r < rows; r++) {
    const isDarkAblaq = finish === 'ablaq' && r % 2 === 1;
    const cols = 4;
    const offset = (r % 2) * 64;
    const blockW = 512 / cols;

    for (let c = -1; c <= cols; c++) {
      const x = c * blockW + offset;
      const y = r * rowH;
      const w = blockW - 5;
      const h = rowH - 5;

      let baseR = 221;
      let baseG = 200;
      let baseB = 162;

      if (finish === 'galilee') {
        baseR = 230;
        baseG = 222;
        baseB = 204;
      } else if (finish === 'ablaq') {
        if (isDarkAblaq) {
          baseR = 58;
          baseG = 56;
          baseB = 55;
        } else {
          baseR = 235;
          baseG = 225;
          baseB = 204;
        }
      }

      const jitter = ((r * 17 + c * 11) % 19) - 9;
      const warmTint = ((r * 5 + c * 13) % 9) - 4;
      ctx.fillStyle = `rgb(${baseR + jitter}, ${baseG + jitter - warmTint}, ${baseB + jitter - warmTint * 2})`;
      ctx.fillRect(x + 2.5, y + 2.5, w, h);

      // Raised stone face in bump map
      const bumpVal = 175 + (((r * 13 + c * 7) % 30) - 15);
      bctx.fillStyle = `rgb(${bumpVal}, ${bumpVal}, ${bumpVal})`;
      bctx.fillRect(x + 3.5, y + 3.5, w - 2, h - 2);

      // Chiseled margin + rough tubzeh bossing inside stone face
      ctx.strokeStyle = isDarkAblaq ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 4, y + 4, w - 3, h - 3);

      ctx.strokeStyle = 'rgba(40,30,18,0.12)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 8, y + 8, w - 11, h - 11);

      bctx.fillStyle = 'rgb(225, 225, 225)';
      bctx.fillRect(x + 9, y + 9, w - 13, h - 13);

      // Fine mineral pitting & chisel marks
      for (let i = 0; i < 42; i++) {
        const px = x + 7 + ((i * 37 + r * 19 + c * 7) % Math.max(8, w - 14));
        const py = y + 7 + ((i * 23 + c * 11 + r * 5) % Math.max(8, h - 14));
        ctx.fillStyle = i % 3 === 0
          ? (isDarkAblaq ? 'rgba(255,255,255,0.05)' : 'rgba(55,40,22,0.06)')
          : 'rgba(255,255,255,0.04)';
        ctx.fillRect(px, py, 3, 2);

        bctx.fillStyle = i % 2 === 0 ? 'rgb(145,145,145)' : 'rgb(245,245,245)';
        bctx.fillRect(px, py, 2, 2);
      }
    }
  }

  return {
    map: configureColorTexture(colorCanvas, anisotropy, 2.5, 2),
    bumpMap: configureDataTexture(bumpCanvas, anisotropy, 2.5, 2),
  };
}

export function createPlasterTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#F2EDE3';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1200; i++) {
    const x = (i * 73) % 256;
    const y = (i * 137) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(180,168,148,0.07)' : 'rgba(255,255,255,0.14)';
    ctx.fillRect(x, y, 5, 3);
  }
  return configureColorTexture(canvas, anisotropy, 2, 2);
}

export function createBaladiTileTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const tiles = 4;
  const size = 512 / tiles;

  for (let ty = 0; ty < tiles; ty++) {
    for (let tx = 0; tx < tiles; tx++) {
      const ox = tx * size;
      const oy = ty * size;
      ctx.fillStyle = '#F1EBE0';
      ctx.fillRect(ox, oy, size, size);

      ctx.strokeStyle = '#1E3A5F';
      ctx.lineWidth = 4;
      ctx.strokeRect(ox + 4, oy + 4, size - 8, size - 8);

      ctx.fillStyle = '#B87D3B';
      const corners = [
        [ox, oy],
        [ox + size, oy],
        [ox, oy + size],
        [ox + size, oy + size],
      ];
      corners.forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, size * 0.16, 0, Math.PI * 2);
        ctx.fill();
      });

      const cx = ox + size / 2;
      const cy = oy + size / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#244A73';
      ctx.fillRect(-size * 0.2, -size * 0.2, size * 0.4, size * 0.4);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = '#33658A';
      ctx.fillRect(-size * 0.2, -size * 0.2, size * 0.4, size * 0.4);
      ctx.restore();

      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.09, 0, Math.PI * 2);
      ctx.fillStyle = '#C98A42';
      ctx.fill();

      // Hairline grout
      ctx.strokeStyle = 'rgba(70,60,48,0.35)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(ox, oy, size, size);
    }
  }

  return configureColorTexture(canvas, anisotropy, 4, 4);
}

export function createRugTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#7E2424';
  ctx.fillRect(0, 0, 512, 512);

  // Outer woven borders
  ctx.strokeStyle = '#D9B882';
  ctx.lineWidth = 16;
  ctx.strokeRect(24, 24, 464, 464);

  ctx.strokeStyle = '#1E3A5F';
  ctx.lineWidth = 10;
  ctx.strokeRect(48, 48, 416, 416);

  // Geometric central diamond medallions
  [170, 342].forEach((cy) => {
    ctx.save();
    ctx.translate(256, cy);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#1E3A5F';
    ctx.fillRect(-52, -52, 104, 104);
    ctx.strokeStyle = '#E8D5B5';
    ctx.lineWidth = 6;
    ctx.strokeRect(-42, -42, 84, 84);
    ctx.fillStyle = '#C58940';
    ctx.fillRect(-20, -20, 40, 40);
    ctx.restore();
  });

  // Subtle woven thread noise
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 512; y += 4) {
    ctx.fillRect(0, y, 512, 1);
  }

  return configureColorTexture(canvas, anisotropy, 1, 1);
}

export function createCourtyardPavingTextureSet(anisotropy: number): StoneTextureSet {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bctx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#9D917D';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#2A2A2A';
  bctx.fillRect(0, 0, 512, 512);

  const cells = 6;
  const cell = 512 / cells;
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      const tone = 204 + ((x * 13 + y * 19) % 22) - 11;
      ctx.fillStyle = `rgb(${tone}, ${tone - 9}, ${tone - 21})`;
      ctx.fillRect(x * cell + 2.5, y * cell + 2.5, cell - 5, cell - 5);

      bctx.fillStyle = 'rgb(200,200,200)';
      bctx.fillRect(x * cell + 3, y * cell + 3, cell - 6, cell - 6);
    }
  }
  return {
    map: configureColorTexture(canvas, anisotropy, 3, 3),
    bumpMap: configureDataTexture(bCanvas, anisotropy, 3, 3),
  };
}

export function createMashrabiyaTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#2B1B11';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#7F5638';
  ctx.lineWidth = 7;
  const step = 28;
  for (let i = -256; i <= 512; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, 256);
    ctx.lineTo(i + 256, 0);
    ctx.stroke();
  }

  // Carved wood mullions
  ctx.strokeStyle = '#5B3D28';
  ctx.lineWidth = 14;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.fillStyle = '#5B3D28';
  ctx.fillRect(122, 0, 12, 256);

  return configureColorTexture(canvas, anisotropy, 1, 1);
}

export function createRoofTileTextureSet(anisotropy: number): StoneTextureSet {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 512;
  const bctx = bCanvas.getContext('2d')!;

  ctx.fillStyle = '#8F3826';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, 512, 512);

  const cols = 12;
  const rows = 10;
  const cw = 512 / cols;
  const rh = 512 / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const shade = ((r * 7 + c * 13) % 20) - 10;
      ctx.fillStyle = `rgb(${174 + shade}, ${74 + Math.floor(shade * 0.5)}, ${50 + Math.floor(shade * 0.4)})`;
      ctx.fillRect(c * cw + 1, r * rh + 2, cw - 3, rh - 4);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(c * cw + cw - 3, r * rh, 2, rh);

      bctx.fillStyle = 'rgb(215,215,215)';
      bctx.fillRect(c * cw + 2, r * rh + 2, cw - 5, rh - 5);
    }
  }
  return {
    map: configureColorTexture(canvas, anisotropy, 3, 2),
    bumpMap: configureDataTexture(bCanvas, anisotropy, 3, 2),
  };
}

export function createEarthTerrainTexture(anisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#D5CDBA';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 2400; i++) {
    const x = (i * 97) % 512;
    const y = (i * 151) % 512;
    const r = 2 + (i % 6);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(155,142,115,0.16)' : i % 3 === 1 ? 'rgba(235,228,210,0.14)' : 'rgba(120,128,96,0.08)';
    ctx.fillRect(x, y, r, r);
  }
  return configureColorTexture(canvas, anisotropy, 8, 8);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 24, 128, 128, 124);
  grad.addColorStop(0, 'rgba(26, 22, 16, 0.45)');
  grad.addColorStop(0.65, 'rgba(26, 22, 16, 0.16)');
  grad.addColorStop(1, 'rgba(26, 22, 16, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
