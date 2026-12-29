import { describe, expect, it } from 'vitest';
import { carouselOffset, circularDelta, stepCarouselPosition } from './carouselMotion';

describe('carouselMotion', () => {
  it('为环形导航计算最短方向', () => {
    expect(circularDelta(1, 5)).toBe(1);
    expect(circularDelta(-1, 5)).toBe(-1);
    expect(circularDelta(4, 5)).toBe(-1);
    expect(circularDelta(-4, 5)).toBe(1);
    expect(circularDelta(7, 5)).toBe(2);
    expect(circularDelta(-7, 5)).toBe(-2);
  });

  it('支持整数和过渡中的小数焦点位置', () => {
    expect(carouselOffset(2, 0, 5)).toBe(0);
    expect(carouselOffset(1, 0, 5)).toBe(-1);
    expect(carouselOffset(3, 0, 5)).toBe(1);
    expect(carouselOffset(0, 0, 5)).toBe(-2);
    expect(carouselOffset(4, 0, 5)).toBe(2);
    expect(carouselOffset(4, 0.75, 5)).toBeCloseTo(1.25, 6);
    expect(carouselOffset(0, 0.75, 5)).toBeCloseTo(2.25, 6);
  });

  it('正序切换从右侧进入中央', () => {
    const index = 3;
    const before = carouselOffset(index, -0.5, 5);
    let focus = -0.5;
    focus = stepCarouselPosition(focus, 3, 5, 1 / 60);
    const after = carouselOffset(index, focus, 5);
    expect(before).toBeGreaterThan(0);
    expect(after).toBeGreaterThan(0);
    expect(Math.abs(after)).toBeLessThan(Math.abs(before));
  });

  it('从第一张回退到最后一张时走一条连续路径', () => {
    const first = 0;
    const last = 4;
    const initialOffset = carouselOffset(first, -2, 5);
    let focus = -2;
    for (let i = 0; i < 180; i += 1) {
      focus = stepCarouselPosition(focus, last, 5, 1 / 60);
      expect(Math.abs(carouselOffset(last, focus, 5))).toBeGreaterThanOrEqual(0);
    }
    expect(focus).toBeLessThan(0);
    expect(carouselOffset(last, focus, 5)).toBeCloseTo(0, 3);
    expect(carouselOffset(first, focus, 5) - initialOffset).toBeCloseTo(1, 3);
  });

  it('经过足够时间平滑收敛到目标，而不会跳过中间位置', () => {
    let focus = 0;
    const positions: number[] = [focus];
    for (let i = 0; i < 120; i += 1) {
      focus = stepCarouselPosition(focus, 4, 5, 1 / 60);
      positions.push(focus);
    }
    expect(positions.slice(1).every((value, index) => value >= positions[index])).toBe(true);
    const crossing = positions.findIndex((value) => value >= 1);
    expect(crossing).toBeGreaterThanOrEqual(5);
    expect(crossing).toBeLessThan(20);
    expect(carouselOffset(4, focus, 5)).toBeCloseTo(0, 6);
  });

  it('忽略空轨道和异常的大步长', () => {
    expect(circularDelta(1, 0)).toBe(0);
    expect(carouselOffset(0, 0, 0)).toBe(0);
    expect(stepCarouselPosition(1, 1, 0, 0.016)).toBe(0);
    expect(Number.isFinite(stepCarouselPosition(0, 3, 5, 20))).toBe(true);
  });
});
