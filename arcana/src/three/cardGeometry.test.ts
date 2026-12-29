import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { CARD_HEIGHT, CARD_THICKNESS } from '../config';
import { CARD_EDGE_MATERIAL, getCoreGeometry, getFaceGeometry } from './cardGeometry';

describe('cardGeometry', () => {
  it('caches face planes by width and preserves the artwork aspect', () => {
    const width = CARD_HEIGHT * (1086 / 1862);
    const a = getFaceGeometry(width);
    const b = getFaceGeometry(width + 0.0001);
    expect(a).toBe(b);
    expect(a.parameters.width).toBeCloseTo(width, 4);
    expect(a.parameters.height).toBe(CARD_HEIGHT);
  });

  it('builds distinct geometries for different aspect ratios', () => {
    const rws = getFaceGeometry(CARD_HEIGHT * (1086 / 1862));
    const visconti = getFaceGeometry(CARD_HEIGHT * 0.5);
    expect(rws).not.toBe(visconti);
    expect(visconti.parameters.width).toBeCloseTo(CARD_HEIGHT * 0.5, 4);
    expect(getFaceGeometry(CARD_HEIGHT * 0.5)).toBe(visconti);
  });

  it('caches core boxes with the requested width and shared thickness', () => {
    const width = 0.93;
    const a = getCoreGeometry(width);
    const b = getCoreGeometry(width);
    expect(a).toBe(b);
    expect(a.parameters.width).toBeCloseTo(width, 4);
    expect(a.parameters.height).toBe(CARD_HEIGHT);
    expect(a.parameters.depth).toBe(CARD_THICKNESS);
  });

  it('exposes a metallic lacquer edge material', () => {
    expect(CARD_EDGE_MATERIAL).toBeInstanceOf(THREE.MeshStandardMaterial);
    expect(CARD_EDGE_MATERIAL.metalness).toBeGreaterThan(0.5);
    expect(CARD_EDGE_MATERIAL.roughness).toBeLessThan(0.6);
    expect(CARD_EDGE_MATERIAL.emissiveIntensity).toBeGreaterThan(0);
  });
});
