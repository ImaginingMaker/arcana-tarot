import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REVEAL_DELAY_MS, SHUFFLE_DURATION } from '../../config';
import { getDeck } from '../../data/decks';
import type { DeckAssetState } from '../../hooks/useDeckAssets';
import { useReadingStore } from '../../store/useReadingStore';
import { resetReadingStore, seedReadingState } from '../../test/helpers';
import { DrawOverlay } from './DrawOverlay';
import { LoadingCurtain } from './LoadingCurtain';
import { BrandMark, CornerMarks } from './Ornaments';
import { ShuffleOverlay } from './ShuffleOverlay';
import { TransitionVeil } from './TransitionVeil';

const deck = getDeck('rider-waite');
const allCardIds = deck.cards.map((card) => card.id);

beforeEach(resetReadingStore);
afterEach(() => {
  vi.useRealTimers();
});

describe('ShuffleOverlay', () => {
  it('shows the ritual caption, echoed question and skip action', () => {
    seedReadingState({
      phase: 'shuffle',
      deckId: deck.id,
      spreadId: 'three',
      question: '前路如何？',
      deckOrder: allCardIds,
    });
    render(<ShuffleOverlay deck={deck} />);
    expect(screen.getByText('洗牌 · 凝神')).toBeTruthy();
    expect(screen.getByText('「前路如何？」')).toBeTruthy();
    expect(screen.getByText(/莱德-韦特塔罗 · 时间之流/)).toBeTruthy();

    const progress = document.querySelector('.shuffle__bar span') as HTMLElement;
    expect(progress).toBeTruthy();
    expect(progress.style.animationDuration).toBe(`${SHUFFLE_DURATION}s`);

    fireEvent.click(screen.getByRole('button', { name: /跳过仪式/ }));
    expect(useReadingStore.getState().phase).toBe('draw');
  });

  it('omits the question quote when no question was asked', () => {
    seedReadingState({ phase: 'shuffle', deckId: deck.id, spreadId: 'single', deckOrder: allCardIds });
    render(<ShuffleOverlay deck={deck} />);
    expect(screen.getByText('洗牌 · 凝神')).toBeTruthy();
    expect(screen.getByText(/单张指引/)).toBeTruthy();
    expect(screen.queryByText(/「/)).toBeNull();
  });
});

describe('DrawOverlay', () => {
  it('walks through the pips as cards are drawn', () => {
    seedReadingState({ phase: 'draw', deckId: deck.id, spreadId: 'three', deckOrder: allCardIds });
    const { container } = render(<DrawOverlay deck={deck} />);
    expect(screen.getByText('凭直觉 · 抽取 3 张牌')).toBeTruthy();
    expect(screen.getByText(/莱德-韦特塔罗 · 时间之流/)).toBeTruthy();
    const pips = () => Array.from(container.querySelectorAll('.draw-pip'));
    expect(pips()).toHaveLength(3);
    expect(pips()[0].className).toContain('is-current');
    expect(pips().map((pip) => pip.textContent)).toEqual(['01过去', '02现在', '03未来']);

    fireEvent.click(screen.getByRole('button', { name: '随机代抽一张' }));
    expect(useReadingStore.getState().drawn).toHaveLength(1);
    expect(pips()[0].className).toContain('is-filled');
    expect(pips()[1].className).toContain('is-current');
    expect(screen.getByText('凭直觉 · 抽取 3 张牌')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '随机代抽一张' }));
    expect(pips()[1].className).toContain('is-filled');
    expect(pips()[2].className).toContain('is-current');
  });

  it('marks the spread complete and auto-reveals after the delay', () => {
    vi.useFakeTimers();
    seedReadingState({ phase: 'draw', deckId: deck.id, spreadId: 'three', deckOrder: allCardIds });
    render(<DrawOverlay deck={deck} />);
    const button = screen.getByRole('button', { name: '随机代抽一张' });
    fireEvent.click(button);
    fireEvent.click(button);
    fireEvent.click(button);
    expect(useReadingStore.getState().drawn).toHaveLength(3);
    expect(screen.getByText('牌阵已成')).toBeTruthy();
    expect(screen.getByText(/正在展开解读/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: '随机代抽一张' })).toBeNull();

    act(() => {
      vi.advanceTimersByTime(REVEAL_DELAY_MS - 10);
    });
    expect(useReadingStore.getState().phase).toBe('draw');
    act(() => {
      vi.advanceTimersByTime(20);
    });
    expect(useReadingStore.getState().phase).toBe('reveal');
  });

  it('WebGL 不可用时按洗牌后的剩余顺序展示并抽取指定牌', () => {
    const first = deck.cards[17];
    const second = deck.cards[42];
    seedReadingState({
      phase: 'draw',
      deckId: deck.id,
      spreadId: 'three',
      deckOrder: [deck.cards[3].id, second.id, first.id],
      drawn: [{ cardId: deck.cards[3].id, reversed: false }],
    });
    render(<DrawOverlay deck={deck} staticDeck />);
    const pick = screen.getByRole('button', { name: '选择第 1 张牌背' });
    const other = screen.getByRole('button', { name: '选择第 2 张牌背' });
    expect(pick).not.toBe(other);
    expect(pick.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(pick.querySelector('img')?.getAttribute('src')).toBe(deck.back);
    expect(pick.querySelector('.draw-card-number')?.textContent).toBe('01');
    expect(other.querySelector('.draw-card-number')?.textContent).toBe('02');
    fireEvent.click(pick);
    expect(useReadingStore.getState().drawn.map((item) => item.cardId)).toEqual([deck.cards[3].id, second.id]);
    expect(screen.getByRole('button', { name: '选择第 1 张牌背' })).toBe(other);
    expect(other.querySelector('.draw-card-number')?.textContent).toBe('01');
  });

  it('supports the single-card spread', () => {
    seedReadingState({ phase: 'draw', deckId: deck.id, spreadId: 'single', deckOrder: allCardIds });
    const { container } = render(<DrawOverlay deck={deck} />);
    expect(screen.getByText('凭直觉 · 抽取 1 张牌')).toBeTruthy();
    expect(container.querySelectorAll('.draw-pip')).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '随机代抽一张' }));
    expect(screen.getByText('牌阵已成')).toBeTruthy();
  });
});

describe('LoadingCurtain', () => {
  const base: DeckAssetState = {
    status: 'loading',
    textures: null,
    progress: 0.42,
    failedCards: [],
    ensureCards: () => undefined,
  };

  it('shows progress while textures are waking up', () => {
    const { container } = render(<LoadingCurtain deck={deck} assets={base} onBack={vi.fn()} />);
    expect(screen.getByText('正在唤醒牌组')).toBeTruthy();
    expect(screen.getByText('莱德-韦特塔罗')).toBeTruthy();
    expect(screen.getByText(/42% · 78 张古牌正在归位/)).toBeTruthy();
    expect(container.querySelector('.curtain')?.className).not.toContain('is-hidden');
    const bar = container.querySelector('.curtain__bar span') as HTMLElement;
    expect(bar.style.width).toBe('42%');
  });

  it('fades out once ready and reports errors', () => {
    const { container, rerender } = render(
      <LoadingCurtain deck={deck} assets={{ ...base, status: 'ready', progress: 1 }} onBack={vi.fn()} />,
    );
    expect(container.querySelector('.curtain')?.className).toContain('is-hidden');
    expect(screen.getByText(/100% · 78 张古牌正在归位/)).toBeTruthy();

    const retry = vi.fn();
    const onBack = vi.fn();
    rerender(<LoadingCurtain deck={deck} assets={{ ...base, status: 'error', progress: 0, retry }} onBack={onBack} />);
    expect(container.querySelector('.curtain')?.className).not.toContain('is-hidden');
    expect(screen.getByText('牌面加载失败，请检查网络后重试')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '重新加载牌面' }));
    expect(retry).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: '返回牌组' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('不可恢复的加载错误仍提供退出入口', () => {
    const onBack = vi.fn();
    render(<LoadingCurtain deck={deck} assets={{ ...base, status: 'error', progress: 0 }} onBack={onBack} />);
    expect(screen.queryByRole('button', { name: '重新加载牌面' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: '返回牌组' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});

describe('TransitionVeil', () => {
  it('plays a veil only when crossing between selector and reading', () => {
    const { container, rerender } = render(<TransitionVeil phase="deck-select" />);
    expect(container.querySelector('.transition-veil')).toBeNull();

    rerender(<TransitionVeil phase="question" />);
    expect(container.querySelectorAll('.transition-veil')).toHaveLength(1);

    rerender(<TransitionVeil phase="shuffle" />);
    expect(container.querySelectorAll('.transition-veil')).toHaveLength(1);

    rerender(<TransitionVeil phase="deck-select" />);
    expect(container.querySelectorAll('.transition-veil')).toHaveLength(1);
  });
});

describe('Ornaments', () => {
  it('renders the brand sigil and four corner marks', () => {
    const { container } = render(
      <>
        <BrandMark className="brand-mark" />
        <CornerMarks />
      </>,
    );
    expect(container.querySelector('svg.brand-mark')).toBeTruthy();
    expect(container.querySelectorAll('.corner')).toHaveLength(4);
    expect(container.querySelectorAll('.corner--tl, .corner--tr, .corner--bl, .corner--br')).toHaveLength(4);
  });
});
