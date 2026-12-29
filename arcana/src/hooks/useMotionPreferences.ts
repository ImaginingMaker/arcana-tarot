import { useEffect, useMemo, useState } from 'react';
import { useMediaQuery } from './useMediaQuery';

export interface RenderProfile {
  compact: boolean;
  reducedMotion: boolean;
  /** 0 表示静态环境，1 表示正常漂浮与呼吸。 */
  ambientMotion: number;
  /** 动画时长倍率；减少动态效果偏好下让转场几乎瞬时完成。 */
  durationScale: number;
  dpr: number;
  bloom: boolean;
  particleScale: number;
}

export function useMotionPreferences(): RenderProfile & { paused: boolean } {
  const compact = useMediaQuery('(max-width: 720px)');
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [paused, setPaused] = useState(() => typeof document !== 'undefined' && document.hidden);

  useEffect(() => {
    const update = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);

  return useMemo(
    () => ({
      compact,
      reducedMotion,
      paused,
      ambientMotion: reducedMotion ? 0 : 1,
      durationScale: reducedMotion ? 0.025 : 1,
      // 手机屏幕多为 2x/3x DPR：1.3 会让整个 3D 画布被放大而发虚，限制到 2x 兼顾清晰度与性能。
      dpr: compact ? 2 : reducedMotion ? 1.5 : 1.75,
      bloom: !compact,
      particleScale: compact || reducedMotion ? 0.38 : 1,
    }),
    [compact, reducedMotion, paused],
  );
}
