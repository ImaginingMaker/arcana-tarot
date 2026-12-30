import { useEffect } from 'react';
import { SPREADS } from '../../data/spreads';
import { useReadingStore } from '../../store/useReadingStore';
import type { DeckDefinition } from '../../types/tarot';

/** 抽牌、点击或悬停牌面时同步显示「第 N 张」、牌位、牌名与正逆位。 */
export function DrawnCardCaption({ deck }: { deck: DeckDefinition }) {
  const phase = useReadingStore((state) => state.phase);
  const hoveredCardId = useReadingStore((state) => state.hoveredDrawnCardId);
  const selectedCardId = useReadingStore((state) => state.selectedDrawnCardId);
  const drawNotice = useReadingStore((state) => state.drawNotice);
  const drawn = useReadingStore((state) => state.drawn);
  const spreadId = useReadingStore((state) => state.spreadId);
  const clearHoveredDrawnCard = useReadingStore((state) => state.clearHoveredDrawnCard);
  const clearDrawNotice = useReadingStore((state) => state.clearDrawNotice);
  const clearSpreadFocus = useReadingStore((state) => state.clearSpreadFocus);

  const active = phase === 'draw' || phase === 'reveal';
  // 悬停（桌面预览）优先于点击固定，抽牌即时提示排最后。
  const hovered = active && hoveredCardId && drawn.some((item) => item.cardId === hoveredCardId) ? hoveredCardId : null;
  const selected =
    active && selectedCardId && drawn.some((item) => item.cardId === selectedCardId) ? selectedCardId : null;
  const notice =
    phase === 'draw' && drawNotice && drawn.some((item) => item.cardId === drawNotice.cardId) ? drawNotice : null;
  const activeCardId = hovered ?? selected ?? notice?.cardId ?? null;
  const mode = hovered ? 'hover' : selected ? 'selected' : 'notice';

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (hoveredCardId) clearHoveredDrawnCard(hoveredCardId);
      clearSpreadFocus();
      clearDrawNotice();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, hoveredCardId, clearHoveredDrawnCard, clearSpreadFocus, clearDrawNotice]);

  if (!activeCardId) return null;
  const index = drawn.findIndex((item) => item.cardId === activeCardId);
  if (index < 0) return null;
  const item = drawn[index];
  const card = deck.cards.find((entry) => entry.id === item.cardId);
  if (!card) return null;
  const slot = SPREADS[spreadId].slots[index];
  return (
    <div
      key={`${item.cardId}-${mode}`}
      className={`drawn-caption drawn-caption--${mode}`}
      role="status"
      aria-live="polite"
    >
      <span className="drawn-caption__ordinal">第 {index + 1} 张</span>
      <span className="drawn-caption__position">{slot?.label ?? `牌位 ${index + 1}`}</span>
      <span className="drawn-caption__identity">
        <strong>{card.name}</strong>
        <em>{card.nameEn}</em>
        <span className={`badge ${item.reversed ? 'badge--rev' : 'badge--up'}`}>{item.reversed ? '逆位' : '正位'}</span>
      </span>
    </div>
  );
}
