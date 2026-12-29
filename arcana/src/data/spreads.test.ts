import { describe, expect, it } from 'vitest';
import { DEFAULT_SPREAD_ID, SPREADS, SPREAD_LIST } from './spreads';

describe('spread definitions', () => {
  it('exposes three spreads in UI order', () => {
    expect(SPREAD_LIST.map((spread) => spread.id)).toEqual(['single', 'three', 'celtic']);
    expect(DEFAULT_SPREAD_ID).toBe('three');
    for (const spread of SPREAD_LIST) {
      expect(SPREADS[spread.id]).toBe(spread);
      expect(spread.name.length).toBeGreaterThan(0);
      expect(spread.nameEn.length).toBeGreaterThan(0);
      expect(spread.tagline.length).toBeGreaterThan(0);
    }
  });

  it('has the expected number of slots and distinct labels', () => {
    expect(SPREADS.single.slots).toHaveLength(1);
    expect(SPREADS.three.slots).toHaveLength(3);
    expect(SPREADS.celtic.slots).toHaveLength(10);
    expect(SPREADS.three.slots.map((slot) => slot.label.split(' · ')[0])).toEqual(['过去', '现在', '未来']);
    for (const spread of SPREAD_LIST) {
      const labels = spread.slots.map((slot) => slot.label);
      expect(new Set(labels).size).toBe(labels.length);
    }
  });

  it('defines finite 3D coordinates, rotations and scales for every slot', () => {
    for (const spread of SPREAD_LIST) {
      for (const slot of spread.slots) {
        expect(slot.position).toHaveLength(3);
        for (const value of slot.position) expect(Number.isFinite(value)).toBe(true);
        if (slot.rotation) {
          expect(slot.rotation).toHaveLength(3);
          for (const value of slot.rotation) expect(Number.isFinite(value)).toBe(true);
        }
        if (slot.scale !== undefined) {
          expect(slot.scale).toBeGreaterThan(0);
        }
        expect(slot.hint.length).toBeGreaterThan(0);
      }
      expect(spread.fan.radius).toBeGreaterThan(0);
      expect(spread.fan.spread).toBeGreaterThan(0);
      expect(spread.fan.scale).toBeGreaterThan(0);
      expect(Number.isFinite(spread.fan.pivotY)).toBe(true);
      expect(Number.isFinite(spread.fan.z)).toBe(true);
    }
  });

  it('keeps the celtic cross compact and the crossing card rotated', () => {
    const celtic = SPREADS.celtic;
    expect(celtic.slots.every((slot) => slot.scale === 0.58)).toBe(true);
    expect(celtic.slots[1].rotation?.[2]).toBeCloseTo(Math.PI / 2, 6);
    expect(celtic.fan.scale).toBeLessThan(SPREADS.three.fan.scale);
    expect(celtic.fan.pivotY).toBeLessThan(SPREADS.three.fan.pivotY);
    const xs = celtic.slots.map((slot) => slot.position[0]);
    const ys = celtic.slots.map((slot) => slot.position[1]);
    expect(Math.min(...xs)).toBeGreaterThan(-2.5);
    expect(Math.max(...xs)).toBeLessThan(2.0);
    expect(Math.max(...ys)).toBeLessThan(2.2);
  });
});
