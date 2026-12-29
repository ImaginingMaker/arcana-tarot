import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DECKS } from '../../data/decks';
import type { DeckDefinition } from '../../types/tarot';
import { useReadingStore } from '../../store/useReadingStore';
import { CARD_HEIGHT, CARD_THICKNESS } from '../../config';
import { CARD_EDGE_MATERIAL, getCoreGeometry, getFaceGeometry } from '../cardGeometry';
import { acquireTexture } from '../textures';
import { getGlowTexture } from '../proceduralTextures';
import { Astrolabe } from '../environment/Astrolabe';
import { DustField } from '../environment/DustField';
import { SceneLights } from '../environment/SceneLights';
import { CameraRig } from '../CameraRig';
import { clamp } from '../../lib/math';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useRenderProfile } from '../RenderProfileContext';

function useCoverTextures() {
  const [textures, setTextures] = useState<Record<string, THREE.Texture>>({});
  useEffect(() => {
    let cancelled = false;
    const requests = DECKS.map((deck) => ({ deck, request: acquireTexture(deck.cover) }));
    Promise.all(requests.map(async ({ deck, request }) => [deck.id, await request.ready] as const))
      .then((loaded) => {
        if (!cancelled) setTextures(Object.fromEntries(loaded));
      })
      .catch((error: unknown) => console.error(error));
    return () => {
      cancelled = true;
      for (const { request } of requests) request.release();
    };
  }, []);
  return textures;
}

function circularOffset(index: number, activeIndex: number, total: number): number {
  let offset = index - activeIndex;
  const half = Math.floor(total / 2);
  if (offset > half) offset -= total;
  if (offset < -half) offset += total;
  return clamp(offset, -half, half);
}

interface ShowcaseCardProps {
  deck: DeckDefinition;
  texture: THREE.Texture;
  offset: number;
  entering: boolean;
  onFocus: () => void;
  onActivate: () => void;
}

function ShowcaseCard({ deck, texture, offset, entering, onFocus, onActivate }: ShowcaseCardProps) {
  const groupRef = useRef<THREE.Group>(null);
  const profile = useRenderProfile();
  const isMobile = useMediaQuery('(max-width: 720px)');
  const hoveredRef = useRef(false);
  const active = offset === 0;

  const aspect = useMemo(() => {
    const img = texture.image as { width?: number; height?: number } | undefined;
    if (img?.width && img?.height) return img.width / img.height;
    return 1 / 1.75;
  }, [texture]);
  const width = CARD_HEIGHT * aspect;
  const faceGeo = useMemo(() => getFaceGeometry(width), [width]);
  const coreGeo = useMemo(() => getCoreGeometry(width), [width]);
  const glowTexture = useMemo(() => getGlowTexture(), []);

  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.52,
        metalness: 0.1,
        emissive: new THREE.Color(deck.accent),
        emissiveIntensity: active ? 0.12 : 0.02,
      }),
    [texture, deck.accent, active],
  );

  useEffect(
    () => () => {
      material.dispose();
    },
    [material],
  );

  const scratch = useMemo(
    () => ({
      pos: new THREE.Vector3(),
      rot: new THREE.Euler(),
      color: new THREE.Color(),
    }),
    [],
  );

  const enterStartRef = useRef(0);
  useEffect(() => {
    if (entering) enterStartRef.current = performance.now();
  }, [entering]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime * profile.ambientMotion;
    const abs = isMobile && Math.abs(offset) > 1 ? 1000 : Math.abs(offset);

    const targetX = offset * 2.22;
    let targetY = active ? 0.54 : 0.16 - abs * 0.14;
    let targetZ = active ? 1.25 : 0.35 - abs * 0.72;
    let targetRotY = -offset * 0.34;
    const targetRotZ = offset * 0.03;
    let targetScale = active ? 1.22 : 0.9 - abs * 0.045;

    if (active) {
      targetY += Math.sin(t * 0.9) * 0.045;
      targetRotY += Math.sin(t * 0.45) * 0.035;
      if (hoveredRef.current && !entering) {
        targetY += 0.08;
        targetZ += 0.18;
        targetScale *= 1.045;
      }
      if (entering && enterStartRef.current > 0) {
        const progress = clamp((performance.now() - enterStartRef.current) / (640 * profile.durationScale));
        const e = progress * progress;
        targetZ += e * 4.4;
        targetScale += e * 0.9;
        targetY *= 1 - e * 0.5;
      }
    }

    const lambda = active && entering ? 9 : active ? 4.8 : 4.2;
    scratch.pos.set(targetX, targetY, targetZ);
    scratch.rot.set(0, targetRotY, targetRotZ);
    group.position.x = THREE.MathUtils.damp(group.position.x, scratch.pos.x, lambda, dt);
    group.position.y = THREE.MathUtils.damp(group.position.y, scratch.pos.y, lambda, dt);
    group.position.z = THREE.MathUtils.damp(group.position.z, scratch.pos.z, lambda, dt);
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, scratch.rot.x, lambda, dt);
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, scratch.rot.y, lambda, dt);
    group.rotation.z = THREE.MathUtils.damp(group.rotation.z, scratch.rot.z, lambda, dt);
    const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, lambda, dt);
    group.scale.setScalar(nextScale);

    // Brightness falls off with distance from the focused deck.
    const shade = active ? 1 : abs === 1 ? 0.62 : 0.4;
    scratch.color.setScalar(shade);
    material.color.lerp(scratch.color, 1 - Math.exp(-dt * 4.5));
    const glowTarget = active ? (hoveredRef.current ? 0.26 : 0.13) : 0.02;
    material.emissiveIntensity = THREE.MathUtils.damp(material.emissiveIntensity, glowTarget, 5, dt);
  });

  const handleOver = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    hoveredRef.current = true;
    document.body.style.cursor = 'pointer';
  };
  const handleOut = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    hoveredRef.current = false;
    document.body.style.cursor = '';
  };
  const handleClick = (event: { stopPropagation: () => void }) => {
    event.stopPropagation();
    hoveredRef.current = false;
    document.body.style.cursor = '';
    if (active) onActivate();
    else onFocus();
  };

  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    [],
  );

  return (
    <group ref={groupRef} position={[offset * 2.22, -0.1, 0]}>
      {active && (
        <mesh position={[0, 0, -0.12]} scale={[2.5, 3.2, 1]}>
          <planeGeometry args={[1, 1]} />
          <meshBasicMaterial
            map={glowTexture}
            transparent
            opacity={0.85}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
            fog={false}
            toneMapped={false}
          />
        </mesh>
      )}
      <mesh geometry={coreGeo} material={CARD_EDGE_MATERIAL} />
      <mesh geometry={faceGeo} material={material} position-z={CARD_THICKNESS / 2 + 0.001} />
      <mesh geometry={faceGeo} material={material} position-z={-(CARD_THICKNESS / 2 + 0.001)} rotation-y={Math.PI} />
      {/* biome-ignore lint/a11y/noStaticElementInteractions: Three.js 网格通过画布射线拾取，外层提供键盘与手势导航。 */}
      <mesh
        geometry={faceGeo}
        position-z={0.04}
        onPointerOver={handleOver}
        onPointerOut={handleOut}
        onClick={handleClick}
      >
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  );
}

export function DeckSelectScene() {
  const activeDeckId = useReadingStore((state) => state.activeDeckId);
  const enteringDeck = useReadingStore((state) => state.enteringDeck);
  const setActiveDeck = useReadingStore((state) => state.setActiveDeck);
  const requestEnterDeck = useReadingStore((state) => state.requestEnterDeck);
  const enterDeck = useReadingStore((state) => state.enterDeck);
  const textures = useCoverTextures();
  const activeIndex = Math.max(
    0,
    DECKS.findIndex((deck) => deck.id === activeDeckId),
  );
  const profile = useRenderProfile();

  useEffect(() => {
    if (!enteringDeck) return;
    const timeout = window.setTimeout(() => enterDeck(activeDeckId), 640 * profile.durationScale);
    return () => window.clearTimeout(timeout);
  }, [enteringDeck, activeDeckId, enterDeck, profile.durationScale]);

  return (
    <>
      <SceneLights />
      <Astrolabe />
      <DustField count={300} size={0.06} opacity={0.5} />
      <DustField count={140} area={[12, 8, 6]} size={0.03} opacity={0.35} speed={0.6} center={[0, 0.4, 1]} />
      {DECKS.map((deck, index) => {
        const texture = textures[deck.id];
        if (!texture) return null;
        const offset = circularOffset(index, activeIndex, DECKS.length);
        return (
          <ShowcaseCard
            key={deck.id}
            deck={deck}
            texture={texture}
            offset={offset}
            entering={enteringDeck && offset === 0}
            onFocus={() => setActiveDeck(deck.id)}
            onActivate={() => requestEnterDeck(deck.id)}
          />
        );
      })}
      <CameraRig mode="select" />
    </>
  );
}
