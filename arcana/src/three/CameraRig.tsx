import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { SPREADS } from '../data/spreads';
import { useReadingStore } from '../store/useReadingStore';
import { useRenderProfile } from './RenderProfileContext';
import {
  computeSpreadFraming,
  DESKTOP_REVEAL_MIN_DISTANCE,
  REVEAL_CARD_NAME_MARGIN,
  revealInsets,
  showsRevealCardNames,
} from './spreadFraming';

interface CameraRigProps {
  mode: 'select' | 'reading';
  /** 选牌场景里弹簧的实时速度，用来让镜头在滑动时先退后、再压近。 */
  kineticRef?: { current: number };
}

/**
 * Cinematic camera: responsive framing for narrow viewports, gentle pointer parallax,
 * slow breathing drift, and a lateral dolly on desktop when the reading panel opens.
 */
export function CameraRig({ mode, kineticRef }: CameraRigProps) {
  const { camera, size, pointer } = useThree();
  const phase = useReadingStore((state) => state.phase);
  const profile = useRenderProfile();
  const spreadId = useReadingStore((state) => state.spreadId);
  const spreadZoomed = useReadingStore((state) => state.spreadZoomed);
  const spread = SPREADS[spreadId];
  const lookRef = useRef({ x: 0, y: 0.1 });

  const desired = useMemo(() => ({ x: 0, y: 0.4, z: 9.4, lookX: 0, lookY: 0.1 }), []);

  // 放大或显示牌名时，按视口和折叠面板的占位取景。
  const framing = useMemo(() => {
    if (phase !== 'reveal' || mode !== 'reading') return null;
    const viewport = { width: size.width, height: size.height };
    const showCardNames = !spreadZoomed && showsRevealCardNames(viewport, spreadId);
    if (!spreadZoomed && !showCardNames) return null;
    const persp = camera as THREE.PerspectiveCamera;
    return computeSpreadFraming({
      slots: spread.slots,
      viewport,
      insets: revealInsets(viewport, showCardNames),
      fovDeg: persp.fov || 40,
      margin: showCardNames ? REVEAL_CARD_NAME_MARGIN : undefined,
      // 宽屏普通解读保留观看距离，点击放大后才能进一步推近镜头。
      minDistance: showCardNames && viewport.width > 1024 ? DESKTOP_REVEAL_MIN_DISTANCE : undefined,
    });
  }, [spreadZoomed, phase, mode, spread, spreadId, size.width, size.height, camera]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const aspect = size.width / Math.max(1, size.height);
    const persp = camera as THREE.PerspectiveCamera;
    const halfTan = Math.tan(THREE.MathUtils.degToRad(persp.fov) / 2);
    const minHalfWidth = mode === 'select' ? 5.45 : 5.15;
    const minDist = mode === 'select' ? 8.4 : 8.75;
    const dist = Math.max(minDist, minHalfWidth / Math.max(0.3, halfTan * aspect));

    const revealShift = !framing && mode === 'reading' && phase === 'reveal' && size.width >= 1100;
    const shiftX = revealShift ? 1.42 : 0;
    const celticZoom =
      !framing && mode === 'reading' && spreadId === 'celtic' && (phase === 'draw' || phase === 'reveal') ? 1.9 : 0;
    const extraDist = (revealShift ? 0.3 : 0) + celticZoom;

    // 选牌行进时，镜头先略后退、反向横移并轻轻侧倾，落定时压回原位。
    const kinetic = mode === 'select' && !profile.reducedMotion ? (kineticRef?.current ?? 0) : 0;
    const energy = Math.min(1, Math.abs(kinetic) / 5);

    const t = state.clock.elapsedTime;
    const px = pointer.x;
    const py = pointer.y;
    const parallax = mode === 'select' ? 0.36 : 0.2;

    if (framing) {
      // 正对牌阵中心，按可用视口居中，仅保留轻微视差与呼吸。
      desired.x = framing.lookX + px * 0.08;
      desired.y = framing.lookY + py * 0.05;
      desired.z = framing.cameraZ + Math.sin(t * 0.14 + 0.6) * 0.02 * profile.ambientMotion;
      desired.lookX = framing.lookX + px * 0.02;
      desired.lookY = framing.lookY + py * 0.015;
    } else {
      desired.x = shiftX + px * parallax + Math.sin(t * 0.21) * 0.045 * profile.ambientMotion - kinetic * 0.055;
      desired.y =
        (mode === 'select' ? 0.16 : 0.5) +
        py * 0.14 +
        Math.sin(t * 0.17 + 1) * 0.025 * profile.ambientMotion -
        energy * 0.22;
      desired.z = dist + extraDist + Math.sin(t * 0.14 + 0.6) * 0.07 * profile.ambientMotion + energy * 1.15;
      desired.lookX = shiftX * 0.9 + px * 0.06 - kinetic * 0.02;
      desired.lookY = (mode === 'select' ? 0.06 : 0.22) + py * 0.035;
    }

    const lambda = (framing ? 3.2 : 2.4 + energy * 3.4) / profile.durationScale;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, desired.x, lambda, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, desired.y, lambda, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, desired.z, lambda, dt);

    const lookLambda = (framing ? 3.2 : 2.8) / profile.durationScale;
    lookRef.current.x = THREE.MathUtils.damp(lookRef.current.x, desired.lookX, lookLambda, dt);
    lookRef.current.y = THREE.MathUtils.damp(lookRef.current.y, desired.lookY, lookLambda, dt);
    camera.lookAt(lookRef.current.x, lookRef.current.y, 0);
    if (mode === 'select' && Math.abs(kinetic) > 0.001) {
      camera.rotateZ(THREE.MathUtils.clamp(-kinetic * 0.006, -0.05, 0.05));
    }
  });

  return null;
}
