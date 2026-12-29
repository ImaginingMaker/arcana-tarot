import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { DECKS } from '../../data/decks';
import type { DeckDefinition } from '../../types/tarot';
import { useReadingStore } from '../../store/useReadingStore';
import { CARD_THICKNESS } from '../../config';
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
import { carouselOffset, clampIndex, stepCarouselSpring } from '../carouselMotion';

interface CoverAssets {
  textures: Record<string, THREE.Texture>;
  ready: boolean;
  error: boolean;
}

function useCoverTextures(reloadToken = 0): CoverAssets {
  const [assets, setAssets] = useState<CoverAssets>({ textures: {}, ready: false, error: false });

  // biome-ignore lint/correctness/useExhaustiveDependencies: 重试时重新获取失败资源。
  useEffect(() => {
    let cancelled = false;
    setAssets({ textures: {}, ready: false, error: false });
    const requests = DECKS.map((deck) => ({ deck, request: acquireTexture(deck.cover) }));
    Promise.all(
      requests.map(async ({ deck, request }) => {
        const texture = await request.ready;
        return [deck.id, texture] as const;
      }),
    )
      .then((loaded) => {
        if (!cancelled) setAssets({ textures: Object.fromEntries(loaded), ready: true, error: false });
      })
      .catch((error: unknown) => {
        console.error(error);
        if (!cancelled) setAssets((previous) => ({ ...previous, error: true, ready: false }));
      });
    return () => {
      cancelled = true;
      for (const { request } of requests) request.release();
    };
  }, [reloadToken]);

  return assets;
}

interface ShowcaseCardProps {
  deck: DeckDefinition;
  texture: THREE.Texture;
  offsetRef: { current: number };
  entering: boolean;
  onFocus: () => void;
  onActivate: () => void;
}

function ShowcaseCard({ deck, texture, offsetRef, entering, onFocus, onActivate }: ShowcaseCardProps) {
  const groupRef = useRef<THREE.Group>(null);
  const glowRef = useRef<THREE.Mesh>(null);
  const profile = useRenderProfile();
  const isMobile = useMediaQuery('(max-width: 720px)');
  const hoveredRef = useRef(false);
  const previousOffsetRef = useRef(offsetRef.current);
  const travelRef = useRef(0);

  const aspect = useMemo(() => {
    const img = texture.image as { width?: number; height?: number } | undefined;
    if (img?.width && img?.height) return img.width / img.height;
    return 1 / 1.75;
  }, [texture]);
  const faceGeo = useMemo(() => getFaceGeometry(1.5 * aspect), [aspect]);
  const coreGeo = useMemo(() => getCoreGeometry(1.5 * aspect), [aspect]);
  const glowTexture = useMemo(() => getGlowTexture(), []);
  const material = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: texture,
        roughness: 0.52,
        metalness: 0.1,
        emissive: new THREE.Color(deck.accent),
        emissiveIntensity: 0.03,
      }),
    [texture, deck.accent],
  );

  useEffect(() => () => material.dispose(), [material]);
  const scratch = useMemo(() => ({ pos: new THREE.Vector3(), rot: new THREE.Euler(), color: new THREE.Color() }), []);
  const enterStartRef = useRef(0);
  useEffect(() => {
    if (entering) enterStartRef.current = performance.now();
  }, [entering]);

  useFrame((state, delta) => {
    const group = groupRef.current;
    if (!group) return;
    const dt = Math.min(delta, 0.05);
    const offset = offsetRef.current;
    const distance = Math.abs(offset);
    const focus = Math.max(0, 1 - distance) ** 1.5;
    const t = state.clock.elapsedTime * profile.ambientMotion;

    // 每张牌感知整排移动的速度：行进中后仰、上浮、泛光，落定后沉稳回正。
    const rawVelocity = clamp((offset - previousOffsetRef.current) / Math.max(dt, 1 / 240), -9, 9);
    previousOffsetRef.current = offset;
    travelRef.current = THREE.MathUtils.damp(travelRef.current, rawVelocity, 10, dt);
    const travel = travelRef.current;
    const energy = clamp(Math.abs(travel) / 5, 0, 1);
    const swing = clamp(travel, -5.5, 5.5);

    const targetX = offset * 2.22;
    let targetY = 0.16 + focus * 0.38 - distance * 0.14 + energy * 0.16;
    let targetZ = 0.35 + focus * 0.9 - distance * 0.72 + energy * 0.42;
    let targetRotY = -offset * 0.34;
    const targetRotX = clamp(-swing * 0.045, -0.3, 0.3);
    const targetRotZ = offset * 0.03 - swing * 0.008;
    let targetScale = 0.9 + focus * 0.32 - distance * 0.045 + energy * 0.05;

    targetY += Math.sin(t * 0.9) * 0.045 * focus;
    targetRotY += Math.sin(t * 0.45) * 0.035 * focus;
    if (hoveredRef.current && !entering) {
      targetY += 0.08 * focus;
      targetZ += 0.18 * focus;
      targetScale *= 1 + 0.045 * focus;
    }
    if (entering && focus > 0.95 && enterStartRef.current > 0) {
      const progress = clamp((performance.now() - enterStartRef.current) / (640 * profile.durationScale));
      const e = progress * progress;
      targetZ += e * 4.4;
      targetScale += e * 0.9;
      targetY *= 1 - e * 0.5;
    }

    const lambda = (entering ? 10 : 15) / profile.durationScale;
    scratch.pos.set(targetX, targetY, targetZ);
    scratch.rot.set(targetRotX, targetRotY, targetRotZ);
    group.position.x = THREE.MathUtils.damp(group.position.x, scratch.pos.x, lambda, dt);
    group.position.y = THREE.MathUtils.damp(group.position.y, scratch.pos.y, lambda, dt);
    group.position.z = THREE.MathUtils.damp(group.position.z, scratch.pos.z, lambda, dt);
    group.rotation.x = THREE.MathUtils.damp(group.rotation.x, scratch.rot.x, lambda, dt);
    group.rotation.y = THREE.MathUtils.damp(group.rotation.y, scratch.rot.y, lambda, dt);
    group.rotation.z = THREE.MathUtils.damp(group.rotation.z, scratch.rot.z, lambda, dt);
    group.scale.setScalar(THREE.MathUtils.damp(group.scale.x, targetScale, lambda, dt));

    const opacity =
      isMobile && distance > 1.2 ? Math.max(0, 1.85 - distance) * 0.35 : Math.max(0.35, 1 - distance * 0.22);
    material.transparent = opacity < 1;
    material.opacity = THREE.MathUtils.damp(material.opacity, opacity, 8, dt);
    scratch.color.setScalar(0.4 + focus * 0.6);
    material.color.lerp(scratch.color, 1 - Math.exp(-dt * 4.5));
    const glowTarget = focus * (hoveredRef.current ? 0.26 : 0.13) + 0.02 * (1 - focus) + energy * focus * 0.2;
    material.emissiveIntensity = THREE.MathUtils.damp(material.emissiveIntensity, glowTarget, 5, dt);
    if (glowRef.current) {
      const glowMaterial = glowRef.current.material as THREE.MeshBasicMaterial;
      glowMaterial.opacity = THREE.MathUtils.damp(glowMaterial.opacity, focus * (0.85 + energy * 0.35), 7, dt);
    }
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
    if (Math.abs(offsetRef.current) < 0.14) onActivate();
    else onFocus();
  };
  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    [],
  );

  return (
    <group ref={groupRef} position={[offsetRef.current * 2.22, 0.16, 0]}>
      <mesh ref={glowRef} position={[0, 0, -0.12]} scale={[2.5, 3.2, 1]}>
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

interface DeckSelectSceneProps {
  onCoversReady?: () => void;
  onCoversError?: () => void;
  coverReloadToken?: number;
}

export function DeckSelectScene({ onCoversReady, onCoversError, coverReloadToken = 0 }: DeckSelectSceneProps) {
  const activeDeckId = useReadingStore((state) => state.activeDeckId);
  const enteringDeck = useReadingStore((state) => state.enteringDeck);
  const setActiveDeck = useReadingStore((state) => state.setActiveDeck);
  const requestEnterDeck = useReadingStore((state) => state.requestEnterDeck);
  const enterDeck = useReadingStore((state) => state.enterDeck);
  const profile = useRenderProfile();
  const coverAssets = useCoverTextures(coverReloadToken);
  const activeIndex = Math.max(
    0,
    DECKS.findIndex((deck) => deck.id === activeDeckId),
  );
  const springRef = useRef({ position: activeIndex, velocity: 0 });
  const kineticRef = useRef(0);
  const offsetsRef = useRef(
    DECKS.map((_deck, index) => ({
      offset: { current: carouselOffset(index, activeIndex, DECKS.length) },
    })),
  );

  useEffect(() => {
    if (coverAssets.ready) onCoversReady?.();
    if (coverAssets.error) onCoversError?.();
  }, [coverAssets.ready, coverAssets.error, onCoversReady, onCoversError]);

  useEffect(() => {
    if (!enteringDeck) return;
    const timeout = window.setTimeout(() => enterDeck(activeDeckId), 900 * profile.durationScale);
    return () => window.clearTimeout(timeout);
  }, [enteringDeck, activeDeckId, enterDeck, profile.durationScale]);

  useFrame((_state, delta) => {
    const target = clampIndex(activeIndex, DECKS.length);
    if (profile.reducedMotion) {
      springRef.current = { position: target, velocity: 0 };
    } else {
      springRef.current = stepCarouselSpring(springRef.current, target, DECKS.length, delta);
    }
    kineticRef.current = springRef.current.velocity;
    for (let index = 0; index < offsetsRef.current.length; index += 1) {
      offsetsRef.current[index].offset.current = carouselOffset(index, springRef.current.position, DECKS.length);
    }
  });

  return (
    <>
      <SceneLights />
      <Astrolabe />
      <DustField count={300} size={0.06} opacity={0.5} />
      <DustField count={140} area={[12, 8, 6]} size={0.03} opacity={0.35} speed={0.6} center={[0, 0.4, 1]} />
      {DECKS.map((deck, index) => {
        const texture = coverAssets.textures[deck.id];
        if (!texture) return null;
        return (
          <ShowcaseCard
            key={deck.id}
            deck={deck}
            texture={texture}
            offsetRef={offsetsRef.current[index].offset}
            entering={enteringDeck && deck.id === activeDeckId}
            onFocus={() => setActiveDeck(deck.id)}
            onActivate={() => requestEnterDeck(deck.id)}
          />
        );
      })}
      <CameraRig mode="select" kineticRef={kineticRef} />
    </>
  );
}
