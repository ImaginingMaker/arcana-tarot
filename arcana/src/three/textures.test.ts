import * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeckDefinition } from '../types/tarot';
import { rememberCoverImage } from '../hooks/startupImageCache';
import { acquireDeckShellTextures, acquireDeckTextures, acquireTexture, configureTextureQuality } from './textures';

interface LoadCall {
  url: string;
  onLoad?: (texture: THREE.Texture) => void;
  onError?: (error: unknown) => void;
}

function fakeRenderer(maxAnisotropy: number): THREE.WebGLRenderer {
  return { capabilities: { getMaxAnisotropy: () => maxAnisotropy } } as THREE.WebGLRenderer;
}

function makeDeck(withBack: boolean, extraCard?: string): DeckDefinition {
  return {
    id: 'test-deck',
    cards: [
      { id: 'a', image: '/test/a.png' },
      { id: 'b', image: '/test/b.png' },
      ...(extraCard ? [{ id: 'c', image: extraCard }] : []),
    ],
    back: withBack ? '/test/back.png' : null,
  } as DeckDefinition;
}

describe('纹理资源生命周期', () => {
  let calls: LoadCall[];

  beforeEach(() => {
    calls = [];
    vi.spyOn(THREE.TextureLoader.prototype, 'load').mockImplementation(function (
      this: THREE.TextureLoader,
      url: string,
      onLoad?: (texture: THREE.Texture) => void,
      _onProgress?: unknown,
      onError?: (error: unknown) => void,
    ) {
      calls.push({ url, onLoad, onError });
      return new THREE.Texture();
    } as unknown as THREE.TextureLoader['load']);
  });

  it('已解码封面直接复用，不再发起图片请求', async () => {
    const url = '/decks/rider-waite/cover.webp';
    const image = document.createElement('img');
    rememberCoverImage(url, image);
    const request = acquireTexture(url);
    const texture = await request.ready;
    expect(texture.image).toBe(image);
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(texture.version).toBeGreaterThan(0);
    expect(calls).toHaveLength(0);
    request.release();
  });

  it('同一 URL 共用一个加载，并设置纹理参数', async () => {
    configureTextureQuality(fakeRenderer(16));
    const first = acquireTexture('/test/cache.png');
    const second = acquireTexture('/test/cache.png');
    expect(first.ready).toBe(second.ready);
    expect(calls).toHaveLength(1);

    const texture = new THREE.Texture();
    texture.image = { width: 16, height: 16 };
    calls[0].onLoad?.(texture);
    await expect(first.ready).resolves.toBe(texture);
    expect(texture.colorSpace).toBe(THREE.SRGBColorSpace);
    expect(texture.anisotropy).toBe(8);
    expect(texture.generateMipmaps).toBe(true);
    expect(texture.minFilter).toBe(THREE.LinearMipmapLinearFilter);
    expect(texture.magFilter).toBe(THREE.LinearFilter);

    const dispose = vi.spyOn(texture, 'dispose');
    first.release();
    first.release();
    expect(dispose).not.toHaveBeenCalled();
    second.release();
    expect(dispose).toHaveBeenCalledTimes(1);
  });

  it('限制各向异性采样不超过设备能力', async () => {
    configureTextureQuality(fakeRenderer(2));
    const request = acquireTexture('/test/aniso.png');
    const texture = new THREE.Texture();
    calls[0].onLoad?.(texture);
    await request.ready;
    expect(texture.anisotropy).toBe(2);
    request.release();
  });

  it('最后一个引用释放后，后续请求会重新加载', async () => {
    const first = acquireTexture('/test/reload.png');
    const texture = new THREE.Texture();
    calls[0].onLoad?.(texture);
    await first.ready;
    first.release();

    const second = acquireTexture('/test/reload.png');
    expect(calls).toHaveLength(2);
    calls[1].onLoad?.(new THREE.Texture());
    await second.ready;
    second.release();
  });

  it('未完成加载可被释放，迟到的纹理立即销毁', async () => {
    const request = acquireTexture('/test/pending.png');
    const texture = new THREE.Texture();
    const dispose = vi.spyOn(texture, 'dispose');
    request.release();
    calls[0].onLoad?.(texture);
    await request.ready;
    expect(dispose).toHaveBeenCalledTimes(1);
    expect(texture.colorSpace).not.toBe(THREE.SRGBColorSpace);
  });

  it('加载失败可重试', async () => {
    const failed = acquireTexture('/test/fail.png');
    const pending = expect(failed.ready).rejects.toThrow('Failed to load texture: /test/fail.png');
    calls[0].onError?.(new Error('network down'));
    await pending;
    failed.release();

    const retried = acquireTexture('/test/fail.png');
    expect(calls).toHaveLength(2);
    const texture = new THREE.Texture();
    calls[1].onLoad?.(texture);
    await expect(retried.ready).resolves.toBe(texture);
    retried.release();
  });

  it('加载所有牌面与牌背并报告进度', async () => {
    const deck = makeDeck(true);
    const request = acquireDeckTextures(deck);
    const progress: Array<[number, number]> = [];
    const observed = acquireDeckTextures(deck, (loaded, total) => progress.push([loaded, total]));
    expect(calls).toHaveLength(3);
    for (const call of calls) call.onLoad?.(new THREE.Texture());

    const textures = await observed.ready;
    expect(Object.keys(textures.fronts)).toEqual(['a', 'b']);
    expect(progress).toEqual([
      [1, 3],
      [2, 3],
      [3, 3],
    ]);

    const disposeA = vi.spyOn(textures.fronts.a, 'dispose');
    const disposeBack = vi.spyOn(textures.back, 'dispose');
    request.release();
    expect(disposeA).not.toHaveBeenCalled();
    expect(disposeBack).not.toHaveBeenCalled();
    observed.release();
    expect(disposeA).toHaveBeenCalledTimes(1);
    expect(disposeBack).toHaveBeenCalledTimes(1);
  });

  it('牌背阶段只请求一张共享纹理，不提前加载正面', async () => {
    const deck = makeDeck(true);
    const request = acquireDeckShellTextures(deck);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('/test/back.png');
    calls[0].onLoad?.(new THREE.Texture());
    const textures = await request.ready;
    expect(textures.fronts).toEqual({});
    expect(textures.back).toBeInstanceOf(THREE.Texture);
    request.release();
  });

  it('缺牌背时直接宣告不可加载', async () => {
    const deck = makeDeck(false);
    const request = acquireDeckTextures(deck);
    await expect(request.ready).rejects.toThrow(/missing a back texture/);
    request.release();
    expect(calls).toHaveLength(0);
  });
});
