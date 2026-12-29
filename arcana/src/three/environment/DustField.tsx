import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useReadingStore } from '../../store/useReadingStore';
import { useRenderProfile } from '../RenderProfileContext';
import { getDotTexture } from '../proceduralTextures';

interface DustFieldProps {
  count?: number;
  area?: [number, number, number];
  center?: [number, number, number];
  size?: number;
  speed?: number;
  opacity?: number;
}

/** Slow drifting golden dust motes; they accelerate while the deck is being shuffled. */
export function DustField({
  count = 320,
  area = [18, 11, 9],
  center = [0, 0.5, -1],
  size = 0.055,
  speed = 1,
  opacity = 0.55,
}: DustFieldProps) {
  const phase = useReadingStore((state) => state.phase);
  const profile = useRenderProfile();
  const pointsRef = useRef<THREE.Points>(null);
  const speedRef = useRef(speed);
  const visibleCount = Math.max(12, Math.round(count * profile.particleScale));

  const geometry = useMemo(() => {
    const positions = new Float32Array(visibleCount * 3);
    for (let i = 0; i < visibleCount; i += 1) {
      positions[i * 3] = center[0] + (Math.random() - 0.5) * area[0];
      positions[i * 3 + 1] = center[1] + (Math.random() - 0.5) * area[1];
      positions[i * 3 + 2] = center[2] + (Math.random() - 0.5) * area[2];
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geo;
  }, [visibleCount]);

  const material = useMemo(
    () =>
      new THREE.PointsMaterial({
        map: getDotTexture(),
        color: new THREE.Color('#f2d199'),
        size,
        sizeAttenuation: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [size, opacity],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const target = phase === 'shuffle' && !profile.reducedMotion ? speed * 4.4 : speed * profile.ambientMotion;
    speedRef.current = THREE.MathUtils.damp(speedRef.current, target, 1.1, dt);
    const points = pointsRef.current;
    if (points) {
      points.rotation.y += dt * 0.018 * speedRef.current;
      points.rotation.z = Math.sin(state.clock.elapsedTime * 0.05) * 0.05;
    }
  });

  return <points ref={pointsRef} geometry={geometry} material={material} frustumCulled={false} />;
}