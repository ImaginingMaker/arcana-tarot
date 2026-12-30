import { Html } from '@react-three/drei';
import type { ThreeEvent } from '@react-three/fiber';
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { CARD_HEIGHT, CARD_THICKNESS } from '../../config';
import { clamp, easeInOutCubic, lerp, shortestAngleDelta } from '../../lib/math';
import type { TarotCard } from '../../types/tarot';
import { CARD_EDGE_MATERIAL, getCoreGeometry, getFaceGeometry } from '../cardGeometry';
import { fanTransform, shuffleTransform, stackTransform } from '../formations';
import { useReadingMotion } from '../ReadingMotionContext';
import { useRenderProfile } from '../RenderProfileContext';

interface CardMeshProps {
  card: TarotCard;
  frontTexture: THREE.Texture | null;
  backTexture: THREE.Texture;
  index: number;
  total: number;
  fanIndex: number | undefined;
  interactive: boolean;
  /** 抽牌后允许鼠标悬停查看牌名与放大。 */
  inspectable: boolean;
  onPick: (cardId: string) => void;
  /** 点击已抽中的牌：显示牌位序号并在解读阶段放大牌阵。 */
  onSelect: (cardId: string) => void;
  onInspectStart: (cardId: string) => void;
  onInspectEnd: (cardId: string) => void;
}

interface FlightState {
  start: number;
  duration: number;
  fromPos: THREE.Vector3;
  fromRot: THREE.Euler;
  fromScale: number;
  fromFlip: number;
  targetPos: THREE.Vector3;
  targetRot: THREE.Euler;
  targetScale: number;
}

const GOLD_EMISSIVE = new THREE.Color('#f7d18d');
const BACK_EMISSIVE = new THREE.Color('#edc377');

/**
 * One physical tarot card in the 3D reading scene.
 * Owns its animation state and reads the shared mutable motion context every frame so
 * 78 cards can animate smoothly without triggering React re-renders.
 */
export function CardMesh({
  card,
  frontTexture,
  backTexture,
  index,
  total,
  fanIndex,
  interactive,
  inspectable,
  onPick,
  onSelect,
  onInspectStart,
  onInspectEnd,
}: CardMeshProps) {
  const motion = useReadingMotion();
  const profile = useRenderProfile();
  const outerRef = useRef<THREE.Group>(null);
  const innerRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const inspectHoveredRef = useRef(false);
  const wasDrawnRef = useRef(false);
  const flightRef = useRef<FlightState | null>(null);
  const flipRef = useRef(Math.PI);
  const glowRef = useRef(0);
  const afterglowRef = useRef(0);
  const positionScratch = useMemo(() => new THREE.Vector3(), []);
  const rotationScratch = useMemo(() => new THREE.Euler(), []);
  const initialTransform = useMemo(
    () => ({
      position: [0, 0.1, 0.35] as [number, number, number],
      rotation: [0, Math.PI, 0] as [number, number, number],
    }),
    [],
  );

  const aspect = useMemo(() => {
    const img = (frontTexture ?? backTexture).image as { width?: number; height?: number } | undefined;
    if (img?.width && img?.height) return img.width / img.height;
    return 1 / 1.75;
  }, [frontTexture, backTexture]);
  const width = CARD_HEIGHT * aspect;
  const faceGeo = useMemo(() => getFaceGeometry(width), [width]);
  const coreGeo = useMemo(() => getCoreGeometry(width), [width]);

  const frontMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: frontTexture ?? backTexture,
        roughness: 0.58,
        metalness: 0.04,
        emissive: GOLD_EMISSIVE,
        emissiveIntensity: 0,
      }),
    [frontTexture, backTexture],
  );
  const backMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: backTexture,
        roughness: 0.5,
        metalness: 0.14,
        emissive: BACK_EMISSIVE,
        emissiveIntensity: 0.02,
      }),
    [backTexture],
  );

  useEffect(
    () => () => {
      frontMat.dispose();
      backMat.dispose();
    },
    [frontMat, backMat],
  );

  useEffect(() => {
    if (!interactive) {
      setHovered(false);
      document.body.style.cursor = '';
    }
  }, [interactive]);

  useEffect(() => {
    if (!inspectable) inspectHoveredRef.current = false;
  }, [inspectable]);

  useEffect(
    () => () => {
      document.body.style.cursor = '';
    },
    [],
  );

  const canPick = () => motion.phase.current === 'draw' && motion.fanOrder.current.has(card.id);

  const canInspect = () => {
    const currentPhase = motion.phase.current;
    return (currentPhase === 'draw' || currentPhase === 'reveal') && motion.drawn.current.has(card.id);
  };

  const handleOver = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    if (canPick()) {
      setHovered(true);
      document.body.style.cursor = 'pointer';
      return;
    }
    if (!inspectable || !canInspect()) return;
    inspectHoveredRef.current = true;
    document.body.style.cursor = 'zoom-in';
    onInspectStart(card.id);
  };

  const handleOut = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation();
    setHovered(false);
    if (inspectHoveredRef.current) {
      inspectHoveredRef.current = false;
      onInspectEnd(card.id);
    }
    document.body.style.cursor = '';
  };

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (canPick()) {
      setHovered(false);
      inspectHoveredRef.current = false;
      document.body.style.cursor = '';
      onPick(card.id);
      return;
    }
    if (inspectable && canInspect()) onSelect(card.id);
  };

  useFrame((state, delta) => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;

    const dt = Math.min(delta, 0.05);
    const nowSec = performance.now() / 1000;
    const elapsed = state.clock.elapsedTime * profile.ambientMotion;
    const phase = motion.phase.current;
    const drawnTarget = motion.drawn.current.get(card.id) ?? null;

    // Start the flight animation the moment this card is drawn.
    if (drawnTarget && !wasDrawnRef.current) {
      wasDrawnRef.current = true;
      const slot = drawnTarget.slot;
      const baseRot = slot.rotation ?? [0, 0, 0];
      flightRef.current = {
        start: nowSec,
        duration: (1.02 + (drawnTarget.order % 3) * 0.06) * profile.durationScale,
        fromPos: outer.position.clone(),
        fromRot: outer.rotation.clone(),
        fromScale: outer.scale.x,
        fromFlip: inner.rotation.y,
        targetPos: new THREE.Vector3(slot.position[0], slot.position[1], slot.position[2]),
        targetRot: new THREE.Euler(baseRot[0], baseRot[1], baseRot[2] + (drawnTarget.reversed ? Math.PI : 0)),
        targetScale: slot.scale ?? 1,
      };
    }
    if (!drawnTarget && wasDrawnRef.current) {
      wasDrawnRef.current = false;
      flightRef.current = null;
      afterglowRef.current = 0;
    }

    let direct = false;
    let targetFlip = Math.PI;
    let targetScale = 1;
    let lambda = 5;
    let glowTarget = 0;

    if (drawnTarget && flightRef.current) {
      const flight = flightRef.current;
      const u = clamp((nowSec - flight.start) / flight.duration);
      if (u < 1) {
        direct = true;
        const e = easeInOutCubic(u);
        const inv = 1 - e;
        const cx = (flight.fromPos.x + flight.targetPos.x) / 2;
        const cy = (flight.fromPos.y + flight.targetPos.y) / 2 + 1.3;
        const cz = Math.max(flight.fromPos.z, flight.targetPos.z) + 0.85;
        outer.position.set(
          inv * inv * flight.fromPos.x + 2 * inv * e * cx + e * e * flight.targetPos.x,
          inv * inv * flight.fromPos.y + 2 * inv * e * cy + e * e * flight.targetPos.y,
          inv * inv * flight.fromPos.z + 2 * inv * e * cz + e * e * flight.targetPos.z,
        );
        const rotE = easeInOutCubic(u);
        outer.rotation.set(
          flight.fromRot.x + shortestAngleDelta(flight.fromRot.x, flight.targetRot.x) * rotE,
          flight.fromRot.y + shortestAngleDelta(flight.fromRot.y, flight.targetRot.y) * rotE,
          flight.fromRot.z + shortestAngleDelta(flight.fromRot.z, flight.targetRot.z) * rotE,
        );
        const pulse = Math.sin(u * Math.PI);
        const scale = lerp(flight.fromScale, flight.targetScale, e) + pulse * 0.17;
        outer.scale.setScalar(scale);

        const reveal = easeInOutCubic(clamp((u - 0.3) / 0.58));
        const flip = flight.fromFlip * (1 - reveal);
        inner.rotation.y = flip;
        flipRef.current = flip;
        glowTarget = pulse * 1.1;

        if (u >= 1 - 1e-4) {
          flightRef.current = null;
          afterglowRef.current = 1;
        }
      } else {
        flightRef.current = null;
        afterglowRef.current = 1;
      }
    }

    if (!direct) {
      if (drawnTarget) {
        // Resting in the spread slot, face-up, with a subtle breathing float.
        const slot = drawnTarget.slot;
        const baseRot = slot.rotation ?? [0, 0, 0];
        positionScratch.set(
          slot.position[0],
          slot.position[1] + Math.sin(elapsed * 0.9 + index * 0.7) * 0.012,
          slot.position[2] + Math.sin(elapsed * 0.7 + index * 0.4) * 0.007,
        );
        rotationScratch.set(baseRot[0], baseRot[1], baseRot[2] + (drawnTarget.reversed ? Math.PI : 0));
        targetScale = slot.scale ?? 1;
        targetFlip = 0;
        lambda = 6.5;
        if (inspectable && inspectHoveredRef.current && (phase === 'draw' || phase === 'reveal')) {
          const zoom = phase === 'draw' ? 1.24 : 1.27;
          positionScratch.z += 0.68;
          positionScratch.y += 0.09;
          rotationScratch.x -= 0.04;
          targetScale *= zoom;
          glowTarget = 0.95;
          lambda = 9;
        }
      } else if (phase === 'shuffle') {
        const t = motion.shuffleT.current;
        const tf = shuffleTransform(index, total, t, motion.stackAnchor.current, motion.shuffleStyle.current);
        positionScratch.set(tf.pos[0], tf.pos[1], tf.pos[2]);
        rotationScratch.set(tf.rot[0], tf.rot[1], tf.rot[2]);
        targetScale = tf.scale;
        targetFlip = Math.PI;
        lambda = 16;
      } else if (phase === 'question') {
        const tf = stackTransform(index, total, motion.stackAnchor.current);
        positionScratch.set(tf.pos[0], tf.pos[1], tf.pos[2]);
        rotationScratch.set(tf.rot[0], tf.rot[1], tf.rot[2]);
        targetScale = tf.scale;
        targetFlip = Math.PI;
        lambda = 4.6;
      } else {
        const k = motion.fanOrder.current.get(card.id);
        if (k !== undefined) {
          const fan = fanTransform(k, motion.fanCount.current, motion.fanLayout.current);
          positionScratch.set(fan.pos[0], fan.pos[1], fan.pos[2]);
          rotationScratch.set(fan.rot[0], fan.rot[1], fan.rot[2]);
          let scale = fan.scale;
          if (phase === 'reveal') {
            positionScratch.y -= 4.4;
            positionScratch.z -= 2.4;
            lambda = 4.4;
          } else if (hovered) {
            positionScratch.y += 0.36;
            positionScratch.z += 0.52;
            rotationScratch.z -= 0.025;
            scale *= 1.12;
            glowTarget = 0.62;
            lambda = 8;
          } else {
            lambda = 5.4 + (k % 5) * 0.3;
          }
          targetScale = scale;
          targetFlip = Math.PI;
        } else {
          const tf = stackTransform(index, total, motion.stackAnchor.current);
          positionScratch.set(tf.pos[0], tf.pos[1], tf.pos[2]);
          rotationScratch.set(tf.rot[0], tf.rot[1], tf.rot[2]);
          targetScale = tf.scale;
          targetFlip = Math.PI;
          lambda = 5;
        }
      }

      lambda /= profile.durationScale;
      outer.position.x = THREE.MathUtils.damp(outer.position.x, positionScratch.x, lambda, dt);
      outer.position.y = THREE.MathUtils.damp(outer.position.y, positionScratch.y, lambda, dt);
      outer.position.z = THREE.MathUtils.damp(outer.position.z, positionScratch.z, lambda, dt);
      outer.rotation.x = THREE.MathUtils.damp(outer.rotation.x, rotationScratch.x, lambda, dt);
      outer.rotation.y = THREE.MathUtils.damp(outer.rotation.y, rotationScratch.y, lambda, dt);
      outer.rotation.z = THREE.MathUtils.damp(outer.rotation.z, rotationScratch.z, lambda, dt);
      const nextScale = THREE.MathUtils.damp(outer.scale.x, targetScale, lambda, dt);
      outer.scale.setScalar(nextScale);

      flipRef.current = THREE.MathUtils.damp(flipRef.current, targetFlip, 7, dt);
      inner.rotation.y = flipRef.current;
    }

    afterglowRef.current *= Math.exp(-dt * 2.4);
    glowTarget = Math.max(glowTarget, afterglowRef.current * 0.75);
    glowRef.current = THREE.MathUtils.damp(glowRef.current, glowTarget, 8, dt);
    frontMat.emissiveIntensity = glowRef.current * 0.55 * profile.ambientMotion;
    backMat.emissiveIntensity = 0.02 + glowRef.current * 0.65 * profile.ambientMotion;
  });

  return (
    <group ref={outerRef} position={initialTransform.position}>
      <group ref={innerRef} rotation={initialTransform.rotation}>
        <mesh geometry={coreGeo} material={CARD_EDGE_MATERIAL} />
        <mesh geometry={faceGeo} material={frontMat} position-z={CARD_THICKNESS / 2 + 0.001} />
        <mesh geometry={faceGeo} material={backMat} position-z={-(CARD_THICKNESS / 2 + 0.001)} rotation-y={Math.PI} />
        {interactive && hovered && fanIndex !== undefined && (
          <Html
            center
            position-z={-(CARD_THICKNESS / 2 + 0.002)}
            wrapperClass="draw-card-number-anchor"
            zIndexRange={[2, 0]}
            style={{ pointerEvents: 'none' }}
          >
            <span className="draw-card-number">{String(fanIndex + 1).padStart(2, '0')}</span>
          </Html>
        )}
        {(interactive || inspectable) && (
          // biome-ignore lint/a11y/noStaticElementInteractions: Three.js 网格通过画布射线拾取，外层提供键盘代抽与解读入口。
          <mesh
            geometry={faceGeo}
            position-z={-0.055}
            scale={[1.06, 1.02, 1]}
            onPointerOver={handleOver}
            onPointerOut={handleOut}
            onClick={handleClick}
          >
            <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} side={THREE.DoubleSide} />
          </mesh>
        )}
      </group>
    </group>
  );
}
