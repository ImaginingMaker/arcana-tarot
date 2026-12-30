import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { useReadingStore } from './store/useReadingStore';
import { resetReadingStore } from './test/helpers';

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
afterEach(() => vi.useRealTimers());

/** 等待首屏隐藏后，再给一次宏任务让全局键盘监听完成挂载，避免 CI 下时序抖动。 */
async function flushKeyboardEffects() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

describe('App', () => {
  it('renders the selector and handles keyboard navigation', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('startup-gate').className).toContain('is-hidden'));
    await flushKeyboardEffects();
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

  it('保留获得焦点按钮的原生 Enter 行为', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('startup-gate').className).toContain('is-hidden'));
    await flushKeyboardEffects();
    const button = screen.getByRole('button', { name: /步入此牌组/ });
    button.focus();
    fireEvent.keyDown(button, { key: 'Enter' });
    expect(useReadingStore.getState().enteringDeck).toBe(false);

    fireEvent.keyDown(document.body, { key: 'Enter' });
    expect(useReadingStore.getState().enteringDeck).toBe(true);
  });

  it('Canvas 直接降级且未触发错误边界时仍能进入提问', async () => {
    vi.useFakeTimers();
    render(<App />);
    await act(async () => vi.advanceTimersByTimeAsync(100));
    fireEvent.click(screen.getByRole('button', { name: /步入此牌组/ }));
    expect(useReadingStore.getState().enteringDeck).toBe(true);
    act(() => vi.advanceTimersByTime(1599));
    expect(useReadingStore.getState().phase).toBe('deck-select');
    act(() => vi.advanceTimersByTime(1));
    expect(useReadingStore.getState().phase).toBe('question');
    expect(useReadingStore.getState().enteringDeck).toBe(false);
  });

  it('打开设置中心切换洗牌风格，Esc 关闭后焦点回到入口', async () => {
    render(<App />);
    await waitFor(() => expect(screen.getByTestId('startup-gate').className).toContain('is-hidden'));
    const trigger = screen.getByRole('button', { name: '打开设置中心' });
    trigger.focus();
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: '设置中心' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /银河旋涡/ }));
    expect(JSON.parse(localStorage.getItem('arcana.settings.v1') ?? '{}')).toEqual({
      shuffleStyle: 'vortex',
      gestureEnabled: false,
    });
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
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
