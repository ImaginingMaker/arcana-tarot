import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useVisualViewport } from './useVisualViewport';

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty('--app-height');
  document.documentElement.style.removeProperty('--app-top');
});

describe('useVisualViewport', () => {
  it('同步可视视口高度与偏移，并在卸载时清理', async () => {
    const listeners = new Map<string, () => void>();
    const viewport = {
      height: 520,
      offsetTop: 48,
      addEventListener: (type: string, listener: () => void) => listeners.set(type, listener),
      removeEventListener: (type: string) => listeners.delete(type),
    };
    vi.stubGlobal('visualViewport', viewport);
    const { unmount } = renderHook(() => useVisualViewport());
    expect(document.documentElement.style.getPropertyValue('--app-height')).toBe('520px');
    expect(document.documentElement.style.getPropertyValue('--app-top')).toBe('48px');

    viewport.height = 844;
    viewport.offsetTop = 0;
    act(() => listeners.get('resize')?.());
    await waitFor(() => expect(document.documentElement.style.getPropertyValue('--app-height')).toBe('844px'));
    expect(document.documentElement.style.getPropertyValue('--app-top')).toBe('0px');
    unmount();
    expect(document.documentElement.style.getPropertyValue('--app-height')).toBe('');
    expect(listeners.size).toBe(0);
  });

  it('没有 visualViewport 时安全退出', () => {
    vi.stubGlobal('visualViewport', undefined);
    expect(() => renderHook(() => useVisualViewport())).not.toThrow();
  });
});
