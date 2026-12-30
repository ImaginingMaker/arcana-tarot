import { useEffect } from 'react';
import { SPREADS } from '../../data/spreads';
import { useReadingStore } from '../../store/useReadingStore';
import type { DeckDefinition } from '../../types/tarot';

/** 3D 牌面悬停时同步显示牌名、牌位与正逆位，避免只有画面放大却不知道是哪张牌。 */
export function DrawnCardCaption({ deck }: { deck: DeckDefinition }) {
  const phase = useReadingStore((state) => state.phase);
  const hoveredCardId = useReadingStore((state) => state.hoveredDrawnCardId);
  const drawn = useReadingStore((state) => state.drawn);
  const spreadId = useReadingStore((state) => state.spreadId);
  const clearHoveredDrawnCard = useReadingStore((state) => state.clearHoveredDrawnCard);

  useEffect(() => {
    if (!hoveredCardId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') clearHoveredDrawnCard(hoveredCardId);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hoveredCardId, clearHoveredDrawnCard]);

  if (!hoveredCardId || (phase !== 'draw' && phase !== 'reveal')) return null;
  const index = drawn.findIndex((item) => item.cardId === hoveredCardId);
  if (index < 0) return null;
  const item = drawn[index];
  const card = deck.cards.find((entry) => entry.id === item.cardId);
  if (!card) return null;
  const slot = SPREADS[spreadId].slots[index];
  return (
    <div key={item.cardId} className="drawn-caption" role="status" aria-live="polite">
      <span className="drawn-caption__position">{slot?.label ?? `第 ${index + 1} 张`}</span>
      <span className="drawn-caption__identity">
        <strong>{card.name}</strong>
        <em>{card.nameEn}</em>
        <span className={`badge ${item.reversed ? 'badge--rev' : 'badge--up'}`}>{item.reversed ? '逆位' : '正位'}</span>
      </span>
    </div>
  );
}
