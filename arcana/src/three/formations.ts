import type { ShuffleStyleId } from '../data/shuffleStyles';
import type { FanLayout } from '../data/spreads';
import { clamp, easeInOutCubic, hash01, lerp, smoothstep } from '../lib/math';

export interface CardTransform {
  pos: [number, number, number];
  rot: [number, number, number];
  scale: number;
}

export interface StackAnchor {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
}

/** Neat deck stack (face-down cards) with a hint of organic irregularity. */
export function stackTransform(index: number, count: number, anchor: StackAnchor): CardTransform {
  const jx = (hash01(index, 1) - 0.5) * 0.03;
  const jy = (hash01(index, 2) - 0.5) * 0.03;
  const jr = (hash01(index, 3) - 0.5) * 0.03;
  const z = anchor.z + (index - count / 2) * 0.0028;
  return {
    pos: [anchor.x + jx, anchor.y + jy, z],
    rot: [anchor.rx, anchor.ry, anchor.rz + jr],
    scale: 1,
  };
}

/** Classic hand fan: cards pivot around a point below the screen. */
export function fanTransform(k: number, m: number, layout: FanLayout): CardTransform {
  const t = m > 1 ? k / (m - 1) - 0.5 : 0;
  const angle = t * layout.spread;
  const x = Math.sin(angle) * layout.radius;
  const y = layout.pivotY + Math.cos(angle) * layout.radius;
  const z = layout.z + k * 0.0018;
  return {
    pos: [x, y, z],
    rot: [0, 0, -angle],
    scale: layout.scale,
  };
}

function astrolabeTransform(index: number, count: number, t: number, anchor: StackAnchor): CardTransform {
  const stack = stackTransform(index, count, anchor);
  const h = hash01(index, 7);
  const ring = index % 2;
  const perRing = Math.ceil(count / 2);
  const slotInRing = Math.floor(index / 2);
  const baseAngle = (slotInRing / perRing) * Math.PI * 2 + (h - 0.5) * 0.14;

  const stagger = h * 0.04;
  const tt = clamp((t - stagger) / 0.96);
  const launch = easeInOutCubic(clamp(tt / 0.2));
  const gather = easeInOutCubic(clamp((tt - 0.64) / 0.2));

  const spin = tt * Math.PI * 2 * (ring === 0 ? 1.45 : -1.2);
  const angle = baseAngle + spin;
  const breathe = 1 + 0.085 * Math.sin(tt * Math.PI * 3 + ring * 2.1);
  const baseR = ((ring === 0 ? 2.62 : 1.5) + (h - 0.5) * 0.1) * breathe;
  const centerY = 0.38;
  const ox = Math.cos(angle) * baseR;
  const oy = centerY + Math.sin(angle) * baseR * 0.74 + Math.sin(tt * 8 + index) * 0.05;
  const oz = Math.sin(angle) * baseR * 0.42 + 0.1;

  const orbitRot: [number, number, number] = [
    0.16 * Math.sin(angle * 2 + tt * 4),
    Math.cos(angle) * 0.46,
    angle - Math.PI / 2 + 0.06 * Math.sin(index * 1.3 + tt * 5),
  ];

  let x = lerp(stack.pos[0], ox, launch);
  let y = lerp(stack.pos[1], oy, launch);
  let z = lerp(stack.pos[2], oz, launch);
  let rx = lerp(stack.rot[0], orbitRot[0], launch);
  let ry = lerp(stack.rot[1], orbitRot[1], launch);
  let rz = lerp(stack.rot[2], orbitRot[2], launch);

  if (gather > 0) {
    const arc = Math.sin(gather * Math.PI);
    x = lerp(x, stack.pos[0], gather);
    y = lerp(y, stack.pos[1], gather) + arc * 1.35;
    z = lerp(z, stack.pos[2], gather) + arc * 0.7;
    rx = lerp(rx, stack.rot[0], gather);
    ry = lerp(ry, stack.rot[1], gather) + arc * Math.PI * 1.5;
    rz = lerp(rz, stack.rot[2], gather) - arc * Math.PI * 0.6;
  }

  const settle = smoothstep(0.86, 1, tt);
  const scale = 1 + Math.sin(settle * Math.PI) * 0.02;
  return { pos: [x, y, z], rot: [rx, ry, rz], scale };
}

function cascadeTransform(index: number, count: number, t: number, anchor: StackAnchor): CardTransform {
  const stack = stackTransform(index, count, anchor);
  const h = hash01(index, 7);
  const side = index % 2 === 0 ? -1 : 1;
  const laneIndex = Math.floor(index / 2);
  const laneCount = Math.max(1, Math.ceil(count / 2));
  const lane = laneCount > 1 ? laneIndex / (laneCount - 1) : 0.5;
  const tt = clamp((t - h * 0.035) / 0.965);
  const launch = easeInOutCubic(clamp(tt / 0.2));

  // 两列长牌在空中交替起伏，像瀑布一样下垂；后半段从两端逐张归拢。
  const angle = (lane - 0.5) * 1.5;
  const sway = Math.sin(tt * Math.PI * 2.4 + lane * 5.2);
  const bathe = 1 + 0.08 * Math.sin(tt * Math.PI * 3 + side);
  const ox = side * (1.92 + Math.cos(angle) * 0.82 * bathe) + sway * 0.22 * side;
  const oy = 0.42 + Math.sin(angle) * 2.45 + sway * 0.28 + (0.5 - lane) * 0.2;
  const oz = 0.22 + side * (0.4 + Math.sin(angle) * 0.34) + Math.cos(tt * 7 + lane * 6) * 0.12;
  const orbitRot: [number, number, number] = [
    0.12 * Math.sin(tt * 6 + lane * 4),
    side * (0.38 + 0.12 * Math.sin(tt * 5 + lane * 3)),
    side * (angle * 0.45 + 0.3 + sway * 0.08),
  ];

  let x = lerp(stack.pos[0], ox, launch);
  let y = lerp(stack.pos[1], oy, launch);
  let z = lerp(stack.pos[2], oz, launch);
  let rx = lerp(stack.rot[0], orbitRot[0], launch);
  let ry = lerp(stack.rot[1], orbitRot[1], launch);
  let rz = lerp(stack.rot[2], orbitRot[2], launch);

  const start = 0.66 + (1 - lane) * 0.12;
  const gather = easeInOutCubic(clamp((tt - start) / 0.22));
  if (gather > 0) {
    const arc = Math.sin(gather * Math.PI);
    x = lerp(x, stack.pos[0], gather);
    y = lerp(y, stack.pos[1], gather) + arc * 1.05;
    z = lerp(z, stack.pos[2], gather) + arc * 0.55;
    rx = lerp(rx, stack.rot[0], gather);
    ry = lerp(ry, stack.rot[1], gather) + arc * Math.PI * 1.3;
    rz = lerp(rz, stack.rot[2], gather) - arc * 0.8;
  }
  return { pos: [x, y, z], rot: [rx, ry, rz], scale: 1 + Math.sin(easeInOutCubic(clamp(tt)) * Math.PI) * 0.025 };
}

function vortexTransform(index: number, count: number, t: number, anchor: StackAnchor): CardTransform {
  const stack = stackTransform(index, count, anchor);
  const h = hash01(index, 11);
  const tt = clamp((t - h * 0.025) / 0.975);
  const launch = easeInOutCubic(clamp(tt / 0.18));
  const radial = Math.sqrt((index + 1) / Math.max(1, count));
  const angle = index * 2.399963229728653 + tt * Math.PI * 2 * (1.35 + h * 0.7);
  const breath = 1 - 0.22 * Math.sin(tt * Math.PI);
  const radius = (0.5 + radial * 2.35) * breath;
  const ox = Math.cos(angle) * radius;
  const oy = 0.42 + Math.sin(angle * 1.12) * radius * 0.46 + (h - 0.5) * 0.72 * Math.cos(tt * Math.PI);
  const oz = 0.1 + Math.sin(angle) * radius * 0.52;
  const orbitRot: [number, number, number] = [
    0.22 * Math.sin(angle + tt * 4),
    Math.sin(angle * 0.72 + tt * 3.4) * 0.55,
    angle * 0.62 + Math.sin(angle * 1.8) * 0.2,
  ];

  let x = lerp(stack.pos[0], ox, launch);
  let y = lerp(stack.pos[1], oy, launch);
  let z = lerp(stack.pos[2], oz, launch);
  let rx = lerp(stack.rot[0], orbitRot[0], launch);
  let ry = lerp(stack.rot[1], orbitRot[1], launch);
  let rz = lerp(stack.rot[2], orbitRot[2], launch);

  const gather = easeInOutCubic(clamp((tt - 0.66) / 0.2));
  if (gather > 0) {
    const arc = Math.sin(gather * Math.PI);
    x = lerp(x, stack.pos[0], gather);
    y = lerp(y, stack.pos[1], gather) + arc * 1.5;
    z = lerp(z, stack.pos[2], gather) + arc * 0.6;
    rx = lerp(rx, stack.rot[0], gather);
    ry = lerp(ry, stack.rot[1], gather) + arc * Math.PI * 1.8;
    rz = lerp(rz, stack.rot[2], gather) - arc * Math.PI * 0.4;
  }
  const scale = 1 + Math.sin(smoothstep(0.82, 1, tt) * Math.PI) * 0.025;
  return { pos: [x, y, z], rot: [rx, ry, rz], scale };
}

function overhandTransform(index: number, count: number, t: number, anchor: StackAnchor): CardTransform {
  const stack = stackTransform(index, count, anchor);
  const h = hash01(index, 13);
  const norm = count > 1 ? index / (count - 1) : 0.5;
  const tt = clamp((t - h * 0.03) / 0.97);
  const launch = easeInOutCubic(clamp(tt / 0.19));
  const fanAngle = (norm - 0.5) * Math.PI * 2.15;
  const wave = Math.sin(tt * Math.PI * 2.2 - norm * 4.5);
  const ox = Math.sin(fanAngle) * 3.25;
  const oy = 0.42 + Math.cos(fanAngle) * 0.85 + wave * 0.16;
  const oz = 0.32 + Math.sin(norm * Math.PI) * 0.95 + Math.cos(fanAngle) * 0.22;
  const orbitRot: [number, number, number] = [
    0.15 * wave,
    (norm - 0.5) * 0.5 + Math.sin(tt * Math.PI * 2 + norm * 3) * 0.12,
    -fanAngle * 0.78,
  ];

  let x = lerp(stack.pos[0], ox, launch);
  let y = lerp(stack.pos[1], oy, launch);
  let z = lerp(stack.pos[2], oz, launch);
  let rx = lerp(stack.rot[0], orbitRot[0], launch);
  let ry = lerp(stack.rot[1], orbitRot[1], launch);
  let rz = lerp(stack.rot[2], orbitRot[2], launch);

  const start = 0.54 + (1 - norm) * 0.18;
  const gather = easeInOutCubic(clamp((tt - start) / 0.24));
  if (gather > 0) {
    const arc = Math.sin(gather * Math.PI);
    x = lerp(x, stack.pos[0], gather) - arc * 0.3 * (norm - 0.5);
    y = lerp(y, stack.pos[1], gather) + arc * 1.25;
    z = lerp(z, stack.pos[2], gather) + arc * 0.5;
    rx = lerp(rx, stack.rot[0], gather);
    ry = lerp(ry, stack.rot[1], gather) + arc * Math.PI * 1.25;
    rz = lerp(rz, stack.rot[2], gather) + arc * 0.55;
  }
  return { pos: [x, y, z], rot: [rx, ry, rz], scale: 1 + Math.sin(smoothstep(0.86, 1, tt) * Math.PI) * 0.02 };
}

/**
 * 四种可选的洗牌编排，t 从 0 到 1，两端严格落在同一牌堆上：
 * - astrolabe: 双环反向旋转
 * - cascade: 双列瀑布交错收拢
 * - vortex: 黄金螺旋涡流
 * - overhand: 大扇面逐张回卷
 */
export function shuffleTransform(
  index: number,
  count: number,
  t: number,
  anchor: StackAnchor,
  style: ShuffleStyleId = 'astrolabe',
): CardTransform {
  if (style === 'cascade') return cascadeTransform(index, count, t, anchor);
  if (style === 'vortex') return vortexTransform(index, count, t, anchor);
  if (style === 'overhand') return overhandTransform(index, count, t, anchor);
  return astrolabeTransform(index, count, t, anchor);
}
