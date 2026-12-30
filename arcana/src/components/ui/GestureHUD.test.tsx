import { createRef } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { GestureController } from '../../hooks/useGestureController';
import { GestureHUD } from './GestureHUD';

function controller(patch: Partial<GestureController> = {}): GestureController {
  return {
    videoRef: createRef<HTMLVideoElement>(),
    status: 'ready',
    detail: '',
    pose: 'open',
    lastGesture: null,
    retry: vi.fn(),
    ...patch,
  };
}

describe('GestureHUD', () => {
  it('显示当前场景手势和本机隐私状态，可折叠摄像头预览', () => {
    render(<GestureHUD controller={controller()} phase="deck-select" paused={false} />);
    expect(screen.getByText('左右挥动切换 · 捏合进入')).toBeTruthy();
    expect(screen.getByText('仅在本机识别 · 不录像、不上传')).toBeTruthy();
    expect(screen.getByText('已识别手掌')).toBeTruthy();
    // 默认不绘制摄像头画面，只有用户主动展开后才显示。
    expect(document.querySelector('.gesture-hud__preview')?.className).toContain('is-collapsed');
    const toggle = screen.getByRole('button', { name: '展开摄像头预览' });
    fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: '收起摄像头预览' }).getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelector('.gesture-hud__preview')?.className).not.toContain('is-collapsed');
  });

  it('场景暂停和错误状态不伪装成可识别，错误时可重试', () => {
    const { rerender } = render(<GestureHUD controller={controller()} phase="reveal" paused />);
    expect(screen.getByText('当前场景暂停')).toBeTruthy();
    const failing = controller({ status: 'denied', detail: '摄像头权限未开启' });
    rerender(<GestureHUD controller={failing} phase="deck-select" paused={false} />);
    expect(screen.getByText('摄像头权限未开启')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: '重新开启' }));
    expect(failing.retry).toHaveBeenCalledTimes(1);
  });
});
