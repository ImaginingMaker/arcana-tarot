import { createContext, useContext } from 'react';
import type { RenderProfile } from '../hooks/useMotionPreferences';

const DEFAULT_PROFILE: RenderProfile = {
  compact: false,
  reducedMotion: false,
  ambientMotion: 1,
  durationScale: 1,
  dpr: 1.75,
  bloom: true,
  particleScale: 1,
};

export const RenderProfileContext = createContext<RenderProfile>(DEFAULT_PROFILE);

export function useRenderProfile(): RenderProfile {
  return useContext(RenderProfileContext);
}
