import { useEffect, useState } from 'react';
import type { DeckDefinition } from '../types/tarot';
import { disposeDeckTextures, loadDeckTextures } from '../three/textures';
import type { DeckTextures } from '../three/textures';

export interface DeckAssetState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  textures: DeckTextures | null;
  progress: number;
}

const IDLE: DeckAssetState = { status: 'idle', textures: null, progress: 0 };

/**
 * Loads all card textures for the deck currently being read.
 * Textures are disposed when the deck changes / scene unmounts to keep GPU memory bounded.
 */
export function useDeckAssets(deck: DeckDefinition | null): DeckAssetState {
  const [state, setState] = useState<DeckAssetState>(IDLE);

  useEffect(() => {
    if (!deck) {
      setState(IDLE);
      return;
    }
    let cancelled = false;
    setState({ status: 'loading', textures: null, progress: 0 });

    loadDeckTextures(deck, (loaded, total) => {
      if (cancelled) return;
      const progress = total > 0 ? loaded / total : 0;
      setState((prev) => (prev.status === 'loading' ? { ...prev, progress } : prev));
    })
      .then((textures) => {
        if (!cancelled) setState({ status: 'ready', textures, progress: 1 });
      })
      .catch((error: unknown) => {
        console.error(error);
        if (!cancelled) setState({ status: 'error', textures: null, progress: 0 });
      });

    return () => {
      cancelled = true;
      disposeDeckTextures(deck);
    };
  }, [deck]);

  return state;
}
