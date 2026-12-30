import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SHUFFLE_STYLE } from '../data/shuffleStyles';
import { SETTINGS_STORAGE_KEY, useSettingsStore } from './useSettingsStore';

beforeEach(() => {
  localStorage.clear();
  useSettingsStore.setState({ shuffleStyle: DEFAULT_SHUFFLE_STYLE });
});

afterEach(() => {
  localStorage.clear();
  vi.resetModules();
});

describe('useSettingsStore', () => {
  it('切换洗牌风格并写入本地存储', () => {
    useSettingsStore.getState().setShuffleStyle('vortex');
    expect(useSettingsStore.getState().shuffleStyle).toBe('vortex');
    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}')).toEqual({ shuffleStyle: 'vortex' });
  });

  it('恢复默认并清除自定义风格', () => {
    useSettingsStore.getState().setShuffleStyle('overhand');
    useSettingsStore.getState().resetSettings();
    expect(useSettingsStore.getState().shuffleStyle).toBe(DEFAULT_SHUFFLE_STYLE);
    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}')).toEqual({
      shuffleStyle: DEFAULT_SHUFFLE_STYLE,
    });
  });

  it('从本地存储恢复有效选项，并忽略损坏或未知值', async () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ shuffleStyle: 'cascade' }));
    vi.resetModules();
    const restored = await import('./useSettingsStore');
    expect(restored.useSettingsStore.getState().shuffleStyle).toBe('cascade');

    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ shuffleStyle: 'unknown' }));
    vi.resetModules();
    const fallback = await import('./useSettingsStore');
    expect(fallback.useSettingsStore.getState().shuffleStyle).toBe(DEFAULT_SHUFFLE_STYLE);

    localStorage.setItem(SETTINGS_STORAGE_KEY, '{broken json');
    vi.resetModules();
    const broken = await import('./useSettingsStore');
    expect(broken.useSettingsStore.getState().shuffleStyle).toBe(DEFAULT_SHUFFLE_STYLE);
  });
});
