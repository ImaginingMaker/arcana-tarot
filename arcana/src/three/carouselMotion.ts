import { clamp } from '../lib/math';

export interface CarouselSpringState {
  /** 连续焦点位置，范围 [0, total - 1]，不环绕、不交换槽位。 */
  position: number;
  /** 每秒移动的牌位数，用于镜头后拉与卡牌惯性倾角。 */
  velocity: number;
}

const STIFFNESS = 81;
const DAMPING = 10.4;
const MAX_VELOCITY = 7.5;
const SUBSTEP = 1 / 120;

/** 将目标牌位限制在首尾之间，不做循环回绕。 */
export function clampIndex(index: number, total: number): number {
  if (total <= 0) return 0;
  return clamp(index, 0, total - 1);
}

/** 线性轨道偏移：整排牌随焦点位置一起平移，首尾始终保持在原来的左右一侧。 */
export function carouselOffset(index: number, position: number, total: number): number {
  if (total <= 0) return 0;
  return index - position;
}

/**
 * 带质量的欠阻尼弹簧：比指数阻尼多出蓄势后的轻微过冲与回稳，
 * 让切换显得厚重而不是轻飘飘地滑过去。
 */
export function stepCarouselSpring(
  state: CarouselSpringState,
  targetIndex: number,
  total: number,
  deltaSeconds: number,
): CarouselSpringState {
  if (total <= 0) return { position: 0, velocity: 0 };
  const target = clampIndex(targetIndex, total);
  const totalDt = clamp(deltaSeconds, 0, 0.1);
  if (totalDt <= 0) return state;

  const steps = Math.max(1, Math.ceil(totalDt / SUBSTEP));
  const h = totalDt / steps;
  let position = state.position;
  let velocity = state.velocity;

  for (let i = 0; i < steps; i += 1) {
    const force = (target - position) * STIFFNESS - velocity * DAMPING;
    velocity = clamp(velocity + force * h, -MAX_VELOCITY, MAX_VELOCITY);
    position += velocity * h;
  }

  if (Math.abs(target - position) < 0.0006 && Math.abs(velocity) < 0.004) {
    return { position: target, velocity: 0 };
  }
  return { position, velocity };
}
