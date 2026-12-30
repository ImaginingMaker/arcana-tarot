import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_SHUFFLE_STYLE, SHUFFLE_STYLES } from '../../data/shuffleStyles';
import { SETTINGS_STORAGE_KEY, useSettingsStore } from '../../store/useSettingsStore';
import { resetReadingStore, seedReadingState } from '../../test/helpers';
import { SettingsCenter } from './SettingsCenter';

const gesture = { status: 'off' as const, detail: '', retry: vi.fn() };

beforeEach(() => {
  resetReadingStore();
  localStorage.clear();
  useSettingsStore.setState({ shuffleStyle: DEFAULT_SHUFFLE_STYLE, gestureEnabled: false });
});

describe('SettingsCenter', () => {
  it('关闭时不渲染，打开后展示四种洗牌动画风格', () => {
    const { rerender } = render(<SettingsCenter open={false} onClose={vi.fn()} gesture={gesture} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<SettingsCenter open onClose={vi.fn()} gesture={gesture} />);
    const dialog = screen.getByRole('dialog', { name: '设置中心' });
    expect(dialog).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(SHUFFLE_STYLES.length);
    expect((screen.getByRole('radio', { name: /星盘双环/ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.getByText('偏好只保存在当前浏览器，不会上传。')).toBeTruthy();
  });

  it('选择风格立即保存，并可恢复默认', () => {
    render(<SettingsCenter open onClose={vi.fn()} gesture={gesture} />);
    const cascade = screen.getByRole('radio', { name: /双流瀑布/ }) as HTMLInputElement;
    fireEvent.click(cascade);
    expect(cascade.checked).toBe(true);
    expect(useSettingsStore.getState().shuffleStyle).toBe('cascade');
    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}')).toEqual({
      shuffleStyle: 'cascade',
      gestureEnabled: false,
    });

    const reset = screen.getByRole('button', { name: '恢复默认' }) as HTMLButtonElement;
    expect(reset.disabled).toBe(false);
    fireEvent.click(reset);
    expect(useSettingsStore.getState().shuffleStyle).toBe(DEFAULT_SHUFFLE_STYLE);
    expect((screen.getByRole('radio', { name: /星盘双环/ }) as HTMLInputElement).checked).toBe(true);
    expect(reset.disabled).toBe(true);
  });

  it('洗牌进行中锁定切换，结束后才允许选择', () => {
    seedReadingState({ phase: 'shuffle', deckId: 'rider-waite', spreadId: 'three' });
    const { rerender } = render(<SettingsCenter open onClose={vi.fn()} gesture={gesture} />);
    expect(screen.getByText('洗牌进行中，结束后可切换')).toBeTruthy();
    for (const radio of screen.getAllByRole('radio') as HTMLInputElement[]) expect(radio.disabled).toBe(true);

    act(() => resetReadingStore());
    rerender(<SettingsCenter open onClose={vi.fn()} gesture={gesture} />);
    expect(screen.getByText('选择后于下一次洗牌生效')).toBeTruthy();
    for (const radio of screen.getAllByRole('radio') as HTMLInputElement[]) expect(radio.disabled).toBe(false);
  });

  it('开启手势后展示权限说明和分场景教学，恢复默认会关闭', () => {
    render(<SettingsCenter open onClose={vi.fn()} gesture={gesture} />);
    const toggle = screen.getByRole('switch', { name: '摄像头手势控制' });
    expect(toggle.getAttribute('aria-checked')).toBe('false');
    expect(screen.getByText(/向左挥切下一组、向右挥回上一组/)).toBeTruthy();
    expect(screen.getByText(/先张开手掌，再握成拳/)).toBeTruthy();
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-checked')).toBe('true');
    expect(useSettingsStore.getState().gestureEnabled).toBe(true);
    expect(screen.getByText(/将手掌放在画面中央/)).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY) ?? '{}')).toEqual({
      shuffleStyle: DEFAULT_SHUFFLE_STYLE,
      gestureEnabled: true,
    });

    fireEvent.click(screen.getByRole('button', { name: '恢复默认' }));
    expect(useSettingsStore.getState().gestureEnabled).toBe(false);
    expect(toggle.getAttribute('aria-checked')).toBe('false');
  });

  it('摄像头权限失败时保留常规设置操作，并可重试', () => {
    const retry = vi.fn();
    useSettingsStore.setState({ gestureEnabled: true });
    render(<SettingsCenter open onClose={vi.fn()} gesture={{ status: 'denied', detail: '摄像头权限未开启', retry }} />);
    expect(screen.getByText('摄像头权限未开启')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '重试' }));
    expect(retry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('radio', { name: /星盘双环/ })).toBeTruthy();
  });

  it('支持 Esc 关闭并约束 Tab 焦点', () => {
    const onClose = vi.fn();
    render(<SettingsCenter open onClose={onClose} gesture={gesture} />);
    const close = screen.getByRole('button', { name: '关闭设置中心' });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(window, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(screen.getByRole('switch', { name: '摄像头手势控制' }));

    fireEvent.keyDown(window, { key: 'Tab' });
    expect(document.activeElement).toBe(close);

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
