import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SHUFFLE_STYLE } from '../data/shuffleStyles';
import { SETTINGS_STORAGE_KEY, useSettingsStore } from './useSettingsStore';

beforeEach(() => {
  localStorage.clear();
  useSettingsStore.setState({ shuffleStyle: DEFAULT_SHUFFLE_STYLE, gestureEnabled: false });
});

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('useSettingsStore', () => {
  it('重新载入时恢复洗牌风格和手势开关', async () => {
    useSettingsStore.getState().setGestureEnabled(true);
    useSettingsStore.getState().setShuffleStyle('vortex');
    expect(useSettingsStore.getState()).toMatchObject({ shuffleStyle: 'vortex', gestureEnabled: true });
    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}')).toEqual({
      shuffleStyle: 'vortex',
      gestureEnabled: true,
    });
    vi.resetModules();
    const restored = await import('./useSettingsStore');
    expect(restored.useSettingsStore.getState()).toMatchObject({ shuffleStyle: 'vortex', gestureEnabled: true });

    restored.useSettingsStore.getState().setGestureEnabled(false);
    vi.resetModules();
    const reopened = await import('./useSettingsStore');
    expect(reopened.useSettingsStore.getState()).toMatchObject({ shuffleStyle: 'vortex', gestureEnabled: false });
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

  it('兼容只有洗牌风格的旧存储，并为无效值使用默认设置', async () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ shuffleStyle: 'cascade' }));
    vi.resetModules();
    const restored = await import('./useSettingsStore');
    expect(restored.useSettingsStore.getState()).toMatchObject({ shuffleStyle: 'cascade', gestureEnabled: false });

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

  it('浏览器禁用存储时仍能启动并保留本次会话设置', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    vi.resetModules();
    const blocked = await import('./useSettingsStore');
    expect(blocked.useSettingsStore.getState().shuffleStyle).toBe(DEFAULT_SHUFFLE_STYLE);
    expect(() => blocked.useSettingsStore.getState().setShuffleStyle('vortex')).not.toThrow();
    expect(() => blocked.useSettingsStore.getState().setGestureEnabled(true)).not.toThrow();
    expect(blocked.useSettingsStore.getState()).toMatchObject({ shuffleStyle: 'vortex', gestureEnabled: true });
  });
});
