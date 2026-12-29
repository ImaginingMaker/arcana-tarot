import * as THREE from 'three';
import type { DeckDefinition } from '../types/tarot';

const loader = new THREE.TextureLoader();
const pending = new Map<string, Promise<THREE.Texture>>();
const resolved = new Map<string, THREE.Texture>();
let anisotropy = 4;

export function configureTextureQuality(renderer: THREE.WebGLRenderer): void {
  anisotropy = Math.max(1, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
}

export function loadTexture(url: string): Promise<THREE.Texture> {
  const cached = pending.get(url);
  if (cached) return cached;

  const promise = new Promise<THREE.Texture>((resolve, reject) => {
    loader.load(
      url,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = anisotropy;
        texture.generateMipmaps = true;
        texture.minFilter = THREE.LinearMipmapLinearFilter;
        texture.magFilter = THREE.LinearFilter;
        resolved.set(url, texture);
        resolve(texture);
      },
      undefined,
      (event) => {
        pending.delete(url);
        reject(new Error(`Failed to load texture: ${url}`, { cause: event }));
      },
    );
  });

  pending.set(url, promise);
  return promise;
}

export interface DeckTextures {
  fronts: Record<string, THREE.Texture>;
  back: THREE.Texture;
}

export async function loadDeckTextures(
  deck: DeckDefinition,
  onProgress?: (loaded: number, total: number) => void,
): Promise<DeckTextures> {
  const urls = deck.cards.map((card) => card.image);
  const total = urls.length + (deck.back ? 1 : 0);
  let done = 0;
  const tick = () => {
    done += 1;
    onProgress?.(done, total);
  };

  const backUrl = deck.back;
  const backPromise = backUrl ? loadTexture(backUrl).then((t) => (tick(), t)) : Promise.resolve(null);
  const frontPromises = urls.map((url) => loadTexture(url).then((t) => (tick(), t)));

  const [back, fronts] = await Promise.all([backPromise, Promise.all(frontPromises)]);
  if (!back) throw new Error(`Deck ${deck.id} is missing a back texture`);

  const frontsMap: Record<string, THREE.Texture> = {};
  deck.cards.forEach((card, index) => {
    frontsMap[card.id] = fronts[index];
  });
  return { fronts: frontsMap, back };
}

export function disposeDeckTextures(deck: DeckDefinition): void {
  const urls = [...deck.cards.map((card) => card.image), ...(deck.back ? [deck.back] : [])];
  for (const url of urls) {
    resolved.get(url)?.dispose();
    resolved.delete(url);
    pending.delete(url);
  }
}
