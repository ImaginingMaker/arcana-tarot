import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { useReadingStore } from '../store/useReadingStore';
import type { DeckDefinition } from '../types/tarot';
import { CameraRig } from './CameraRig';
import { Astrolabe } from './environment/Astrolabe';
import { DustField } from './environment/DustField';
import { SceneLights } from './environment/SceneLights';
import { PostFX } from './PostFX';
import { RenderProfileContext } from './RenderProfileContext';
import { DeckSelectScene } from './scenes/DeckSelectScene';
import { ReadingScene } from './scenes/ReadingScene';
import type { DeckTextures } from './textures';
import { configureTextureQuality } from './textures';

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

function SceneRouter({
  deck,
  textures,
  onCoversReady,
  onCoversError,
  coverReloadToken,
}: {
  deck: DeckDefinition | null;
  textures: DeckTextures | null;
  onCoversReady?: () => void;
  onCoversError?: () => void;
  coverReloadToken?: number;
}) {
  const phase = useReadingStore((state) => state.phase);
  if (phase === 'deck-select') {
    return (
      <DeckSelectScene
        onCoversReady={onCoversReady}
        onCoversError={onCoversError}
        coverReloadToken={coverReloadToken}
      />
    );
  }
  if (deck && textures) return <ReadingScene deck={deck} textures={textures} />;
  return <ScenePlaceholder />;
}

interface TarotCanvasProps {
  deck: DeckDefinition | null;
  textures: DeckTextures | null;
  onCoversReady?: () => void;
  onCoversError?: () => void;
  coverReloadToken?: number;
}

export function TarotCanvas({ deck, textures, onCoversReady, onCoversError, coverReloadToken }: TarotCanvasProps) {
  const preferences = useMotionPreferences();
  const { paused, ...profile } = preferences;

  return (
    <div className="canvas-stage" aria-hidden="true">
      <Canvas
        frameloop={paused ? 'never' : 'always'}
        dpr={[1, profile.dpr]}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        camera={{ fov: 40, near: 0.1, far: 80, position: [0, 0.5, 9.4] }}
        onPointerMissed={(event) => {
          if (event.type === 'click') useReadingStore.getState().clearSpreadFocus();
        }}
        onCreated={({ gl }) => {
          configureTextureQuality(gl);
          gl.toneMapping = THREE.ACESFilmicToneMapping;
          gl.toneMappingExposure = 1.02;
        }}
      >
        <RenderProfileContext.Provider value={profile}>
          <color attach="background" args={['#080605']} />
          <fog attach="fog" args={['#080605', 12, 28]} />
          <SceneRouter
            deck={deck}
            textures={textures}
            onCoversReady={onCoversReady}
            onCoversError={onCoversError}
            coverReloadToken={coverReloadToken}
          />
          <PostFX enabled={profile.bloom} />
        </RenderProfileContext.Provider>
      </Canvas>
    </div>
  );
}
