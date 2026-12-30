import { act, render, renderHook, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RevealOverlay } from '../components/ui/RevealOverlay';
import { getDeck } from '../data/decks';
import { resetReadingStore, seedReadingState } from '../test/helpers';
import { useDeckSwipe } from './useDeckSwipe';
import { useMediaQuery } from './useMediaQuery';
import { useMotionPreferences } from './useMotionPreferences';

interface MutableMediaQuery {
  media: MediaQueryList;
  setMatches: (matches: boolean) => void;
}

function mockMediaQuery(matches = false): MutableMediaQuery {
  const listeners = new Set<() => void>();
  const media = {
    matches,
    media: '',
    addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
  } as unknown as MediaQueryList;
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => media),
  );
  return {
    media,
    setMatches: (value) => {
      (media as { matches: boolean }).matches = value;
      for (const listener of listeners) listener();
    },
  };
}

class TestPointerEvent extends MouseEvent {
  pointerType: string;
  isPrimary: boolean;

  constructor(type: string, options: MouseEventInit & { pointerType?: string; isPrimary?: boolean } = {}) {
    super(type, { ...options, bubbles: true });
    this.pointerType = options.pointerType ?? 'touch';
    this.isPrimary = options.isPrimary ?? true;
  }
}
vi.stubGlobal('PointerEvent', TestPointerEvent);

beforeEach(resetReadingStore);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.stubGlobal('PointerEvent', TestPointerEvent);
});

describe('useMediaQuery', () => {
  it('没有 matchMedia 时安全降级', () => {
    vi.stubGlobal('matchMedia', undefined);
    const { result } = renderHook(() => useMediaQuery('(max-width: 720px)'));
    expect(result.current).toBe(false);
  });

  it('监听屏幕方向或系统偏好变化', () => {
    const query = mockMediaQuery(false);
    const { result } = renderHook(() => useMediaQuery('(max-width: 720px)'));
    expect(result.current).toBe(false);
    act(() => query.setMatches(true));
    expect(result.current).toBe(true);
  });
});

describe('useMotionPreferences', () => {
  it('移动设备采用 2.5x DPR 画布、较低粒子并关闭 Bloom', () => {
    mockMediaQuery(true);
    const { result } = renderHook(() => useMotionPreferences());
    expect(result.current.compact).toBe(true);
    expect(result.current.reducedMotion).toBe(true);
    expect(result.current.dpr).toBe(2.5);
    expect(result.current.bloom).toBe(false);
    expect(result.current.ambientMotion).toBe(0);
    expect(result.current.durationScale).toBeLessThan(1);
    expect(result.current.particleScale).toBeLessThan(0.5);
  });

  it('普通桌面保持完整动态效果', () => {
    mockMediaQuery(false);
    const { result } = renderHook(() => useMotionPreferences());
    expect(result.current.compact).toBe(false);
    expect(result.current.reducedMotion).toBe(false);
    expect(result.current.dpr).toBe(1.75);
    expect(result.current.bloom).toBe(true);
    expect(result.current.ambientMotion).toBe(1);
    expect(result.current.durationScale).toBe(1);
  });

  it('切到后台时暂停渲染', () => {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    const { result } = renderHook(() => useMotionPreferences());
    expect(result.current.paused).toBe(true);
    hidden.mockRestore();
  });
});

describe('useDeckSwipe', () => {
  function swipe(fromX: number, toX: number, fromY = 100, toY = 100, target: HTMLElement | Window = window) {
    target.dispatchEvent(new TestPointerEvent('pointerdown', { clientX: fromX, clientY: fromY }));
    target.dispatchEvent(new TestPointerEvent('pointerup', { clientX: toX, clientY: toY }));
  }

  it('左挥下一套，右挥上一套', () => {
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    renderHook(() => useDeckSwipe(true, onPrevious, onNext));
    swipe(200, 80);
    expect(onNext).toHaveBeenCalledTimes(1);
    expect(onPrevious).not.toHaveBeenCalled();
    swipe(80, 200);
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('桌面鼠标拖选不会触发切换', () => {
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    renderHook(() => useDeckSwipe(true, onPrevious, onNext));
    window.dispatchEvent(new TestPointerEvent('pointerdown', { clientX: 200, clientY: 100, pointerType: 'mouse' }));
    window.dispatchEvent(new TestPointerEvent('pointerup', { clientX: 80, clientY: 100, pointerType: 'mouse' }));
    expect(onNext).not.toHaveBeenCalled();
    expect(onPrevious).not.toHaveBeenCalled();
  });

  it('不误触按钮、纵向滑动或画外区域', () => {
    document.body.innerHTML = '<button id="control">按钮</button>';
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    const { unmount } = renderHook(() => useDeckSwipe(true, onPrevious, onNext));
    const button = document.getElementById('control') as HTMLButtonElement;
    button.dispatchEvent(new TestPointerEvent('pointerdown', { clientX: 200, clientY: 100 }));
    window.dispatchEvent(new TestPointerEvent('pointerup', { clientX: 80, clientY: 100 }));
    swipe(100, 95, 100, 300);
    expect(onNext).not.toHaveBeenCalled();
    expect(onPrevious).not.toHaveBeenCalled();
    unmount();
    swipe(200, 80);
    expect(onNext).not.toHaveBeenCalled();
  });
});

describe('移动端解读抽屉与牌面查看', () => {
  beforeEach(() => {
    mockMediaQuery(true);
    seedReadingState({
      phase: 'reveal',
      deckId: 'rider-waite',
      spreadId: 'three',
      question: '此路如何？',
      drawn: [
        { cardId: 'major-00', reversed: false },
        { cardId: 'cups-01', reversed: true },
        { cardId: 'major-08', reversed: false },
      ],
    });
  });

  it('默认折叠，展开后可查看牌面并按 Esc 关闭', () => {
    const { container } = render(<RevealOverlay deck={getDeck('rider-waite')} />);
    expect(container.querySelector('.reveal')?.className).toContain('is-collapsed');
    expect(screen.queryByRole('dialog')).toBeNull();

    act(() => screen.getByRole('button', { name: /展开解读/ }).click());
    expect(container.querySelector('.reveal')?.className).toContain('is-expanded');
    const trigger = screen.getByRole('button', { name: '查看圣杯王牌大图，逆位' });
    trigger.focus();
    act(() => trigger.click());
    const image = screen.getByRole('img', { name: '圣杯王牌 · 逆位' }) as HTMLImageElement;
    expect(image.className).toContain('is-reversed');
    expect(screen.getByRole('dialog')).toBeTruthy();
    const close = screen.getByRole('button', { name: '关闭' });
    expect(document.activeElement).toBe(close);
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab' })));
    expect(document.activeElement).toBe(close);
    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true })));
    expect(document.activeElement).toBe(close);

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })));
    expect(document.activeElement).toBe(trigger);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
