import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeckDefinition } from '../types/tarot';
import { configureTextureQuality, disposeDeckTextures, loadDeckTextures, loadTexture } from './textures';

let loadCalls: string[] = [];

type LoadOnLoad = (texture: THREE.Texture) => void;

function fakeRender(maxAnisotropy: number): THREE.WebGLRenderer {
  return { capabilities: { getMaxAnisotropy: () => maxAnisotropy } } as unknown as THREE.WebGLRenderer;
}

function makeDeck(withBack: boolean, extraCard?: string): DeckDefinition {
  return {
    id: 'test-deck',
    cards: [{ id: 'a', image: '/test/a.png' }, { id: 'b', image: '/test/b.png' }, ...(extraCard ? [{ id: 'c', image: extraCard }] : [])],
    back: withBack ? '/test/back.png' : null,
  } as unknown as DeckDefinition;
}

function mockLoadSuccess(): void {
  vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(function (
    this: THREE.TextureLoader,
    url: string,
    onLoad?: LoadOnLoad,
  ) {
    loadCalls.push(url);
    const texture = new THREE.Texture();
    texture.image = { width: 16, height: 16 };
    queueMicrotask(() => onLoad?.(texture));
    return texture;
  } as unknown as THREE.TextureLoader['load']);
}

beforeEach(() => {
  loadCalls = [];
});

describe('texture loading', () => {
  it('loads once, configures colour space and filtering, and caches the promise', async () => {
    mockLoadSuccess();
    configureTextureQuality(fakeRender(16));
    const first = loadTexture('/test/cache.png');
    const second = loadTexture('/test/cache.png');
    expect(first).toBe(second);
    const texture = await first;
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(texture.anisotropy).toBe(8);
    expect(texture.generateMipmaps).toBe(true);
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(texture.magFilter).toBe(THREE.LinearFilter);
    expect(loadCalls.filter((url) => url === '/test/cache.png')).toHaveLength(1);

    const fake = makeDeck(false, '/test/cache.png');
    disposeDeckTextures(fake);
    await loadTexture('/test/cache.png');
    expect(loadCalls.filter((url) => url === '/test/cache.png')).toHaveLength(2);
    disposeDeckTextures(fake);
  });

  it('clamps anisotropy to the renderer capability', async () => {
    mockLoadSuccess();
    configureTextureQuality(fakeRender(2));
    const texture = await loadTexture('/test/low-aniso.png');
    expect(texture.anisotropy).toBe(2);
    disposeDeckTextures(makeDeck(false, '/test/low-aniso.png'));
  });

  it('loads every card plus back with progress and maps fronts by card id', async () => {
    mockLoadSuccess();
    const deck = makeDeck(true);
    const progress: Array<[number, number]> = [];
    const textures = await loadDeckTextures(deck, (loaded, total) => progress.push([loaded, total]));
    expect(progress).toHaveLength(3);
    expect(progress.every(([, total]) => total === 3)).toBe(true);
    expect(progress[progress.length - 1][0]).toBe(3);
    expect(Object.keys(textures.fronts)).toEqual(['a', 'b']);
    expect(textures.fronts.a).toBeInstanceOf(THREE.Texture);
    expect(textures.back).toBeInstanceOf(THREE.Texture);

    const disposeA = vi.spyOn(textures.fronts.a, 'dispose');
    const disposeBack = vi.spyOn(textures.back, 'dispose');
    disposeDeckTextures(deck);
    expect(disposeA).toHaveBeenCalledTimes(1);
    expect(disposeBack).toHaveBeenCalledTimes(1);

    await loadTexture('/test/a.png');
    expect(loadCalls.filter((url) => url === '/test/a.png')).toHaveLength(2);
    disposeDeckTextures(deck);
  });

  it('rejects when a deck has no back texture', async () => {
    mockLoadSuccess();
    const deck = makeDeck(false);
    await expect(loadDeckTextures(deck)).rejects.toThrow(/missing a back texture/);
    disposeDeckTextures(deck);
  });

  it('rejects failed loads, clears the pending cache and allows retry', async () => {
    let attempts = 0;
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(function (
      this: THREE.TextureLoader,
      url: string,
      onLoad?: LoadOnLoad,
      _onProgress?: unknown,
      onError?: (event: unknown) => void,
    ) {
      attempts += 1;
      loadCalls.push(url);
      if (attempts === 1) {
        queueMicrotask(() => onError?.(new Error('network down')));
        return new THREE.Texture();
      }
      const texture = new THREE.Texture();
      queueMicrotask(() => onLoad?.(texture));
      return texture;
    } as unknown as THREE.TextureLoader['load']);

    await expect(loadTexture('/test/fail.png')).rejects.toThrow('Failed to load texture: /test/fail.png');
    const retried = await loadTexture('/test/fail.png');
    expect(retried).toBeInstanceOf(THREE.Texture);
    expect(attempts).toBe(2);
    disposeDeckTextures(makeDeck(false, '/test/fail.png'));
  });
});
