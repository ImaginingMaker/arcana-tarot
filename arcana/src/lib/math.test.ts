import { describe, expect, it } from 'vitest';
import { clamp, easeInOutCubic, easeOutQuint, hash01, lerp, shortestAngleDelta, smoothstep } from './math';

describe('math helpers', () => {
  it('clamp limits to bounds and uses 0..1 by default', () => {
    expect(clamp(-1)).toBe(0);
    expect(clamp(2)).toBe(1);
    expect(clamp(0.4)).toBe(0.4);
    expect(clamp(12, 0, 10)).toBe(10);
    expect(clamp(-3, -2, 5)).toBe(-2);
  });

  it('lerp interpolates linearly', () => {
    expect(lerp(10, 20, 0)).toBe(10);
    expect(lerp(10, 20, 1)).toBe(20);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
    expect(lerp(-4, 4, 0.5)).toBe(0);
  });

  it('smoothstep is monotonic with clamped ends', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 0)).toBe(0);
    expect(smoothstep(0, 1, 1)).toBe(1);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5, 6);
    expect(smoothstep(0.2, 0.8, 0.4)).toBeGreaterThan(0);
    expect(smoothstep(0.2, 0.8, 0.4)).toBeLessThan(smoothstep(0.2, 0.8, 0.6));
  });

  it('easings hit their endpoints and stay monotonic', () => {
    for (const fn of [easeInOutCubic, easeOutQuint]) {
      expect(fn(0)).toBe(0);
      expect(fn(1)).toBe(1);
      let prev = 0;
      for (let i = 0; i <= 20; i += 1) {
        const value = fn(i / 20);
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(prev - 1e-9);
        prev = value;
      }
    }
    expect(easeInOutCubic(0.5)).toBeCloseTo(0.5, 6);
  });

  it('hash01 is deterministic and spans (0, 1)', () => {
    const first = hash01(7, 3);
    expect(hash01(7, 3)).toBe(first);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(1);
    expect(hash01(8, 3)).not.toBe(first);
    expect(hash01(7, 4)).not.toBe(first);
    for (let i = 0; i < 200; i += 1) {
      const value = hash01(i, 9);
      expect(value).toBeGreaterThanOrEqual(0);
      expect(value).toBeLessThan(1);
    }
  });

  it('shortestAngleDelta wraps to [-PI, PI]', () => {
    expect(shortestAngleDelta(0, 0)).toBe(0);
    expect(shortestAngleDelta(0, 1)).toBeCloseTo(1, 6);
    expect(shortestAngleDelta(0, Math.PI)).toBeCloseTo(Math.PI, 6);
    expect(shortestAngleDelta(3, -3)).toBeCloseTo(2 * Math.PI - 6, 6);
    expect(shortestAngleDelta(-3, 3)).toBeCloseTo(-(2 * Math.PI - 6), 6);
    expect(shortestAngleDelta(Math.PI / 2, -Math.PI / 2)).toBeCloseTo(-Math.PI, 6);
    for (const [from, to] of [
      [-10, 10],
      [2.5, -2.0],
      [7, 1],
    ]) {
      const delta = shortestAngleDelta(from, to);
      expect(Math.abs(delta)).toBeLessThanOrEqual(Math.PI + 1e-9);
    }
  });
});
