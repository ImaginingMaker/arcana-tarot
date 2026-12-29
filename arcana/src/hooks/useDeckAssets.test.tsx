import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DeckTextures } from '../three/textures';
import { getDeck } from '../data/decks';
import type { DeckDefinition } from '../types/tarot';
import { useDeckAssets } from './useDeckAssets';

const mocks = vi.hoisted(() => ({
  loadDeckTextures: vi.fn(),
  disposeDeckTextures: vi.fn(),
}));

vi.mock('../three/textures', () => ({
  loadDeckTextures: mocks.loadDeckTextures,
  disposeDeckTextures: mocks.disposeDeckTextures,
}));

const fakeTextures = { fronts: {}, back: {} } as unknown as DeckTextures;

beforeEach(() => {
  mocks.loadDeckTextures.mockReset();
  mocks.disposeDeckTextures.mockReset();
});

describe('useDeckAssets', () => {
  it('stays idle without a deck', () => {
    const { result } = renderHook(() => useDeckAssets(null));
    expect(result.current).toEqual({ status: 'idle', textures: null, progress: 0 });
    expect(mocks.loadDeckTextures).not.toHaveBeenCalled();
  });

  it('reports progress while loading and settles when ready', async () => {
    const deck = getDeck('rider-waite');
    let reportProgress: ((loaded: number, total: number) => void) | undefined;
    let resolveLoad: ((value: DeckTextures) => void) | undefined;
    mocks.loadDeckTextures.mockImplementation((_deck: DeckDefinition, onProgress?: (l: number, t: number) => void) => {
      reportProgress = onProgress;
      return new Promise<DeckTextures>((resolve) => {
        resolveLoad = resolve;
      });
    });

    const { result } = renderHook(() => useDeckAssets(deck));
    await waitFor(() => expect(result.current.status).toBe('loading'));
    expect(result.current.progress).toBe(0);
    expect(mocks.loadDeckTextures).toHaveBeenCalledWith(deck, expect.any(Function));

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

  it('surfaces load errors', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const deck = getDeck('marseille');
    mocks.loadDeckTextures.mockRejectedValue(new Error('decode failed'));
    const { result } = renderHook(() => useDeckAssets(deck));
    await waitFor(() => expect(result.current.status).toBe('error'));
    expect(result.current.textures).toBeNull();
    expect(result.current.progress).toBe(0);
    expect(consoleError).toHaveBeenCalled();
  });

  it('disposes textures when switching decks and on unmount', async () => {
    const deckA = getDeck('rider-waite');
    const deckB = getDeck('vieville');
    mocks.loadDeckTextures.mockResolvedValue(fakeTextures);

    const { result, rerender, unmount } = renderHook(({ deck }: { deck: DeckDefinition }) => useDeckAssets(deck), {
      initialProps: { deck: deckA },
    });
    await waitFor(() => expect(result.current.status).toBe('ready'));

    rerender({ deck: deckB });
    await waitFor(() => expect(mocks.disposeDeckTextures).toHaveBeenCalledWith(deckA));
    await waitFor(() => expect(result.current.status).toBe('ready'));
    expect(mocks.loadDeckTextures).toHaveBeenCalledWith(deckB, expect.any(Function));

    unmount();
    expect(mocks.disposeDeckTextures).toHaveBeenCalledWith(deckB);
  });
});
