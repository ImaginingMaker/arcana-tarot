import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DECKS } from '../data/decks';
import { preloadImage, useStartupAssets } from './useStartupAssets';

let decodeImplementations: ((url: string) => Promise<void>)[] = [];
const requestedUrls: string[] = [];

class FakeImage {
  decoding = 'async';
  naturalWidth = 900;
  naturalHeight = 1575;
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;

  set src(url: string) {
    requestedUrls.push(url);
    this.url = url;
  }

  url = '';

  decode(): Promise<void> {
    return decodeImplementations.shift()?.(this.url) ?? Promise.resolve();
  }
}

describe('preloadImage', () => {
  afterEach(() => {
    decodeImplementations = [];
    requestedUrls.length = 0;
    vi.unstubAllGlobals();
  });

  it('只等待封面解码，不加载全部正面牌图', async () => {
    vi.stubGlobal('Image', FakeImage);
    let release!: () => void;
    decodeImplementations = [
      () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    ];
    const pending = preloadImage('/decks/rider-waite/cover.webp');
    await Promise.resolve();
    expect(requestedUrls).toEqual(['/decks/rider-waite/cover.webp']);
    act(release);
    await expect(pending).resolves.toBeTruthy();
  });
});

describe('useStartupAssets', () => {
  afterEach(() => {
    decodeImplementations = [];
    requestedUrls.length = 0;
    vi.unstubAllGlobals();
  });

  it('五张封面和字体准备完毕后才打开档案', async () => {
    vi.stubGlobal('Image', FakeImage);
    decodeImplementations = DECKS.map(() => () => Promise.resolve());
    const { result } = renderHook(() => useStartupAssets());
    expect(result.current.status).toBe('loading');
    expect(result.current.total).toBe(DECKS.length + 1);
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.loaded).toBe(result.current.total);
  });

  it('某张封面失败后，迟到的成功结果不会清除错误', async () => {
    vi.stubGlobal('Image', FakeImage);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let releaseSecond!: () => void;
    const second = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });
    decodeImplementations = [
      () => Promise.reject(new Error('broken cover')),
      () => second,
      ...DECKS.slice(2).map(() => () => Promise.resolve()),
    ];
    const { result } = renderHook(() => useStartupAssets());
    await waitFor(() => expect(result.current.status).toBe('error'));
    await act(async () => {
      releaseSecond();
      await Promise.resolve();
    });
    expect(result.current.status).toBe('error');
    expect(result.current.loaded).toBeLessThan(result.current.total);
  });

  it('允许真实解码失败后重试', async () => {
    vi.stubGlobal('Image', FakeImage);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let shouldFail = true;
    decodeImplementations = DECKS.map(
      () => () => (shouldFail ? Promise.reject(new Error('decode')) : Promise.resolve()),
    );
    const { result } = renderHook(() => useStartupAssets());
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.loaded).toBeLessThan(result.current.total);

    shouldFail = false;
    decodeImplementations = DECKS.map(() => () => Promise.resolve());
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.loaded).toBe(result.current.total);
    expect(decodeImplementations).toHaveLength(0);
  });
});
