import { clamp, easeInOutCubic, hash01, lerp, smoothstep } from '../lib/math';
import type { FanLayout } from '../data/spreads';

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

/**
 * Epic shuffle choreography (t from 0 to 1):
 *   0.00-0.20  rise from the stack into a spinning double ring of cards (sun-wheel / astrolabe)
 *   0.20-0.64  outer ring turns clockwise, inner ring counter-clockwise, breathing in and out
 *   0.64-0.84  spiral back into the deck with a lifted arc
 *   0.84-1.00  settle into a tight stack, ready to fan out
 */
export function shuffleTransform(index: number, count: number, t: number, anchor: StackAnchor): CardTransform {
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
