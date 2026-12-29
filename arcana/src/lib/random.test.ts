import { describe, expect, it } from 'vitest';
import { randomInt, shuffleArray } from './random';

describe('randomInt', () => {
  it('returns 0 for degenerate bounds', () => {
    expect(randomInt(1)).toBe(0);
    expect(randomInt(0)).toBe(0);
    expect(randomInt(-8)).toBe(0);
  });

  it('always stays within [0, maxExclusive)', () => {
    for (const max of [2, 3, 7, 52, 78, 1000]) {
      for (let i = 0; i < 200; i += 1) {
        const value = randomInt(max);
        expect(Number.isInteger(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThan(max);
      }
    }
  });

  it('covers the whole range for small bounds', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 900; i += 1) seen.add(randomInt(6));
    expect([...seen].sort()).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe('shuffleArray', () => {
  const source = Array.from({ length: 78 }, (_, i) => i);

  it('returns a permutation without mutating the input', () => {
    const snapshot = source.slice();
    const shuffled = shuffleArray(source);
    expect(shuffled).not.toBe(source);
    expect(source).toEqual(snapshot);
    expect(shuffled).toHaveLength(source.length);
    expect([...shuffled].sort((a, b) => a - b)).toEqual(source);
  });

  it('handles empty and single-item arrays', () => {
    expect(shuffleArray([])).toEqual([]);
    expect(shuffleArray(['a'])).toEqual(['a']);
  });

  it('actually reorders a full deck across runs', () => {
    let reordered = false;
    for (let i = 0; i < 5; i += 1) {
      const shuffled = shuffleArray(source);
      if (shuffled.some((value, index) => value !== source[index])) {
        reordered = true;
        break;
      }
    }
    expect(reordered).toBe(true);
  });
});
