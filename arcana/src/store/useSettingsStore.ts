import { create } from 'zustand';
import { DEFAULT_SHUFFLE_STYLE, isShuffleStyleId, type ShuffleStyleId } from '../data/shuffleStyles';

export const SETTINGS_STORAGE_KEY = 'arcana.settings.v1';

interface PersistedSettings {
  shuffleStyle: ShuffleStyleId;
}

interface SettingsState extends PersistedSettings {
  gestureEnabled: boolean;
  setShuffleStyle: (style: ShuffleStyleId) => void;
  setGestureEnabled: (enabled: boolean) => void;
  resetSettings: () => void;
}

const DEFAULTS: PersistedSettings = { shuffleStyle: DEFAULT_SHUFFLE_STYLE };

function loadSettings(): PersistedSettings {
  try {
    if (typeof localStorage === 'undefined') return DEFAULTS;
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<PersistedSettings>;
    return {
      shuffleStyle: isShuffleStyleId(parsed.shuffleStyle) ? parsed.shuffleStyle : DEFAULT_SHUFFLE_STYLE,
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

export const useSettingsStore = create<SettingsState>((set) => ({
  ...loadSettings(),
  // 摄像头权限每次打开页面都需要用户重新手动开启，不能因为历史偏好自动占用摄像头。
  gestureEnabled: false,

  setShuffleStyle: (shuffleStyle) => {
    if (!isShuffleStyleId(shuffleStyle)) return;
    saveSettings({ shuffleStyle });
    set({ shuffleStyle });
  },

  setGestureEnabled: (gestureEnabled) => {
    set({ gestureEnabled });
  },

  resetSettings: () => {
    saveSettings(DEFAULTS);
    set({ ...DEFAULTS, gestureEnabled: false });
  },
}));
