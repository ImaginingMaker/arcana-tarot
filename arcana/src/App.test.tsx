import { useEffect } from 'react';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetReadingStore } from './test/helpers';
import { useReadingStore } from './store/useReadingStore';
import App from './App';

vi.mock('./three/TarotCanvas', () => {
  function MockTarotCanvas({ onCoversReady }: { onCoversReady?: () => void }) {
    useEffect(() => onCoversReady?.(), [onCoversReady]);
    return null;
  }
  return { TarotCanvas: MockTarotCanvas };
});

vi.mock('./hooks/useStartupAssets', () => ({
  useStartupAssets: () => ({ status: 'ready', loaded: 6, total: 6, retry: vi.fn(), fail: vi.fn() }),
}));

vi.mock('./hooks/useDeckAssets', () => ({
  useDeckAssets: () => ({ status: 'ready', textures: { fronts: {}, back: {} }, progress: 1 }),
}));

beforeEach(resetReadingStore);

describe('App', () => {
  it('renders the selector and handles keyboard navigation', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('startup-gate').className).toContain('is-hidden'));
    expect(screen.getByText('择一卷古牌')).toBeTruthy();
    expect(screen.getByText('ARCANA')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    await waitFor(() => expect(useReadingStore.getState().activeDeckId).toBe('marseille'));
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('马赛塔罗');

    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    await waitFor(() => expect(useReadingStore.getState().activeDeckId).toBe('rider-waite'));

    // 首张向左不再循环到末张。
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(useReadingStore.getState().activeDeckId).toBe('rider-waite');
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('莱德-韦特塔罗');

    fireEvent.keyDown(window, { key: 'Enter' });
    expect(useReadingStore.getState().enteringDeck).toBe(true);
    expect(screen.getByRole('button', { name: /正在步入/ })).toBeTruthy();
  });

  it('routes through question, shuffle, draw and reveal phases', async () => {
    const { container } = render(<App />);

    act(() => {
      useReadingStore.getState().enterDeck('rider-waite');
    });
    expect(screen.getByText('向古牌发问')).toBeTruthy();
    expect(container.querySelector('.topbar__deck-name')?.textContent).toBe('莱德-韦特塔罗');
    expect(container.querySelector('.curtain')?.className).toContain('is-hidden');

    // Keyboard shortcuts are inactive outside the selector.
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(useReadingStore.getState().activeDeckId).toBe('rider-waite');

    act(() => {
      useReadingStore.getState().beginShuffle();
    });
    expect(screen.getByText('洗牌 · 凝神')).toBeTruthy();

    act(() => {
      useReadingStore.getState().finishShuffle();
    });
    expect(screen.getByText(/凭直觉 · 抽取 3 张牌/)).toBeTruthy();

    act(() => {
      const store = useReadingStore.getState();
      store.drawRandom();
      store.drawRandom();
      store.drawRandom();
    });
    expect(screen.getByText('牌阵已成')).toBeTruthy();

    act(() => {
      useReadingStore.getState().reveal();
    });
    expect(screen.getByText('星辰已落定')).toBeTruthy();
    expect(container.querySelectorAll('.reading-entry')).toHaveLength(3);

    const topbar = container.querySelector('.topbar') as HTMLElement;
    fireEvent.click(within(topbar).getByRole('button', { name: '更换牌组' }));
    await waitFor(() => expect(screen.getByText('择一卷古牌')).toBeTruthy());
    expect(useReadingStore.getState().phase).toBe('deck-select');
  });
});
