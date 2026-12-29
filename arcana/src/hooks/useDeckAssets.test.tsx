import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeckTextures } from '../three/textures';
import { getDeck } from '../data/decks';
import type { DeckDefinition } from '../types/tarot';
import { useDeckAssets } from './useDeckAssets';

const mocks = vi.hoisted(() => ({
  acquireDeckTextures: vi.fn(),
  release: vi.fn(),
}));

vi.mock('../three/textures', () => ({
  acquireDeckTextures: mocks.acquireDeckTextures,
}));

const fakeTextures = { fronts: {}, back: {} } as unknown as DeckTextures;

beforeEach(() => {
  mocks.acquireDeckTextures.mockReset();
  mocks.release.mockReset();
});

describe('useDeckAssets', () => {
  it('无牌组时保持空闲', () => {
    const { result } = renderHook(() => useDeckAssets(null));
    expect(result.current).toMatchObject({ status: 'idle', textures: null, progress: 0 });
    expect(mocks.acquireDeckTextures).not.toHaveBeenCalled();
  });

  it('加载时报告进度，完成后提供纹理', async () => {
    const deck = getDeck('rider-waite');
    let reportProgress: ((loaded: number, total: number) => void) | undefined;
    let resolveLoad: ((value: DeckTextures) => void) | undefined;
    mocks.acquireDeckTextures.mockImplementation(
      (_deck: DeckDefinition, onProgress?: (l: number, t: number) => void) => {
        reportProgress = onProgress;
        return {
          ready: new Promise<DeckTextures>((resolve) => {
            resolveLoad = resolve;
          }),
          release: mocks.release,
        };
      },
    );

    const { result } = renderHook(() => useDeckAssets(deck));
    await waitFor(() => expect(result.current.status).toBe('loading'));
    expect(result.current.progress).toBe(0);
    expect(mocks.acquireDeckTextures).toHaveBeenCalledWith(deck, expect.any(Function));

    act(() => reportProgress?.(1, 4));
    expect(result.current.progress).toBeCloseTo(0.25, 6);
    expect(result.current.status).toBe('loading');

    await act(async () => {
      resolveLoad?.(fakeTextures);
    });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(result.current.progress).toBe(1);
    expect(result.current.textures).toBe(fakeTextures);
  });

  it('加载失败进入错误状态', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const deck = getDeck('marseille');
    mocks.acquireDeckTextures.mockReturnValue({
      ready: Promise.reject(new Error('decode failed')),
      release: mocks.release,
    });
    const { result } = renderHook(() => useDeckAssets(deck));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.textures).toBeNull();
    expect(result.current.progress).toBe(0);
    expect(consoleError).toHaveBeenCalled();
    mocks.acquireDeckTextures.mockReturnValue({ ready: Promise.resolve(fakeTextures), release: mocks.release });
    act(() => result.current.retry?.());
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(mocks.acquireDeckTextures).toHaveBeenCalledTimes(2);
  });

  it('切换牌组与卸载时释放各自持有的引用', async () => {
    const deckA = getDeck('rider-waite');
    const deckB = getDeck('vieville');
    mocks.acquireDeckTextures.mockReturnValue({ ready: Promise.resolve(fakeTextures), release: mocks.release });

    const { result, rerender, unmount } = renderHook(({ deck }: { deck: DeckDefinition }) => useDeckAssets(deck), {
      initialProps: { deck: deckA },
    });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    rerender({ deck: deckB });
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(mocks.release).toHaveBeenCalledTimes(1);
    expect(mocks.acquireDeckTextures).toHaveBeenCalledWith(deckB, expect.any(Function));

    unmount();
    expect(mocks.release).toHaveBeenCalledTimes(2);
  });
});
