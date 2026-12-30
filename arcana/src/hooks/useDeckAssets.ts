import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three';
import type { DeckTextures, TextureRequest } from '../three/textures';
import type { DeckDefinition } from '../types/tarot';

export interface DeckAssetState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  textures: DeckTextures | null;
  /** 已完成的牌背阶段，全部记录 0..1，不混入按需牌面数量。 */
  progress: number;
  failedCards: string[];
  ensureCards: (ids: string[]) => void;
  retry?: () => void;
}

const NO_CARDS = () => undefined;
const IDLE: DeckAssetState = { status: 'idle', textures: null, progress: 0, failedCards: [], ensureCards: NO_CARDS };

interface FaceRequest {
  cardId: string;
  request: TextureRequest<THREE.Texture> | null;
}

/**
 * 首次进入牌组只取牌背；抽中后再按需获取正面。
 * 每张正面都有自己的引用和释放周期，重复点击不会重复请求。
 */
export function useDeckAssets(deck: DeckDefinition | null, requestedCardIds: string[] = []): DeckAssetState {
  const [state, setState] = useState<Omit<DeckAssetState, 'ensureCards'>>(IDLE);
  const [attempt, setAttempt] = useState(0);
  const faceRequestsRef = useRef<FaceRequest[]>([]);
  const requestedKey = requestedCardIds.join('\u0001');

  // biome-ignore lint/correctness/useExhaustiveDependencies: 重试时重新获取已释放的牌背与牌面。
  useEffect(() => {
    if (!deck) {
      faceRequestsRef.current = [];
      setState(IDLE);
      return;
    }
    if (deck.back === null) {
      faceRequestsRef.current = [];
      setState({ ...IDLE, status: 'error' });
      return;
    }
    let cancelled = false;
    let shellRequest: TextureRequest<DeckTextures> | undefined;
    faceRequestsRef.current = [];
    setState({ status: 'loading', textures: null, progress: 0, failedCards: [] });

    const load = async () => {
      try {
        const { acquireDeckShellTextures } = await import('../three/textures');
        if (cancelled) return;
        shellRequest = acquireDeckShellTextures(deck, (loaded, total) => {
          if (!cancelled) {
            setState((previous) => ({ ...previous, status: 'loading', progress: loaded / total }));
          }
        });
        const textures = await shellRequest.ready;
        if (!cancelled) setState((previous) => ({ ...previous, status: 'ready', textures, progress: 1 }));
      } catch (error) {
        console.error(error);
        if (!cancelled) setState((previous) => ({ ...previous, status: 'error', progress: 0 }));
      }
    };
    void load();

    return () => {
      cancelled = true;
      shellRequest?.release();
      for (const { request } of faceRequestsRef.current) request?.release();
      faceRequestsRef.current = [];
    };
  }, [deck, attempt]);

  // 清理上一轮抽到或请求失败的牌，避免同一牌组反复占卜时显存无限增长。
  useEffect(() => {
    const requestedIds = requestedKey ? requestedKey.split('\u0001') : [];
    const requested = new Set(requestedIds);
    const kept: FaceRequest[] = [];
    for (const entry of faceRequestsRef.current) {
      if (requested.has(entry.cardId)) kept.push(entry);
      else {
        entry.request?.release();
        setState((previous) => ({
          ...previous,
          failedCards: previous.failedCards.filter((id) => id !== entry.cardId),
          textures: previous.textures
            ? {
                ...previous.textures,
                fronts: Object.fromEntries(
                  Object.entries(previous.textures.fronts).filter(([id]) => id !== entry.cardId),
                ),
              }
            : previous.textures,
        }));
      }
    }
    faceRequestsRef.current = kept;
  }, [requestedKey]);

  const ensureCards = useCallback(
    (ids: string[]) => {
      if (!deck) return;
      const pendingOrLoaded = new Set(faceRequestsRef.current.map((entry) => entry.cardId));
      for (const id of ids) {
        const card = deck.cards.find((entry) => entry.id === id);
        if (!card || pendingOrLoaded.has(id)) continue;
        pendingOrLoaded.add(id);
        const entry: FaceRequest = { cardId: id, request: null };
        // 在异步模块导入之前登记，防止快速换牌组时遗漏未完成的引用。
        faceRequestsRef.current.push(entry);
        void (async () => {
          const { acquireTexture } = await import('../three/textures');
          const request = acquireTexture(card.image);
          entry.request = request;
          if (!faceRequestsRef.current.includes(entry)) {
            request.release();
            // 失效请求仍可能迟到失败；注册拒绝处理，避免未处理的 Promise 异常。
            void request.ready.catch(() => undefined);
            return;
          }
          const texture = await request.ready;
          if (!faceRequestsRef.current.includes(entry)) return;
          setState((previous) => {
            if (!previous.textures || previous.textures.fronts[id]) return previous;
            return {
              ...previous,
              failedCards: previous.failedCards.filter((cardId) => cardId !== id),
              textures: {
                ...previous.textures,
                fronts: { ...previous.textures.fronts, [id]: texture },
              },
            };
          });
        })().catch((error: unknown) => {
          // 切换牌组或清除旧牌阵后，迟到的失败不能污染当前牌面的错误状态。
          if (!faceRequestsRef.current.includes(entry)) return;
          console.error(error);
          faceRequestsRef.current = faceRequestsRef.current.filter((candidate) => candidate !== entry);
          setState((previous) => ({
            ...previous,
            failedCards: previous.failedCards.includes(id) ? previous.failedCards : [...previous.failedCards, id],
          }));
        });
      }
    },
    [deck],
  );

  useEffect(() => {
    if (requestedKey) ensureCards(requestedKey.split('\u0001'));
  }, [requestedKey, ensureCards]);

  const retry = useCallback(() => setAttempt((value) => value + 1), []);
  return useMemo(
    () => ({
      ...state,
      ensureCards,
      retry: state.status === 'error' && deck?.back ? retry : undefined,
    }),
    [state, ensureCards, retry, deck?.back],
  );
}
