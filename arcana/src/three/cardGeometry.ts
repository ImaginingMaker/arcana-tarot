import * as THREE from 'three';
import { CARD_HEIGHT, CARD_THICKNESS } from '../config';

const faceCache = new Map<number, THREE.PlaneGeometry>();
const coreCache = new Map<number, THREE.BoxGeometry>();

const keyOf = (width: number) => Math.round(width * 1000);

/** Shared card face geometry sized to preserve the source artwork's aspect ratio. */
export function getFaceGeometry(width: number): THREE.PlaneGeometry {
  const key = keyOf(width);
  let geo = faceCache.get(key);
  if (!geo) {
    geo = new THREE.PlaneGeometry(width, CARD_HEIGHT);
    faceCache.set(key, geo);
  }
  return geo;
}

export function getCoreGeometry(width: number): THREE.BoxGeometry {
  const key = keyOf(width);
  let geo = coreCache.get(key);
  if (!geo) {
    geo = new THREE.BoxGeometry(width, CARD_HEIGHT, CARD_THICKNESS);
    coreCache.set(key, geo);
  }
  return geo;
}

/** Edge / core material shared by all cards: dark lacquer with antique gold sheen. */
export const CARD_EDGE_MATERIAL = new THREE.MeshStandardMaterial({
  color: '#2c2114',
  roughness: 0.42,
  metalness: 0.72,
  emissive: new THREE.Color('#a97a3a'),
  emissiveIntensity: 0.14,
});
