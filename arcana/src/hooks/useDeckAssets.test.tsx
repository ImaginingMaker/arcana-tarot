import { act, renderHook, waitFor } from '@testing-library/react';
import type * as THREE from 'three';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getDeck } from '../data/decks';
import type { DeckTextures } from '../three/textures';
import type { DeckDefinition } from '../types/tarot';
import { useDeckAssets } from './useDeckAssets';

const mocks = vi.hoisted(() => ({
  acquireDeckShellTextures: vi.fn(),
  acquireTexture: vi.fn(),
  releaseShell: vi.fn(),
}));

vi.mock('../three/textures', () => ({
  acquireDeckShellTextures: mocks.acquireDeckShellTextures,
  acquireTexture: mocks.acquireTexture,
}));

const back = { image: { width: 720, height: 1300 } } as THREE.Texture;
const face = { image: { width: 720, height: 1340 } } as unknown as THREE.Texture;
const shellTextures: DeckTextures = { fronts: {}, back };
const shellSuccess = () => ({ ready: Promise.resolve(shellTextures), release: mocks.releaseShell });
const faceSuccess = () => ({ ready: Promise.resolve(face), release: vi.fn() });

beforeEach(() => {
  mocks.acquireDeckShellTextures.mockReset();
  mocks.acquireTexture.mockReset();
  mocks.releaseShell.mockReset();
  mocks.acquireDeckShellTextures.mockImplementation(shellSuccess);
  mocks.acquireTexture.mockImplementation(faceSuccess);
});

describe('牌背阶段与失败重试', () => {
  it('无牌组时保持空闲', () => {
    const { result } = renderHook(() => useDeckAssets(null));
    expect(result.current).toMatchObject({ status: 'idle', textures: null, progress: 0 });
    expect(mocks.acquireDeckShellTextures).not.toHaveBeenCalled();
    expect(mocks.acquireTexture).not.toHaveBeenCalled();
  });

  it('缺少牌背时报告不可恢复错误，不会永久等待或发出无用请求', async () => {
    const deck = { ...getDeck('rider-waite'), back: null };
    const { result } = renderHook(() => useDeckAssets(deck));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.retry).toBeUndefined();
    expect(mocks.acquireDeckShellTextures).not.toHaveBeenCalled();
    expect(mocks.acquireTexture).not.toHaveBeenCalled();
  });

  it('牌背独立报告进度，不等待所有正面', async () => {
    const deck = getDeck('rider-waite');
    let reportProgress!: (loaded: number, total: number) => void;
    let resolveShell!: (textures: DeckTextures) => void;
    mocks.acquireDeckShellTextures.mockImplementation(
      (_deck: DeckDefinition, onProgress: (loaded: number, total: number) => void) => {
        reportProgress = onProgress;
        return {
          ready: new Promise<DeckTextures>((resolve) => {
            resolveShell = resolve;
          }),
          release: mocks.releaseShell,
        };
      },
    );
    const { result } = renderHook(() => useDeckAssets(deck));
    await waitFor(() => expect(mocks.acquireDeckShellTextures).toHaveBeenCalled());
    act(() => reportProgress(0, 1));
    expect(result.current.progress).toBe(0);
    act(() => reportProgress(1, 1));
    expect(result.current.progress).toBe(1);
    expect(result.current.status).toBe('loading');

    await act(async () => resolveShell(shellTextures));
    expect(result.current.status).toBe('ready');
    expect(result.current.textures?.fronts).toEqual({});
    expect(mocks.acquireTexture).not.toHaveBeenCalled();
  });

  it('牌背失败可以在原位重试', async () => {
    const deck = getDeck('marseille');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.acquireDeckShellTextures
      .mockReturnValueOnce({ ready: Promise.reject(new Error('decode failed')), release: mocks.releaseShell })
      .mockImplementation(shellSuccess);
    const { result } = renderHook(() => useDeckAssets(deck));
    await waitFor(() => expect(result.current.status).toBe('error'));
    act(() => result.current.retry?.());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(mocks.acquireDeckShellTextures).toHaveBeenCalledTimes(2);
  });

  it('切换牌组与卸载时释放各自引用', async () => {
    const a = getDeck('rider-waite');
    const b = getDeck('vieville');
    const { result, rerender, unmount } = renderHook(({ deck }: { deck: DeckDefinition }) => useDeckAssets(deck), {
      initialProps: { deck: a },
    });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    rerender({ deck: b });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(mocks.releaseShell).toHaveBeenCalledTimes(1);
    unmount();
    expect(mocks.releaseShell).toHaveBeenCalledTimes(2);
  });
});

describe('按需正面图', () => {
  it('只加载指定牌，并让重复请求与未知 id 自然去重', async () => {
    const deck = getDeck('rider-waite');
    const { result, rerender } = renderHook(({ ids }: { ids: string[] }) => useDeckAssets(deck, ids), {
      initialProps: { ids: ['cups-01', 'major-00'] },
    });
    await waitFor(() => expect(result.current.textures?.fronts['cups-01']).toBe(face));
    expect(result.current.textures?.fronts['major-00']).toBe(face);
    expect(mocks.acquireTexture).toHaveBeenCalledTimes(2);
    expect(mocks.acquireTexture).toHaveBeenCalledWith('/decks/rider-waite/cards/cups-01.webp');

    act(() => result.current.ensureCards(['cups-01', 'not-a-card']));
    expect(mocks.acquireTexture).toHaveBeenCalledTimes(2);
    rerender({ ids: ['cups-01', 'major-00'] });
    expect(mocks.acquireTexture).toHaveBeenCalledTimes(2);
  });

  it('正面失败不影响其他牌，单张重试后会清除错误', async () => {
    const deck = getDeck('rider-waite');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mocks.acquireTexture.mockReturnValueOnce({ ready: Promise.reject(new Error('image failed')), release: vi.fn() });
    const { result } = renderHook(() => useDeckAssets(deck, ['major-00']));
    await waitFor(() => expect(result.current.failedCards).toEqual(['major-00']));
    expect(result.current.status).toBe('ready');

    act(() => result.current.ensureCards(['major-00']));
    await waitFor(() => expect(result.current.textures?.fronts['major-00']).toBe(face));
    expect(result.current.failedCards).toEqual([]);
    expect(mocks.acquireTexture).toHaveBeenCalledTimes(2);
  });

  it('重新洗牌清空抽牌后释放旧正面纹理与失败状态', async () => {
    const deck = getDeck('rider-waite');
    const releases = [vi.fn(), vi.fn()];
    mocks.acquireTexture.mockImplementation(() => ({ ready: Promise.resolve(face), release: releases.shift() }));
    const { result, rerender } = renderHook(({ ids }: { ids: string[] }) => useDeckAssets(deck, ids), {
      initialProps: { ids: ['major-00', 'cups-01'] },
    });
    await waitFor(() => expect(Object.keys(result.current.textures?.fronts ?? {})).toHaveLength(2));
    rerender({ ids: [] });
    await waitFor(() => expect(result.current.textures?.fronts).toEqual({}));
    expect(result.current.failedCards).toEqual([]);
    expect(releases).toHaveLength(0);
  });

  it('正面失败迟到且请求已失效时不会污染错误状态', async () => {
    const deck = getDeck('rider-waite');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const release = vi.fn();
    let reject!: (error: Error) => void;
    mocks.acquireTexture.mockReturnValueOnce({
      ready: new Promise((_resolve, rejectPromise) => {
        reject = rejectPromise;
      }),
      release,
    });
    const { result, rerender } = renderHook(({ ids }: { ids: string[] }) => useDeckAssets(deck, ids), {
      initialProps: { ids: ['major-00'] },
    });
    rerender({ ids: [] });
    await waitFor(() => expect(release).toHaveBeenCalledTimes(1));
    await act(async () => reject(new Error('late failure')));
    expect(result.current.failedCards).toEqual([]);
    expect(result.current.textures?.fronts).toEqual({});
  });

  it('快速切换牌组后，迟到的正面请求不会写入新牌组并会释放引用', async () => {
    const a = getDeck('rider-waite');
    const b = getDeck('marseille');
    const releaseA = vi.fn();
    mocks.acquireTexture.mockReturnValue({ ready: Promise.resolve(face), release: releaseA });
    const { result, rerender } = renderHook(
      ({ deck, ids }: { deck: DeckDefinition; ids: string[] }) => useDeckAssets(deck, ids),
      {
        initialProps: { deck: a, ids: ['major-00'] },
      },
    );
    rerender({ deck: b, ids: [] });
    await waitFor(() => expect(releaseA).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.textures?.fronts['major-00']).toBeUndefined();
    expect(result.current.textures?.fronts).toEqual({});
  });
});
