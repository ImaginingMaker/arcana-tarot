import { useEffect, useState } from 'react';
import type { DeckDefinition } from '../types/tarot';
import type { DeckTextures, TextureRequest } from '../three/textures';

export interface DeckAssetState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  textures: DeckTextures | null;
  progress: number;
  retry?: () => void;
}

const IDLE: DeckAssetState = { status: 'idle', textures: null, progress: 0 };

/**
 * 只加载当前阅读牌组；由纹理引用计数保证切换与重试期间不会误释放资源。
 */
export function useDeckAssets(deck: DeckDefinition | null): DeckAssetState {
  const [state, setState] = useState<DeckAssetState>(IDLE);
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 重试次数用于重新请求同一牌组。
  useEffect(() => {
    if (!deck) {
      setState(IDLE);
      return;
    }
    let cancelled = false;
    let request: TextureRequest<DeckTextures> | undefined;
    setState({ status: 'loading', textures: null, progress: 0 });

    const load = async () => {
      try {
        // 与 3D 场景共享分包，首页不提前下载 Three.js。
        const { acquireDeckTextures } = await import('../three/textures');
        if (cancelled) return;
        request = acquireDeckTextures(deck, (loaded, total) => {
          if (cancelled) return;
          const progress = total > 0 ? loaded / total : 0;
          setState((prev) => (prev.status === 'loading' ? { ...prev, progress } : prev));
        });
        const textures = await request.ready;
        if (!cancelled) setState({ status: 'ready', textures, progress: 1 });
      } catch (error) {
        console.error(error);
        if (!cancelled) setState({ status: 'error', textures: null, progress: 0 });
      }
    };
    void load();

    return () => {
      cancelled = true;
      request?.release();
    };
  }, [deck, attempt]);

  if (state.status === 'error') {
    return { ...state, retry: () => setAttempt((value) => value + 1) };
  }
  return state;
}
