import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { getDeck } from '../../data/decks';
import { useReadingStore } from '../../store/useReadingStore';
import { resetReadingStore, seedReadingState } from '../../test/helpers';
import { QuestionOverlay } from './QuestionOverlay';

const deck = getDeck('rider-waite');

beforeEach(() => {
  resetReadingStore();
  seedReadingState({ phase: 'question', deckId: deck.id, activeDeckId: deck.id });
});

describe('QuestionOverlay', () => {
  it('renders deck context, question field and the three spreads', () => {
    render(<QuestionOverlay deck={deck} />);
    expect(screen.getByText('向古牌发问')).toBeTruthy();
    expect(screen.getByText(/莱德-韦特塔罗 · 1909/)).toBeTruthy();
    expect(screen.getByLabelText(/你的问题/)).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(3);
    expect(screen.getByRole('radio', { name: /时间之流/ }).getAttribute('aria-checked')).toBe('true');
    expect(screen.getByRole('radio', { name: /单张指引/ }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByRole('radio', { name: /凯尔特十字/ }).getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText('3 张')).toBeTruthy();
    expect(screen.getByText('10 张')).toBeTruthy();
  });

  it('updates the spread selection in the store', () => {
    render(<QuestionOverlay deck={deck} />);
    fireEvent.click(screen.getByRole('radio', { name: /凯尔特十字/ }));
    expect(useReadingStore.getState().spreadId).toBe('celtic');
    expect(screen.getByRole('radio', { name: /凯尔特十字/ }).getAttribute('aria-checked')).toBe('true');
    fireEvent.click(screen.getByRole('radio', { name: /单张指引/ }));
    expect(useReadingStore.getState().spreadId).toBe('single');
  });

  it('binds the textarea to the store, enforces maxLength and fills suggestions', () => {
    render(<QuestionOverlay deck={deck} />);
    const textarea = screen.getByLabelText(/你的问题/) as HTMLTextAreaElement;
    expect(textarea.maxLength).toBe(140);
    fireEvent.change(textarea, { target: { value: '我该如何面对当下的困境？' } });
    expect(useReadingStore.getState().question).toBe('我该如何面对当下的困境？');
    expect(textarea.value).toBe('我该如何面对当下的困境？');

    fireEvent.change(textarea, { target: { value: 'x'.repeat(200) } });
    expect(useReadingStore.getState().question).toHaveLength(140);
    expect(textarea.value).toHaveLength(140);

    fireEvent.click(screen.getByRole('button', { name: '这段关系正走向何方？' }));
    expect(useReadingStore.getState().question).toBe('这段关系正走向何方？');
    expect(textarea.value).toBe('这段关系正走向何方？');
  });

  it('starts the shuffle with the chosen question and spread', async () => {
    render(<QuestionOverlay deck={deck} />);
    fireEvent.click(screen.getByRole('radio', { name: /单张指引/ }));
    fireEvent.change(screen.getByLabelText(/你的问题/), { target: { value: '测试问题' } });
    fireEvent.click(screen.getByRole('button', { name: /洗牌 · 开启牌阵/ }));
    await waitFor(() => expect(useReadingStore.getState().phase).toBe('shuffle'));
    const state = useReadingStore.getState();
    expect(state.spreadId).toBe('single');
    expect(state.question).toBe('测试问题');
    expect(state.deckOrder).toHaveLength(78);
    expect(new Set(state.deckOrder).size).toBe(78);
    expect(state.drawn).toEqual([]);
  });

  it('returns to the deck selector', async () => {
    render(<QuestionOverlay deck={deck} />);
    fireEvent.click(screen.getByRole('button', { name: '返回牌组' }));
    await waitFor(() => expect(useReadingStore.getState().phase).toBe('deck-select'));
    expect(useReadingStore.getState().deckId).toBeNull();
  });
});
