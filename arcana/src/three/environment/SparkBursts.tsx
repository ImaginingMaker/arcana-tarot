import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { SPREADS } from '../../data/spreads';
import { clamp, easeOutQuint } from '../../lib/math';
import { useReadingStore } from '../../store/useReadingStore';
import { getDotTexture } from '../proceduralTextures';
import { useRenderProfile } from '../RenderProfileContext';

interface BurstData {
  id: number;
  origin: [number, number, number];
}

const PARTICLE_COUNT = 46;
const BURST_DURATION = 1.2;

function Burst({ id, origin, onDone }: BurstData & { onDone: (id: number) => void }) {
  const startRef = useRef(performance.now() / 1000);
  const finishedRef = useRef(false);

  const data = useMemo(() => {
    const directions: THREE.Vector3[] = [];
    const speeds: number[] = [];
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      directions.push(
        new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta),
          Math.cos(phi) * 0.85 + 0.3,
          Math.sin(phi) * Math.sin(theta) * 0.6 + 0.32,
        ).normalize(),
      );
      speeds.push(0.75 + Math.random() * 1.65);
    }
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { directions, speeds, positions, geometry };
  }, []);

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: getDotTexture(),
        color: new THREE.Color('#ffd892'),
        size: 0.1,
        sizeAttenuation: true,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [],
  );

  useEffect(
    () => () => {
      data.geometry.dispose();
      material.dispose();
    },
    [data, material],
  );

  useFrame(() => {
    const elapsed = performance.now() / 1000 - startRef.current;
    const u = elapsed / BURST_DURATION;
    if (u >= 1) {
      if (!finishedRef.current) {
        finishedRef.current = true;
        onDone(id);
      }
      return;
    }
    const spread = easeOutQuint(clamp(u));
    const fade = (1 - u) ** 1.7;
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const dir = data.directions[i];
      const radius = data.speeds[i] * spread;
      data.positions[i * 3] = origin[0] + dir.x * radius;
      data.positions[i * 3 + 1] = origin[1] + dir.y * radius + Math.sin(u * Math.PI) * 0.12;
      data.positions[i * 3 + 2] = origin[2] + dir.z * radius + 0.22;
    }
    data.geometry.attributes.position.needsUpdate = true;
    material.opacity = 0.95 * fade;
    material.size = 0.075 + 0.06 * fade;
  });

  return <points geometry={data.geometry} material={material} frustumCulled={false} />;
}

/** Golden sparks that burst from each card as it is drawn and flipped face-up. */
export function SparkBursts() {
  const profile = useRenderProfile();
  const drawn = useReadingStore((state) => state.drawn);
  const spreadId = useReadingStore((state) => state.spreadId);
  const phase = useReadingStore((state) => state.phase);
  const [bursts, setBursts] = useState<BurstData[]>([]);
  const prevCountRef = useRef(0);
  const serialRef = useRef(0);

  useEffect(() => {
    // 未渲染的 Burst 永远不会回调完成，减少动态效果时也不保留历史队列。
    if (profile.reducedMotion) {
      prevCountRef.current = drawn.length;
      setBursts((previous) => (previous.length ? [] : previous));
      return;
    }
    if (phase === 'question' || phase === 'shuffle') {
      prevCountRef.current = 0;
      setBursts([]);
      return;
    }
    if (phase !== 'draw') return;
    if (drawn.length > prevCountRef.current) {
      const slots = SPREADS[spreadId].slots;
      const next: BurstData[] = [];
      for (let i = prevCountRef.current; i < drawn.length; i += 1) {
        serialRef.current += 1;
        next.push({ id: serialRef.current, origin: slots[i]?.position ?? [0, 1, 0] });
      }
      prevCountRef.current = drawn.length;
      if (next.length) setBursts((prev) => [...prev, ...next]);
    }
  }, [drawn, phase, spreadId, profile.reducedMotion]);

  if (profile.reducedMotion) return null;

  return (
    <>
      {bursts.map((burst) => (
        <Burst
          key={burst.id}
          id={burst.id}
          origin={burst.origin}
          onDone={(id) => setBursts((prev) => prev.filter((item) => item.id !== id))}
        />
      ))}
    </>
  );
}
