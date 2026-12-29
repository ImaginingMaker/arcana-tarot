import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { DeckDefinition } from '../types/tarot';
import type { DeckTextures } from './textures';
import { configureTextureQuality } from './textures';
import { useReadingStore } from '../store/useReadingStore';
import { DeckSelectScene } from './scenes/DeckSelectScene';
import { ReadingScene } from './scenes/ReadingScene';
import { Astrolabe } from './environment/Astrolabe';
import { DustField } from './environment/DustField';
import { SceneLights } from './environment/SceneLights';
import { CameraRig } from './CameraRig';
import { PostFX } from './PostFX';

function ScenePlaceholder() {
  return (
    <>
      <SceneLights />
      <Astrolabe />
      <DustField count={280} size={0.055} opacity={0.45} />
      <CameraRig mode="reading" />
    </>
  );
}

function SceneRouter({ deck, textures }: { deck: DeckDefinition | null; textures: DeckTextures | null }) {
  const phase = useReadingStore((state) => state.phase);
  if (phase === 'deck-select') return <DeckSelectScene />;
  if (deck && textures) return <ReadingScene deck={deck} textures={textures} />;
  return <ScenePlaceholder />;
}

interface TarotCanvasProps {
  deck: DeckDefinition | null;
  textures: DeckTextures | null;
}

/** Fixed full-viewport WebGL stage shared by the deck selector and the reading ritual. */
export function TarotCanvas({ deck, textures }: TarotCanvasProps) {
  return (
    <div className="canvas-stage" aria-hidden="true">
      <Canvas
        dpr={[1, 1.75]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        camera={{ fov: 40, near: 0.1, far: 80, position: [0, 0.5, 9.4] }}
        onCreated={({ gl }) => {
          configureTextureQuality(gl);
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.02;
        }}
      >
        <color attach="background" args={['#080605']} />
        <fog attach="fog" args={['#080605', 12, 28]} />
        <SceneRouter deck={deck} textures={textures} />
        <PostFX />
      </Canvas>
    </div>
  );
}
