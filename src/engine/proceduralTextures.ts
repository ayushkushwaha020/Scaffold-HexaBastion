import * as THREE from 'three';

function createPixelCanvas(
  size: number,
  drawFn: (ctx: CanvasRenderingContext2D, size: number) => void,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawFn(ctx, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function hash2d(x: number, y: number, seed: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return n - Math.floor(n);
}

export interface VoxelTexturePack {
  grassTop: THREE.CanvasTexture;
  forestTop: THREE.CanvasTexture;
  quarryTop: THREE.CanvasTexture;
  springTop: THREE.CanvasTexture;
  roadCobble: THREE.CanvasTexture;
  roadTar: THREE.CanvasTexture;
  roadGold: THREE.CanvasTexture;
  cliffSide: THREE.CanvasTexture;
  wood: THREE.CanvasTexture;
  dispose: () => void;
}

export function createVoxelTexturePack(): VoxelTexturePack {
  const grassTop = createPixelCanvas(16, (ctx) => {
    const palette = ['#2e8b47', '#359c50', '#277a3d', '#3fb35d'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const idx = Math.floor(hash2d(x, y, 1) * palette.length);
        ctx.fillStyle = palette[idx];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const forestTop = createPixelCanvas(16, (ctx) => {
    const palette = ['#1b5e36', '#216e40', '#164d2c', '#2b824d'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const idx = Math.floor(hash2d(x, y, 2) * palette.length);
        ctx.fillStyle = palette[idx];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const quarryTop = createPixelCanvas(16, (ctx) => {
    const palette = ['#475569', '#526277', '#334155', '#64748b'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = hash2d(x, y, 3);
        ctx.fillStyle = v > 0.9 ? '#f59e0b' : palette[Math.floor(v * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const springTop = createPixelCanvas(16, (ctx) => {
    const palette = ['#0284c7', '#0ea5e9', '#38bdf8', '#7dd3fc'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const idx = Math.floor(hash2d(x, y, 4) * palette.length);
        ctx.fillStyle = palette[idx];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const roadCobble = createPixelCanvas(16, (ctx) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, 16, 16);
    const stones = [
      [1, 1, 6, 5],
      [8, 1, 7, 4],
      [1, 7, 4, 4],
      [6, 6, 6, 5],
      [13, 6, 2, 5],
      [1, 12, 7, 3],
      [9, 12, 6, 3],
    ];
    stones.forEach(([sx, sy, sw, sh], i) => {
      ctx.fillStyle = i % 2 === 0 ? '#64748b' : '#475569';
      ctx.fillRect(sx, sy, sw, sh);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(sx, sy, sw, 1);
    });
  });

  const roadTar = createPixelCanvas(16, (ctx) => {
    const palette = ['#2e1065', '#3b0764', '#4c1d95', '#1e1b4b'];
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = hash2d(x, y, 6);
        ctx.fillStyle = v > 0.88 ? '#a855f7' : palette[Math.floor(v * palette.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const roadGold = createPixelCanvas(16, (ctx) => {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(0, 0, 16, 16);
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const v = hash2d(x, y, 7);
        if ((x + y) % 5 === 0) {
          ctx.fillStyle = '#fbbf24';
        } else {
          ctx.fillStyle = v > 0.5 ? '#b45309' : '#92400e';
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const cliffSide = createPixelCanvas(16, (ctx) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        if (y < 3) {
          ctx.fillStyle = '#2e8b47';
        } else if (y < 7) {
          ctx.fillStyle = hash2d(x, y, 8) > 0.4 ? '#784421' : '#5c3317';
        } else {
          ctx.fillStyle = hash2d(x, y, 9) > 0.45 ? '#475569' : '#334155';
        }
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  const wood = createPixelCanvas(16, (ctx) => {
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 16; x++) {
        const grain = (x + Math.floor(hash2d(x, y, 11) * 2)) % 4 === 0;
        ctx.fillStyle = grain ? '#6b3b1c' : '#8d532b';
        ctx.fillRect(x, y, 1, 1);
      }
    }
  });

  return {
    grassTop,
    forestTop,
    quarryTop,
    springTop,
    roadCobble,
    roadTar,
    roadGold,
    cliffSide,
    wood,
    dispose: () => {
      grassTop.dispose();
      forestTop.dispose();
      quarryTop.dispose();
      springTop.dispose();
      roadCobble.dispose();
      roadTar.dispose();
      roadGold.dispose();
      cliffSide.dispose();
      wood.dispose();
    },
  };
}
