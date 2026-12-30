import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { SHUFFLE_DURATION } from '../../config';
import { DEFAULT_SHUFFLE_STYLE } from '../../data/shuffleStyles';
import type { SpreadSlot } from '../../data/spreads';
import { SPREADS } from '../../data/spreads';
import { useReadingStore } from '../../store/useReadingStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { DrawnCard, DrawnTarget, Phase } from '../../types/reading';
import type { DeckDefinition } from '../../types/tarot';
import { CameraRig } from '../CameraRig';
import { CardMesh } from '../cards/CardMesh';
import { Astrolabe } from '../environment/Astrolabe';
import { DustField } from '../environment/DustField';
import { SceneLights } from '../environment/SceneLights';
import { SparkBursts } from '../environment/SparkBursts';
import type { ReadingMotion } from '../ReadingMotionContext';
import { ReadingMotionContext } from '../ReadingMotionContext';
import { useRenderProfile } from '../RenderProfileContext';
import { showsMobileCardNames, slotExtent } from '../spreadFraming';
import type { DeckTextures } from '../textures';

interface ReadingSceneProps {
  deck: DeckDefinition;
  textures: DeckTextures;
}

/** 仅在数据变化时重建索引，渲染帧直接读取，不产生额外对象。 */
function useCardIndexes(deckOrder: string[], drawn: DrawnCard[], slots: SpreadSlot[]) {
  return useMemo(() => {
    const drawnIds = new Set(drawn.map((item) => item.cardId));
    const fanOrder = new Map<string, number>();
    let fanCount = 0;
    for (const id of deckOrder) {
      if (!drawnIds.has(id)) {
        fanOrder.set(id, fanCount);
        fanCount += 1;
      }
    }
    const drawnMap = new Map<string, DrawnTarget>();
    drawn.forEach((item, order) => {
      const slot = slots[order];
      if (slot) drawnMap.set(item.cardId, { slot, reversed: item.reversed, order });
    });
    return { fanOrder, fanCount, drawnMap };
  }, [deckOrder, drawn, slots]);
}

/**
 * 占卜场景：全部 78 张牌共用同一个可变动画快照。
 * React 负责阶段和布局数据，R3F 每帧再同步，减少卡片级 re-render。
 */
export function ReadingScene({ deck, textures }: ReadingSceneProps) {
  const phase = useReadingStore((state) => state.phase);
  const spreadId = useReadingStore((state) => state.spreadId);
  const drawn = useReadingStore((state) => state.drawn);
  const deckOrder = useReadingStore((state) => state.deckOrder);
  const finishShuffle = useReadingStore((state) => state.finishShuffle);
  const drawCard = useReadingStore((state) => state.drawCard);
  const setHoveredDrawnCard = useReadingStore((state) => state.setHoveredDrawnCard);
  const clearHoveredDrawnCard = useReadingStore((state) => state.clearHoveredDrawnCard);
  const selectDrawnCard = useReadingStore((state) => state.selectDrawnCard);
  const spreadZoomed = useReadingStore((state) => state.spreadZoomed);
  const selectedDrawnCardId = useReadingStore((state) => state.selectedDrawnCardId);
  const selectedShuffleStyle = useSettingsStore((state) => state.shuffleStyle);
  const size = useThree((state) => state.size);
  const profile = useRenderProfile();
  const spread = SPREADS[spreadId];
  const { fanOrder, fanCount, drawnMap } = useCardIndexes(deckOrder, drawn, spread.slots);

  const motion = useMemo<ReadingMotion>(
    () => ({
      phase: { current: 'question' },
      shuffleT: { current: 0 },
      shuffleStyle: { current: DEFAULT_SHUFFLE_STYLE },
      stackAnchor: { current: { x: 0, y: 0.1, z: 0.35, rx: 0.06, ry: 0, rz: 0 } },
      fanLayout: { current: SPREADS.three.fan },
      fanOrder: { current: new Map<string, number>() },
      fanCount: { current: 0 },
      drawn: { current: new Map<string, DrawnTarget>() },
      spreadSlots: { current: SPREADS.three.slots },
    }),
    [],
  );

  const isNarrow = size.width <= 1024;
  const stackAnchor = useMemo(
    () =>
      phase === 'question'
        ? isNarrow
          ? null
          : { x: -0.95, y: 0.05, z: 0.5, rx: 0.08, ry: -0.42, rz: 0.02 }
        : { x: 0, y: 0.1, z: 0.35, rx: 0.06, ry: 0, rz: 0 },
    [phase, isNarrow],
  );

  const lastPhaseRef = useRef<Phase | null>(null);
  const shuffleStartRef = useRef(0);
  const shuffleDoneRef = useRef(false);

  useFrame(() => {
    motion.phase.current = phase;
    motion.spreadSlots.current = spread.slots;
    motion.fanLayout.current = spread.fan;
    motion.fanOrder.current = fanOrder;
    motion.fanCount.current = fanCount;
    motion.drawn.current = drawnMap;
    if (stackAnchor) motion.stackAnchor.current = stackAnchor;

    if (lastPhaseRef.current !== phase) {
      lastPhaseRef.current = phase;
      if (phase === 'shuffle') {
        shuffleStartRef.current = performance.now();
        shuffleDoneRef.current = false;
        motion.shuffleT.current = 0;
        // 风格在每次洗牌开始时锁定，设置中心会等本轮结束后才允许切换。
        motion.shuffleStyle.current = selectedShuffleStyle;
      }
    }
    if (phase !== 'shuffle') return;
    const t = profile.reducedMotion
      ? 1
      : Math.min(1, (performance.now() - shuffleStartRef.current) / 1000 / SHUFFLE_DURATION);
    motion.shuffleT.current = t;
    if (t >= 1 && !shuffleDoneRef.current) {
      shuffleDoneRef.current = true;
      finishShuffle();
    }
  });

  const interactive = phase === 'draw' && drawn.length < spread.slots.length;
  const showCards = !isNarrow || phase !== 'question';
  const showCardNames = !spreadZoomed && showsMobileCardNames(size, spreadId);

  return (
    <ReadingMotionContext.Provider value={motion}>
      <SceneLights />
      <Astrolabe />
      <DustField count={320} size={0.055} opacity={0.5} />
      <DustField count={150} area={[12, 8, 6]} center={[0, 0.4, 1]} size={0.03} opacity={0.32} speed={0.6} />
      {showCards &&
        deck.cards.map((card, index) => {
          const front = textures.fronts[card.id] ?? null;
          return (
            <CardMesh
              key={card.id}
              card={card}
              frontTexture={front}
              backTexture={textures.back}
              index={index}
              total={deck.cards.length}
              fanIndex={fanOrder.get(card.id)}
              interactive={interactive}
              inspectable={drawnMap.has(card.id) && (phase === 'draw' || phase === 'reveal')}
              onPick={drawCard}
              onSelect={selectDrawnCard}
              onInspectStart={setHoveredDrawnCard}
              onInspectEnd={clearHoveredDrawnCard}
            />
          );
        })}
      {phase === 'reveal' && (spreadZoomed || showCardNames)
        ? drawn.map((item, order) => {
            const slot = spread.slots[order];
            if (!slot) return null;
            const { halfHeight } = slotExtent(slot);
            const name = showCardNames ? deck.cards.find((card) => card.id === item.cardId)?.name : undefined;
            const selected = selectedDrawnCardId === item.cardId;
            return (
              <Html
                key={item.cardId}
                position={[slot.position[0], slot.position[1] - halfHeight - 0.06, slot.position[2] + 0.06]}
                center
                wrapperClass="spread-label"
                pointerEvents="none"
                zIndexRange={[2, 0]}
                style={{ pointerEvents: 'none' }}
              >
                <span
                  className={`spread-ordinal ${name ? 'spread-ordinal--name' : ''} ${selected ? 'is-selected' : ''}`}
                >
                  {name ?? `第 ${order + 1} 张`}
                </span>
              </Html>
            );
          })
        : null}
      <SparkBursts />
      <CameraRig mode="reading" />
    </ReadingMotionContext.Provider>
  );
}
