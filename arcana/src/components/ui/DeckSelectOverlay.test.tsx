import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { DECKS } from '../../data/decks';
import { useReadingStore } from '../../store/useReadingStore';
import { resetReadingStore } from '../../test/helpers';
import { DeckSelectOverlay } from './DeckSelectOverlay';

beforeEach(resetReadingStore);

describe('DeckSelectOverlay', () => {
  it('shows the focused deck, archive metadata and deck tabs', () => {
    render(<DeckSelectOverlay />);
    expect(screen.getByText('择一卷古牌')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('莱德-韦特塔罗');
    expect(screen.getByText(/Rider–Waite–Smith/)).toBeTruthy();
    expect(screen.getByText('1909', { selector: '.deck-info__meta span' })).toBeTruthy();
    expect(screen.getByText('78 张', { selector: '.deck-info__meta span' })).toBeTruthy();
    expect(screen.getByText(/Wikimedia Commons · Geldard RWS scans · Public Domain/)).toBeTruthy();
    expect(screen.getAllByRole('tab')).toHaveLength(DECKS.length);
    const activeTab = screen.getByRole('tab', { name: '莱德-韦特塔罗' });
    expect(activeTab.getAttribute('aria-selected')).toBe('true');
  });

  it('navigates linearly with arrows and stops at both ends without wrapping', async () => {
    render(<DeckSelectOverlay />);
    const prev = screen.getByRole('button', { name: '上一套牌组' }) as HTMLButtonElement;
    const next = screen.getByRole('button', { name: '下一套牌组' }) as HTMLButtonElement;
    expect(prev.disabled).toBe(true);
    expect(next.disabled).toBe(false);

    fireEvent.click(next);
    await waitFor(() => expect(useReadingStore.getState().activeDeckId).toBe('marseille'));
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('马赛塔罗');
    expect(screen.getByText('78 张', { selector: '.deck-info__meta span' })).toBeTruthy();
    expect(prev.disabled).toBe(false);

    fireEvent.click(prev);
    await waitFor(() => expect(useReadingStore.getState().activeDeckId).toBe('rider-waite'));
    expect(prev.disabled).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: '维斯康提-斯福尔扎塔罗' }));
    await waitFor(() => expect(useReadingStore.getState().activeDeckId).toBe('visconti-sforza'));
    expect(screen.getByText('73 张', { selector: '.deck-info__meta span' })).toBeTruthy();
    expect(screen.getByText(/存世 73\/78 张/)).toBeTruthy();
    expect(next.disabled).toBe(true);
    expect(prev.disabled).toBe(false);

    // 到达末张后继续点下一张不会绕回开头，也不改变当前选择。
    fireEvent.click(next);
    expect(useReadingStore.getState().activeDeckId).toBe('visconti-sforza');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('维斯康提-斯福尔扎塔罗');
  });

  it('selects decks from the dot tabs', async () => {
    render(<DeckSelectOverlay />);
    fireEvent.click(screen.getByRole('tab', { name: '索拉布斯卡塔罗' }));
    await waitFor(() => expect(useReadingStore.getState().activeDeckId).toBe('sola-busca'));
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('索拉布斯卡塔罗');
    expect(screen.getByText('约 1491', { selector: '.deck-info__meta span' })).toBeTruthy();
  });

  it('requests entering the focused deck and locks controls while entering', async () => {
    render(<DeckSelectOverlay />);
    fireEvent.click(screen.getByRole('button', { name: /步入此牌组/ }));
    expect(useReadingStore.getState().enteringDeck).toBe(true);
    expect(useReadingStore.getState().activeDeckId).toBe('rider-waite');

    const enteringButton = screen.getByRole('button', { name: /正在步入/ }) as HTMLButtonElement;
    expect(enteringButton.disabled).toBe(true);
    expect((screen.getByRole('button', { name: '下一套牌组' }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: '上一套牌组' }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(screen.getByRole('tab', { name: '马赛塔罗' }));
    expect(useReadingStore.getState().activeDeckId).toBe('rider-waite');
  });
});
