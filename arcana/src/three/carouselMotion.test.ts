import { describe, expect, it } from 'vitest';
import { carouselOffset, clampIndex, stepCarouselSpring } from './carouselMotion';

describe('线性牌组轨道', () => {
  it('目标位置限制在首尾之间，不环绕', () => {
    expect(clampIndex(-2, 5)).toBe(0);
    expect(clampIndex(2, 5)).toBe(2);
    expect(clampIndex(9, 5)).toBe(4);
    expect(clampIndex(1, 0)).toBe(0);
  });

  it('首尾牌不会因为切换而左右调换', () => {
    expect(carouselOffset(0, 0, 5)).toBe(0);
    expect(carouselOffset(4, 0, 5)).toBe(4);
    expect(carouselOffset(0, 4, 5)).toBe(-4);
    expect(carouselOffset(4, 4, 5)).toBe(0);
    expect(carouselOffset(0, 2.5, 5)).toBeCloseTo(-2.5, 6);
    expect(carouselOffset(4, 2.5, 5)).toBeCloseTo(1.5, 6);
    expect(carouselOffset(0, 0.3, 0)).toBe(0);
  });

  it('向右切换时整排牌一起向左移动', () => {
    const before = carouselOffset(2, 1, 5);
    const after = carouselOffset(2, 1.2, 5);
    expect(before).toBe(1);
    expect(after).toBeCloseTo(0.8, 6);
    expect(after).toBeLessThan(before);
  });

  it('最后一张往回走时是一条连续直线，不跳位', () => {
    let spring = { position: 4, velocity: 0 };
    const trail: number[] = [spring.position];
    for (let i = 0; i < 120; i += 1) {
      spring = stepCarouselSpring(spring, 3, 5, 1 / 60);
      trail.push(spring.position);
    }
    expect(trail.every((value) => value <= 4.0001)).toBe(true);
    expect(spring.position).toBeCloseTo(3, 4);
    // 首张牌始终位于左侧，不会因为到达末张而绕到右边
    expect(carouselOffset(0, spring.position, 5)).toBeCloseTo(-3, 4);
    expect(carouselOffset(4, spring.position, 5)).toBeCloseTo(1, 4);
  });
});

describe('带质量的轮播弹簧', () => {
  it('从第一张切换到末张时焦点单调向右，并轻微过冲后回稳', () => {
    let spring = { position: 0, velocity: 0 };
    const positions: number[] = [];
    for (let i = 0; i < 150; i += 1) {
      spring = stepCarouselSpring(spring, 4, 5, 1 / 60);
      positions.push(spring.position);
    }
    expect(positions.slice(0, 40).every((value, index) => index === 0 || value >= positions[index - 1])).toBe(true);
    expect(Math.max(...positions)).toBeGreaterThanOrEqual(4);
    expect(Math.max(...positions)).toBeLessThan(4.35);
    expect(spring.position).toBe(4);
    expect(spring.velocity).toBe(0);
  });

  it('相邻切换带有先加速再回稳的重量感', () => {
    let spring = { position: 0, velocity: 0 };
    const speeds: number[] = [];
    for (let i = 0; i < 90; i += 1) {
      spring = stepCarouselSpring(spring, 1, 5, 1 / 60);
      speeds.push(Math.abs(spring.velocity));
    }
    const peak = Math.max(...speeds);
    expect(peak).toBeGreaterThan(1.5);
    expect(peak).toBeLessThan(5);
    expect(speeds[0]).toBeLessThan(peak);
    expect(speeds[speeds.length - 1]).toBe(0);
    expect(spring.position).toBe(1);
  });

  it('跳转多张牌时整体平移并限制在首尾', () => {
    let spring = { position: 0, velocity: 0 };
    for (let i = 0; i < 240; i += 1) {
      spring = stepCarouselSpring(spring, 99, 5, 1 / 60);
    }
    expect(spring.position).toBe(4);

    let left = { position: 3, velocity: 0 };
    for (let i = 0; i < 240; i += 1) {
      left = stepCarouselSpring(left, -10, 5, 1 / 60);
    }
    expect(left.position).toBe(0);
  });

  it('忽略空轨道和异常的大步长', () => {
    expect(stepCarouselSpring({ position: 2, velocity: 1 }, 1, 0, 0.016)).toEqual({ position: 0, velocity: 0 });
    const huge = stepCarouselSpring({ position: 0, velocity: 0 }, 3, 5, 20);
    expect(Number.isFinite(huge.position)).toBe(true);
    expect(Number.isFinite(huge.velocity)).toBe(true);
  });
});
