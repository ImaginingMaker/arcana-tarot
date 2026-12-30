import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDeck } from '../../data/decks';
import { useReadingStore } from '../../store/useReadingStore';
import { resetReadingStore, seedReadingState } from '../../test/helpers';
import { DrawnCardCaption } from './DrawnCardCaption';

const deck = getDeck('rider-waite');

beforeEach(() => {
  resetReadingStore();
  seedReadingState({
    phase: 'reveal',
    deckId: deck.id,
    spreadId: 'three',
    drawn: [
      { cardId: 'major-00', reversed: false },
      { cardId: 'cups-01', reversed: true },
      { cardId: 'major-08', reversed: false },
    ],
  });
});

describe('DrawnCardCaption', () => {
  it('悬停抽中的牌时展示牌位、牌名与正逆位', () => {
    render(<DrawnCardCaption deck={deck} />);
    expect(screen.queryByRole('status')).toBeNull();

    act(() => useReadingStore.getState().setHoveredDrawnCard('cups-01'));
    const caption = screen.getByRole('status');
    expect(caption.textContent).toContain('现在 · 当下');
    expect(caption.textContent).toContain('圣杯王牌');
    expect(caption.textContent).toContain('Ace of Cups');
    expect(caption.textContent).toContain('逆位');

    // 另一张牌离开时不能误清当前悬停提示。
    act(() => useReadingStore.getState().clearHoveredDrawnCard('major-00'));
    expect(screen.getByRole('status').textContent).toContain('圣杯王牌');

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(screen.queryByRole('status')).toBeNull();
    expect(useReadingStore.getState().hoveredDrawnCardId).toBeNull();
  });

  it('切换牌面时更新文案，离开抽牌阶段后隐藏', () => {
    render(<DrawnCardCaption deck={deck} />);
    act(() => useReadingStore.getState().setHoveredDrawnCard('major-00'));
    expect(screen.getByRole('status').textContent).toContain('愚人');
    expect(screen.getByRole('status').textContent).toContain('正位');

    act(() => useReadingStore.getState().setHoveredDrawnCard('major-08'));
    expect(screen.getByRole('status').textContent).toContain('力量');
    expect(screen.getByRole('status').textContent).toContain('未来 · 去向');

    act(() => useReadingStore.setState({ phase: 'question' }));
    expect(screen.queryByRole('status')).toBeNull();
  });
});
