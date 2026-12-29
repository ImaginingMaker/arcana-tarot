import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { getAstrolabeTexture } from '../proceduralTextures';
import { useRenderProfile } from '../RenderProfileContext';

/** Oversized rotating golden astrolabe behind the cards — sets the antique atmosphere. */
export function Astrolabe() {
  const profile = useRenderProfile();
  const texture = useMemo(() => getAstrolabeTexture(), []);
  const outer = useRef<THREE.Mesh>(null);
  const inner = useRef<THREE.Mesh>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (outer.current) outer.current.rotation.z += dt * 0.012 * profile.ambientMotion;
    if (inner.current) inner.current.rotation.z -= dt * 0.022 * profile.ambientMotion;
  });

  return (
    <group position={[0, 0.3, -6.8]}>
      <mesh ref={outer}>
        <planeGeometry args={[13.5, 13.5]} />
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={0.3}
          color="#d8b26a"
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          fog={false}
          toneMapped={false}
        />
      </mesh>
      <mesh ref={inner} position-z={0.45} rotation-z={0.6}>
        <planeGeometry args={[8.4, 8.4]} />
        <meshBasicMaterial
          map={texture}
          transparent
          opacity={0.16}
          color="#e4bf80"
          blending={THREE.AdditiveBlending}
          depthWrite={false}
          fog={false}
          toneMapped={false}
        />
      </mesh>
    </group>
  );
}
