import * as THREE from 'three';

let dotTexture: THREE.Texture | null = null;
let glowTexture: THREE.Texture | null = null;
let astrolabeTexture: THREE.Texture | null = null;

function createCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');
  return { canvas, ctx };
}

/** Soft round particle sprite. */
export function getDotTexture(): THREE.Texture {
  if (dotTexture) return dotTexture;
  const { canvas, ctx } = createCanvas(64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,244,220,1)');
  g.addColorStop(0.32, 'rgba(255,220,160,0.85)');
  g.addColorStop(0.7, 'rgba(255,190,110,0.18)');
  g.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  dotTexture = tex;
  return tex;
}

/** Warm halo used behind the focused showcase card. */
export function getGlowTexture(): THREE.Texture {
  if (glowTexture) return glowTexture;
  const { canvas, ctx } = createCanvas(256);
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,205,130,0.55)');
  g.addColorStop(0.45, 'rgba(210,150,70,0.22)');
  g.addColorStop(0.78, 'rgba(140,90,40,0.06)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  glowTexture = tex;
  return tex;
}

/** Intricate golden astrolabe wheel drawn procedurally as a transparent backdrop. */
export function getAstrolabeTexture(): THREE.Texture {
  if (astrolabeTexture) return astrolabeTexture;
  const SIZE = 1024;
  const { canvas, ctx } = createCanvas(SIZE);
  const c = SIZE / 2;
  const gold = '#e6c17c';

  const circle = (r: number, width: number, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  const starPolygon = (points: number, step: number, r: number, alpha: number, width: number) => {
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= points; i += 1) {
      const idx = (i * step) % points;
      const a = (idx / points) * Math.PI * 2 - Math.PI / 2;
      const x = c + Math.cos(a) * r;
      const y = c + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  };

  ctx.strokeStyle = gold;
  ctx.fillStyle = gold;

  circle(500, 3, 0.95);
  circle(486, 1, 0.55);
  circle(462, 2, 0.75);
  circle(438, 1, 0.4);
  circle(392, 2, 0.6);
  circle(306, 1.5, 0.55);
  circle(168, 1.5, 0.5);
  circle(120, 1, 0.35);

  // outer dotted ring
  for (let i = 0; i < 72; i += 1) {
    const a = (i / 72) * Math.PI * 2;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * 512, c + Math.sin(a) * 512, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // degree ticks
  for (let i = 0; i < 144; i += 1) {
    const a = (i / 144) * Math.PI * 2;
    const long = i % 12 === 0;
    const mid = i % 3 === 0;
    const r1 = 462;
    const r2 = long ? 418 : mid ? 438 : 450;
    ctx.globalAlpha = long ? 0.85 : mid ? 0.6 : 0.4;
    ctx.lineWidth = long ? 2.4 : 1.2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ctx.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2);
    ctx.stroke();
  }

  // roman numerals around the ring
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  ctx.font = '600 26px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const x = c + Math.cos(a) * 404;
    const y = c + Math.sin(a) * 404;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2);
    ctx.globalAlpha = 0.85;
    ctx.fillText(numerals[i], 0, 0);
    ctx.restore();
  }

  // radial divisions + rings of nodes
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * 168, c + Math.sin(a) * 168);
    ctx.lineTo(c + Math.cos(a) * 306, c + Math.sin(a) * 306);
    ctx.stroke();

    // nodes on inner star
    const nx = c + Math.cos(a) * 306;
    const ny = c + Math.sin(a) * 306;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(nx, ny, 7, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // sacred geometry polygons
  starPolygon(12, 5, 306, 0.32, 1.4);
  starPolygon(8, 3, 260, 0.26, 1.2);
  starPolygon(6, 2, 210, 0.22, 1.1);
  starPolygon(4, 1, 392, 0.35, 1.6);

  // inner tick ring
  for (let i = 0; i < 60; i += 1) {
    const a = (i / 60) * Math.PI * 2;
    const r1 = 168;
    const r2 = i % 5 === 0 ? 186 : 178;
    ctx.globalAlpha = i % 5 === 0 ? 0.7 : 0.35;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    ctx.lineTo(c + Math.cos(a) * r2, c + Math.sin(a) * r2);
    ctx.stroke();
  }
  starPolygon(12, 5, 120, 0.3, 1.1);

  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  astrolabeTexture = tex;
  return tex;
}
