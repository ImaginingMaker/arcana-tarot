import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';

/** Soft golden bloom + vignette; grain is layered in CSS. */
export function PostFX({ enabled = true }: { enabled?: boolean }) {
  if (!enabled) return null;
  return (
    <EffectComposer multisampling={0}>
      <Bloom mipmapBlur intensity={0.62} luminanceThreshold={0.72} luminanceSmoothing={0.24} />
      <Vignette eskil={false} offset={0.2} darkness={0.72} />
    </EffectComposer>
  );
}
