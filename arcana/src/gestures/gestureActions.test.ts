import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DECKS } from '../data/decks';
import { useReadingStore } from '../store/useReadingStore';
import { resetReadingStore, seedReadingState } from '../test/helpers';
import { dispatchGesture, GESTURE_GUIDES, mapGestureToAction } from './gestureActions';

beforeEach(resetReadingStore);

describe('手势场景映射', () => {
  it('只在适用阶段映射动作，并为所有场景提供教学', () => {
    expect(mapGestureToAction('deck-select', 'swipe-left')).toBe('next-deck');
    expect(mapGestureToAction('deck-select', 'swipe-right')).toBe('previous-deck');
    expect(mapGestureToAction('deck-select', 'pinch')).toBe('enter-deck');
    expect(mapGestureToAction('question', 'pinch')).toBe('shuffle');
    expect(mapGestureToAction('draw', 'grip')).toBe('draw');
    for (const phase of ['shuffle', 'reveal'] as const) {
      expect(mapGestureToAction(phase, 'pinch')).toBeNull();
      expect(mapGestureToAction(phase, 'grip')).toBeNull();
    }
    expect(Object.keys(GESTURE_GUIDES)).toHaveLength(5);
  });

  it('左右挥动复用非循环牌组切换，捏合只进入一次', () => {
    const nextDeck = vi.fn(() => useReadingStore.getState().setActiveDeck(DECKS[1].id));
    const previousDeck = vi.fn(() => useReadingStore.getState().setActiveDeck(DECKS[0].id));
    expect(dispatchGesture('swipe-left', { previousDeck, nextDeck })).toBe('next-deck');
    expect(useReadingStore.getState().activeDeckId).toBe('marseille');
    expect(dispatchGesture('swipe-right', { previousDeck, nextDeck })).toBe('previous-deck');
    expect(useReadingStore.getState().activeDeckId).toBe('rider-waite');
    expect(dispatchGesture('pinch', { previousDeck, nextDeck })).toBe('enter-deck');
    expect(useReadingStore.getState().enteringDeck).toBe(true);
    expect(dispatchGesture('pinch', { previousDeck, nextDeck })).toBeNull();
  });

  it('提问页输入聚焦时不洗牌，退出输入后可通过捏合洗牌', () => {
    seedReadingState({ phase: 'question', deckId: 'rider-waite' });
    const input = document.createElement('textarea');
    input.id = 'question-input';
    document.body.append(input);
    input.focus();
    expect(dispatchGesture('pinch', { previousDeck: vi.fn(), nextDeck: vi.fn() })).toBeNull();
    expect(useReadingStore.getState().phase).toBe('question');
    input.blur();
    input.remove();
    expect(dispatchGesture('pinch', { previousDeck: vi.fn(), nextDeck: vi.fn() })).toBe('shuffle');
    expect(useReadingStore.getState().phase).toBe('shuffle');
    expect(useReadingStore.getState().deckOrder).toHaveLength(78);
  });

  it('边界切换或牌阵已抽满时不返回动作，避免误导反馈', () => {
    const lastDeck = DECKS[DECKS.length - 1];
    seedReadingState({ phase: 'deck-select', activeDeckId: lastDeck.id });
    const nextDeck = vi.fn(() => {
      const current = useReadingStore.getState().activeDeckId;
      const index = DECKS.findIndex((deck) => deck.id === current);
      if (index < DECKS.length - 1) useReadingStore.getState().setActiveDeck(DECKS[index + 1].id);
    });
    expect(dispatchGesture('swipe-left', { previousDeck: vi.fn(), nextDeck })).toBeNull();
    expect(nextDeck).toHaveBeenCalledTimes(1);

    seedReadingState({
      phase: 'draw',
      deckId: 'rider-waite',
      spreadId: 'single',
      deckOrder: ['major-00'],
      drawn: [{ cardId: 'major-00', reversed: false }],
    });
    expect(dispatchGesture('grip', { previousDeck: vi.fn(), nextDeck: vi.fn() })).toBeNull();
  });

  it('抽牌页握拳复用随机抽牌，解读与洗牌阶段不会误触', () => {
    seedReadingState({
      phase: 'draw',
      deckId: 'rider-waite',
      spreadId: 'three',
      deckOrder: ['major-00', 'major-01', 'major-02'],
    });
    expect(dispatchGesture('grip', { previousDeck: vi.fn(), nextDeck: vi.fn() })).toBe('draw');
    expect(useReadingStore.getState().drawn).toHaveLength(1);
    expect(dispatchGesture('grip', { previousDeck: vi.fn(), nextDeck: vi.fn() })).toBe('draw');
    expect(useReadingStore.getState().drawn).toHaveLength(2);
    useReadingStore.setState({ phase: 'shuffle' });
    expect(dispatchGesture('grip', { previousDeck: vi.fn(), nextDeck: vi.fn() })).toBeNull();
    expect(useReadingStore.getState().drawn).toHaveLength(2);
  });
});
