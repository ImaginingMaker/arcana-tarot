import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SHUFFLE_STYLE } from '../data/shuffleStyles';
import { SETTINGS_STORAGE_KEY, useSettingsStore } from './useSettingsStore';

beforeEach(() => {
  localStorage.clear();
  useSettingsStore.setState({ shuffleStyle: DEFAULT_SHUFFLE_STYLE, gestureEnabled: false });
});

afterEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe('useSettingsStore', () => {
  it('切换洗牌风格并完整保存手势偏好', () => {
    useSettingsStore.getState().setGestureEnabled(true);
    useSettingsStore.getState().setShuffleStyle('vortex');
    expect(useSettingsStore.getState().shuffleStyle).toBe('vortex');
    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}')).toEqual({
      shuffleStyle: 'vortex',
      gestureEnabled: true,
    });
  });

  it('切换手势时不会覆盖洗牌风格，恢复默认同时关闭摄像头', () => {
    useSettingsStore.getState().setShuffleStyle('overhand');
    useSettingsStore.getState().setGestureEnabled(true);
    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}')).toEqual({
      shuffleStyle: 'overhand',
      gestureEnabled: true,
    });
    useSettingsStore.getState().resetSettings();
    expect(useSettingsStore.getState()).toMatchObject({
      shuffleStyle: DEFAULT_SHUFFLE_STYLE,
      gestureEnabled: false,
    });
    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}')).toEqual({
      shuffleStyle: DEFAULT_SHUFFLE_STYLE,
      gestureEnabled: false,
    });
  });

  it('兼容旧存储，并恢复有效的手势设置', async () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ shuffleStyle: 'cascade' }));
    vi.resetModules();
    const restored = await import('./useSettingsStore');
    expect(restored.useSettingsStore.getState()).toMatchObject({ shuffleStyle: 'cascade', gestureEnabled: false });

    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ shuffleStyle: 'cascade', gestureEnabled: true }));
    vi.resetModules();
    const enabled = await import('./useSettingsStore');
    expect(enabled.useSettingsStore.getState().gestureEnabled).toBe(true);

    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ shuffleStyle: 'unknown', gestureEnabled: 'yes' }));
    vi.resetModules();
    const fallback = await import('./useSettingsStore');
    expect(fallback.useSettingsStore.getState()).toMatchObject({
      shuffleStyle: DEFAULT_SHUFFLE_STYLE,
      gestureEnabled: false,
    });

    localStorage.setItem(SETTINGS_STORAGE_KEY, '{broken json');
    vi.resetModules();
    const broken = await import('./useSettingsStore');
    expect(broken.useSettingsStore.getState().shuffleStyle).toBe(DEFAULT_SHUFFLE_STYLE);
    expect(broken.useSettingsStore.getState().gestureEnabled).toBe(false);
  });
});
