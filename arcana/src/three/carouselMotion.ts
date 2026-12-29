import { clamp } from '../lib/math';

/** 返回环形轨道上 [-total / 2, total / 2] 范围内的最短距离。 */
export function circularDelta(value: number, total: number): number {
  if (total <= 0) return 0;
  const half = total / 2;
  return ((((value + half + total * 2) % total) + total) % total) - half;
}

/** 每张牌相对于连续焦点位置的偏移，不要求焦点已经落在整数牌位上。 */
export function carouselOffset(index: number, focus: number, total: number): number {
  if (total <= 0) return 0;
  return circularDelta(index - Math.floor(total / 2) - focus, total);
}

/** 用阻尼追踪离散目标，保留相邻或首尾切换的真实运动方向。 */
export function stepCarouselPosition(
  current: number,
  targetIndex: number,
  total: number,
  deltaSeconds: number,
): number {
  if (total <= 0) return 0;
  const target = targetIndex - Math.floor(total / 2);
  const delta = circularDelta(target - current, total);
  const dt = clamp(deltaSeconds, 0, 0.1);
  const amount = 1 - Math.exp(-8.5 * dt);
  const next = current + delta * amount;
  return Math.abs(target - next) < 0.001 ? target : next;
}
