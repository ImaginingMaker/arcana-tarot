import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { getAstrolabeTexture, getDotTexture, getGlowTexture } from './proceduralTextures';

function opsOf(texture: THREE.Texture): string[] {
  const canvas = texture.image as HTMLCanvasElement;
  const ctx = canvas.getContext('2d') as unknown as { __ops: string[] };
  return ctx.__ops;
}

describe('proceduralTextures', () => {
  it('creates and caches the soft particle sprite', () => {
    const texture = getDotTexture();
    expect(texture).toBeInstanceOf(THREE.CanvasTexture);
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
    expect((texture.image as HTMLCanvasElement).width).toBe(64);
    expect(opsOf(texture)).toContain('fillRect');
    expect(getDotTexture()).toBe(texture);
  });

  it('creates and caches the warm halo texture', () => {
    const texture = getGlowTexture();
    expect(texture).toBeInstanceOf(THREE.CanvasTexture);
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
    expect((texture.image as HTMLCanvasElement).width).toBe(256);
    expect(getGlowTexture()).toBe(texture);
  });

  it('draws and caches the detailed astrolabe wheel', () => {
    const texture = getAstrolabeTexture();
    expect(texture).toBeInstanceOf(THREE.CanvasTexture);
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
    const canvas = texture.image as HTMLCanvasElement;
    expect(canvas.width).toBe(1024);
    expect(canvas.height).toBe(1024);
    const ops = opsOf(texture);
    expect(ops.filter((op) => op === 'arc').length).toBeGreaterThan(20);
    expect(ops.filter((op) => op === 'stroke').length).toBeGreaterThan(20);
    expect(ops).toContain('fillText');
    expect(ops).toContain('rotate');
    expect(ops).toContain('save');
    expect(ops).toContain('restore');
    expect(getAstrolabeTexture()).toBe(texture);
  });
});
