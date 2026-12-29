import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { DeckDefinition } from '../../types/tarot';
import type { DeckTextures } from '../textures';
import { useReadingStore } from '../../store/useReadingStore';
import { SPREADS } from '../../data/spreads';
import { ReadingMotionContext } from '../ReadingMotionContext';
import type { ReadingMotion } from '../ReadingMotionContext';
import type { DrawnTarget, Phase } from '../../types/reading';
import { CardMesh } from '../cards/CardMesh';
import { Astrolabe } from '../environment/Astrolabe';
import { DustField } from '../environment/DustField';
import { SceneLights } from '../environment/SceneLights';
import { SparkBursts } from '../environment/SparkBursts';
import { CameraRig } from '../CameraRig';
import { SHUFFLE_DURATION } from '../../config';

interface ReadingSceneProps {
  deck: DeckDefinition;
  textures: DeckTextures;
}

/**
 * The reading stage: 78 physical cards live here through question → shuffle → draw → reveal.
 * All per-frame animation is driven through mutable refs (see ReadingMotion) to avoid
 * React re-renders across dozens of cards.
 */
export function ReadingScene({ deck, textures }: ReadingSceneProps) {
  const phase = useReadingStore((state) => state.phase);
  const spreadId = useReadingStore((state) => state.spreadId);
  const drawn = useReadingStore((state) => state.drawn);
  const deckOrder = useReadingStore((state) => state.deckOrder);
  const finishShuffle = useReadingStore((state) => state.finishShuffle);
  const drawCard = useReadingStore((state) => state.drawCard);
  const size = useThree((state) => state.size);

  const motion = useMemo<ReadingMotion>(
    () => ({
      phase: { current: 'question' },
      shuffleT: { current: 0 },
      stackAnchor: { current: { x: 0, y: 0.1, z: 0.35, rx: 0.06, ry: 0, rz: 0 } },
      fanLayout: { current: SPREADS.three.fan },
      fanOrder: { current: new Map<string, number>() },
      fanCount: { current: 0 },
      drawn: { current: new Map<string, DrawnTarget>() },
      spreadSlots: { current: SPREADS.three.slots },
    }),
    [],
  );

  const spread = SPREADS[spreadId];

  // Keep the mutable motion snapshot in sync before the next frame runs.
  motion.phase.current = phase;
  motion.spreadSlots.current = spread.slots;
  motion.fanLayout.current = spread.fan;

  const drawnIds = new Set(drawn.map((item) => item.cardId));
  const fanOrder = new Map<string, number>();
  let fanCount = 0;
  for (const id of deckOrder) {
    if (!drawnIds.has(id)) {
      fanOrder.set(id, fanCount);
      fanCount += 1;
    }
  }
  motion.fanOrder.current = fanOrder;
  motion.fanCount.current = fanCount;

  const drawnMap = new Map<string, DrawnTarget>();
  drawn.forEach((item, order) => {
    const slot = spread.slots[order];
    if (slot) drawnMap.set(item.cardId, { slot, reversed: item.reversed, order });
  });
  motion.drawn.current = drawnMap;

  const isNarrow = size.width <= 1024;
  motion.stackAnchor.current =
    phase === 'question'
      ? isNarrow
        ? { x: 0, y: 20, z: -4, rx: 0.08, ry: -0.14, rz: 0 }
        : { x: -0.95, y: 0.05, z: 0.5, rx: 0.08, ry: -0.42, rz: 0.02 }
      : { x: 0, y: 0.1, z: 0.35, rx: 0.06, ry: 0, rz: 0 };

  const lastPhaseRef = useRef<Phase | null>(null);
  const shuffleStartRef = useRef(0);
  const shuffleDoneRef = useRef(false);
  if (lastPhaseRef.current !== phase) {
    lastPhaseRef.current = phase;
    if (phase === 'shuffle') {
      shuffleStartRef.current = performance.now();
      shuffleDoneRef.current = false;
      motion.shuffleT.current = 0;
    }
  }

  useFrame(() => {
    if (motion.phase.current !== 'shuffle') return;
    const t = Math.min(1, (performance.now() - shuffleStartRef.current) / 1000 / SHUFFLE_DURATION);
    motion.shuffleT.current = t;
    if (t >= 1 && !shuffleDoneRef.current) {
      shuffleDoneRef.current = true;
      finishShuffle();
    }
  });

  const interactive = phase === 'draw' && drawn.length < spread.slots.length;

  return (
    <ReadingMotionContext.Provider value={motion}>
      <SceneLights />
      <Astrolabe />
      <DustField count={320} size={0.055} opacity={0.5} />
      <DustField count={150} area={[12, 8, 6]} center={[0, 0.4, 1]} size={0.03} opacity={0.32} speed={0.6} />
      {deck.cards.map((card, index) => {
        const front = textures.fronts[card.id];
        if (!front) return null;
        return (
          <CardMesh
            key={card.id}
            card={card}
            frontTexture={front}
            backTexture={textures.back}
            index={index}
            total={deck.cards.length}
            interactive={interactive}
            onPick={drawCard}
          />
        );
      })}
      <SparkBursts />
      <CameraRig mode="reading" />
    </ReadingMotionContext.Provider>
  );
}
