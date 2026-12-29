import { useCallback, useEffect, useMemo, useState } from 'react';
import { DECKS } from '../data/decks';

export interface StartupAssetState {
  status: 'loading' | 'ready' | 'error';
  loaded: number;
  total: number;
  retry: () => void;
  fail: () => void;
}

/** 首屏必要封面需要立即解码；其余牌面只在被选入牌阵时获取。 */
export function preloadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Unable to load image: ${url}`));
    image.src = url;
    if (typeof image.decode === 'function') {
      image.decode().then(
        () => resolve(image),
        () => reject(new Error(`Unable to decode image: ${url}`)),
      );
    }
  });
}

async function dismissGateAfterFonts(): Promise<void> {
  if ('fonts' in document) {
    await document.fonts.ready;
  }
}

export function useStartupAssets(): StartupAssetState {
  const total = DECKS.length + 1;
  const [state, setState] = useState<Pick<StartupAssetState, 'status' | 'loaded'>>({ status: 'loading', loaded: 0 });
  const [attempt, setAttempt] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: 重试需要重新执行完全相同的资源检查。
  useEffect(() => {
    let cancelled = false;
    let loaded = 0;
    setState({ status: 'loading', loaded: 0 });
    const advance = () => {
      if (!cancelled) {
        loaded += 1;
        setState({ status: 'loading', loaded });
      }
    };
    const prepare = async () => {
      const covers = DECKS.map(async (deck) => {
        await preloadImage(deck.cover);
        advance();
      });
      const fonts = dismissGateAfterFonts().then(advance);
      await Promise.all([...covers, fonts]);
      if (!cancelled) setState({ status: 'ready', loaded: total });
    };
    prepare().catch((error: unknown) => {
      console.error(error);
      if (!cancelled) setState({ status: 'error', loaded });
    });
    return () => {
      cancelled = true;
    };
  }, [attempt, total]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  const fail = useCallback(() => setState((current) => ({ ...current, status: 'error' })), []);
  return useMemo(() => ({ ...state, total, retry, fail }), [state, total, retry, fail]);
}
