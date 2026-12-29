import * as THREE from 'three';
import { getPreloadedCover } from '../hooks/startupImageCache';
import type { DeckDefinition } from '../types/tarot';

export interface TextureRequest<T> {
  ready: Promise<T>;
  /** 幂等释放；所有引用释放后才会销毁纹理。 */
  release: () => void;
}

interface TextureEntry {
  promise: Promise<THREE.Texture>;
  texture: THREE.Texture | null;
  refs: number;
  released: boolean;
}

const loader = new THREE.TextureLoader();
const entries = new Map<string, TextureEntry>();
let anisotropy = 4;

export function configureTextureQuality(renderer: THREE.WebGLRenderer): void {
  anisotropy = Math.max(1, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
}

/** 每个调用方持有独立引用，未完成的加载被释放后会立即丢弃新纹理。 */
export function acquireTexture(url: string): TextureRequest<THREE.Texture> {
  let entry = entries.get(url);
  if (!entry) {
    const created: TextureEntry = {
      texture: null,
      refs: 0,
      released: false,
      promise: Promise.resolve(new THREE.Texture()),
    };
    created.promise = new Promise<THREE.Texture>((resolve, reject) => {
      const complete = (texture: THREE.Texture) => {
        if (created.released) {
          texture.dispose();
          resolve(texture);
          return;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = anisotropy;
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        created.texture = texture;
        resolve(texture);
      };
      const preloaded = getPreloadedCover(url);
      if (preloaded) {
        queueMicrotask(() => {
          const texture = new THREE.Texture(preloaded);
          texture.needsUpdate = true;
          complete(texture);
        });
        return;
      }
      loader.load(url, complete, undefined, (event) => {
        // 加载失败不缓存 rejected promise，允许后续重试。
        if (entries.get(url) === created) entries.delete(url);
        created.texture = null;
        reject(new Error(`Failed to load texture: ${url}`, { cause: event }));
      });
    });
    entry = created;
    entries.set(url, entry);
  }

  const owner = entry;
  owner.refs += 1;
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    owner.refs -= 1;
    if (owner.refs > 0) return;
    owner.released = true;
    owner.texture?.dispose();
    owner.texture = null;
    if (entries.get(url) === owner) entries.delete(url);
  };
  return { ready: owner.promise, release };
}

export interface DeckTextures {
  fronts: Record<string, THREE.Texture>;
  back: THREE.Texture;
}

export function acquireDeckTextures(
  deck: DeckDefinition,
  onProgress?: (loaded: number, total: number) => void,
  cardIds?: readonly string[],
): TextureRequest<DeckTextures> {
  if (!deck.back) {
    return {
      ready: Promise.reject(new Error(`Deck ${deck.id} is missing a back texture`)),
      release: () => undefined,
    };
  }

  const selectedIds = cardIds ? new Set(cardIds) : null;
  const selectedCards = selectedIds ? deck.cards.filter((card) => selectedIds.has(card.id)) : deck.cards;
  const requests = [deck.back, ...selectedCards.map((card) => card.image)].map(acquireTexture);
  let done = 0;
  let released = false;
  const textures = requests.map((request) =>
    request.ready.then((texture) => {
      if (!released) {
        done += 1;
        onProgress?.(done, requests.length);
      }
      return texture;
    }),
  );

  return {
    ready: Promise.all(textures).then(([back, ...fronts]) => {
      if (!back) throw new Error(`Deck ${deck.id} is missing a back texture`);
      const frontsMap: Record<string, THREE.Texture> = {};
      selectedCards.forEach((card, index) => {
        frontsMap[card.id] = fronts[index];
      });
      return { fronts: frontsMap, back };
    }),
    release: () => {
      if (released) return;
      released = true;
      for (const request of requests) request.release();
    },
  };
}

/** 牌阵只需要先共享一张牌背，正面内容在真正抽中后再逐个获取。 */
export function acquireDeckShellTextures(
  deck: DeckDefinition,
  onProgress?: (loaded: number, total: number) => void,
): TextureRequest<DeckTextures> {
  return acquireDeckTextures(deck, onProgress, []);
}
