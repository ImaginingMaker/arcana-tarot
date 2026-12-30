import { create } from 'zustand';
import { DEFAULT_SHUFFLE_STYLE, isShuffleStyleId, type ShuffleStyleId } from '../data/shuffleStyles';

export const SETTINGS_STORAGE_KEY = 'arcana.settings.v1';

interface PersistedSettings {
  shuffleStyle: ShuffleStyleId;
  gestureEnabled: boolean;
}

interface SettingsState extends PersistedSettings {
  setShuffleStyle: (style: ShuffleStyleId) => void;
  setGestureEnabled: (enabled: boolean) => void;
  resetSettings: () => void;
}

const DEFAULTS: PersistedSettings = { shuffleStyle: DEFAULT_SHUFFLE_STYLE, gestureEnabled: false };

function loadSettings(): PersistedSettings {
  try {
    if (typeof localStorage === 'undefined') return DEFAULTS;
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<PersistedSettings> | null;
    return {
      shuffleStyle: isShuffleStyleId(parsed?.shuffleStyle) ? parsed.shuffleStyle : DEFAULTS.shuffleStyle,
      gestureEnabled: typeof parsed?.gestureEnabled === 'boolean' ? parsed.gestureEnabled : DEFAULTS.gestureEnabled,
    };
  } catch {
    // 隐私模式、存储被禁用或旧数据损坏时使用默认值，不能影响应用启动。
    return DEFAULTS;
  }
}

function saveSettings(settings: PersistedSettings): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // 隐私模式或存储已满时仍保留本次会话内的选择。
  }
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...loadSettings(),

  setShuffleStyle: (shuffleStyle) => {
    if (!isShuffleStyleId(shuffleStyle)) return;
    saveSettings({ shuffleStyle, gestureEnabled: get().gestureEnabled });
    set({ shuffleStyle });
  },

  setGestureEnabled: (gestureEnabled) => {
    saveSettings({ shuffleStyle: get().shuffleStyle, gestureEnabled });
    set({ gestureEnabled });
  },

  resetSettings: () => {
    saveSettings(DEFAULTS);
    set(DEFAULTS);
  },
}));
